import { createFileRoute } from "@tanstack/react-router";

// ─────────────────────────────────────────────────────────
//  Pawanda AI Chat API
//  Uses the Lovable AI gateway + Airtable directly (NOT n8n).
//  Returns the reply text plus the products (with photos)
//  the assistant chose to show.
// ─────────────────────────────────────────────────────────

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      // GET: health / connection check (kept for Settings dialog)
      GET: async () => {
        const hasKey = !!process.env["LOVABLE_API_KEY"];
        return Response.json({
          ok: hasKey,
          status: hasKey ? 200 : 500,
          hint: hasKey
            ? "Pawanda AI Chat is ready! LOVABLE_API_KEY found."
            : "LOVABLE_API_KEY missing in environment variables.",
        });
      },

      // POST: main chat endpoint
      POST: async ({ request }) => {
        let body: {
          message?: string;
          history?: { role: "user" | "assistant"; content: string }[];
          sessionId?: string;
        };
        try {
          body = await request.json();
        } catch {
          return Response.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
        }

        if (!body.message || typeof body.message !== "string" || !body.message.trim()) {
          return Response.json({ ok: false, error: "Message cannot be empty." }, { status: 400 });
        }

        const userMessage = body.message.trim();
        const history = Array.isArray(body.history) ? body.history : [];

        try {
          const { generateChatReply } = await import("@/lib/pawanda-chat.server");
          const { text, products } = await generateChatReply(history, userMessage);

          return Response.json({
            ok: true,
            reply: text,
            products,
            sessionId: body.sessionId ?? `session-${Date.now()}`,
          });
        } catch (err) {
          console.error("Chat error:", err);
          return Response.json(
            {
              ok: false,
              error: err instanceof Error ? err.message : "AI reply generation failed.",
            },
            { status: 200 },
          );
        }
      },
    },
  },
});
