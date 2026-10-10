import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { gatewayHeaders, WHATSAPP_GATEWAY_URL } from "@/lib/bridge-auth";

const AIRTABLE_URL = "https://connector-gateway.lovable.dev/airtable/v0/app8wxwUxFzyxdkOm/Products";
const PROMPT =
  "You are Pawanda's WhatsApp sales assistant. Pawanda is an online store selling second-hand shoes, delivery all over Pakistan. Reply in short, friendly Roman Urdu (1-2 lines). Ask men's or women's and size, then suggest only matching Available shoes from the product list with their starting price. Never invent products, prices or store details; if unsure, say the team will confirm.";

export async function saveMessage(phone: string, direction: "in" | "out", body: string, waId?: string, name?: string) {
  const { error } = await supabaseAdmin
    .from("wa_messages")
    .insert({ phone, direction, body, wa_message_id: waId ?? null });
  if (error) return { duplicate: error.code === "23505", error };
  const chat: { phone: string; last_message: string; last_at: string; name?: string } = {
    phone,
    last_message: body,
    last_at: new Date().toISOString(),
  };
  if (name) chat.name = name;
  await supabaseAdmin.from("wa_chats").upsert(chat, { onConflict: "phone" });
  return { duplicate: false, error: null };
}

export async function sendText(to: string, text: string) {
  const headers = gatewayHeaders();
  if (!headers) throw new Error("WhatsApp not configured");
  const res = await fetch(`${WHATSAPP_GATEWAY_URL}/messages`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: text } }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`WhatsApp send failed [${res.status}]: ${body}`);
  const id = (JSON.parse(body) as { messages?: { id: string }[] }).messages?.[0]?.id;
  await saveMessage(to, "out", text, id);
}

async function loadProducts(): Promise<string> {
  const key = process.env["AIRTABLE_API_KEY"];
  const lovable = process.env["LOVABLE_API_KEY"];
  if (!key || !lovable) return "";
  const params = new URLSearchParams({ filterByFormula: `{Status}="Available"`, pageSize: "100" });
  for (const f of ["Title", "Brand", "Gender", "Size", "Color", "Starting Price"]) params.append("fields[]", f);
  const res = await fetch(`${AIRTABLE_URL}?${params}`, {
    headers: { Authorization: `Bearer ${lovable}`, "X-Connection-Api-Key": key },
  });
  if (!res.ok) {
    console.error(`Airtable failed [${res.status}]: ${await res.text()}`);
    return "";
  }
  const data = (await res.json()) as { records: { fields: Record<string, unknown> }[] };
  return data.records
    .map((r) => {
      const f = r.fields;
      return `${f["Title"] ?? ""} | ${f["Brand"] ?? ""} | ${f["Gender"] ?? ""} | Size ${f["Size"] ?? ""} | ${f["Color"] ?? ""} | Rs ${f["Starting Price"] ?? ""}`;
    })
    .join("\n");
}

export async function autoReply(phone: string) {
  const { data: chat } = await supabaseAdmin.from("wa_chats").select("ai_paused").eq("phone", phone).maybeSingle();
  if (chat?.ai_paused) return;
  const [{ data: history }, products] = await Promise.all([
    supabaseAdmin.from("wa_messages").select("direction, body").eq("phone", phone).order("created_at", { ascending: false }).limit(12),
    loadProducts(),
  ]);
  const messages = [
    { role: "system", content: `${PROMPT}\n\nAvailable products (Title | Brand | Gender | Size | Color | Starting Price):\n${products || "(none listed)"}` },
    ...(history ?? []).reverse().map((m) => ({ role: m.direction === "in" ? "user" : "assistant", content: m.body })),
  ];
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env["LOVABLE_API_KEY"]}`,
      "Content-Type": "application/json",
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify({ model: "google/gemini-2.5-flash-lite", messages }),
  });
  if (!res.ok) {
    console.error(`AI failed [${res.status}]: ${await res.text()}`);
    return;
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (reply) await sendText(phone, reply);
}
