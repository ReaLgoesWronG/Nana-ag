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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing authorization header" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) return json({ error: "Unauthorized" }, 401);

    const { chat_id } = await req.json();
    if (!chat_id || typeof chat_id !== "string") {
      return json({ error: "Missing chat_id" }, 400);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    // Verify caller is a participant
    const { data: chat, error: chatErr } = await admin
      .from("chats")
      .select("id, initiator_id, recipient_id, status")
      .eq("id", chat_id)
      .single();

    if (chatErr || !chat) return json({ error: "Chat not found" }, 404);
    if (chat.initiator_id !== user.id && chat.recipient_id !== user.id) {
      return json({ error: "Forbidden" }, 403);
    }
    if (chat.status === "ended") {
      return json({ ok: true, already_ended: true });
    }

    // 1. Collect all stored image paths for this chat (both participants)
    const { data: imgMsgs } = await admin
      .from("chat_messages")
      .select("image_path")
      .eq("chat_id", chat_id)
      .not("image_path", "is", null);

    const paths = (imgMsgs ?? [])
      .map((m: { image_path: string | null }) => m.image_path)
      .filter((p): p is string => Boolean(p));

    if (paths.length > 0) {
      await admin.storage.from("chat-images").remove(paths);
    }

    // Mark image messages as deleted
    await admin
      .from("chat_messages")
      .update({ image_deleted: true, image_path: null })
      .eq("chat_id", chat_id)
      .not("image_path", "is", null);

    // 2. Freeze chat as ended (read-only) and revoke media flags
    const now = new Date().toISOString();
    const { error: updateErr } = await admin
      .from("chats")
      .update({
        status: "ended",
        ended_by: user.id,
        ended_at: now,
        initiator_allows_media: false,
        recipient_allows_media: false,
      })
      .eq("id", chat_id);

    if (updateErr) return json({ error: updateErr.message }, 500);

    // 3. Insert system event so both participants see "[Name] ended this chat"
    await admin.from("chat_messages").insert({
      chat_id,
      sender_id: user.id,
      type: "system",
      event_kind: "chat_ended",
      content: "",
    });

    return json({ ok: true, deleted_images: paths.length });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Unexpected error" }, 500);
  }
});
