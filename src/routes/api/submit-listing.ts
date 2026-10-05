import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/submit-listing")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = process.env["N8N_WEBHOOK_URL"];
        const secret = process.env["N8N_WEBHOOK_SECRET"];
        if (!url) {
          return Response.json({ ok: false, error: "Webhook URL is not configured." }, { status: 500 });
        }
        let incoming: FormData;
        try {
          incoming = await request.formData();
        } catch {
          return Response.json({ ok: false, error: "Invalid form data." }, { status: 400 });
        }
        const outgoing = new FormData();
        for (const [key, value] of incoming.entries()) {
          if (typeof value === "string") outgoing.append(key, value);
          else outgoing.append(key, value, (value as File).name);
        }
        const headers: Record<string, string> = {};
        if (secret) headers["X-Webhook-Secret"] = secret;
        try {
          const res = await fetch(url, { method: "POST", body: outgoing, headers });
          const text = await res.text();
          if (!res.ok) {
            return Response.json(
              { ok: false, error: `Upstream error ${res.status}: ${text.slice(0, 500) || res.statusText}` },
              { status: res.status },
            );
          }
          return Response.json({ ok: true, message: text.slice(0, 500) });
        } catch (e) {
          console.error("n8n forward failed", e);
          return Response.json({ ok: false, error: "Could not reach the listing workflow." }, { status: 502 });
        }
      },
    },
  },
});
