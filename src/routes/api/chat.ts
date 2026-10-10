import { createFileRoute } from "@tanstack/react-router";

const DEFAULT_WEBHOOK_URL = "https://n8n.srv1037863.hstgr.cloud/webhook/pawanda-whatsapp";

interface ChatRequestBody {
  message: string;
  sessionId?: string;
  webhookUrl?: string;
  authType?: "none" | "basic" | "header";
  username?: string;
  password?: string;
  headerName?: string;
  headerValue?: string;
}

function extractReplyFromN8n(data: unknown): string {
  if (typeof data === "string") {
    const trimmed = data.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        const extracted = extractReplyFromN8n(parsed);
        if (extracted && !extracted.startsWith("{") && extracted !== "Received response from Agent, but no text output was found.") {
          return extracted;
        }
      } catch {
        // Fall through to returning raw string
      }
    }
    return data;
  }

  if (Array.isArray(data) && data.length > 0) {
    return extractReplyFromN8n(data[0]);
  }

  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;

    // 1. Check Airtable records format: { records: [ { fields: { Text: "..." } } ] }
    if (Array.isArray(obj.records) && obj.records.length > 0) {
      const firstRecord = obj.records[0];
      if (firstRecord && typeof firstRecord === "object") {
        const recObj = firstRecord as Record<string, unknown>;
        if (recObj.fields && typeof recObj.fields === "object") {
          const fields = recObj.fields as Record<string, unknown>;
          const candidates = ["Text", "text", "Message", "message", "Reply", "reply", "Response", "response", "Content", "content", "Body", "body", "Output", "output"];
          for (const key of candidates) {
            if (typeof fields[key] === "string" && fields[key].trim()) {
              return fields[key].trim();
            }
          }
          for (const val of Object.values(fields)) {
            if (typeof val === "string" && val.trim()) {
              return val.trim();
            }
          }
        }
        const nested = extractReplyFromN8n(recObj);
        if (nested && !nested.startsWith("{") && nested !== "Received response from Agent, but no text output was found.") {
          return nested;
        }
      }
    }

    // 2. Check direct fields format: { fields: { Text: "..." } }
    if (obj.fields && typeof obj.fields === "object") {
      const fields = obj.fields as Record<string, unknown>;
      const candidates = ["Text", "text", "Message", "message", "Reply", "reply", "Response", "response", "Content", "content", "Body", "body", "Output", "output"];
      for (const key of candidates) {
        if (typeof fields[key] === "string" && fields[key].trim()) {
          return fields[key].trim();
        }
      }
      for (const val of Object.values(fields)) {
        if (typeof val === "string" && val.trim()) {
          return val.trim();
        }
      }
    }

    // 3. Common n8n response fields
    if (typeof obj.output === "string") return obj.output;
    if (typeof obj.response === "string") return obj.response;
    if (typeof obj.reply === "string") return obj.reply;
    if (typeof obj.text === "string") return obj.text;
    if (typeof obj.message === "string") {
      // If n8n returns standard immediate response
      if (obj.message.toLowerCase().includes("workflow got started") || obj.message.toLowerCase().includes("workflow started")) {
        return "Workflow received the message! (Note: n8n Webhook is set to immediate response. To receive direct AI replies in chat, set the Webhook node's 'Respond' setting to 'When Last Node Finishes').";
      }
      return obj.message;
    }
    if (typeof obj.answer === "string") return obj.answer;
    if (typeof obj.result === "string") return obj.result;

    // 4. Check nested structures (e.g. { data: { ... } })
    if (obj.data) {
      const nested = extractReplyFromN8n(obj.data);
      if (nested && !nested.startsWith("{")) return nested;
    }

    // Fallback: pretty json if it has properties
    try {
      return JSON.stringify(data, null, 2);
    } catch {
      return String(data);
    }
  }

  return "Received response from Agent, but no text output was found.";
}

function extractImagesFromAirtable(data: unknown): string[] {
  const images: string[] = [];
  if (!data) return images;

  const checkFields = (fields: Record<string, unknown>) => {
    const photoKeys = [
      "Photos",
      "photos",
      "Photo",
      "photo",
      "Image",
      "image",
      "Images",
      "images",
      "Attachments",
      "attachments",
      "Attachment",
      "attachment",
      "Media",
      "media",
      "Media URL",
      "media_url",
      "Image URL",
      "image_url",
      "Picture",
      "picture",
    ];
    for (const key of photoKeys) {
      const val = fields[key];
      if (Array.isArray(val)) {
        for (const item of val) {
          if (typeof item === "string" && (item.startsWith("http://") || item.startsWith("https://"))) {
            images.push(item);
          } else if (item && typeof item === "object") {
            const url = (item as Record<string, unknown>).url;
            if (typeof url === "string" && (url.startsWith("http://") || url.startsWith("https://"))) {
              images.push(url);
            }
          }
        }
      } else if (typeof val === "string" && (val.startsWith("http://") || val.startsWith("https://"))) {
        images.push(val);
      }
    }
  };

  if (typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.records) && obj.records.length > 0) {
      for (const rec of obj.records) {
        if (rec && typeof rec === "object" && (rec as Record<string, unknown>).fields) {
          checkFields((rec as Record<string, unknown>).fields as Record<string, unknown>);
        }
      }
    }
    if (obj.fields && typeof obj.fields === "object") {
      checkFields(obj.fields as Record<string, unknown>);
    }
  }

  return Array.from(new Set(images));
}

function extractImagesFromText(text: string): { cleanText: string; images: string[] } {
  const images: string[] = [];
  if (!text) return { cleanText: "", images: [] };

  const markdownImgRegex = /!\[.*?\]\((https?:\/\/[^\s\)]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = markdownImgRegex.exec(text)) !== null) {
    if (match[1]) images.push(match[1]);
  }
  const cleanText = text.replace(markdownImgRegex, "").trim();

  const directImgRegex = /(https?:\/\/[^\s]+?\.(?:jpg|jpeg|png|webp|gif|svg)(?:\?[^\s]*)?)/gi;
  while ((match = directImgRegex.exec(cleanText)) !== null) {
    if (match[1] && !images.includes(match[1])) images.push(match[1]);
  }

  return { cleanText, images };
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const webhookUrl = url.searchParams.get("webhookUrl")?.trim() || DEFAULT_WEBHOOK_URL;
        const testAuth = url.searchParams.get("authType") || "none";
        const username = url.searchParams.get("username") || "";
        const password = url.searchParams.get("password") || "";
        const headerName = url.searchParams.get("headerName") || "";
        const headerValue = url.searchParams.get("headerValue") || "";

        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (testAuth === "basic" && (username || password)) {
          headers["Authorization"] = "Basic " + Buffer.from(`${username}:${password}`).toString("base64");
        } else if (testAuth === "header" && headerName && headerValue) {
          headers[headerName] = headerValue;
        } else if (process.env["BRIDGE_SECRET"]) {
          headers["x-tools-key"] = process.env["BRIDGE_SECRET"];
        }

        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 8000);
          const res = await fetch(webhookUrl, {
            method: "POST",
            headers,
            body: JSON.stringify({ ping: true, test: "connection_check" }),
            signal: controller.signal,
          }).finally(() => clearTimeout(timer));

          const text = await res.text();
          let parsed: unknown = null;
          try {
            parsed = JSON.parse(text);
          } catch {
            parsed = text;
          }

          return Response.json({
            ok: res.ok,
            status: res.status,
            statusText: res.statusText,
            webhookUrl,
            responsePreview: typeof parsed === "string" ? parsed.slice(0, 300) : parsed,
            hint:
              res.status === 403
                ? "403 Forbidden: n8n Webhook node mein Authentication active hai. Agar bina password ke chalana ho, to n8n Webhook node mein Authentication ko 'None' set karein."
                : res.status === 404
                  ? "404 Not Found: Check karein ke n8n workflow Active hai aur webhook URL theek hai."
                  : res.ok
                    ? "Connection successful!"
                    : `Returned HTTP ${res.status}`,
          });
        } catch (err) {
          return Response.json(
            {
              ok: false,
              status: 502,
              error: err instanceof Error ? err.message : String(err),
              hint: "Could not reach n8n server. Please verify the URL and network connectivity.",
            },
            { status: 200 }
          );
        }
      },

      POST: async ({ request }) => {
        let body: ChatRequestBody;
        try {
          body = await request.json();
        } catch {
          return Response.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
        }

        if (!body.message || typeof body.message !== "string" || !body.message.trim()) {
          return Response.json({ ok: false, error: "Message cannot be empty." }, { status: 400 });
        }

        const userMessage = body.message.trim();
        const webhookUrl = body.webhookUrl?.trim() || process.env["N8N_CHAT_WEBHOOK_URL"] || DEFAULT_WEBHOOK_URL;
        const sessionId = body.sessionId || `session-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };

        if (body.authType === "basic" && (body.username || body.password)) {
          const authStr = `${body.username ?? ""}:${body.password ?? ""}`;
          headers["Authorization"] = "Basic " + Buffer.from(authStr).toString("base64");
        } else if (body.authType === "header" && body.headerName && body.headerValue) {
          headers[body.headerName] = body.headerValue;
        } else if (process.env["BRIDGE_SECRET"]) {
          headers["x-tools-key"] = process.env["BRIDGE_SECRET"];
        }

        // Multi-compatible payload: supports standard chat triggers AND Meta WhatsApp webhook format
        const n8nPayload = {
          message: userMessage,
          chatInput: userMessage,
          text: userMessage,
          sender: "lovable-web-chat",
          sessionId,
          timestamp: new Date().toISOString(),
          entry: [
            {
              changes: [
                {
                  value: {
                    messages: [
                      {
                        from: "lovable_chat_user",
                        id: `msg-${Date.now()}`,
                        timestamp: String(Math.floor(Date.now() / 1000)),
                        type: "text",
                        text: { body: userMessage },
                      },
                    ],
                  },
                },
              ],
            },
          ],
        };

        try {
          const controller = new AbortController();
          // Allow up to 30s for AI Agent to complete reasoning & generation
          const timer = setTimeout(() => controller.abort(), 30000);

          const res = await fetch(webhookUrl, {
            method: "POST",
            headers,
            body: JSON.stringify(n8nPayload),
            signal: controller.signal,
          }).finally(() => clearTimeout(timer));

          const rawText = await res.text();
          let parsedData: unknown = null;
          try {
            parsedData = JSON.parse(rawText);
          } catch {
            parsedData = rawText;
          }

          if (!res.ok) {
            let details = "";
            if (res.status === 403) {
              details =
                "n8n Webhook node mein Authentication (Basic/Header Auth) laga hua hai. Isay solve karne ke liye:\n1. n8n workflow kholen\n2. Webhook node par double click karein\n3. 'Authentication' ko 'None' set karein aur Save/Activate karein\nYa Chat Settings mein Basic Auth username/password enter karein.";
            } else if (res.status === 404) {
              details =
                "n8n Webhook nahi mila (404). Check karein ke n8n mein workflow Active hai ya Test URL use ho raha hai.";
            }

            return Response.json(
              {
                ok: false,
                statusCode: res.status,
                error: `n8n returned status ${res.status}: ${rawText.slice(0, 300) || res.statusText}`,
                details,
                raw: parsedData,
              },
              { status: 200 } // Return 200 to client so UI displays friendly troubleshooting details
            );
          }

          const replyText = extractReplyFromN8n(parsedData);
          const airtableImages = extractImagesFromAirtable(parsedData);
          const { cleanText, images: textImages } = extractImagesFromText(replyText);
          const allImages = Array.from(new Set([...airtableImages, ...textImages]));

          return Response.json({
            ok: true,
            reply: cleanText || replyText,
            images: allImages,
            sessionId,
            raw: parsedData,
          });
        } catch (err) {
          const isTimeout = err instanceof Error && err.name === "AbortError";
          return Response.json(
            {
              ok: false,
              statusCode: 504,
              error: isTimeout
                ? "Request timed out after 30 seconds. The n8n agent took too long to respond."
                : err instanceof Error
                  ? err.message
                  : "Failed to connect to n8n webhook.",
              details:
                "Make sure n8n server is running, the webhook node is active, and reachable from the internet.",
            },
            { status: 200 }
          );
        }
      },
    },
  },
});
