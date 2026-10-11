import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  Bot,
  User,
  Send,
  Sparkles,
  Trash2,
  Copy,
  Check,
  RotateCcw,
  ArrowLeft,
  AlertCircle,
  ShoppingBag,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Square,
  ChevronLeft,
  ChevronRight,
  Images,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export const Route = createFileRoute("/chat")({
  head: () => ({
    meta: [
      { title: "Pawanda Shoes | Chat With Us" },
      {
        name: "description",
        content: "Chat with Pawanda Shoes: see available shoes, photos and prices.",
      },
    ],
  }),
  component: ChatPage,
});

interface Product {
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

interface Message {
  id: string;
  sender: "user" | "agent";
  text: string;
  timestamp: string;
  status?: "sent" | "error";
  products?: Product[];
  viaVoice?: boolean;
}

const STORAGE_KEY = "pawanda_chat_messages_v2";

const SUGGESTIONS = [
  "Mujhe saare shoes ki pics dikhao",
  "Men's shoes size 42 dikhao",
  "Women's shoes kaunse hain?",
  "Sab se saste shoes kaunse hain?",
];

const VOICE_LANGS = [
  { code: "ur-PK", label: "اردو" },
  { code: "en-IN", label: "Roman Urdu" },
  { code: "en-US", label: "English" },
];

const WELCOME_TEXT =
  "Assalam-o-Alaikum! Pawanda Shoes mein khush aamdeed. Main aap ki madad ke liye hazir hoon.\n\nHum second-hand shoes bechte hain, delivery poore Pakistan mein. Aap type karein ya mic daba kar bol kar puchhein.";

// ── Browser speech helpers ───────────────────────────────

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult:
    | ((e: {
        resultIndex: number;
        results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
      }) => void)
    | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function getSpeechRecognition(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w["SpeechRecognition"] ?? w["webkitSpeechRecognition"] ?? null) as
    (new () => SpeechRecognitionLike) | null;
}

function speakText(text: string, onEnd?: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const clean = stripEmojis(text);
  if (!clean) return;
  const isUrduScript = /[؀-ۿ]/.test(clean);
  const voices = synth.getVoices();
  const prefs = isUrduScript ? ["ur", "hi"] : ["en-IN", "hi", "en"];
  const voice =
    prefs
      .map((p) => voices.find((v) => v.lang.toLowerCase().startsWith(p.toLowerCase())))
      .find(Boolean) ?? null;
  const u = new SpeechSynthesisUtterance(clean);
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? (isUrduScript ? "ur-PK" : "en-IN");
  u.rate = 1;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  synth.speak(u);
}

function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

// ── Utils ────────────────────────────────────────────────

function stripEmojis(text: string) {
  return text
    .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D]/gu, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +$/gm, "")
    .trim();
}

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function formatPrice(price: number | null) {
  return price ? `Rs ${price.toLocaleString("en-PK")}` : "Price on request";
}

function newMessage(
  sender: Message["sender"],
  text: string,
  extra: Partial<Message> = {},
): Message {
  return {
    id: `${sender}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sender,
    text,
    timestamp: new Date().toISOString(),
    status: "sent",
    ...extra,
  };
}

// ── Product card + gallery ───────────────────────────────

function ProductCard({
  product,
  onOpen,
}: {
  product: Product;
  onOpen: (p: Product, i: number) => void;
}) {
  const cover = product.images[0];
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-background shadow-xs">
      <button
        type="button"
        onClick={() => onOpen(product, 0)}
        className="group/img relative block w-full bg-muted/40"
        disabled={!cover}
      >
        {cover ? (
          <img
            src={cover}
            alt={product.title}
            className="h-48 w-full object-cover transition duration-300 group-hover/img:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="flex h-48 w-full items-center justify-center text-xs text-muted-foreground">
            Photo nahi hai
          </div>
        )}
        <span className="absolute left-2 top-2 rounded-md bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
          #{product.num}
        </span>
        {product.images.length > 1 && (
          <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white">
            <Images className="h-3 w-3" /> {product.images.length}
          </span>
        )}
      </button>
      {product.images.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto px-2 pt-2">
          {product.images.slice(1, 6).map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => onOpen(product, i + 1)}
              className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-border"
            >
              <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      <div className="space-y-1 p-3">
        <p className="text-sm font-semibold leading-tight text-foreground">{product.title}</p>
        <p className="text-xs text-muted-foreground">
          {[
            product.brand,
            product.gender,
            `Size ${product.size}${product.sizeSystem ? ` ${product.sizeSystem}` : ""}`,
            product.color,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <p className="text-sm font-bold text-primary">{formatPrice(product.price)}</p>
        {product.description && (
          <p className="text-xs leading-snug text-muted-foreground line-clamp-2">
            {product.description}
          </p>
        )}
      </div>
    </div>
  );
}

function Gallery({
  state,
  onClose,
}: {
  state: { product: Product; index: number } | null;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (state) setIndex(state.index);
  }, [state]);
  if (!state) return null;
  const { product } = state;
  const total = product.images.length;
  const go = (d: number) => setIndex((i) => (i + d + total) % total);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl p-3 sm:p-4">
        <DialogTitle className="pr-8 text-base">
          #{product.num} {product.title}
        </DialogTitle>
        <DialogDescription className="text-xs">
          {formatPrice(product.price)} · Size {product.size} · {product.color} · {index + 1}/{total}
        </DialogDescription>
        <div className="relative flex items-center justify-center rounded-lg bg-muted/40">
          <img
            src={product.images[index]}
            alt={product.title}
            className="max-h-[70vh] w-auto rounded-lg object-contain"
          />
          {total > 1 && (
            <>
              <button
                type="button"
                onClick={() => go(-1)}
                className="absolute left-2 rounded-full bg-black/60 p-2 text-white hover:bg-black/80"
                aria-label="Previous photo"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                className="absolute right-2 rounded-full bg-black/60 p-2 text-white hover:bg-black/80"
                aria-label="Next photo"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Page ─────────────────────────────────────────────────

export function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [gallery, setGallery] = useState<{ product: Product; index: number } | null>(null);

  // Voice state
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState("ur-PK");
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptRef = useRef("");

  const [sessionId] = useState(() => {
    if (typeof window === "undefined") return "session_init";
    try {
      const saved = localStorage.getItem("pawanda_chat_session_id");
      if (saved) return saved;
      const generated = `web-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      localStorage.setItem("pawanda_chat_session_id", generated);
      return generated;
    } catch {
      return `web-${Date.now()}`;
    }
  });

  const messagesRef = useRef<Message[]>([]);
  messagesRef.current = messages;
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const voiceSaved = localStorage.getItem("pawanda_voice_lang");
      const speakSaved = localStorage.getItem("pawanda_auto_speak");
      if (voiceSaved) setVoiceLang(voiceSaved);
      if (speakSaved) setAutoSpeak(speakSaved === "1");
      localStorage.removeItem("pawanda_chat_messages");
      setMessages(
        saved
          ? (JSON.parse(saved) as Message[]).map((m) => ({
              ...m,
              text: stripEmojis(m.text).replace(
                "Main Pawanda ka AI assistant hoon.",
                "Pawanda Shoes mein khush aamdeed. Main aap ki madad ke liye hazir hoon.",
              ),
            }))
          : [newMessage("agent", WELCOME_TEXT)],
      );
    } catch {
      setMessages([newMessage("agent", WELCOME_TEXT)]);
    }
    setVoiceSupported(!!getSpeechRecognition());
    // Some browsers load TTS voices asynchronously
    if ("speechSynthesis" in window) window.speechSynthesis.getVoices();
    return () => {
      recognitionRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (messages.length === 0) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-60)));
    } catch {
      // storage full or blocked: chat still works without it
    }
  }, [messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const speakMessage = (msg: Message) => {
    if (speakingId === msg.id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(msg.id);
    speakText(msg.text, () => setSpeakingId((cur) => (cur === msg.id ? null : cur)));
  };

  const sendMessage = async (textToSend?: string, viaVoice = false) => {
    const text = (textToSend ?? input).trim();
    if (!text || loading) return;

    stopSpeaking();
    setSpeakingId(null);
    const prior = messagesRef.current;
    setMessages([...prior, newMessage("user", text, { viaVoice })]);
    setInput("");
    setLoading(true);

    // Conversation context for the AI, including which shoes were shown
    const history = prior
      .filter((m) => m.status !== "error")
      .slice(-14)
      .map((m) => ({
        role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
        content: m.products?.length
          ? `${m.text}\n[Dikhaye gaye shoes: ${m.products.map((p) => `#${p.num} ${p.title}`).join(", ")}]`
          : m.text,
      }));

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history, sessionId }),
      });
      const data = await res.json();

      if (data.ok && data.reply) {
        const reply = newMessage("agent", stripEmojis(data.reply), {
          products:
            Array.isArray(data.products) && data.products.length ? data.products : undefined,
        });
        setMessages((prev) => [...prev, reply]);
        if (viaVoice && autoSpeak) {
          setSpeakingId(reply.id);
          speakText(reply.text, () => setSpeakingId((cur) => (cur === reply.id ? null : cur)));
        }
      } else {
        setMessages((prev) => [
          ...prev,
          newMessage("agent", data.error ?? "Jawab nahi aaya, dobara koshish karein.", {
            status: "error",
          }),
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        newMessage(
          "agent",
          "Network error: server tak request nahi pohnchi. Internet check karein.",
          { status: "error" },
        ),
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => textareaRef.current?.focus(), 100);
    }
  };

  const startListening = () => {
    const SR = getSpeechRecognition();
    if (!SR) {
      setVoiceError("Aap ke browser mein voice support nahi. Chrome ya Edge use karein.");
      return;
    }
    stopSpeaking();
    setSpeakingId(null);
    setVoiceError(null);
    transcriptRef.current = "";
    setInput("");

    const rec = new SR();
    rec.lang = voiceLang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      let finalText = "";
      let interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        const said = r?.[0]?.transcript ?? "";
        if (r?.isFinal) finalText += said;
        else interim += said;
      }
      transcriptRef.current = finalText || interim;
      setInput((finalText + interim).trim());
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setVoiceError("Mic ki permission nahi mili. Browser settings mein mic allow karein.");
      } else if (e.error === "no-speech") {
        setVoiceError("Kuch sunai nahi diya, dobara bolein.");
      } else if (e.error !== "aborted") {
        setVoiceError(`Voice error: ${e.error}`);
      }
    };
    rec.onend = () => {
      setListening(false);
      recognitionRef.current = null;
      const said = transcriptRef.current.trim();
      if (said) sendMessage(said, true);
    };
    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setVoiceError("Mic start nahi ho saka, dobara koshish karein.");
    }
  };

  const stopListening = () => recognitionRef.current?.stop();

  const changeVoiceLang = (code: string) => {
    setVoiceLang(code);
    try {
      localStorage.setItem("pawanda_voice_lang", code);
    } catch {
      // ignore
    }
  };

  const toggleAutoSpeak = () => {
    const next = !autoSpeak;
    setAutoSpeak(next);
    if (!next) {
      stopSpeaking();
      setSpeakingId(null);
    }
    try {
      localStorage.setItem("pawanda_auto_speak", next ? "1" : "0");
    } catch {
      // ignore
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const clearChat = () => {
    stopSpeaking();
    setSpeakingId(null);
    setMessages([newMessage("agent", "Chat clear ho gayi. Koi bhi naya sawal puchhein!")]);
  };

  const retryLastMessage = () => {
    const lastUser = [...messages].reverse().find((m) => m.sender === "user");
    if (lastUser) sendMessage(lastUser.text);
  };

  return (
    <main className="flex h-screen w-full flex-col overflow-hidden bg-background text-foreground antialiased">
      {/* Top Navbar */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-card/80 px-4 backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition hover:bg-accent hover:text-foreground"
            title="Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="relative flex h-10 w-10 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-primary">
            <ShoppingBag className="h-5 w-5" />
            <span className="absolute bottom-0 right-0 h-3 w-3 animate-pulse rounded-full border-2 border-card bg-emerald-500" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold leading-none text-foreground">
                Pawanda Shoes
              </h1>
              <Badge
                variant="outline"
                className="hidden border-emerald-500/40 text-[10px] text-emerald-600 dark:text-emerald-400 sm:inline-flex"
              >
                <Sparkles className="mr-1 h-3 w-3" />
                Live
              </Badge>
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Customer Support (Online)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleAutoSpeak}
            className="h-9 px-2.5 text-muted-foreground sm:px-3"
            title={
              autoSpeak
                ? "Voice replies ON (bol kar puchhne par jawab sunaya jayega)"
                : "Voice replies OFF"
            }
          >
            {autoSpeak ? (
              <Volume2 className="h-4 w-4 sm:mr-1.5" />
            ) : (
              <VolumeX className="h-4 w-4 sm:mr-1.5" />
            )}
            <span className="hidden sm:inline">{autoSpeak ? "Voice On" : "Voice Off"}</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={clearChat}
            className="h-9 px-2.5 text-muted-foreground hover:text-destructive sm:px-3"
            title="Clear conversation"
          >
            <Trash2 className="h-4 w-4 sm:mr-1.5" />
            <span className="hidden sm:inline">Clear</span>
          </Button>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 md:px-8">
        <div className="mx-auto max-w-3xl space-y-6">
          {messages.length <= 1 && (
            <div className="space-y-3 rounded-2xl border border-border bg-gradient-to-b from-card to-background p-6 text-center shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
                <ShoppingBag className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-semibold tracking-tight text-foreground">
                Pawanda Shoes — Online Store
              </h2>
              <p className="mx-auto max-w-md text-sm text-muted-foreground">
                Second-hand premium shoes, delivery poore Pakistan mein. Type karein ya mic se bol
                kar puchhein!
              </p>
              <div className="pt-3">
                <p className="mb-2 text-xs font-medium text-muted-foreground">
                  Kuch puchh sakte hain:
                </p>
                <div className="grid gap-2 text-left sm:grid-cols-2">
                  {SUGGESTIONS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => sendMessage(item)}
                      className="flex items-start gap-2 rounded-xl border border-border/80 bg-background/80 p-3 text-left text-xs text-foreground shadow-xs transition hover:border-primary/40 hover:bg-accent/60"
                    >
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                      <span>{item}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {messages.map((msg) => {
            const isUser = msg.sender === "user";
            const isError = msg.status === "error";
            const hasProducts = !!msg.products?.length;

            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"} animate-in fade-in-50 duration-200`}
              >
                {!isUser && (
                  <div className="mt-1 flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-primary">
                    <ShoppingBag className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`flex flex-col ${hasProducts ? "w-full max-w-[92%]" : "max-w-[85%] sm:max-w-[78%]"} ${isUser ? "items-end" : "items-start"}`}
                >
                  <div className="mb-1 flex items-center gap-2 px-1 text-[11px] text-muted-foreground">
                    <span className="font-medium text-foreground/80">
                      {isUser ? "Aap" : "Pawanda Shoes"}
                    </span>
                    <span>•</span>
                    <span>{formatTime(msg.timestamp)}</span>
                    {msg.viaVoice && <Mic className="h-3 w-3" />}
                  </div>

                  <div
                    className={`group relative rounded-2xl px-4 py-3 text-sm shadow-xs transition ${hasProducts ? "w-full" : ""} ${
                      isUser
                        ? "rounded-tr-xs bg-primary text-primary-foreground"
                        : isError
                          ? "rounded-tl-xs border border-destructive/30 bg-destructive/10 text-foreground"
                          : "rounded-tl-xs border border-border bg-card text-card-foreground"
                    }`}
                  >
                    {isError && (
                      <div className="mb-2 flex items-center gap-2 text-xs font-medium text-destructive">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>Error</span>
                      </div>
                    )}

                    <div
                      className="whitespace-pre-wrap break-words pr-6 leading-relaxed"
                      dir="auto"
                    >
                      {msg.text}
                    </div>

                    {isError && (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="mt-3 h-7 gap-1 text-xs"
                        onClick={retryLastMessage}
                      >
                        <RotateCcw className="h-3 w-3" />
                        Dobara bhejo
                      </Button>
                    )}

                    {hasProducts && (
                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {msg.products!.map((p) => (
                          <ProductCard
                            key={p.id}
                            product={p}
                            onOpen={(product, index) => setGallery({ product, index })}
                          />
                        ))}
                      </div>
                    )}

                    <div className="absolute right-2 top-2 flex flex-col gap-1 opacity-60 transition group-hover:opacity-100">
                      {!isUser && !isError && (
                        <button
                          type="button"
                          onClick={() => speakMessage(msg)}
                          className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                          title={speakingId === msg.id ? "Stop" : "Suniye"}
                        >
                          {speakingId === msg.id ? (
                            <Square className="h-3.5 w-3.5 text-primary" />
                          ) : (
                            <Volume2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => copyToClipboard(msg.text, msg.id)}
                        className={`rounded p-1 ${
                          isUser
                            ? "text-primary-foreground hover:bg-primary-foreground/20"
                            : "text-muted-foreground hover:bg-accent hover:text-foreground"
                        }`}
                        title="Copy text"
                      >
                        {copiedId === msg.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {isUser && (
                  <div className="mt-1 flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-full border border-border bg-secondary text-secondary-foreground">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            );
          })}

          {loading && (
            <div className="flex justify-start gap-3 animate-in fade-in-50 duration-200">
              <div className="mt-1 flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-primary">
                <Bot className="h-4 w-4" />
              </div>
              <div className="rounded-2xl rounded-tl-xs border border-border bg-card px-4 py-3 shadow-xs">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Jawab aa raha hai
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" />
                  </div>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input */}
      <footer className="border-t border-border bg-card/70 px-4 py-3 backdrop-blur-md sm:px-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="mx-auto max-w-3xl"
        >
          {(listening || voiceError) && (
            <div
              className={`mb-2 flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${
                listening ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"
              }`}
            >
              {listening ? (
                <>
                  <span className="h-2 w-2 animate-ping rounded-full bg-red-500" />
                  Sun raha hoon… bolein, phir ruk jayein (ya ■ dabayein)
                </>
              ) : (
                <>
                  <AlertCircle className="h-3.5 w-3.5" />
                  {voiceError}
                </>
              )}
            </div>
          )}

          <div className="relative flex items-end gap-2 rounded-2xl border border-input bg-background p-2 shadow-xs transition focus-within:border-transparent focus-within:ring-2 focus-within:ring-ring">
            <Textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={listening ? "Sun raha hoon…" : "Sawal likhein ya mic dabayein…"}
              dir="auto"
              className="max-h-36 min-h-[44px] resize-none border-0 bg-transparent px-3 py-2 text-sm shadow-none placeholder:text-muted-foreground focus-visible:ring-0"
            />

            <Button
              type="button"
              size="icon"
              variant={listening ? "destructive" : "outline"}
              onClick={listening ? stopListening : startListening}
              disabled={loading}
              className={`h-10 w-10 shrink-0 rounded-xl ${listening ? "animate-pulse" : ""}`}
              title={
                voiceSupported
                  ? listening
                    ? "Stop"
                    : "Bol kar puchhein"
                  : "Voice is browser mein support nahi"
              }
            >
              {listening ? (
                <Square className="h-4 w-4" />
              ) : voiceSupported ? (
                <Mic className="h-4 w-4" />
              ) : (
                <MicOff className="h-4 w-4" />
              )}
            </Button>

            <Button
              type="submit"
              disabled={loading || !input.trim() || listening}
              size="icon"
              className="h-10 w-10 shrink-0 rounded-xl bg-primary text-primary-foreground shadow-xs transition hover:bg-primary/90 disabled:opacity-40"
              title="Send Message"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-1">
              <Mic className="h-3 w-3" />
              <span>Voice:</span>
              {VOICE_LANGS.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => changeVoiceLang(l.code)}
                  className={`rounded-md px-1.5 py-0.5 transition ${
                    voiceLang === l.code ? "bg-primary text-primary-foreground" : "hover:bg-accent"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <span>Delivery poore Pakistan mein</span>
          </div>
        </form>
      </footer>

      <Gallery state={gallery} onClose={() => setGallery(null)} />
    </main>
  );
}
