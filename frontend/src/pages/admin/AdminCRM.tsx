import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { BellRing, CalendarClock, Mail, Phone, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import { errorMessage } from "@/lib/hooks";
import { CRM_STAGES, type Client, type ClientIn, type CrmStage, type CrmSummary, type OkOut, type ReminderResult } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AdminHeader, ConfirmDialog } from "@/components/admin/fields";

export const STAGE_STYLE: Record<CrmStage, string> = {
  Lead: "bg-cream text-gold-ink",
  "In Talks": "bg-[#E7EEF0] text-[#2F4A52]",
  "Proposal Sent": "bg-[#F1ECE1] text-[#6B5524]",
  "Active Client": "bg-[#E3F1E7] text-[#15803D]",
  "Past Client": "bg-champagne text-stone",
};

const EMPTY: ClientIn = { name: "", company: "", email: "", phone: "", service: "", source: "", stage: "Lead", deal_value: 0, next_follow_up: "", notes: "" };
const SOURCES = ["Website enquiry", "Instagram", "Referral", "LinkedIn", "Event", "Other"];

const money = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function day(d: string) {
  try {
    return format(new Date(`${d}T00:00:00`), "d MMM yyyy");
  } catch {
    return d;
  }
}

export default function AdminCRM() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [stage, setStage] = useState("all");
  const [editing, setEditing] = useState<{ id: string | null; draft: ClientIn } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const qs = new URLSearchParams();
  if (q) qs.set("q", q);
  if (stage !== "all") qs.set("stage", stage);
  const { data, isLoading } = useQuery({ queryKey: ["admin", "crm", "clients", q, stage], queryFn: () => apiGet<Client[]>(`/admin/crm/clients?${qs.toString()}`) });
  const { data: sum } = useQuery({ queryKey: ["admin", "crm", "summary"], queryFn: () => apiGet<CrmSummary>("/admin/crm/summary") });
  const today = sum?.today ?? "";

  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "crm"] });
  const save = useMutation({
    mutationFn: ({ id, body }: { id: string | null; body: ClientIn }) =>
      id ? apiPut<Client>(`/admin/crm/clients/${id}`, body) : apiPost<Client>("/admin/crm/clients", body),
    onSuccess: (_, v) => {
      refresh();
      setEditing(null);
      toast.success(v.id ? "Contact updated" : "Contact added");
    },
    onError: (e) => toast.error(errorMessage(e, "Could not save")),
  });
  const remind = useMutation({
    mutationFn: () => apiPost<ReminderResult>("/admin/crm/send-reminder"),
    onSuccess: (r) => (r.sent ? toast.success(`${r.message} to ${r.to}`) : toast.info(r.message)),
    onError: (e) => toast.error(errorMessage(e, "Could not send the reminder")),
  });
  const del = useMutation({
    mutationFn: (id: string) => apiDelete<OkOut>(`/admin/crm/clients/${id}`),
    onSuccess: () => {
      refresh();
      setDeleting(false);
      setEditing(null);
      toast.success("Contact deleted");
    },
  });

  const open = (c?: Client) => {
    if (!c) return setEditing({ id: null, draft: { ...EMPTY } });
    const { name, company, email, phone, service, source, stage: st, deal_value, next_follow_up, notes } = c;
    setEditing({ id: c.id, draft: { name, company, email, phone, service, source, stage: st, deal_value, next_follow_up, notes } });
  };
  const d = editing?.draft;
  const set = (patch: Partial<ClientIn>) => editing && setEditing({ ...editing, draft: { ...editing.draft, ...patch } });

  return (
    <div>
      <AdminHeader
        title="CRM"
        description="Your clients and leads in one simple pipeline. Click a stage to filter. Due follow-ups are emailed to you every morning at 8:30am IST."
        actions={
          <>
            <Button variant="outline" onClick={() => remind.mutate()} disabled={remind.isPending} data-testid="crm-send-reminder-button">
              <BellRing className="h-4 w-4" /> {remind.isPending ? "Sending…" : "Email today's reminder"}
            </Button>
            <Button onClick={() => open()} data-testid="crm-add-button">
              <Plus className="h-4 w-4" /> Add contact
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" data-testid="crm-pipeline">
        {(sum?.stages ?? CRM_STAGES.map((s) => ({ stage: s, count: 0, value: 0 }))).map((s) => (
          <button
            key={s.stage}
            onClick={() => setStage(stage === s.stage ? "all" : s.stage)}
            className={cn(
              "rounded-lg border bg-white p-4 text-left transition-[border-color,transform] duration-300 hover:-translate-y-0.5",
              stage === s.stage ? "border-gold ring-1 ring-gold" : "border-line hover:border-gold/60",
            )}
            data-testid={`crm-stage-${s.stage.toLowerCase().replace(/ /g, "-")}`}
          >
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", STAGE_STYLE[s.stage])}>{s.stage}</span>
            <p className="mt-3 text-2xl font-semibold" data-testid={`crm-stage-count-${s.stage.toLowerCase().replace(/ /g, "-")}`}>{s.count}</p>
            <p className="text-xs text-stone">{money(s.value)}</p>
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-sm">
        <span className="rounded-md border border-line bg-white px-3 py-2" data-testid="crm-open-value">
          Open pipeline: <strong>{money(sum?.open_pipeline_value ?? 0)}</strong>
        </span>
        <span className={cn("rounded-md border px-3 py-2", sum?.follow_ups_due ? "border-gold/40 bg-cream text-gold-ink" : "border-line bg-white")} data-testid="crm-follow-ups-due">
          <CalendarClock className="mr-1 inline h-4 w-4" /> {sum?.follow_ups_due ?? 0} follow-up{sum?.follow_ups_due === 1 ? "" : "s"} due
        </span>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, company, email or notes" className="pl-9" data-testid="crm-search-input" />
        </div>
        <Select value={stage} onValueChange={setStage}>
          <SelectTrigger className="sm:w-48" data-testid="crm-stage-filter">
            <SelectValue>{(v) => (v === "all" ? "All stages" : String(v))}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All stages</SelectItem>
            {CRM_STAGES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="mt-4 overflow-hidden rounded-lg border border-line bg-white" data-testid="crm-list">
        <div className="hidden grid-cols-12 gap-3 border-b border-line bg-champagne/50 px-4 py-2.5 text-[11px] uppercase tracking-wider text-stone md:grid">
          <span className="col-span-4">Contact</span>
          <span className="col-span-2">Stage</span>
          <span className="col-span-2">Value</span>
          <span className="col-span-2">Next follow-up</span>
          <span className="col-span-2">Service</span>
        </div>
        {isLoading && <p className="p-6 text-sm text-stone">Loading…</p>}
        {(data ?? []).map((c, i) => {
          const overdue = c.next_follow_up && today && c.next_follow_up <= today && c.stage !== "Past Client";
          return (
            <button key={c.id} onClick={() => open(c)} className="grid w-full grid-cols-2 gap-x-3 gap-y-1 border-b border-line px-4 py-3.5 text-left text-sm last:border-0 hover:bg-champagne/40 md:grid-cols-12" data-testid={`crm-row-${i}`}>
              <span className="col-span-2 min-w-0 md:col-span-4">
                <span className="block truncate font-medium" data-testid={`crm-row-name-${i}`}>{c.name}</span>
                <span className="block truncate text-xs text-stone">{c.company || c.email || "—"}</span>
              </span>
              <span className="md:col-span-2">
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", STAGE_STYLE[c.stage])} data-testid={`crm-row-stage-${i}`}>{c.stage}</span>
              </span>
              <span className="text-right md:col-span-2 md:text-left">{c.deal_value ? money(c.deal_value) : "—"}</span>
              <span className={cn("text-xs md:col-span-2 md:text-sm", overdue ? "font-medium text-destructive" : "text-stone")}>
                {c.next_follow_up ? `${overdue ? "Due " : ""}${day(c.next_follow_up)}` : "No follow-up"}
              </span>
              <span className="truncate text-right text-xs text-stone md:col-span-2 md:text-left md:text-sm">{c.service || "—"}</span>
            </button>
          );
        })}
        {!isLoading && (data ?? []).length === 0 && (
          <p className="p-10 text-center text-sm text-stone" data-testid="crm-empty">
            No contacts yet. Add one, or use “Add to CRM” on any enquiry.
          </p>
        )}
      </div>

      <Sheet open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>{editing?.id ? d?.name || "Contact" : "New contact"}</SheetTitle>
            <SheetDescription>Private to you — never shown on the website.</SheetDescription>
          </SheetHeader>
          {d && (
            <form
              id="crm-form"
              className="grid gap-4 px-4 pb-4 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (editing) save.mutate({ id: editing.id, body: { ...d, deal_value: Number(d.deal_value) || 0 } });
              }}
            >
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="crm-name">Name *</Label>
                <Input id="crm-name" required value={d.name} onChange={(e) => set({ name: e.target.value })} data-testid="crm-form-name-input" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="crm-company">Company</Label>
                <Input id="crm-company" value={d.company} onChange={(e) => set({ company: e.target.value })} data-testid="crm-form-company-input" />
              </div>
              <div className="space-y-1.5">
                <Label>Stage</Label>
                <Select value={d.stage} onValueChange={(v: string) => set({ stage: v as CrmStage })}>
                  <SelectTrigger className="w-full" data-testid="crm-form-stage-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CRM_STAGES.map((s) => (
                      <SelectItem key={s} value={s} data-testid={`crm-form-stage-option-${s.toLowerCase().replace(/ /g, "-")}`}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="crm-email">Email</Label>
                <Input id="crm-email" type="email" value={d.email} onChange={(e) => set({ email: e.target.value })} data-testid="crm-form-email-input" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="crm-phone">Phone</Label>
                <Input id="crm-phone" value={d.phone} onChange={(e) => set({ phone: e.target.value })} data-testid="crm-form-phone-input" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="crm-value">Deal value (₹)</Label>
                <Input id="crm-value" type="number" min={0} step="any" value={d.deal_value || ""} onChange={(e) => set({ deal_value: Number(e.target.value) })} data-testid="crm-form-value-input" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="crm-follow">Next follow-up</Label>
                <Input id="crm-follow" type="date" value={d.next_follow_up} onChange={(e) => set({ next_follow_up: e.target.value })} data-testid="crm-form-follow-up-input" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="crm-service">Service</Label>
                <Input id="crm-service" value={d.service} onChange={(e) => set({ service: e.target.value })} data-testid="crm-form-service-input" />
              </div>
              <div className="space-y-1.5">
                <Label>Source</Label>
                <Select value={d.source} onValueChange={(v: string) => set({ source: v })}>
                  <SelectTrigger className="w-full" data-testid="crm-form-source-select">
                    <SelectValue>{(v) => (v ? String(v) : "Select…")}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {SOURCES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="crm-notes">Notes</Label>
                <Textarea id="crm-notes" rows={6} value={d.notes} onChange={(e) => set({ notes: e.target.value })} data-testid="crm-form-notes-input" />
              </div>
              {editing?.id && (d.email || d.phone) && (
                <div className="flex flex-wrap gap-2 sm:col-span-2">
                  {d.email && (
                    <a href={`mailto:${d.email}`} className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm hover:border-gold">
                      <Mail className="h-4 w-4 text-gold" /> Email
                    </a>
                  )}
                  {d.phone && (
                    <a href={`tel:${d.phone}`} className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm hover:border-gold">
                      <Phone className="h-4 w-4 text-gold" /> Call
                    </a>
                  )}
                </div>
              )}
            </form>
          )}
          <SheetFooter className="flex-row justify-between border-t border-line">
            {editing?.id ? (
              <Button variant="destructive" onClick={() => setDeleting(true)} data-testid="crm-form-delete-button">
                <Trash2 className="h-4 w-4" /> Delete
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" form="crm-form" disabled={save.isPending} data-testid="crm-form-save-button">
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Delete this contact?"
        description="The contact and its notes will be removed from your CRM. The original enquiry (if any) is kept."
        onConfirm={() => editing?.id && del.mutate(editing.id)}
        pending={del.isPending}
      />
    </div>
  );
}
