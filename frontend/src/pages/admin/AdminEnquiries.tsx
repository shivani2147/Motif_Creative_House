import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Mail, Phone, Search, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { errorMessage } from "@/lib/hooks";
import { ENQUIRY_STATUSES, type Client, type Enquiry, type EnquiryStatus, type OkOut } from "@/lib/types";
import { AdminHeader, ConfirmDialog } from "@/components/admin/fields";

const STATUS_STYLE: Record<EnquiryStatus, string> = {
  New: "bg-gold text-white",
  Contacted: "bg-cream text-gold-ink",
  "In Discussion": "bg-[#E7EEF0] text-[#2F4A52]",
  Won: "bg-[#E3F1E7] text-[#15803D]",
  Lost: "bg-[#F1E6E4] text-[#8A3A2E]",
};

function when(d: string) {
  try {
    return format(new Date(d), "d MMM yyyy, HH:mm");
  } catch {
    return d;
  }
}

export default function AdminEnquiries() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const qs = new URLSearchParams();
  if (q) qs.set("q", q);
  if (status !== "all") qs.set("status", status);
  const { data, isLoading } = useQuery({ queryKey: ["admin", "enquiries", q, status], queryFn: () => apiGet<Enquiry[]>(`/admin/enquiries?${qs.toString()}`) });
  const openId = params.get("id");
  const active = (data ?? []).find((e) => e.id === openId) ?? null;
  const [notes, setNotes] = useState("");
  const [deleting, setDeleting] = useState(false);
  useEffect(() => setNotes(active?.notes ?? ""), [active?.id, active?.notes]);
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin", "enquiries"] });
    qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
  };
  const patch = useMutation({
    mutationFn: (body: { status?: EnquiryStatus; notes?: string }) => apiPatch<Enquiry>(`/admin/enquiries/${active?.id}`, body),
    onSuccess: () => {
      refresh();
      toast.success("Enquiry updated");
    },
    onError: (e) => toast.error(errorMessage(e, "Could not update")),
  });
  const toCrm = useMutation({
    mutationFn: () => apiPost<Client>(`/admin/crm/from-enquiry/${active?.id}`),
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ["admin", "crm"] });
      toast.success(`${c.name} is in your CRM`, { action: { label: "Open CRM", onClick: () => navigate("/admin/crm") } });
    },
    onError: (e) => toast.error(errorMessage(e, "Could not add to CRM")),
  });
  const del = useMutation({
    mutationFn: () => apiDelete<OkOut>(`/admin/enquiries/${active?.id}`),
    onSuccess: () => {
      refresh();
      setDeleting(false);
      setParams({});
      toast.success("Enquiry deleted");
    },
  });
  return (
    <div>
      <AdminHeader title="Enquiries" description="Private submissions from your contact form. Only you can see these." />
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, company, email, service, package or message" className="pl-9" data-testid="enquiries-search-input" />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="sm:w-48" data-testid="enquiries-status-filter">
            <SelectValue>{(v) => (v === "all" ? "All statuses" : String(v))}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {ENQUIRY_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="mt-6 overflow-hidden rounded-lg border border-line bg-white" data-testid="enquiries-list">
        {isLoading && <p className="p-6 text-sm text-stone">Loading…</p>}
        {(data ?? []).map((e, i) => (
          <button key={e.id} onClick={() => setParams({ id: e.id })} className="flex w-full items-center gap-4 border-b border-line px-4 py-4 text-left last:border-0 hover:bg-champagne/50" data-testid={`enquiry-row-${i}`}>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {e.full_name}
                {e.company && <span className="font-normal text-stone"> · {e.company}</span>}
              </p>
              <p className="mt-0.5 truncate text-xs text-stone">
                {[e.service || "General", e.selected_package, e.budget || "Budget n/a", when(e.created_at)].filter(Boolean).join(" · ")}
              </p>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${STATUS_STYLE[e.status]}`}>{e.status}</span>
          </button>
        ))}
        {!isLoading && (data ?? []).length === 0 && <p className="p-10 text-center text-sm text-stone" data-testid="enquiries-empty">No enquiries match.</p>}
      </div>

      <Sheet open={!!active} onOpenChange={(o) => !o && setParams({})}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          {active && (
            <>
              <SheetHeader>
                <SheetTitle data-testid="enquiry-detail-name">{active.full_name}</SheetTitle>
                <SheetDescription>Received {when(active.created_at)}</SheetDescription>
              </SheetHeader>
              <div className="space-y-6 px-4 pb-8">
                <div className="flex flex-wrap gap-2">
                  <a href={`mailto:${active.email}`} className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm hover:border-gold" data-testid="enquiry-detail-email">
                    <Mail className="h-4 w-4 text-gold" /> {active.email}
                  </a>
                  {active.phone && (
                    <a href={`tel:${active.phone}`} className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm hover:border-gold">
                      <Phone className="h-4 w-4 text-gold" /> {active.phone}
                    </a>
                  )}
                </div>
                <dl className="grid grid-cols-2 gap-4 text-sm">
                  {[["Company", active.company], ["Service", active.service], ["Selected package", active.selected_package], ["Budget", active.budget], ["Timeline", active.timeline]].map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-xs text-stone">{k}</dt>
                      <dd className="mt-0.5">{v || "—"}</dd>
                    </div>
                  ))}
                </dl>
                <div>
                  <p className="text-xs text-stone">Project description</p>
                  <p className="mt-1 whitespace-pre-line rounded-md bg-champagne/60 p-3 text-sm" data-testid="enquiry-detail-description">{active.description}</p>
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select value={active.status} onValueChange={(v: string) => patch.mutate({ status: v as EnquiryStatus })}>
                    <SelectTrigger className="w-full" data-testid="enquiry-detail-status-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ENQUIRY_STATUSES.map((s) => (
                        <SelectItem key={s} value={s} data-testid={`enquiry-status-option-${s.toLowerCase().replace(/ /g, "-")}`}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Badge variant="outline" className="mt-1">Current: {active.status}</Badge>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="enquiry-notes">Private notes</Label>
                  <Textarea id="enquiry-notes" rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} data-testid="enquiry-detail-notes-input" />
                  <Button size="sm" onClick={() => patch.mutate({ notes })} disabled={patch.isPending || notes === active.notes} data-testid="enquiry-detail-save-notes-button">
                    Save notes
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => toCrm.mutate()} disabled={toCrm.isPending} data-testid="enquiry-detail-add-crm-button">
                    <UserPlus className="h-4 w-4" /> Add to CRM
                  </Button>
                  <Button variant="destructive" onClick={() => setDeleting(true)} data-testid="enquiry-detail-delete-button">
                    <Trash2 className="h-4 w-4" /> Delete enquiry
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
      <ConfirmDialog open={deleting} onOpenChange={setDeleting} title="Delete this enquiry?" description="This permanently removes the enquiry and its notes." onConfirm={() => del.mutate()} pending={del.isPending} />
    </div>
  );
}
