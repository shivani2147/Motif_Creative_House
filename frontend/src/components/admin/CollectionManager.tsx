import { useState, type DragEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, GripVertical, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import { errorMessage } from "@/lib/hooks";
import type { CollectionName, OkOut } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ConfirmDialog, FormFields, MediaThumb, type FieldDef } from "./fields";

type Item = { id: string; published?: boolean; featured?: boolean } & Record<string, unknown>;

export function useReorderable<T>(items: T[], onCommit: (next: T[]) => void) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    onCommit(next);
  };
  const dragProps = (i: number) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => {
      setDragIndex(i);
      e.dataTransfer.effectAllowed = "move";
    },
    onDragOver: (e: DragEvent) => e.preventDefault(),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      if (dragIndex !== null) move(dragIndex, i);
      setDragIndex(null);
    },
    onDragEnd: () => setDragIndex(null),
  });
  return { move, dragProps, dragIndex };
}

export default function CollectionManager<TIn extends object>({
  resource,
  noun,
  fields,
  empty,
  titleOf,
  subtitleOf,
  thumbOf,
  toggles = ["published"],
  rowActions,
}: {
  resource: CollectionName;
  noun: string;
  fields: FieldDef[];
  empty: TIn;
  titleOf: (i: Item) => string;
  subtitleOf?: (i: Item) => string;
  thumbOf?: (i: Item) => string;
  toggles?: ("published" | "featured")[];
  rowActions?: (i: Item, index: number) => ReactNode;
}) {
  const qc = useQueryClient();
  const key = ["admin", resource];
  const { data, isLoading } = useQuery({ queryKey: key, queryFn: () => apiGet<Item[]>(`/admin/${resource}`) });
  const [editing, setEditing] = useState<{ id: string | null; draft: TIn } | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const items = data ?? [];

  const refresh = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ["public"] });
    qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
  };
  const save = useMutation({
    mutationFn: ({ id, body }: { id: string | null; body: unknown }) =>
      id ? apiPut<Item>(`/admin/${resource}/${id}`, body) : apiPost<Item>(`/admin/${resource}`, body),
    onSuccess: (_, v) => {
      refresh();
      setEditing(null);
      toast.success(v.id ? `${noun} updated` : `${noun} created`);
    },
    onError: (e) => toast.error(errorMessage(e, "Could not save")),
  });
  const quick = useMutation({
    mutationFn: (item: Item) => apiPut<Item>(`/admin/${resource}/${item.id}`, item),
    onSuccess: () => refresh(),
    onError: (e) => toast.error(errorMessage(e, "Could not update")),
  });
  const del = useMutation({
    mutationFn: (id: string) => apiDelete<OkOut>(`/admin/${resource}/${id}`),
    onSuccess: () => {
      refresh();
      setDeleting(null);
      toast.success(`${noun} deleted`);
    },
    onError: (e) => toast.error(errorMessage(e, "Could not delete")),
  });
  const reorder = useMutation({
    mutationFn: (ids: string[]) => apiPost<OkOut>(`/admin/${resource}/reorder`, { ids }),
    onSuccess: () => {
      refresh();
      toast.success("Order saved");
    },
  });
  const { move, dragProps, dragIndex } = useReorderable(items, (next) => {
    qc.setQueryData(key, next);
    reorder.mutate(next.map((x) => x.id));
  });

  const openEdit = (item?: Item) => {
    if (!item) return setEditing({ id: null, draft: { ...empty } });
    const draft = { ...empty } as Record<string, unknown>;
    Object.keys(empty).forEach((k) => (draft[k] = item[k] ?? draft[k]));
    setEditing({ id: item.id, draft: draft as TIn });
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-stone">
          {items.length} {items.length === 1 ? noun.toLowerCase() : `${noun.toLowerCase()}s`} · drag rows or use arrows to reorder
        </p>
        <Button onClick={() => openEdit()} data-testid={`${resource}-add-button`}>
          <Plus className="h-4 w-4" /> Add {noun.toLowerCase()}
        </Button>
      </div>
      <div className="overflow-hidden rounded-lg border border-line bg-white" data-testid={`${resource}-list`}>
        {isLoading && <p className="p-6 text-sm text-stone">Loading…</p>}
        {!isLoading && items.length === 0 && <p className="p-10 text-center text-sm text-stone">Nothing here yet.</p>}
        {items.map((item, i) => (
          <div
            key={item.id}
            {...dragProps(i)}
            className={cn("flex items-center gap-3 border-b border-line px-3 py-3 last:border-0 sm:px-4", dragIndex === i && "opacity-50")}
            data-testid={`${resource}-row-${i}`}
          >
            <GripVertical className="hidden h-4 w-4 shrink-0 cursor-grab text-stone/60 sm:block" />
            {thumbOf && <MediaThumb url={thumbOf(item)} className="h-12 w-16 shrink-0 rounded border border-line" />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium" data-testid={`${resource}-row-title-${i}`}>{titleOf(item)}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {subtitleOf && <span className="truncate text-xs text-stone">{subtitleOf(item)}</span>}
                {toggles.includes("published") && (
                  <Badge variant={item.published ? "default" : "outline"} className="text-[10px]">{item.published ? "Published" : "Draft"}</Badge>
                )}
                {item.featured && <Badge variant="secondary" className="text-[10px]"><Star className="h-3 w-3" /> Featured</Badge>}
              </div>
            </div>
            <div className="hidden items-center gap-4 md:flex">
              {toggles.map((t) => (
                <label key={t} className="flex items-center gap-2 text-xs capitalize text-stone">
                  {t}
                  <Switch checked={Boolean(item[t])} onCheckedChange={(c: boolean) => quick.mutate({ ...item, [t]: c })} data-testid={`${resource}-row-${t}-switch-${i}`} />
                </label>
              ))}
            </div>
            <div className="flex items-center">
              {rowActions?.(item, i)}
              <Button size="icon-sm" variant="ghost" onClick={() => move(i, i - 1)} aria-label="Move up" data-testid={`${resource}-row-up-${i}`}>
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={() => move(i, i + 1)} aria-label="Move down" data-testid={`${resource}-row-down-${i}`}>
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={() => openEdit(item)} aria-label="Edit" data-testid={`${resource}-row-edit-${i}`}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={() => setDeleting(item)} aria-label="Delete" data-testid={`${resource}-row-delete-${i}`}>
                <Trash2 className="h-3.5 w-3.5 text-destructive" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Sheet open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>{editing?.id ? `Edit ${noun.toLowerCase()}` : `New ${noun.toLowerCase()}`}</SheetTitle>
            <SheetDescription>Changes go live as soon as you save (published items only).</SheetDescription>
          </SheetHeader>
          {editing && (
            <form
              id={`${resource}-form`}
              className="px-4 pb-4"
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate({ id: editing.id, body: editing.draft });
              }}
            >
              <FormFields fields={fields} value={editing.draft} onChange={(d) => setEditing({ ...editing, draft: d })} prefix={`${resource}-form`} />
            </form>
          )}
          <SheetFooter className="border-t border-line">
            <Button type="submit" form={`${resource}-form`} disabled={save.isPending} data-testid={`${resource}-form-save-button`}>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete this ${noun.toLowerCase()}?`}
        description={`“${deleting ? titleOf(deleting) : ""}” will be removed permanently. Uploaded media stays in your library.`}
        onConfirm={() => deleting && del.mutate(deleting.id)}
        pending={del.isPending}
      />
    </div>
  );
}
