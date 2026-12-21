import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Lock, Pencil, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { apiGet, apiPost, apiPut } from "@/lib/api";
import { errorMessage } from "@/lib/hooks";
import type { Page, PageKey, Section, SectionItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useReorderable } from "./CollectionManager";
import { ConfirmDialog, FormFields, MediaField, type FieldDef } from "./fields";
import RichTextArea from "./RichTextArea";

const T = (key: string, label: string, type: FieldDef["type"] = "text"): FieldDef => ({ key, label, type });
const CTA = [T("cta_label", "Button text"), T("cta_link", "Button link")];
const CTA2 = [T("cta2_label", "Second button text"), T("cta2_link", "Second button link")];
const HEAD = [T("eyebrow", "Small label (eyebrow)"), T("heading", "Heading")];

const TYPE_INFO: Record<string, { name: string; fields: FieldDef[]; items?: boolean; itemImage?: boolean; note?: string; itemHint?: string }> = {
  hero: { name: "Hero", fields: [T("eyebrow", "Brand wordmark"), T("subheading", "Tagline"), T("heading", "Main headline"), T("body", "Supporting text", "textarea"), T("video_url", "Showreel video (MP4/WebM — plays muted; visitors can pause or turn sound on)", "video"), T("image_url", "Poster / background image (shown while the video loads, or alone)", "image"), ...CTA, ...CTA2] },
  page_header: { name: "Page header", fields: [...HEAD, T("body", "Intro text", "textarea"), T("video_url", "Cinematic video (plays muted; visitors can pause or turn sound on)", "video"), T("image_url", "Cinematic image", "image"), ...CTA] },
  featured_work: { name: "Featured work", fields: [...HEAD, ...CTA], note: "Shows projects marked “Featured” in Manage Portfolio." },
  text_media: { name: "Text & media", fields: [...HEAD, T("body", "Text", "textarea"), T("image_url", "Image", "image"), T("video_url", "Video (optional; visitors can pause or turn sound on)", "video"), ...CTA] },
  services: { name: "Services list", fields: [...HEAD, T("body", "Intro text", "textarea"), T("image_url", "Image", "image"), ...CTA], items: true },
  columns: { name: "Columns", fields: HEAD, items: true, itemHint: "Use one line per bullet in the text." },
  process: { name: "Process steps", fields: HEAD, items: true },
  case_studies: { name: "Case studies preview", fields: [...HEAD, ...CTA], note: "Shows your three first published case studies." },
  founder: { name: "Founder preview", fields: [...HEAD, T("subheading", "Role / subtitle"), T("body", "Short bio", "textarea"), T("image_url", "Photo", "image"), ...CTA] },
  cta: { name: "Call to action", fields: [...HEAD, T("body", "Text", "textarea"), ...CTA, ...CTA2] },
  quote: { name: "Statement / quote", fields: [T("eyebrow", "Small label"), T("heading", "Statement", "textarea"), T("body", "Supporting text", "textarea")] },
  gallery: { name: "Image gallery", fields: HEAD, items: true, itemImage: true },
  brands: { name: "Brand strip", fields: [T("eyebrow", "Small label")], items: true, itemImage: true, itemHint: "One item per brand. The title is shown as an elegant wordmark; add a logo image to show it instead." },
  projects_grid: { name: "Portfolio gallery", fields: [], note: "Lists all published projects with category filters." },
  films_gallery: { name: "Films gallery", fields: HEAD, note: "Lists published films from Manage AI Films." },
  solutions_gallery: { name: "Solutions previews", fields: HEAD, note: "Lists published items from Digital Solutions." },
  case_studies_list: { name: "Case study list", fields: [], note: "Lists all published case studies." },
  about_intro: { name: "About introduction", fields: [T("eyebrow", "Small label"), T("heading", "Introduction heading", "textarea"), T("body", "Introduction (first paragraph is highlighted)", "textarea"), T("image_url", "Profile photograph", "image"), T("cta_label", "Instagram button text"), T("cta_link", "Instagram link")] },
  contact_form: { name: "Enquiry form", fields: [], note: "Form options and contact details are edited in Contact Details." },
};
const ADDABLE = ["brands", "text_media", "services", "columns", "process", "cta", "quote", "gallery", "page_header"];

function blankSection(type: string): Section {
  return {
    id: crypto.randomUUID(), type, label: TYPE_INFO[type].name, visible: true, system: false, eyebrow: "", heading: "New section",
    subheading: "", body: "", image_url: "", video_url: "", cta_label: "", cta_link: "", cta2_label: "", cta2_link: "", items: [],
  };
}

function ItemsEditor({ items, onChange, withImage, hint }: { items: SectionItem[]; onChange: (v: SectionItem[]) => void; withImage?: boolean; hint?: string }) {
  const set = (i: number, patch: Partial<SectionItem>) => onChange(items.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-3">
      <Label>Items</Label>
      {hint && <p className="text-xs text-stone">{hint}</p>}
      {items.map((it, i) => (
        <div key={i} className="space-y-2 rounded-md border border-line p-3" data-testid={`section-item-${i}`}>
          <div className="flex items-center gap-2">
            <Input value={it.title} placeholder="Title" onChange={(e) => set(i, { title: e.target.value })} className="h-9" data-testid={`section-item-title-input-${i}`} />
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></Button>
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></Button>
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => onChange(items.filter((_, k) => k !== i))} aria-label="Remove item" data-testid={`section-item-remove-${i}`}>
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            </Button>
          </div>
          <RichTextArea value={it.text} rows={2} placeholder="Text (optional)" onChange={(text) => set(i, { text })} />
          {withImage && <MediaField label="Image" value={it.image_url} onChange={(v) => set(i, { image_url: v })} kind="image" testId={`section-item-image-${i}`} />}
        </div>
      ))}
      <Button type="button" size="sm" variant="outline" onClick={() => onChange([...items, { title: "", text: "", image_url: "", link: "" }])} data-testid="section-item-add-button">
        <Plus className="h-3.5 w-3.5" /> Add item
      </Button>
    </div>
  );
}

export default function PageEditor({ pageKey, title }: { pageKey: PageKey; title: string }) {
  const qc = useQueryClient();
  const key = ["admin", "page", pageKey];
  const { data } = useQuery({ queryKey: key, queryFn: () => apiGet<Page>(`/admin/pages/${pageKey}`) });
  const [draft, setDraft] = useState<Section[] | null>(null);
  const [dirty, setDirty] = useState(false);
  const [editing, setEditing] = useState<Section | null>(null);
  const [deleting, setDeleting] = useState<Section | null>(null);
  const [restoring, setRestoring] = useState(false);
  useEffect(() => {
    if (data && !dirty) setDraft(data.sections);
  }, [data, dirty]);
  const sections = draft ?? [];
  const update = (next: Section[]) => {
    setDraft(next);
    setDirty(true);
  };
  const onSaved = (p: Page) => {
    qc.setQueryData(key, p);
    qc.invalidateQueries({ queryKey: ["public"] });
    setDirty(false);
    setDraft(p.sections);
  };
  const save = useMutation({
    mutationFn: () => apiPut<Page>(`/admin/pages/${pageKey}`, { sections }),
    onSuccess: (p) => {
      onSaved(p);
      toast.success(`${title} saved — live on the website`);
    },
    onError: (e) => toast.error(errorMessage(e, "Could not save")),
  });
  const restore = useMutation({
    mutationFn: () => apiPost<Page>(`/admin/pages/${pageKey}/restore`),
    onSuccess: (p) => {
      onSaved(p);
      setRestoring(false);
      toast.success("Default layout restored");
    },
    onError: (e) => toast.error(errorMessage(e, "Could not restore")),
  });
  const { move, dragProps, dragIndex } = useReorderable(sections, update);
  const info = editing ? TYPE_INFO[editing.type] : null;

  return (
    <div data-testid={`page-editor-${pageKey}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-stone">Drag to reorder · toggle the eye to hide · save to publish changes</p>
        <div className="flex flex-wrap gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" data-testid="page-editor-add-section-button" />}>
              <Plus className="h-4 w-4" /> Add section
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {ADDABLE.map((t) => (
                <DropdownMenuItem
                  key={t}
                  onClick={() => {
                    const s = blankSection(t);
                    update([...sections, s]);
                    setEditing(s);
                  }}
                  data-testid={`page-editor-add-${t}`}
                >
                  {TYPE_INFO[t].name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" onClick={() => setRestoring(true)} data-testid="page-editor-restore-button">
            <RotateCcw className="h-4 w-4" /> Restore defaults
          </Button>
          <Button onClick={() => save.mutate()} disabled={!dirty || save.isPending} data-testid="page-editor-save-button">
            <Save className="h-4 w-4" /> {save.isPending ? "Saving…" : dirty ? "Save changes" : "Saved"}
          </Button>
        </div>
      </div>
      {dirty && <p className="mb-3 rounded-md bg-cream px-3 py-2 text-xs text-gold-ink" data-testid="page-editor-unsaved">You have unsaved changes.</p>}
      <div className="overflow-hidden rounded-lg border border-line bg-white">
        {sections.map((s, i) => (
          <div
            key={s.id}
            {...dragProps(i)}
            className={cn("flex items-center gap-3 border-b border-line px-3 py-3 last:border-0 sm:px-4", !s.visible && "bg-champagne/50", dragIndex === i && "opacity-50")}
            data-testid={`page-section-row-${i}`}
          >
            <GripVertical className="hidden h-4 w-4 shrink-0 cursor-grab text-stone/60 sm:block" />
            <span className="w-6 font-mono text-xs text-stone">{String(i + 1).padStart(2, "0")}</span>
            <div className="min-w-0 flex-1">
              <p className={cn("truncate text-sm font-medium", !s.visible && "text-stone line-through")} data-testid={`page-section-title-${i}`}>
                {s.label || s.heading || TYPE_INFO[s.type]?.name}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="text-xs text-stone">{TYPE_INFO[s.type]?.name ?? s.type}</span>
                {s.system && (
                  <Badge variant="outline" className="text-[10px]">
                    <Lock className="h-2.5 w-2.5" /> Essential
                  </Badge>
                )}
                {!s.visible && <Badge variant="secondary" className="text-[10px]">Hidden</Badge>}
              </div>
            </div>
            <div className="flex items-center">
              <span className="mr-2 hidden items-center gap-2 sm:flex">
                {s.visible ? <Eye className="h-3.5 w-3.5 text-stone" /> : <EyeOff className="h-3.5 w-3.5 text-stone" />}
                <Switch checked={s.visible} onCheckedChange={(c: boolean) => update(sections.map((x) => (x.id === s.id ? { ...x, visible: c } : x)))} data-testid={`page-section-visible-switch-${i}`} />
              </span>
              <Button size="icon-sm" variant="ghost" className="sm:hidden" onClick={() => update(sections.map((x) => (x.id === s.id ? { ...x, visible: !x.visible } : x)))} aria-label="Toggle visibility">
                {s.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={() => move(i, i - 1)} aria-label="Move up" data-testid={`page-section-up-${i}`}>
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={() => move(i, i + 1)} aria-label="Move down" data-testid={`page-section-down-${i}`}>
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={() => setEditing(s)} aria-label="Edit section" data-testid={`page-section-edit-${i}`}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                disabled={s.system}
                title={s.system ? "Essential sections can be hidden but not deleted" : "Delete section"}
                onClick={() => setDeleting(s)}
                aria-label="Delete section"
                data-testid={`page-section-delete-${i}`}
              >
                <Trash2 className="h-3.5 w-3.5 text-destructive" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit section</DialogTitle>
            <DialogDescription>{info?.note ?? "Update text, media and buttons, then apply and save the page."}</DialogDescription>
          </DialogHeader>
          {editing && info && (
            <div className="space-y-5">
              <FormFields fields={[T("label", "Section name (admin only)"), ...info.fields]} value={editing} onChange={setEditing} prefix="section-form" />
              {info.items && <ItemsEditor items={editing.items} onChange={(items) => setEditing({ ...editing, items })} withImage={info.itemImage} hint={info.itemHint} />}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!editing) return;
                update(sections.map((x) => (x.id === editing.id ? editing : x)));
                setEditing(null);
              }}
              data-testid="section-form-apply-button"
            >
              Apply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this section?"
        description="It will be removed from the page when you save. You can restore the default layout at any time."
        onConfirm={() => {
          if (deleting) update(sections.filter((x) => x.id !== deleting.id));
          setDeleting(null);
        }}
      />
      <ConfirmDialog
        open={restoring}
        onOpenChange={setRestoring}
        title="Restore the default layout?"
        description="All sections on this page will be reset to the original MOTIF layout and copy. Your projects, media and enquiries are not affected."
        confirmLabel="Restore defaults"
        onConfirm={() => restore.mutate()}
        pending={restore.isPending}
      />
    </div>
  );
}
