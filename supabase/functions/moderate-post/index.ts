import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Block off-platform solicitation, links, and contact-info spam
const BLOCKED_PATTERNS: { regex: RegExp; message: string }[] = [
  {
    regex: /\b(https?:\/\/|www\.|t\.me\/|discord\.gg\/|onlyfans\.com)/i,
    message: "Links aren't allowed on public posts.",
  },
  {
    regex: /\b(snapchat|add\s+my\s+snap|my\s+snap\s+is|telegram|whatsapp|kik\s+me|cashapp|venmo|onlyfans|sugar\s*daddy|selling\s+content)\b/i,
    message: "External handles and solicitation aren't allowed on Nana.",
  },
  {
    regex: /(\+?\d{1,2}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/,
    message: "Please don't post phone numbers publicly.",
  },
];

const ALLOWED_CARD_FONTS = new Set([
  "bricolage",
  "dm_sans",
  "nunito",
  "lora",
  "jetbrains_mono",
  "playpen",
]);

// Lightweight heuristic fallback to auto-tag mature/spicy text when OpenAI key is not configured
const SENSITIVE_HINT_REGEX =
  /\b(nsfw|nudes?|sex(?:ual|ting)?|hookup|horny|kink|fetish|one\s+night\s+stand|fwb|affair|cheating|suicid(?:e|al)|self[- ]?harm)\b/i;

async function checkOpenAIModeration(content: string): Promise<{
  blocked: boolean;
  reason?: string;
  autoSensitive: boolean;
} | null> {
  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) return null;

  try {
    const res = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "omni-moderation-latest",
        input: content,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const result = data?.results?.[0];
    if (!result) return null;

    const c = result.categories ?? {};
    if (c["sexual/minors"] || c["self-harm/instructions"] || c["violence/graphic"] || c["hate/threatening"]) {
      return { blocked: true, reason: "This post violates Nana's safety guidelines.", autoSensitive: false };
    }
    const autoSensitive = Boolean(c["sexual"] || c["self-harm"] || c["harassment/threatening"]);
    return { blocked: false, autoSensitive };
  } catch {
    return null;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Unauthorized" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) return json({ error: "Unauthorized" }, 401);

    const body = await req.json();
    const content = typeof body?.content === "string" ? body.content.trim() : "";
    if (!content || content.length > 280) {
      return json({ error: "Post must be between 1 and 280 characters." }, 400);
    }

    // 1. Anti-spam & safety pattern check
    for (const rule of BLOCKED_PATTERNS) {
      if (rule.regex.test(content)) {
        return json({ error: rule.message, code: "MODERATION_BLOCKED" }, 422);
      }
    }

    // 2. Optional OpenAI Moderation + lightweight sensitive fallback
    let autoSensitive = SENSITIVE_HINT_REGEX.test(content);
    const aiResult = await checkOpenAIModeration(content);
    if (aiResult?.blocked) {
      return json({ error: aiResult.reason, code: "MODERATION_BLOCKED" }, 422);
    }
    if (aiResult?.autoSensitive) {
      autoSensitive = true;
    }

    const isSensitive = Boolean(body?.is_sensitive) || autoSensitive;
    const cardFont =
      typeof body?.card_font === "string" && ALLOWED_CARD_FONTS.has(body.card_font)
        ? body.card_font
        : "bricolage";

    // 3. Insert post via user's own JWT (full RLS + Postgres triggers enforced!)
    const { data: post, error: insertErr } = await userClient
      .from("posts")
      .insert({
        user_id: user.id,
        display_name: body?.display_name ?? "Anonymous",
        content,
        parent_post_id: body?.parent_post_id ?? null,
        background_type: body?.background_type ?? "gradient",
        background_value: body?.background_value ?? JSON.stringify(["#1C1C1E", "#2D1B69"]),
        card_finish: body?.card_finish ?? "matte",
        card_shade: body?.card_shade ?? "vivid",
        card_font: cardFont,
        location_label: body?.location_label ?? null,
        allow_dms: body?.allow_dms ?? true,
        is_sensitive: isSensitive,
      })
      .select()
      .single();

    if (insertErr) {
      return json({ error: insertErr.message }, 400);
    }

    return json({ post, auto_sensitive: autoSensitive });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Unexpected error" }, 500);
  }
});
