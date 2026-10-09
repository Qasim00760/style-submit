import { createFileRoute } from "@tanstack/react-router";
import { verifyWebhookRequest } from "@lovable.dev/webhooks-js";

export const Route = createFileRoute("/api/public/whatsapp/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["WHATSAPP_API_KEY"];
        if (!secret) {
          return new Response("WhatsApp not configured", { status: 500 });
        }

        let payload: unknown;
        try {
          const verified = await verifyWebhookRequest({
            req: request,
            secret,
            maxBodyBytes: 4 * 1024 * 1024,
            parser: (body) => JSON.parse(body),
          });
          payload = verified.payload;
        } catch {
          return new Response("Invalid signature", { status: 401 });
        }

        const deliveryId = request.headers.get("X-Lovable-Delivery");
        const event = request.headers.get("X-Lovable-Event");
        if (!deliveryId || !event) {
          return new Response("Missing delivery headers", { status: 400 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Durable inbox: store every verified delivery before processing.
        const { data: row, error: insertError } = await supabaseAdmin
          .from("whatsapp_webhook_events")
          .upsert(
            { delivery_id: deliveryId, event, payload: payload as never },
            { onConflict: "delivery_id", ignoreDuplicates: true },
          )
          .select("id, processed_at")
          .maybeSingle();

        if (insertError) {
          console.error("Webhook inbox write failed:", insertError.message);
          return new Response("Inbox write failed", { status: 500 });
        }

        // Duplicate delivery that already completed: acknowledge without reprocessing.
        if (row?.processed_at) {
          return new Response("OK", { status: 200 });
        }

        // Forward to n8n (Meta format). Bounded wait so we always ack within the gateway timeout.
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 3000);
          const res = await fetch("https://n8n.srv1037863.hstgr.cloud/webhook/pawanda-whatsapp", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-tools-key": process.env["BRIDGE_SECRET"] ?? "",
            },
            body: JSON.stringify(payload),
            signal: controller.signal,
          }).finally(() => clearTimeout(timer));
          if (!res.ok) console.error(`n8n forward failed [${res.status}]: ${(await res.text()).slice(0, 500)}`);
        } catch (err) {
          console.error("n8n forward error:", err instanceof Error ? err.message : String(err));
        }

        try {
          const { error: updateError } = await supabaseAdmin
            .from("whatsapp_webhook_events")
            .update({ processed_at: new Date().toISOString(), processing_error: null })
            .eq("delivery_id", deliveryId);
          if (updateError) throw new Error(updateError.message);
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          await supabaseAdmin
            .from("whatsapp_webhook_events")
            .update({ processing_error: message })
            .eq("delivery_id", deliveryId);
          return new Response("Processing failed", { status: 500 });
        }

        return new Response("OK", { status: 200 });
      },
    },
  },
});
