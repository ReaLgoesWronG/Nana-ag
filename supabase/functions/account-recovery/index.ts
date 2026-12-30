import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const WORDS = [
  "AMBER", "ATLAS", "AURORA", "AZURE", "BLAZE", "BLOOM", "BREEZE", "BROOK",
  "CEDAR", "CLOUD", "COAST", "CORAL", "CREST", "CROWN", "DAWN", "DELTA",
  "DRIFT", "DUNE", "DUSK", "ECHO", "EMBER", "FABLE", "FJORD", "FLAME",
  "FLARE", "FLORA", "FORGE", "FROST", "GHOST", "GLADE", "GLEAM", "GLIDE",
  "GROVE", "HAVEN", "HAZE", "IVORY", "JADE", "LARK", "LIGHT", "LILY",
  "LUNA", "MAPLE", "MIST", "MOON", "MUSE", "NIGHT", "NOBLE", "NORTH",
  "OPAL", "ORBIT", "PETAL", "PINE", "PIXEL", "PRISM", "PULSE", "RAVEN",
  "REEF", "RIDGE", "RIVER", "RUNE", "SAGE", "SHADE", "SHORE", "SILK",
  "SLATE", "SOLAR", "SPARK", "STAR", "STORM", "SURGE", "SWIFT", "TIDE",
  "TORCH", "TRAIL", "VALE", "VAPOR", "VEIL", "VELVET", "VISTA", "WAVE",
];

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function randomInt(max: number): number {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] % max;
}

function generateStrongCode(): string {
  const w1 = WORDS[randomInt(WORDS.length)];
  const w2 = WORDS[randomInt(WORDS.length)];
  const n1 = String(1000 + randomInt(9000));
  const n2 = String(1000 + randomInt(9000));
  return `${w1}-${w2}-${n1}-${n2}`;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function computeLookup(normalizedCode: string, pepper: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pepper),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(normalizedCode));
  return toHex(new Uint8Array(sig));
}

async function computePbkdf2(normalizedCode: string, saltHex: string, pepper: string): Promise<string> {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(`${normalizedCode}:${pepper}`),
    { name: "PBKDF2" },
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: new TextEncoder().encode(saltHex),
      iterations: 100000,
      hash: "SHA-256",
    },
    baseKey,
    256,
  );
  return toHex(new Uint8Array(bits));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const pepper = Deno.env.get("RECOVERY_PEPPER") ?? serviceRoleKey.slice(0, 32);

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const body = await req.json();
    const action = body?.action as string | undefined;

    // ------------------------------------------------------------------
    // Action: register | rotate — requires authenticated user JWT
    // ------------------------------------------------------------------
    if (action === "register" || action === "rotate") {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) return json({ error: "Unauthorized" }, 401);

      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: { user }, error: userErr } = await userClient.auth.getUser();
      if (userErr || !user) return json({ error: "Unauthorized" }, 401);

      // Ensure user has a synthetic internal email so generateLink works on recovery
      const internalEmail = user.email ?? `anon-${user.id}@recovery.nana.internal`;
      if (!user.email) {
        const { error: emailErr } = await admin.auth.admin.updateUserById(user.id, {
          email: internalEmail,
          email_confirm: true,
        });
        if (emailErr) return json({ error: emailErr.message }, 500);
      }

      const plainCode = generateStrongCode();
      const saltBytes = new Uint8Array(16);
      crypto.getRandomValues(saltBytes);
      const saltHex = toHex(saltBytes);

      const codeLookup = await computeLookup(plainCode, pepper);
      const codeHash = await computePbkdf2(plainCode, saltHex, pepper);

      const { error: upsertErr } = await admin.rpc("service_upsert_recovery", {
        p_user_id: user.id,
        p_salt: saltHex,
        p_hash: codeHash,
        p_lookup: codeLookup,
      });

      if (upsertErr) return json({ error: upsertErr.message }, 500);
      return json({ code: plainCode });
    }

    // ------------------------------------------------------------------
    // Action: recover — verifies code and mints a real Supabase Auth OTP
    // ------------------------------------------------------------------
    if (action === "recover") {
      const rawCode = typeof body?.code === "string" ? body.code : "";
      const normalized = rawCode.toUpperCase().trim().replace(/\s+/g, "");
      if (normalized.length < 8 || normalized.length > 40) {
        return json({ error: "Invalid recovery code format." }, 400);
      }

      const codeLookup = await computeLookup(normalized, pepper);

      const { data: recRows } = await admin.rpc("service_get_recovery_by_lookup", {
        p_lookup: codeLookup,
      });
      const rec = Array.isArray(recRows) ? recRows[0] : null;

      if (!rec) {
        return json({ error: "Recovery code not found. Double-check and try again." }, 404);
      }

      if (rec.locked_until && new Date(rec.locked_until).getTime() > Date.now()) {
        return json({ error: "Too many attempts. Please wait a few minutes." }, 429);
      }

      const computedHash = await computePbkdf2(normalized, rec.code_salt, pepper);
      if (!timingSafeEqual(computedHash, rec.code_hash)) {
        await admin.rpc("service_record_recovery_failure", { p_user_id: rec.user_id });
        return json({ error: "Recovery code not found. Double-check and try again." }, 404);
      }

      // Fetch user's internal email
      const { data: userLookup, error: lookupErr } = await admin.auth.admin.getUserById(rec.user_id);
      if (lookupErr || !userLookup?.user) {
        return json({ error: "Account could not be restored." }, 404);
      }

      const internalEmail = userLookup.user.email ?? `anon-${rec.user_id}@recovery.nana.internal`;
      if (!userLookup.user.email) {
        await admin.auth.admin.updateUserById(rec.user_id, {
          email: internalEmail,
          email_confirm: true,
        });
      }

      const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
        type: "magiclink",
        email: internalEmail,
      });

      if (linkErr || !linkData?.properties?.hashed_token) {
        return json({ error: "Could not issue session token." }, 500);
      }

      return json({
        token_hash: linkData.properties.hashed_token,
        email: internalEmail,
      });
    }

    // ------------------------------------------------------------------
    // Action: delete_account — permanently deletes user & auth record
    // ------------------------------------------------------------------
    if (action === "delete_account") {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) return json({ error: "Unauthorized" }, 401);

      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: { user }, error: userErr } = await userClient.auth.getUser();
      if (userErr || !user) return json({ error: "Unauthorized" }, 401);

      // Delete any images uploaded by this user across chats
      const { data: userImgs } = await admin
        .from("chat_messages")
        .select("image_path")
        .eq("sender_id", user.id)
        .not("image_path", "is", null);

      const paths = (userImgs ?? [])
        .map((m: { image_path: string | null }) => m.image_path)
        .filter((p): p is string => Boolean(p));

      if (paths.length > 0) {
        await admin.storage.from("chat-images").remove(paths);
      }

      // Deleting auth.users cascades to profiles, posts, settings, recovery
      const { error: delErr } = await admin.auth.admin.deleteUser(user.id);
      if (delErr) return json({ error: delErr.message }, 500);

      return json({ ok: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Unexpected error" }, 500);
  }
});
