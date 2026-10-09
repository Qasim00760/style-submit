import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { gatewayHeaders, isAuthorizedBridgeRequest, WHATSAPP_GATEWAY_URL } from "@/lib/bridge-auth";

const MAX_BYTES = 25 * 1024 * 1024;

export const Route = createFileRoute("/api/whatsapp/media")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!isAuthorizedBridgeRequest(request, process.env["BRIDGE_SECRET"])) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
        const parsed = z
          .object({ media_id: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/) })
          .safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "Invalid media_id" }, { status: 400 });
        const headers = gatewayHeaders();
        if (!headers) return Response.json({ error: "WhatsApp not configured" }, { status: 500 });

        const metaRes = await fetch(`${WHATSAPP_GATEWAY_URL}/media/${parsed.data.media_id}`, { headers });
        if (!metaRes.ok) {
          const t = await metaRes.text();
          console.error(`Media lookup failed [${metaRes.status}]: ${t}`);
          return new Response(t, { status: metaRes.status, headers: { "Content-Type": "application/json" } });
        }
        const meta = (await metaRes.json()) as { url?: string; mime_type?: string; file_size?: number };
        if (!meta.url) return Response.json({ error: "No media URL returned" }, { status: 502 });
        if (meta.file_size && meta.file_size > MAX_BYTES) {
          return Response.json({ error: "Media too large" }, { status: 413 });
        }

        const fileRes = await fetch(`${WHATSAPP_GATEWAY_URL}/media_download`, {
          headers: { ...headers, "X-WhatsApp-Media-URL": meta.url },
        });
        if (!fileRes.ok || !fileRes.body) {
          const t = await fileRes.text();
          console.error(`Media download failed [${fileRes.status}]: ${t}`);
          return new Response(t, { status: fileRes.status || 502 });
        }

        const reader = fileRes.body.getReader();
        const chunks: Uint8Array[] = [];
        let total = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          total += value.byteLength;
          if (total > MAX_BYTES) {
            await reader.cancel();
            return Response.json({ error: "Media too large" }, { status: 413 });
          }
          chunks.push(value);
        }
        const out = new Uint8Array(total);
        let off = 0;
        for (const c of chunks) {
          out.set(c, off);
          off += c.byteLength;
        }
        const contentType = (meta.mime_type || fileRes.headers.get("content-type") || "application/octet-stream").split(";")[0]?.trim() || "application/octet-stream";
          .split(";")[0]
          .trim();
        return new Response(out, { status: 200, headers: { "Content-Type": contentType } });
      },
    },
  },
});
