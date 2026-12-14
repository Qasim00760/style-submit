import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Shopify Listing Upload" },
      { name: "description", content: "Upload product photos and details to create a Shopify listing." },
      { property: "og:title", content: "Shopify Listing Upload" },
      { property: "og:description", content: "Upload product photos and details to create a Shopify listing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const LABELS = ["front", "back", "side", "detail", "lifestyle"] as const;
const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

type Photo = { id: string; file: File; url: string; label: string };

const selectCls =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function Index() {
  const [brand, setBrand] = useState("");
  const [sizeCategory, setSizeCategory] = useState("");
  const [size, setSize] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [status, setStatus] = useState<{ type: "success" | "error"; msg: string } | null>(null);
  const [sending, setSending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), []); // eslint-disable-line

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const next = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .map((file) => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file), label: "" }));
    setPhotos((p) => [...p, ...next]);
    setPhotoError(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const removePhoto = (id: string) =>
    setPhotos((p) => {
      const t = p.find((x) => x.id === id);
      if (t) URL.revokeObjectURL(t.url);
      return p.filter((x) => x.id !== id);
    });

  const validatePhotos = (): string | null => {
    if (photos.length === 0) return "Please add at least one photo.";
    if (photos.length > LABELS.length) return `You can upload at most ${LABELS.length} photos (one per label).`;
    if (photos.some((p) => !p.label)) return "Every photo needs a label.";
    const labels = photos.map((p) => p.label);
    if (new Set(labels).size !== labels.length) return "Each label can only be used once.";
    return null;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    const err = validatePhotos();
    setPhotoError(err);
    if (err) return;
    if (!brand.trim() || !description.trim()) {
      setStatus({ type: "error", msg: "Please fill in all fields." });
      return;
    }
    const fd = new FormData();
    fd.append("brand", brand.trim());
    fd.append("sizeCategory", sizeCategory.trim());
    fd.append("size", size.trim());
    fd.append("price", price.trim());
    fd.append("description", description.trim());
    fd.append("photoCount", String(photos.length));
    photos.forEach((p, i) => {
      fd.append(`photo_${i}`, p.file, p.file.name);
      fd.append(`label_${i}`, p.label.trim());
    });
    setSending(true);
    try {
      const res = await fetch("/api/submit-listing", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || `Request failed (${res.status})`);
      setStatus({ type: "success", msg: "Listing sent. The product is being created in your Shopify store." });
      photos.forEach((p) => URL.revokeObjectURL(p.url));
      setBrand(""); setSizeCategory(""); setSize(""); setPrice(""); setDescription(""); setPhotos([]);
    } catch (e) {
      setStatus({ type: "error", msg: e instanceof Error ? e.message : "Something went wrong." });
    } finally {
      setSending(false);
    }
  };

  const used = photos.map((p) => p.label);

  return (
    <main className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <header className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">Shopify Listing Upload</h1>
            <p className="mt-2 text-muted-foreground">Add photos and a rough description, and the n8n workflow turns them into a live Shopify listing.</p>
          </div>
          <Link
            to="/chat"
            className="inline-flex items-center gap-2 self-start rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-xs font-medium text-primary hover:bg-primary/20 transition shadow-xs"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
            </span>
            <span>Open shop chat</span>
            <span className="text-muted-foreground">&rarr;</span>
          </Link>
        </header>

        <form onSubmit={onSubmit} className="space-y-6 rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="space-y-2">
            <Label htmlFor="brand">Brand</Label>
            <Input id="brand" required value={brand} onChange={(e) => setBrand(e.target.value)} />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="sizeCategory">Size category</Label>
              <select id="sizeCategory" required className={selectCls} value={sizeCategory} onChange={(e) => setSizeCategory(e.target.value)}>
                <option value="" disabled>Select…</option>
                <option value="mens">Men's</option>
                <option value="womens">Women's</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="size">Size</Label>
              <select id="size" required className={selectCls} value={size} onChange={(e) => setSize(e.target.value)}>
                <option value="" disabled>Select…</option>
                {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="price">Price</Label>
              <Input id="price" type="number" min="0.01" step="0.01" required value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Rough description</Label>
            <Textarea id="description" rows={5} required value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <div className="space-y-3">
            <Label htmlFor="photos">Photos</Label>
            <Input id="photos" ref={fileRef} type="file" accept="image/*" multiple onChange={(e) => addFiles(e.target.files)} />
            {photos.length > 0 && (
              <ul className="grid gap-3 sm:grid-cols-2">
                {photos.map((p, i) => (
                  <li key={p.id} className="flex gap-3 rounded-lg border border-border bg-background p-3">
                    <img src={p.url} alt={p.file.name} className="h-20 w-20 shrink-0 rounded-md object-cover" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="truncate text-sm font-medium text-foreground" title={p.file.name}>{i + 1}. {p.file.name}</p>
                      <select
                        aria-label={`Label for ${p.file.name}`}
                        className={selectCls}
                        value={p.label}
                        onChange={(e) => {
                          const v = e.target.value;
                          setPhotos((ps) => ps.map((x) => (x.id === p.id ? { ...x, label: v } : x)));
                          setPhotoError(null);
                        }}
                      >
                        <option value="" disabled>Choose label…</option>
                        {LABELS.map((l) => (
                          <option key={l} value={l} disabled={used.includes(l) && p.label !== l}>{l}</option>
                        ))}
                      </select>
                      <button type="button" onClick={() => removePhoto(p.id)} className="text-xs text-destructive hover:underline">
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {photoError && <p role="alert" className="text-sm font-medium text-destructive">{photoError}</p>}
          </div>

          {status && (
            <div
              role="status"
              className={`rounded-md border p-3 text-sm ${status.type === "success" ? "border-primary/40 bg-primary/10 text-foreground" : "border-destructive/40 bg-destructive/10 text-destructive"}`}
            >
              {status.msg}
            </div>
          )}

          <Button type="submit" disabled={sending} className="w-full" size="lg">
            {sending ? "Sending…" : "Submit listing"}
          </Button>
        </form>

        <footer className="mt-8 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
          <Link to="/chat" className="text-primary font-medium hover:underline flex items-center gap-1">
            Shop chat
          </Link>
          <Link to="/privacy" className="hover:text-foreground hover:underline">
            Privacy Policy
          </Link>
          <Link to="/data-deletion" className="hover:text-foreground hover:underline">
            Data Deletion
          </Link>
        </footer>
      </div>

      {/* Floating Chat Widget Button */}
      <Link
        to="/chat"
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-full bg-primary px-4 py-3 text-sm font-medium text-primary-foreground shadow-lg transition hover:scale-105 hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-ring"
        title="Open the Pawanda shop chat"
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
        </span>
        <span>Shop chat</span>
      </Link>
    </main>
  );
}
