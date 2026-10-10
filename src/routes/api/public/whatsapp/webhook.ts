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

        // AI sales bot: text messages only; statuses and other types are ignored.
        if (event === "whatsapp.message") {
          try {
            const { saveMessage, autoReply } = await import("@/lib/wa-bot.server");
            type V = {
              contacts?: { wa_id: string; profile?: { name?: string } }[];
              messages?: { id: string; from: string; type: string; text?: { body: string } }[];
            };
            const value = (payload as { entry?: { changes?: { value?: V }[] }[] }).entry?.[0]?.changes?.[0]?.value;
            for (const m of value?.messages ?? []) {
              if (m.type !== "text" || !m.text?.body) continue;
              const name = value?.contacts?.find((c) => c.wa_id === m.from)?.profile?.name;
              const saved = await saveMessage(m.from, "in", m.text.body, m.id, name);
              if (saved.duplicate) continue;
              await autoReply(m.from);
            }
          } catch (err) {
            console.error("Bot error:", err instanceof Error ? err.message : String(err));
          }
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
