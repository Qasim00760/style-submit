import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { gatewayHeaders, isAuthorizedBridgeRequest, WHATSAPP_GATEWAY_URL } from "@/lib/bridge-auth";

const schema = z.discriminatedUnion("type", [
  z.object({ to: z.string().regex(/^\d{6,20}$/), type: z.literal("text"), text: z.string().min(1).max(4096) }),
  z.object({
    to: z.string().regex(/^\d{6,20}$/),
    type: z.enum(["image", "video"]),
    link: z.string().url(),
    caption: z.string().max(1024).optional(),
  }),
  z.object({ to: z.string().regex(/^\d{6,20}$/), type: z.literal("audio"), link: z.string().url() }),
]);

export const Route = createFileRoute("/api/whatsapp/send")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!isAuthorizedBridgeRequest(request, process.env["BRIDGE_SECRET"])) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
        const parsed = schema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) {
          return Response.json({ error: "Invalid body", details: parsed.error.issues }, { status: 400 });
        }
        const headers = gatewayHeaders();
        if (!headers) return Response.json({ error: "WhatsApp not configured" }, { status: 500 });

        const b = parsed.data;
        const message: Record<string, unknown> = { messaging_product: "whatsapp", to: b.to, type: b.type };
        if (b.type === "text") message["text"] = { body: b.text };
        else if (b.type === "audio") message["audio"] = { link: b.link };
        else message[b.type] = b.caption ? { link: b.link, caption: b.caption } : { link: b.link };

        const res = await fetch(`${WHATSAPP_GATEWAY_URL}/messages`, {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify(message),
        });
        const text = await res.text();
        if (!res.ok) console.error(`WhatsApp send failed [${res.status}]: ${text}`);
        return new Response(text, {
          status: res.status,
          headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" },
        });
      },
    },
  },
});
