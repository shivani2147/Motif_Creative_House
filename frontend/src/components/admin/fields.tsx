import { useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Film, ImageIcon, Plus, Search, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { apiGet, apiUpload } from "@/lib/api";
import { errorMessage } from "@/lib/hooks";
import type { GalleryItem, Media } from "@/lib/types";
import { cn } from "@/lib/utils";

export const IMAGE_ACCEPT = ".jpg,.jpeg,.png,.webp,.gif";
export const VIDEO_ACCEPT = ".mp4,.webm";
const MAX_VIDEO_MB = 100;
const MAX_IMAGE_MB = 20;

export function validateFile(f: File): string | null {
  const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
  const isVideo = ["mp4", "webm"].includes(ext);
  const isImage = ["jpg", "jpeg", "png", "webp", "gif", "ico"].includes(ext);
  if (!isVideo && !isImage) return `${f.name}: unsupported type (use JPG, PNG, WebP, MP4 or WebM)`;
  const mb = f.size / (1024 * 1024);
  if (isVideo && mb > MAX_VIDEO_MB) return `${f.name}: videos must be under ${MAX_VIDEO_MB} MB`;
  if (isImage && mb > MAX_IMAGE_MB) return `${f.name}: images must be under ${MAX_IMAGE_MB} MB`;
  return null;
}

export function isVideoUrl(url: string) {
  return /\.(mp4|webm)(\?|#|$)/i.test(url) || url.includes("video");
}

export function useMediaLibrary(kind?: string) {
  return useQuery({ queryKey: ["admin", "media", kind ?? ""], queryFn: () => apiGet<Media[]>(`/admin/media${kind ? `?kind=${kind}` : ""}`) });
}

/** Upload one file with a progress bar; resolves to the stored media record. */
export function useUploader() {
  const qc = useQueryClient();
  const [progress, setProgress] = useState<number | null>(null);
  const upload = async (file: File): Promise<Media | null> => {
    const err = validateFile(file);
    if (err) {
      toast.error(err);
      return null;
    }
    setProgress(0);
    try {
      const m = await apiUpload<Media>("/admin/media/upload", file, setProgress);
      qc.invalidateQueries({ queryKey: ["admin", "media"] });
      toast.success(`Uploaded ${file.name}`);
      return m;
    } catch (e) {
      toast.error(errorMessage(e, "Upload failed"));
      return null;
    } finally {
      setProgress(null);
    }
  };
  return { upload, progress };
}

export function ProgressBar({ value }: { value: number | null }) {
  if (value === null) return null;
  return (
    <div className="mt-2" data-testid="upload-progress">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-champagne">
        <div className="h-full bg-gold transition-[width] duration-200" style={{ width: `${value}%` }} />
      </div>
      <p className="mt-1 text-xs text-stone">{value < 100 ? `Uploading… ${value}%` : "Processing…"}</p>
    </div>
  );
}

export function MediaThumb({ url, className, kind }: { url: string; className?: string; kind?: "image" | "video" | "icon" }) {
  const [failedAsImage, setFailedAsImage] = useState<string | null>(null);
  if (!url) return <div className={cn("flex items-center justify-center bg-champagne text-stone", className)}><ImageIcon className="h-4 w-4" /></div>;
  // Library URLs (/api/media/<id>) have no extension: trust `kind`, else try as image and fall back to video.
  const asVideo = kind ? kind === "video" : isVideoUrl(url) || failedAsImage === url;
  if (asVideo) return <video src={`${url}#t=0.5`} preload="metadata" muted playsInline className={cn("bg-ink object-cover", className)} />;
  return <img src={url} alt="" onError={() => !kind && setFailedAsImage(url)} className={cn("object-cover", className)} />;
}

/** Dialog to pick an existing library file or upload a new one. */
export function MediaPicker({
  open,
  onOpenChange,
  kind,
  onPick,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  kind: "image" | "video";
  onPick: (url: string) => void;
}) {
  const { data, isLoading } = useMediaLibrary(kind);
  const [q, setQ] = useState("");
  const { upload, progress } = useUploader();
  const fileRef = useRef<HTMLInputElement>(null);
  const list = (data ?? []).filter((m) => m.filename.toLowerCase().includes(q.toLowerCase()));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Choose {kind === "video" ? "a video" : "an image"}</DialogTitle>
          <DialogDescription>Pick from your media library or upload a new file.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search files" className="pl-9" data-testid="media-picker-search-input" />
          </div>
          <Button onClick={() => fileRef.current?.click()} disabled={progress !== null} data-testid="media-picker-upload-button">
            <Upload className="h-4 w-4" /> Upload new
          </Button>
          <input
            ref={fileRef}
            type="file"
            hidden
            accept={kind === "video" ? VIDEO_ACCEPT : IMAGE_ACCEPT}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              const m = await upload(f);
              if (m) {
                onPick(m.url);
                onOpenChange(false);
              }
            }}
            data-testid="media-picker-file-input"
          />
        </div>
        <ProgressBar value={progress} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {list.map((m) => (
            <button
              key={m.id}
              onClick={() => {
                onPick(m.url);
                onOpenChange(false);
              }}
              className="group overflow-hidden rounded-md border border-line text-left transition-colors hover:border-gold"
              data-testid={`media-picker-item-${m.id}`}
            >
              <MediaThumb url={m.url} kind={m.kind} className="aspect-square w-full" />
              <p className="truncate px-2 py-1.5 text-xs text-stone">{m.filename}</p>
            </button>
          ))}
        </div>
        {!isLoading && list.length === 0 && <p className="py-8 text-center text-sm text-stone">No {kind}s yet — upload one above.</p>}
      </DialogContent>
    </Dialog>
  );
}

export function MediaField({
  label,
  value,
  onChange,
  kind,
  testId,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  kind: "image" | "video";
  testId: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex items-start gap-3">
        <MediaThumb url={value} kind={kind} className="h-16 w-24 shrink-0 rounded border border-line" />
        <div className="flex-1 space-y-2">
          <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Choose from library or paste a URL" className="text-xs" data-testid={`${testId}-url-input`} />
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)} data-testid={`${testId}-choose-button`}>
              {kind === "video" ? <Film className="h-3.5 w-3.5" /> : <ImageIcon className="h-3.5 w-3.5" />} Choose / upload
            </Button>
            {value && (
              <Button type="button" size="sm" variant="ghost" onClick={() => onChange("")} data-testid={`${testId}-clear-button`}>
                <X className="h-3.5 w-3.5" /> Clear
              </Button>
            )}
          </div>
        </div>
      </div>
      {open && <MediaPicker open={open} onOpenChange={setOpen} kind={kind} onPick={onChange} />}
    </div>
  );
}

export function GalleryField({ value, onChange, testId }: { value: GalleryItem[]; onChange: (v: GalleryItem[]) => void; testId: string }) {
  const [picker, setPicker] = useState<"image" | "video" | null>(null);
  const move = (i: number, d: number) => {
    const next = [...value];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-2">
      <Label>Additional images & videos</Label>
      <div className="space-y-2">
        {value.map((g, i) => (
          <div key={i} className="flex items-center gap-2 rounded-md border border-line p-2" data-testid={`${testId}-item-${i}`}>
            <MediaThumb url={g.url} kind={g.kind} className="h-12 w-16 shrink-0 rounded" />
            <Input
              value={g.caption}
              placeholder="Caption / alt text"
              onChange={(e) => onChange(value.map((x, k) => (k === i ? { ...x, caption: e.target.value } : x)))}
              className="h-8 text-xs"
            />
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></Button>
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></Button>
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => onChange(value.filter((_, k) => k !== i))} aria-label="Remove" data-testid={`${testId}-remove-${i}`}>
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            </Button>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => setPicker("image")} data-testid={`${testId}-add-image-button`}>
          <Plus className="h-3.5 w-3.5" /> Image
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setPicker("video")} data-testid={`${testId}-add-video-button`}>
          <Plus className="h-3.5 w-3.5" /> Video
        </Button>
      </div>
      {picker && (
        <MediaPicker
          open={!!picker}
          onOpenChange={(o) => !o && setPicker(null)}
          kind={picker}
          onPick={(url) => onChange([...value, { url, kind: picker, caption: "" }])}
        />
      )}
    </div>
  );
}

export function StringListField({ label, value, onChange, testId, placeholder }: { label: string; value: string[]; onChange: (v: string[]) => void; testId: string; placeholder?: string }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (!v) return;
    onChange([...value, v]);
    setDraft("");
  };
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex flex-wrap gap-2">
        {value.map((v, i) => (
          <span key={`${v}-${i}`} className="inline-flex items-center gap-1 rounded-full border border-line bg-champagne px-3 py-1 text-xs">
            {v}
            <button type="button" onClick={() => onChange(value.filter((_, k) => k !== i))} aria-label={`Remove ${v}`} data-testid={`${testId}-remove-${i}`}>
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder ?? "Add item and press Enter"}
          className="h-9"
          data-testid={`${testId}-input`}
        />
        <Button type="button" size="sm" variant="outline" onClick={add} data-testid={`${testId}-add-button`}>
          Add
        </Button>
      </div>
    </div>
  );
}

export type FieldDef = {
  key: string;
  label: string;
  type: "text" | "textarea" | "select" | "image" | "video" | "gallery" | "list" | "switch";
  options?: string[];
  help?: string;
  wide?: boolean;
  required?: boolean;
};

type AnyRecord = Record<string, unknown>;

export function FormFields<T extends object>({ fields, value, onChange, prefix }: { fields: FieldDef[]; value: T; onChange: (v: T) => void; prefix: string }) {
  const rec = value as AnyRecord;
  // Always merge into the latest value: a long upload finishing later must not undo edits typed meanwhile.
  const latest = useRef(value);
  latest.current = value;
  const set = (k: string, v: unknown) => onChange({ ...(latest.current as AnyRecord), [k]: v } as T);
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {fields.map((f) => {
        const id = `${prefix}-${f.key}`;
        const tid = `${prefix}-${f.key.replace(/_/g, "-")}`;
        const wide = f.wide || ["textarea", "image", "video", "gallery", "list"].includes(f.type);
        let control: ReactNode;
        switch (f.type) {
          case "textarea":
            control = <Textarea id={id} rows={4} value={String(rec[f.key] ?? "")} onChange={(e) => set(f.key, e.target.value)} data-testid={`${tid}-input`} />;
            break;
          case "select":
            control = (
              <Select value={String(rec[f.key] ?? "")} onValueChange={(v: string) => set(f.key, v)}>
                <SelectTrigger id={id} className="w-full" data-testid={`${tid}-select`}>
                  <SelectValue>{(v) => (v ? String(v) : "Select…")}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(f.options ?? []).map((o) => (
                    <SelectItem key={o} value={o}>
                      {o}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            );
            break;
          case "image":
          case "video":
            return (
              <div key={f.key} className="sm:col-span-2">
                <MediaField label={f.label} value={String(rec[f.key] ?? "")} onChange={(v) => set(f.key, v)} kind={f.type} testId={tid} />
              </div>
            );
          case "gallery":
            return (
              <div key={f.key} className="sm:col-span-2">
                <GalleryField value={(rec[f.key] as GalleryItem[]) ?? []} onChange={(v) => set(f.key, v)} testId={tid} />
              </div>
            );
          case "list":
            return (
              <div key={f.key} className="sm:col-span-2">
                <StringListField label={f.label} value={(rec[f.key] as string[]) ?? []} onChange={(v) => set(f.key, v)} testId={tid} />
              </div>
            );
          case "switch":
            return (
              <label key={f.key} className="flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2.5">
                <span className="text-sm">{f.label}</span>
                <Switch checked={Boolean(rec[f.key])} onCheckedChange={(c: boolean) => set(f.key, c)} data-testid={`${tid}-switch`} />
              </label>
            );
          default:
            control = <Input id={id} required={f.required} value={String(rec[f.key] ?? "")} onChange={(e) => set(f.key, e.target.value)} data-testid={`${tid}-input`} />;
        }
        return (
          <div key={f.key} className={cn("space-y-2", wide && "sm:col-span-2")}>
            <Label htmlFor={id}>
              {f.label}
              {f.required && " *"}
            </Label>
            {control}
            {f.help && <p className="text-xs text-stone">{f.help}</p>}
          </div>
        );
      })}
    </div>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Delete",
  onConfirm,
  pending,
  children,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  pending?: boolean;
  children?: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="confirm-cancel-button">
            Cancel
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={pending} data-testid="confirm-delete-button">
            {pending ? "Working…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AdminHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl" data-testid="admin-page-title">
          {title}
        </h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-stone">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function useSaveMutation<TBody, TOut>(fn: (b: TBody) => Promise<TOut>, invalidate: string[][], success = "Saved") {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      invalidate.forEach((k) => qc.invalidateQueries({ queryKey: k }));
      qc.invalidateQueries({ queryKey: ["public"] });
      qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      toast.success(success);
    },
    onError: (e) => toast.error(errorMessage(e, "Could not save")),
  });
}
