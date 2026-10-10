import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { getMessages, listChats, sendManual, setPaused } from "@/lib/inbox.functions";

export const Route = createFileRoute("/inbox")({
  head: () => ({
    meta: [
      { title: "Inbox — Pawanda WhatsApp" },
      { name: "description", content: "Pawanda WhatsApp sales bot inbox." },
      { property: "og:title", content: "Inbox — Pawanda WhatsApp" },
      { property: "og:description", content: "Pawanda WhatsApp sales bot inbox." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Inbox,
});

type Chat = { phone: string; name: string | null; ai_paused: boolean; last_message: string | null; last_at: string };
type Msg = { id: string; direction: string; body: string; created_at: string };
const t = (s: string) => new Date(s).toLocaleString([], { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" });

function Inbox() {
  const [key, setKey] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [chats, setChats] = useState<Chat[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => setKey(localStorage.getItem("inboxKey")), []);

  const refresh = useCallback(async () => {
    if (!key) return;
    try {
      setChats(await listChats({ data: { key } }));
      if (active) setMsgs(await getMessages({ data: { key, phone: active } }));
      setErr("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      if (String(e).includes("Wrong password")) { localStorage.removeItem("inboxKey"); setKey(null); }
    }
  }, [key, active]);

  useEffect(() => { refresh(); const i = setInterval(refresh, 4000); return () => clearInterval(i); }, [refresh]);
  useEffect(() => endRef.current?.scrollIntoView(), [msgs.length]);

  if (!key)
    return (
      <form className="mx-auto mt-24 flex max-w-sm flex-col gap-3 p-4"
        onSubmit={(e) => { e.preventDefault(); localStorage.setItem("inboxKey", input); setKey(input); }}>
        <h1 className="text-xl font-semibold">Inbox password</h1>
        <input type="password" className="rounded-md border border-input bg-background px-3 py-2" value={input} onChange={(e) => setInput(e.target.value)} />
        <button className="rounded-md bg-primary px-3 py-2 text-primary-foreground">Open</button>
        {err && <p className="text-sm text-destructive">{err}</p>}
      </form>
    );

  const chat = chats.find((c) => c.phone === active);
  return (
    <div className="flex h-screen bg-background text-foreground">
      <aside className={`${active ? "hidden md:block" : "block"} w-full overflow-y-auto border-r border-border md:w-80`}>
        <h1 className="border-b border-border p-4 font-semibold">Chats</h1>
        {chats.map((c) => (
          <button key={c.phone} onClick={() => setActive(c.phone)}
            className={`block w-full border-b border-border p-3 text-left hover:bg-muted ${c.phone === active ? "bg-muted" : ""}`}>
            <div className="flex justify-between text-sm font-medium"><span>+{c.phone}{c.name ? ` · ${c.name}` : ""}</span><span className="text-xs text-muted-foreground">{t(c.last_at)}</span></div>
            <div className="truncate text-sm text-muted-foreground">{c.last_message}</div>
          </button>
        ))}
        {chats.length === 0 && <p className="p-4 text-sm text-muted-foreground">No chats yet.</p>}
      </aside>
      <main className={`${active ? "flex" : "hidden md:flex"} flex-1 flex-col`}>
        {chat ? (
          <>
            <header className="flex items-center justify-between gap-2 border-b border-border p-3">
              <button className="md:hidden" onClick={() => setActive(null)}>←</button>
              <span className="font-medium">+{chat.phone}</span>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={chat.ai_paused}
                  onChange={async (e) => { await setPaused({ data: { key, phone: chat.phone, paused: e.target.checked } }); refresh(); }} />
                Pause AI
              </label>
            </header>
            <div className="flex-1 space-y-2 overflow-y-auto bg-muted/40 p-4">
              {msgs.map((m) => (
                <div key={m.id} className={`max-w-[75%] rounded-lg px-3 py-2 text-sm shadow-sm ${m.direction === "out" ? "ml-auto bg-primary text-primary-foreground" : "bg-card text-card-foreground"}`}>
                  <div className="whitespace-pre-wrap">{m.body}</div>
                  <div className="mt-1 text-right text-[10px] opacity-70">{t(m.created_at)}</div>
                </div>
              ))}
              <div ref={endRef} />
            </div>
            <form className="flex gap-2 border-t border-border p-3"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!text.trim()) return;
                try { await sendManual({ data: { key, phone: chat.phone, text: text.trim() } }); setText(""); refresh(); }
                catch (er) { setErr(er instanceof Error ? er.message : String(er)); }
              }}>
              <input className="flex-1 rounded-md border border-input bg-background px-3 py-2" placeholder="Type a reply…" value={text} onChange={(e) => setText(e.target.value)} />
              <button className="rounded-md bg-primary px-4 text-primary-foreground">Send</button>
            </form>
            {err && <p className="px-3 pb-2 text-sm text-destructive">{err}</p>}
          </>
        ) : (
          <div className="m-auto text-muted-foreground">Select a chat</div>
        )}
      </main>
    </div>
  );
}
