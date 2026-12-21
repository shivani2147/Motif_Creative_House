import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Copy, RefreshCw, Search, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ApiError, apiDelete, apiGet, apiPut, apiUpload } from "@/lib/api";
import { errorMessage } from "@/lib/hooks";
import type { Media, MediaUsage, OkOut } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AdminHeader, ConfirmDialog, IMAGE_ACCEPT, MediaThumb, ProgressBar, VIDEO_ACCEPT, validateFile } from "@/components/admin/fields";

type UploadRow = { name: string; progress: number; error?: string };

function size(n: number) {
  return n > 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

const KIND_LABELS: Record<string, string> = { all: "All files", image: "Images", video: "Videos", icon: "Icons" };

export default function AdminMedia() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("all");
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (kind !== "all") params.set("kind", kind);
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "media", "library", q, kind],
    queryFn: () => apiGet<Media[]>(`/admin/media?${params.toString()}`),
  });
  const [uploads, setUploads] = useState<UploadRow[]>([]);
  const [drag, setDrag] = useState(false);
  const [active, setActive] = useState<Media | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin", "media"] });
    qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
  };

  const uploadFiles = async (files: FileList | File[]) => {
    for (const f of Array.from(files)) {
      const err = validateFile(f);
      if (err) {
        toast.error(err);
        continue;
      }
      setUploads((u) => [...u, { name: f.name, progress: 0 }]);
      try {
        await apiUpload<Media>("/admin/media/upload", f, (p) => setUploads((u) => u.map((x) => (x.name === f.name ? { ...x, progress: p } : x))));
        toast.success(`Uploaded ${f.name}`);
        setUploads((u) => u.filter((x) => x.name !== f.name));
        refresh();
      } catch (e) {
        setUploads((u) => u.map((x) => (x.name === f.name ? { ...x, error: errorMessage(e, "Upload failed") } : x)));
      }
    }
  };

  return (
    <div>
      <AdminHeader title="Media Library" description="Upload and reuse images (JPG, PNG, WebP — up to 20 MB) and videos (MP4, WebM — up to 100 MB). Large images are optimised automatically." />
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          uploadFiles(e.dataTransfer.files);
        }}
        className={cn("flex flex-col items-center justify-center rounded-lg border-2 border-dashed bg-white px-6 py-10 text-center transition-colors", drag ? "border-gold bg-cream/40" : "border-line")}
        data-testid="media-dropzone"
      >
        <Upload className="h-6 w-6 text-gold" />
        <p className="mt-3 text-sm font-medium">Drag & drop files here</p>
        <p className="text-xs text-stone">or</p>
        <Button className="mt-3" onClick={() => fileRef.current?.click()} data-testid="media-upload-button">
          Browse files
        </Button>
        <input
          ref={fileRef}
          type="file"
          multiple
          hidden
          accept={`${IMAGE_ACCEPT},${VIDEO_ACCEPT},.ico`}
          onChange={(e) => {
            if (e.target.files) uploadFiles(e.target.files);
            e.target.value = "";
          }}
          data-testid="media-file-input"
        />
      </div>
      {uploads.length > 0 && (
        <div className="mt-4 space-y-3 rounded-lg border border-line bg-white p-4" data-testid="media-upload-queue">
          {uploads.map((u) => (
            <div key={u.name}>
              <div className="flex items-center justify-between text-sm">
                <span className="truncate">{u.name}</span>
                {u.error && (
                  <button className="text-xs text-stone underline" onClick={() => setUploads((x) => x.filter((y) => y.name !== u.name))}>
                    dismiss
                  </button>
                )}
              </div>
              {u.error ? <p className="text-xs text-destructive">{u.error}</p> : <ProgressBar value={u.progress} />}
            </div>
          ))}
        </div>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by file name" className="pl-9" data-testid="media-search-input" />
        </div>
        <Select value={kind} onValueChange={setKind}>
          <SelectTrigger className="sm:w-44" data-testid="media-kind-select">
            <SelectValue>{(v) => KIND_LABELS[v as string]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {Object.entries(KIND_LABELS).map(([k, l]) => (
              <SelectItem key={k} value={k}>
                {l}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4" data-testid="media-grid">
        {(data ?? []).map((m) => (
          <button key={m.id} onClick={() => setActive(m)} className="group overflow-hidden rounded-lg border border-line bg-white text-left transition-[border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-gold" data-testid={`media-item-${m.id}`}>
            <MediaThumb url={m.url} kind={m.kind} className="aspect-[4/3] w-full" />
            <div className="p-3">
              <p className="truncate text-xs font-medium">{m.filename}</p>
              <div className="mt-1 flex items-center justify-between text-[11px] text-stone">
                <span>{m.kind} · {size(m.size)}</span>
                {m.usage.length > 0 ? <Badge variant="secondary" className="text-[10px]">In use</Badge> : <span>Unused</span>}
              </div>
            </div>
          </button>
        ))}
      </div>
      {!isLoading && (data ?? []).length === 0 && <p className="py-16 text-center text-sm text-stone" data-testid="media-empty">No files yet. Upload your first image or video above.</p>}
      {active && <MediaDetail media={active} onClose={() => setActive(null)} onChanged={(m) => { setActive(m); refresh(); }} />}
    </div>
  );
}

function MediaDetail({ media, onClose, onChanged }: { media: Media; onClose: () => void; onChanged: (m: Media) => void }) {
  const qc = useQueryClient();
  const [filename, setFilename] = useState(media.filename);
  const [alt, setAlt] = useState(media.alt);
  const [replaceProgress, setReplaceProgress] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<MediaUsage[] | null>(null);
  const replaceRef = useRef<HTMLInputElement>(null);
  const save = useMutation({
    mutationFn: () => apiPut<Media>(`/admin/media/${media.id}`, { filename, alt }),
    onSuccess: (m) => {
      onChanged(m);
      toast.success("Details saved");
    },
    onError: (e) => toast.error(errorMessage(e, "Could not save")),
  });
  const del = useMutation({
    mutationFn: (force: boolean) => apiDelete<OkOut>(`/admin/media/${media.id}${force ? "?force=true" : ""}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "media"] });
      qc.invalidateQueries({ queryKey: ["public"] });
      toast.success("File deleted");
      onClose();
    },
    onError: (e) => {
      if (e instanceof ApiError && e.status === 409) {
        const d = (e.body as { detail?: { usage?: MediaUsage[] } })?.detail;
        setConfirm(d?.usage ?? []);
      } else toast.error(errorMessage(e, "Could not delete"));
    },
  });
  const replace = async (f: File) => {
    const err = validateFile(f);
    if (err) return toast.error(err);
    setReplaceProgress(0);
    try {
      const m = await apiUpload<Media>(`/admin/media/${media.id}/replace`, f, setReplaceProgress);
      onChanged(m);
      qc.invalidateQueries({ queryKey: ["public"] });
      toast.success("File replaced everywhere it's used");
    } catch (e) {
      toast.error(errorMessage(e, "Replace failed"));
    } finally {
      setReplaceProgress(null);
    }
  };
  const previewUrl = `${media.url}?v=${media.version}`;
  return (
    <>
      <Dialog open onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="truncate pr-8">{media.filename}</DialogTitle>
            <DialogDescription>
              {media.kind} · {size(media.size)}
              {media.width ? ` · ${media.width}×${media.height}` : ""} · uploaded {format(new Date(media.created_at), "d MMM yyyy")}
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-hidden rounded-md border border-line bg-champagne">
            {media.kind === "video" ? (
              <video src={previewUrl} controls controlsList="nodownload nofullscreen" playsInline className="max-h-[50vh] w-full bg-ink" data-testid="media-detail-video" />
            ) : (
              <img src={previewUrl} alt={media.alt} className="mx-auto max-h-[50vh] object-contain" data-testid="media-detail-image" />
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="media-filename">File name</Label>
              <Input id="media-filename" value={filename} onChange={(e) => setFilename(e.target.value)} data-testid="media-detail-filename-input" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="media-alt">Alt text (for accessibility & SEO)</Label>
              <Input id="media-alt" value={alt} onChange={(e) => setAlt(e.target.value)} data-testid="media-detail-alt-input" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Media URL (paste into any media field)</Label>
            <div className="flex gap-2">
              <Input readOnly value={media.url} className="font-mono text-xs" />
              <Button
                variant="outline"
                size="icon"
                onClick={() => navigator.clipboard?.writeText(media.url).then(() => toast.success("Copied"))}
                aria-label="Copy URL"
                data-testid="media-detail-copy-button"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div data-testid="media-detail-usage">
            <Label>Where it's used</Label>
            {media.usage.length === 0 ? (
              <p className="mt-2 text-sm text-stone">Not used anywhere yet — this file is private until it's used in published content.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {media.usage.map((u, i) => (
                  <li key={i} className="flex items-center justify-between rounded-md bg-champagne/60 px-3 py-2">
                    <span>
                      {u.where} — <span className="text-stone">{u.label}</span>
                    </span>
                    <Badge variant={u.published ? "default" : "outline"} className="text-[10px]">{u.published ? "Live" : "Draft / hidden"}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <ProgressBar value={replaceProgress} />
          <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
            <div className="flex gap-2">
              <Button variant="destructive" onClick={() => del.mutate(false)} disabled={del.isPending} data-testid="media-detail-delete-button">
                <Trash2 className="h-4 w-4" /> Delete
              </Button>
              <Button variant="outline" onClick={() => replaceRef.current?.click()} disabled={replaceProgress !== null} data-testid="media-detail-replace-button">
                <RefreshCw className="h-4 w-4" /> Replace file
              </Button>
              <input
                ref={replaceRef}
                type="file"
                hidden
                accept={media.kind === "video" ? VIDEO_ACCEPT : `${IMAGE_ACCEPT},.ico`}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) replace(f);
                }}
                data-testid="media-replace-file-input"
              />
            </div>
            <Button onClick={() => save.mutate()} disabled={save.isPending} data-testid="media-detail-save-button">
              Save details
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="This file is in use"
        description="Deleting it will leave an empty space wherever it appears. Consider replacing it instead."
        confirmLabel="Delete anyway"
        onConfirm={() => {
          setConfirm(null);
          del.mutate(true);
        }}
      >
        <ul className="space-y-1 text-sm" data-testid="media-delete-usage-list">
          {(confirm ?? []).map((u, i) => (
            <li key={i} className="rounded bg-champagne px-3 py-1.5">
              {u.where} — {u.label} {u.published && <strong className="text-destructive">(live)</strong>}
            </li>
          ))}
        </ul>
      </ConfirmDialog>
    </>
  );
}
