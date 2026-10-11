// Pawanda Web Chat Server Logic
// Uses the Lovable AI gateway + Airtable directly (no n8n).
// The AI never copies image URLs itself: it answers with product numbers,
// and the server attaches the real Airtable photos for those products.

const AIRTABLE_BASE = "https://connector-gateway.lovable.dev/airtable/v0/app8wxwUxFzyxdkOm";
const AI_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const AI_MODEL = "google/gemini-2.5-flash";

const PHOTO_WORDS =
  /\b(pic|pics|picture|pictures|photo|photos|tasveer|tasveeren|tasweer|image|images|dikha\w*|dekha\w*|dikhao|dekhao|dekau|dikhau|show)\b/i;

export interface Product {
  id: string;
  num: number;
  title: string;
  brand: string;
  gender: string;
  size: string;
  sizeSystem: string;
  color: string;
  price: number | null;
  description: string;
  images: string[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatReply {
  text: string;
  products: Product[];
}

function airtableHeaders(): Record<string, string> | null {
  const key = process.env["AIRTABLE_API_KEY"];
  const lovable = process.env["LOVABLE_API_KEY"];
  if (!key || !lovable) return null;
  return { Authorization: `Bearer ${lovable}`, "X-Connection-Api-Key": key };
}

function selectName(v: unknown): string {
  if (typeof v === "string") return v;
  if (v && typeof v === "object" && "name" in v) return String((v as { name: unknown }).name ?? "");
  return "";
}

function attachmentUrls(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const urls: string[] = [];
  for (const a of v) {
    if (!a || typeof a !== "object") continue;
    const att = a as { url?: unknown; type?: unknown; thumbnails?: { large?: { url?: unknown } } };
    if (typeof att.type === "string" && !att.type.startsWith("image/")) continue;
    const url = att.thumbnails?.large?.url ?? att.url;
    if (typeof url === "string" && url.startsWith("http")) urls.push(url);
  }
  return urls;
}

export async function loadProducts(): Promise<Product[]> {
  const headers = airtableHeaders();
  if (!headers) return [];

  const params = new URLSearchParams({
    filterByFormula: `{Status}="Available"`,
    pageSize: "100",
    "sort[0][field]": "Created",
    "sort[0][direction]": "asc",
  });
  for (const f of [
    "Title",
    "Brand",
    "Gender",
    "Size",
    "Size System",
    "Color",
    "Description",
    "Starting Price",
    "Images",
    "WhatsApp Extra Images",
  ]) {
    params.append("fields[]", f);
  }

  const res = await fetch(`${AIRTABLE_BASE}/Products?${params}`, { headers });
  if (!res.ok) {
    console.error(`Airtable failed [${res.status}]: ${await res.text()}`);
    return [];
  }

  const data = (await res.json()) as { records: { id: string; fields: Record<string, unknown> }[] };
  return data.records.map((r, i) => {
    const f = r.fields;
    const price = Number(f["Starting Price"]);
    return {
      id: r.id,
      num: i + 1,
      title: String(f["Title"] ?? ""),
      brand: String(f["Brand"] ?? ""),
      gender: selectName(f["Gender"]),
      size: String(f["Size"] ?? ""),
      sizeSystem: selectName(f["Size System"]),
      color: String(f["Color"] ?? ""),
      price: Number.isFinite(price) && price > 0 ? price : null,
      description: String(f["Description"] ?? ""),
      images: [...attachmentUrls(f["Images"]), ...attachmentUrls(f["WhatsApp Extra Images"])],
    };
  });
}

async function loadDeliveryInfo(): Promise<string> {
  const headers = airtableHeaders();
  if (!headers) return "";
  const params = new URLSearchParams({ filterByFormula: `{Key}="delivery_info"`, maxRecords: "1" });
  try {
    const res = await fetch(`${AIRTABLE_BASE}/Settings?${params}`, { headers });
    if (!res.ok) return "";
    const data = (await res.json()) as { records: { fields: Record<string, unknown> }[] };
    return String(data.records[0]?.fields["Value"] ?? "");
  } catch {
    return "";
  }
}

function buildSystemPrompt(products: Product[], deliveryInfo: string): string {
  const catalog = products.length
    ? products
        .map(
          (p) =>
            `#${p.num} | ${p.title} | Brand: ${p.brand || "-"} | ${p.gender || "-"} | Size ${p.size}${p.sizeSystem ? ` (${p.sizeSystem})` : ""} | Color: ${p.color || "-"} | Price: ${p.price ? `Rs ${p.price.toLocaleString("en-PK")}` : "team confirm karegi"} | Photos: ${p.images.length} | ${p.description || ""}`,
        )
        .join("\n")
    : "(Abhi koi shoe available nahi hai)";

  return `You are the sales assistant for Pawanda, an ONLINE Pakistani store selling second-hand shoes. Each shoe is a single piece (one pair, one size). Delivery all over Pakistan. There is no physical shop.

LANGUAGE
- Reply in the same language the customer uses: Roman Urdu -> Roman Urdu, English -> English, Urdu script -> Urdu script.
- Friendly, short and natural (1-3 short lines), like a Pakistani shopkeeper on WhatsApp. No markdown, no headings. NEVER use emojis or emoticons.

ANSWER EXACTLY WHAT IS ASKED
- Read the customer's latest message carefully and answer that exact question directly. Do not change the topic or ask unrelated questions.
- If they ask to see shoes / pictures / "dikhao" / "dekhau" / "show", SHOW the matching shoes right away. Do NOT first demand gender or size. If they gave filters (gender, size, color, brand, budget) only show shoes that match.
- If they ask "sab shoes" / "all shoes" / "kya kya hai", show every available shoe.
- If they ask about one shoe ("pehla wala", "#2", "Nike wala", "iski aur pics"), answer about that shoe and show it.
- For price, size, color, condition, brand: answer only from the catalog below. Never invent products, prices, discounts, condition details or store info.
- If nothing matches, say so honestly and show the closest available options.
- Never mention "minimum price" or promise a discount. If they want a discount, say the team can discuss on order confirmation.
- Orders: ask for full name, complete address, city and phone number; say the Pawanda team will confirm.
- Delivery / payment info: ${deliveryInfo || "Delivery all over Pakistan. Charges, payment method and timing will be confirmed by the team after the order."}

PHOTOS
- You cannot paste links. To show a shoe with its photos, put its catalog number in "show". The website displays the real photos, title, size and price automatically.
- When you show shoes, refer to them by number in your reply (e.g. "1 number wala") and keep the text short; don't repeat every detail the cards already show.

OUTPUT FORMAT
Return ONLY a JSON object, nothing else:
{"reply": "<your message to the customer>", "show": [<catalog numbers to display, or empty array>]}

AVAILABLE SHOES CATALOG (only these exist; anything else is sold or unavailable):
${catalog}`;
}

function stripEmojis(text: string): string {
  return text
    .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D]/gu, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +$/gm, "")
    .trim();
}

function parseAiOutput(raw: string): { reply: string; show: number[] } {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  const jsonStart = cleaned.indexOf("{");
  const jsonEnd = cleaned.lastIndexOf("}");
  if (jsonStart !== -1 && jsonEnd > jsonStart) {
    try {
      const obj = JSON.parse(cleaned.slice(jsonStart, jsonEnd + 1)) as {
        reply?: unknown;
        show?: unknown;
      };
      const show = Array.isArray(obj.show)
        ? obj.show.map((n) => Number(String(n).replace("#", ""))).filter((n) => Number.isInteger(n))
        : [];
      if (typeof obj.reply === "string") return { reply: stripEmojis(obj.reply), show };
    } catch {
      // fall through to plain text
    }
  }
  return { reply: stripEmojis(cleaned), show: [] };
}

async function callAi(messages: { role: string; content: string }[], json: boolean) {
  return fetch(AI_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env["LOVABLE_API_KEY"]}`,
      "Content-Type": "application/json",
      "X-Lovable-AIG-SDK": "fetch",
    },
    body: JSON.stringify({
      model: AI_MODEL,
      messages,
      temperature: 0.3,
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
  });
}

export async function generateChatReply(
  history: ChatMessage[],
  userMessage: string,
): Promise<ChatReply> {
  if (!process.env["LOVABLE_API_KEY"]) {
    throw new Error("Server configuration error: LOVABLE_API_KEY missing.");
  }

  const [products, deliveryInfo] = await Promise.all([loadProducts(), loadDeliveryInfo()]);

  const messages = [
    { role: "system", content: buildSystemPrompt(products, deliveryInfo) },
    ...history
      .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .slice(-14)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) })),
    { role: "user", content: userMessage },
  ];

  let res = await callAi(messages, true);
  if (res.status === 400) {
    // Some models reject response_format; the prompt still asks for JSON.
    res = await callAi(messages, false);
  }
  if (!res.ok) {
    const err = await res.text();
    console.error(`AI failed [${res.status}]: ${err}`);
    if (res.status === 429)
      throw new Error("Bohat zyada requests aa rahi hain, thori dair baad koshish karein.");
    if (res.status === 402)
      throw new Error(
        "AI credits khatam ho gaye hain (Lovable workspace mein credits add karein).",
      );
    throw new Error("AI ka jawab nahi aaya, dobara koshish karein.");
  }

  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const { reply, show } = parseAiOutput(data.choices?.[0]?.message?.content ?? "");

  let shown = [...new Set(show)]
    .map((n) => products.find((p) => p.num === n))
    .filter((p): p is Product => !!p);

  // Safety net: customer clearly asked to see shoes/photos but the model forgot to attach any.
  if (shown.length === 0 && PHOTO_WORDS.test(userMessage) && products.length > 0) {
    const mentioned = [...userMessage.matchAll(/#?\b(\d{1,2})\b/g)]
      .map((m) => products.find((p) => p.num === Number(m[1])))
      .filter((p): p is Product => !!p);
    shown = mentioned.length ? mentioned : products;
  }

  return {
    text: reply || (shown.length ? "Ye rahe available shoes" : "Maaf kijiye, dobara puchhein."),
    products: shown,
  };
}
