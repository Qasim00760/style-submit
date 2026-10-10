import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

function check(key: string) {
  const secret = process.env["BRIDGE_SECRET"];
  if (!secret || key !== secret) throw new Error("Wrong password");
}

export const listChats = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ key: z.string() }).parse(d))
  .handler(async ({ data }) => {
    check(data.key);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin.from("wa_chats").select("*").order("last_at", { ascending: false });
    if (error) throw new Error(error.message);
    return rows;
  });

export const getMessages = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ key: z.string(), phone: z.string() }).parse(d))
  .handler(async ({ data }) => {
    check(data.key);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("wa_messages").select("id, direction, body, created_at").eq("phone", data.phone)
      .order("created_at", { ascending: true }).limit(300);
    if (error) throw new Error(error.message);
    return rows;
  });

export const setPaused = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ key: z.string(), phone: z.string(), paused: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    check(data.key);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("wa_chats").update({ ai_paused: data.paused }).eq("phone", data.phone);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const sendManual = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ key: z.string(), phone: z.string(), text: z.string().min(1).max(4000) }).parse(d))
  .handler(async ({ data }) => {
    check(data.key);
    const { sendText } = await import("@/lib/wa-bot.server");
    await sendText(data.phone, data.text);
    return { ok: true };
  });
