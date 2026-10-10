import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  Bot,
  User,
  Send,
  Sparkles,
  Settings2,
  Trash2,
  Copy,
  Check,
  RotateCcw,
  ArrowLeft,
  AlertCircle,
  Wifi,
  ExternalLink,
  MessageSquare,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/chat")({
  head: () => ({
    meta: [
      { title: "Lovable AI Agent Chat | Pawanda Automation" },
      {
        name: "description",
        content: "Interactive Chat connected with n8n Automation AI Agent.",
      },
    ],
  }),
  component: ChatPage,
});

const DEFAULT_WEBHOOK = "https://n8n.srv1037863.hstgr.cloud/webhook/pawanda-whatsapp";

interface Message {
  id: string;
  sender: "user" | "agent" | "system";
  text: string;
  timestamp: string;
  status?: "sent" | "error" | "pending";
  errorDetails?: string;
  images?: string[];
  raw?: unknown;
}

interface ChatSettings {
  webhookUrl: string;
  authType: "none" | "basic" | "header";
  username: string;
  password: string;
  headerName: string;
  headerValue: string;
}

const DEFAULT_SETTINGS: ChatSettings = {
  webhookUrl: DEFAULT_WEBHOOK,
  authType: "none",
  username: "",
  password: "",
  headerName: "x-tools-key",
  headerValue: "",
};

const SUGGESTIONS = [
  "👋 Assalam-o-Alaikum! Aap koun hain aur kya madad kar sakte hain?",
  "🛍️ Shopify listing upload karny ka tarika bata dein.",
  "📦 Product price aur description kaise optimize karein?",
  "⚙️ Test Agent connection: check if webhook responds.",
];

function formatTime(iso: string) {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function cleanDisplayMessage(text: string): string {
  if (!text) return "";
  const trimmed = text.trim();
  if (trimmed.startsWith("{") && (trimmed.includes('"records"') || trimmed.includes('"fields"'))) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed?.records) && parsed.records.length > 0) {
        const fields = parsed.records[0]?.fields;
        if (fields && typeof fields === "object") {
          const keys = ["Text", "text", "Message", "message", "Reply", "reply", "Response", "response", "Content", "content", "Body", "body"];
          for (const k of keys) {
            if (typeof fields[k] === "string" && fields[k].trim()) return fields[k].trim();
          }
          for (const v of Object.values(fields)) {
            if (typeof v === "string" && v.trim()) return v.trim();
          }
        }
      }
      if (parsed?.fields && typeof parsed.fields === "object") {
        const fields = parsed.fields;
        const keys = ["Text", "text", "Message", "message", "Reply", "reply", "Response", "response", "Content", "content", "Body", "body"];
        for (const k of keys) {
          if (typeof fields[k] === "string" && fields[k].trim()) return fields[k].trim();
        }
        for (const v of Object.values(fields)) {
          if (typeof v === "string" && v.trim()) return v.trim();
        }
      }
    } catch {
      // not JSON or parse error, keep raw text
    }
  }
  return text;
}

export function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<ChatSettings>(DEFAULT_SETTINGS);
  const [sessionId] = useState(() => {
    if (typeof window === "undefined") return "session_init";
    const saved = localStorage.getItem("lovable_chat_session_id");
    if (saved) return saved;
    const generated = `92300${Math.floor(1000000 + Math.random() * 9000000)}`;
    localStorage.setItem("lovable_chat_session_id", generated);
    return generated;
  });
  const [testResult, setTestResult] = useState<{
    testing: boolean;
    ok?: boolean;
    status?: number;
    hint?: string;
  } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Load chat history and settings from localStorage
  useEffect(() => {
    try {
      const savedSettings = localStorage.getItem("lovable_chat_settings");
      if (savedSettings) {
        setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(savedSettings) });
      }
      const savedMessages = localStorage.getItem("lovable_chat_messages");
      if (savedMessages) {
        const parsedMsgs: Message[] = JSON.parse(savedMessages);
        // Automatically sanitize any Airtable JSON in existing saved messages
        const cleaned = parsedMsgs.map((m) => ({
          ...m,
          text: cleanDisplayMessage(m.text),
        }));
        setMessages(cleaned);
      } else {
        // Initial welcome message
        setMessages([
          {
            id: "welcome-1",
            sender: "agent",
            text: "Hello! Main aapka Pawanda n8n Automation AI Assistant hoon.\n\nAap mujh se Shopify listings, product details ya kisi bhi sawal par baat kar sakte hain. Koi bhi message bhej kar chat shuru karein!",
            timestamp: new Date().toISOString(),
            status: "sent",
          },
        ]);
      }
    } catch (e) {
      console.error("Storage load error", e);
    }
  }, []);

  // Save messages to localStorage
  useEffect(() => {
    if (messages.length > 0) {
      try {
        localStorage.setItem("lovable_chat_messages", JSON.stringify(messages));
      } catch (e) {
        console.error("Storage save error", e);
      }
    }
  }, [messages]);

  // Scroll to bottom when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const saveSettings = (newSettings: ChatSettings) => {
    setSettings(newSettings);
    try {
      localStorage.setItem("lovable_chat_settings", JSON.stringify(newSettings));
    } catch (e) {
      console.error("Settings save error", e);
    }
  };

  const handleTestConnection = async () => {
    setTestResult({ testing: true });
    try {
      const params = new URLSearchParams({
        webhookUrl: settings.webhookUrl,
        authType: settings.authType,
        username: settings.username,
        password: settings.password,
        headerName: settings.headerName,
        headerValue: settings.headerValue,
      });

      const res = await fetch(`/api/chat?${params.toString()}`);
      const data = await res.json();
      setTestResult({
        testing: false,
        ok: data.ok,
        status: data.status,
        hint: data.hint || (data.ok ? "Connected successfully!" : data.error),
      });
    } catch (e) {
      setTestResult({
        testing: false,
        ok: false,
        status: 502,
        hint: e instanceof Error ? e.message : "Connection failed",
      });
    }
  };

  const sendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? input).trim();
    if (!text || loading) return;

    const userMsgId = `user-${Date.now()}`;
    const userMessage: Message = {
      id: userMsgId,
      sender: "user",
      text,
      timestamp: new Date().toISOString(),
      status: "sent",
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          sessionId,
          webhookUrl: settings.webhookUrl,
          authType: settings.authType,
          username: settings.username,
          password: settings.password,
          headerName: settings.headerName,
          headerValue: settings.headerValue,
        }),
      });

      const data = await res.json();

      if (data.ok && data.reply) {
        const agentMessage: Message = {
          id: `agent-${Date.now()}`,
          sender: "agent",
          text: data.reply,
          images: data.images && data.images.length > 0 ? data.images : undefined,
          timestamp: new Date().toISOString(),
          status: "sent",
        };
        setMessages((prev) => [...prev, agentMessage]);
      } else {
        const errorMsg: Message = {
          id: `agent-${Date.now()}`,
          sender: "agent",
          text:
            data.error ||
            "Agent se jawab receive nahi ho saka. Connection aur n8n settings check karein.",
          timestamp: new Date().toISOString(),
          status: "error",
          errorDetails: data.details,
          raw: data.raw,
        };
        setMessages((prev) => [...prev, errorMsg]);
      }
    } catch (err) {
      const errorMsg: Message = {
        id: `agent-${Date.now()}`,
        sender: "agent",
        text: "Network error: Agent tak request nahi pohnch saki.",
        timestamp: new Date().toISOString(),
        status: "error",
        errorDetails: err instanceof Error ? err.message : String(err),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
      setTimeout(() => textareaRef.current?.focus(), 100);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const clearChat = () => {
    const welcome: Message = {
      id: `welcome-${Date.now()}`,
      sender: "agent",
      text: "Chat clear kar di gayi hai. Aap naya message bhej kar baat shuru kar sakte hain!",
      timestamp: new Date().toISOString(),
      status: "sent",
    };
    setMessages([welcome]);
    localStorage.removeItem("lovable_chat_messages");
  };

  const retryLastMessage = () => {
    const lastUserMessage = [...messages].reverse().find((m) => m.sender === "user");
    if (lastUserMessage) {
      sendMessage(lastUserMessage.text);
    }
  };

  return (
    <main className="flex h-screen w-full flex-col bg-background text-foreground antialiased overflow-hidden">
      {/* Top Navbar */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-card/80 px-4 sm:px-6 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition hover:bg-accent hover:text-foreground"
            title="Back to Shopify Upload"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary border border-primary/20">
            <Bot className="h-5 w-5" />
            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-card bg-emerald-500 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold leading-none text-foreground">
                Lovable AI Agent Chat
              </h1>
              <Badge variant="outline" className="hidden text-[10px] sm:inline-flex border-primary/30 text-primary">
                <Sparkles className="mr-1 h-3 w-3 text-primary" />
                n8n Connected
              </Badge>
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Pawanda Automation Agent (Online)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSettingsOpen(true)}
            className="h-9 px-2.5 sm:px-3 text-muted-foreground hover:text-foreground"
            title="n8n Connection Settings"
          >
            <Settings2 className="h-4 w-4 sm:mr-1.5" />
            <span className="hidden sm:inline">Settings</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={clearChat}
            className="h-9 px-2.5 sm:px-3 text-muted-foreground hover:text-destructive"
            title="Clear conversation"
          >
            <Trash2 className="h-4 w-4 sm:mr-1.5" />
            <span className="hidden sm:inline">Clear</span>
          </Button>

          <Link
            to="/"
            className="hidden md:inline-flex items-center text-xs text-muted-foreground hover:text-foreground transition ml-2 border-l border-border pl-4"
          >
            Shopify Listing Upload &rarr;
          </Link>
        </div>
      </header>

      {/* Main Chat Messages Container */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 md:px-8">
        <div className="mx-auto max-w-3xl space-y-6">
          {/* Welcome Banner if few messages */}
          {messages.length <= 1 && (
            <div className="rounded-2xl border border-border bg-gradient-to-b from-card to-background p-6 shadow-sm text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/20">
                <MessageSquare className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-semibold tracking-tight text-foreground">
                Lovable & n8n Agent Live Chat
              </h2>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Yahan aap live message bhej sakte hain jo seedha aapke n8n agent{" "}
                <code className="text-xs rounded bg-muted px-1.5 py-0.5 text-foreground font-mono">
                  pawanda-whatsapp
                </code>{" "}
                ko deliver hoga aur agent ka jawab yahan display hoga.
              </p>

              {/* Quick suggestions */}
              <div className="pt-3">
                <p className="text-xs font-medium text-muted-foreground mb-2">Try asking:</p>
                <div className="grid gap-2 sm:grid-cols-2 text-left">
                  {SUGGESTIONS.map((item, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => sendMessage(item)}
                      className="rounded-xl border border-border/80 bg-background/80 hover:bg-accent/60 p-3 text-xs text-foreground transition text-left shadow-xs hover:border-primary/40 flex items-start gap-2"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Messages list */}
          {messages.map((msg) => {
            const isUser = msg.sender === "user";
            const isError = msg.status === "error";

            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"} animate-in fade-in-50 duration-200`}
              >
                {/* Agent Avatar */}
                {!isUser && (
                  <div className="flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-full bg-primary/10 text-primary border border-primary/20 mt-1">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div className={`flex flex-col max-w-[85%] sm:max-w-[78%] ${isUser ? "items-end" : "items-start"}`}>
                  <div className="flex items-center gap-2 mb-1 px-1 text-[11px] text-muted-foreground">
                    <span className="font-medium text-foreground/80">{isUser ? "You" : "Pawanda AI Agent"}</span>
                    <span>•</span>
                    <span>{formatTime(msg.timestamp)}</span>
                  </div>

                  <div
                    className={`group relative rounded-2xl px-4 py-3 text-sm shadow-xs transition ${
                      isUser
                        ? "bg-primary text-primary-foreground rounded-tr-xs"
                        : isError
                          ? "bg-destructive/10 border border-destructive/30 text-foreground rounded-tl-xs"
                          : "bg-card border border-border text-card-foreground rounded-tl-xs shadow-xs"
                    }`}
                  >
                    {isError && (
                      <div className="flex items-center gap-2 mb-2 text-destructive font-medium text-xs">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>Agent Response Error</span>
                      </div>
                    )}

                    <div className="whitespace-pre-wrap leading-relaxed break-words font-sans">
                      {cleanDisplayMessage(msg.text)}
                    </div>

                    {/* Troubleshooting advice for errors */}
                    {msg.errorDetails && (
                      <div className="mt-3 pt-3 border-t border-destructive/20 text-xs text-muted-foreground space-y-2">
                        <div className="flex items-start gap-1.5 font-medium text-foreground">
                          <Info className="h-3.5 w-3.5 mt-0.5 text-primary shrink-0" />
                          <span>Hal karne ka tarika (Fix):</span>
                        </div>
                        <p className="whitespace-pre-wrap bg-background/80 rounded-md p-2 text-foreground/90 font-mono text-[11px]">
                          {msg.errorDetails}
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs gap-1"
                            onClick={() => setSettingsOpen(true)}
                          >
                            <Settings2 className="h-3 w-3" />
                            Open Settings
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            className="h-7 text-xs gap-1"
                            onClick={retryLastMessage}
                          >
                            <RotateCcw className="h-3 w-3" />
                            Retry Message
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Attached / Extracted Shoe Photos */}
                    {msg.images && msg.images.length > 0 && (
                      <div className="mt-3 grid gap-2 grid-cols-1 sm:grid-cols-2">
                        {msg.images.map((imgUrl, idx) => (
                          <a
                            key={idx}
                            href={imgUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group/img relative block overflow-hidden rounded-xl border border-border/80 bg-muted/40 shadow-xs transition hover:opacity-95"
                          >
                            <img
                              src={imgUrl}
                              alt={`Shoe option ${idx + 1}`}
                              className="h-44 w-full object-cover transition duration-300 group-hover/img:scale-105"
                              loading="lazy"
                            />
                            <span className="absolute bottom-2 right-2 rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                              Open Photo ↗
                            </span>
                          </a>
                        ))}
                      </div>
                    )}

                    {/* Copy message button */}
                    <button
                      type="button"
                      onClick={() => copyToClipboard(cleanDisplayMessage(msg.text), msg.id)}
                      className={`absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100 transition rounded p-1 text-xs ${
                        isUser
                          ? "hover:bg-primary-foreground/20 text-primary-foreground"
                          : "hover:bg-accent text-muted-foreground hover:text-foreground"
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

                {/* User Avatar */}
                {isUser && (
                  <div className="flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-full bg-secondary text-secondary-foreground border border-border mt-1">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            );
          })}

          {/* Typing Indicator */}
          {loading && (
            <div className="flex gap-3 justify-start animate-in fade-in-50 duration-200">
              <div className="flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-full bg-primary/10 text-primary border border-primary/20 mt-1">
                <Bot className="h-4 w-4" />
              </div>
              <div className="rounded-2xl rounded-tl-xs border border-border bg-card px-4 py-3 shadow-xs">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground font-medium">Agent is thinking</span>
                  <div className="flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce" />
                  </div>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Chat Input Footer */}
      <footer className="border-t border-border bg-card/70 px-4 py-3 sm:px-6 backdrop-blur-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="mx-auto max-w-3xl"
        >
          <div className="relative flex items-end gap-2 rounded-2xl border border-input bg-background p-2 shadow-xs focus-within:ring-2 focus-within:ring-ring focus-within:border-transparent transition">
            <Textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type your message to Pawanda AI Agent… (Press Enter to send)"
              className="min-h-[44px] max-h-36 resize-none border-0 bg-transparent px-3 py-2 text-sm shadow-none focus-visible:ring-0 placeholder:text-muted-foreground"
            />

            <Button
              type="submit"
              disabled={loading || !input.trim()}
              size="icon"
              className="h-10 w-10 shrink-0 rounded-xl bg-primary text-primary-foreground shadow-xs transition hover:bg-primary/90 disabled:opacity-40"
              title="Send Message"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>

          <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1">
                <Wifi className="h-3 w-3 text-emerald-500" />
                Webhook: <span className="font-mono truncate max-w-[200px] sm:max-w-[340px]">{settings.webhookUrl}</span>
              </span>
            </div>
            <span className="hidden sm:inline">Shift + Enter for new line</span>
          </div>
        </form>
      </footer>

      {/* Settings Dialog */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-md sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <Settings2 className="h-5 w-5 text-primary" />
              n8n Agent Connection Settings
            </DialogTitle>
            <DialogDescription>
              Configure webhook URL and credentials to connect Lovable chat with your n8n workflow.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-sm">
            {/* Webhook URL */}
            <div className="space-y-1.5">
              <Label htmlFor="webhook-url">n8n Webhook URL</Label>
              <Input
                id="webhook-url"
                value={settings.webhookUrl}
                onChange={(e) => setSettings({ ...settings, webhookUrl: e.target.value })}
                placeholder="https://n8n.../webhook/..."
                className="font-mono text-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                Default: <code className="bg-muted px-1 rounded">{DEFAULT_WEBHOOK}</code>
              </p>
            </div>

            {/* Authentication Type */}
            <div className="space-y-1.5">
              <Label htmlFor="auth-type">Authentication in n8n Webhook</Label>
              <select
                id="auth-type"
                value={settings.authType}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    authType: e.target.value as "none" | "basic" | "header",
                  })
                }
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="none">None (Recommended if n8n has Auth: None)</option>
                <option value="basic">Basic Auth (Username / Password)</option>
                <option value="header">Header Auth (e.g. x-tools-key)</option>
              </select>
            </div>

            {/* Conditional Auth Inputs */}
            {settings.authType === "basic" && (
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3">
                <div className="space-y-1">
                  <Label htmlFor="auth-username" className="text-xs">Username</Label>
                  <Input
                    id="auth-username"
                    value={settings.username}
                    onChange={(e) => setSettings({ ...settings, username: e.target.value })}
                    placeholder="Username"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="auth-password" className="text-xs">Password</Label>
                  <Input
                    id="auth-password"
                    type="password"
                    value={settings.password}
                    onChange={(e) => setSettings({ ...settings, password: e.target.value })}
                    placeholder="Password"
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            )}

            {settings.authType === "header" && (
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3">
                <div className="space-y-1">
                  <Label htmlFor="header-name" className="text-xs">Header Name</Label>
                  <Input
                    id="header-name"
                    value={settings.headerName}
                    onChange={(e) => setSettings({ ...settings, headerName: e.target.value })}
                    placeholder="x-tools-key"
                    className="h-8 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="header-value" className="text-xs">Header Value</Label>
                  <Input
                    id="header-value"
                    type="password"
                    value={settings.headerValue}
                    onChange={(e) => setSettings({ ...settings, headerValue: e.target.value })}
                    placeholder="secret value"
                    className="h-8 text-xs font-mono"
                  />
                </div>
              </div>
            )}

            {/* Test Connection Button & Result */}
            <div className="rounded-xl border border-border bg-card p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-semibold text-foreground">Test n8n Reachability</h4>
                  <p className="text-[11px] text-muted-foreground">Ping the webhook to verify connectivity</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleTestConnection}
                  disabled={testResult?.testing}
                  className="h-8 text-xs gap-1.5"
                >
                  <Wifi className="h-3.5 w-3.5 text-primary" />
                  {testResult?.testing ? "Testing…" : "Test Ping"}
                </Button>
              </div>

              {testResult && !testResult.testing && (
                <div
                  className={`rounded-lg p-2.5 text-xs flex items-start gap-2 ${
                    testResult.ok
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
                      : "bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30"
                  }`}
                >
                  {testResult.ok ? (
                    <Check className="h-4 w-4 shrink-0 mt-0.5 text-emerald-500" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
                  )}
                  <div className="space-y-1 min-w-0">
                    <p className="font-semibold">
                      Status: {testResult.status} {testResult.ok ? "OK" : "Notice"}
                    </p>
                    <p className="text-[11px] leading-relaxed">{testResult.hint}</p>
                  </div>
                </div>
              )}
            </div>

            {/* n8n Setup Helper Tip */}
            <div className="rounded-xl bg-muted/60 p-3 text-xs space-y-1.5 text-muted-foreground">
              <p className="font-medium text-foreground flex items-center gap-1.5">
                <ExternalLink className="h-3.5 w-3.5 text-primary" />
                n8n Webhook Settings Tips:
              </p>
              <ul className="list-disc pl-4 space-y-1 text-[11px]">
                <li>
                  Agar <strong>403 Forbidden</strong> aaye, to n8n Webhook node mein <strong>Authentication: None</strong> select karein.
                </li>
                <li>
                  AI response live receive karne ke liye n8n Webhook node mein <strong>Respond: When Last Node Finishes</strong> set karein.
                </li>
                <li>
                  Workflow ko hamesha <strong>Active</strong> state mein rakhein.
                </li>
              </ul>
            </div>
          </div>

          <DialogFooter className="flex sm:justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => saveSettings(DEFAULT_SETTINGS)}
              className="text-xs text-muted-foreground"
            >
              Reset to Defaults
            </Button>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSettingsOpen(false)}
              >
                Close
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  saveSettings(settings);
                  setSettingsOpen(false);
                }}
              >
                Save Settings
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
