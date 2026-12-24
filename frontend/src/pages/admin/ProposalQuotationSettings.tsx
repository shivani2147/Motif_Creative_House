import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { MediaField } from "@/components/admin/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiGet, apiPut } from "@/lib/api";
import { errorMessage } from "@/lib/hooks";
import type { ProposalDocumentKind, ProposalQuotationSettings, ProposalSection } from "@/lib/proposalTypes";

const SETTINGS_URL = "/admin/proposal-quotation-management/settings";
const KINDS: ProposalDocumentKind[] = ["proposal", "quotation"];

function makeSection(title = "New section"): ProposalSection {
  return { id: crypto.randomUUID(), title, content: "" };
}

function Field({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input type={type} value={value} onChange={(event) => onChange(event.currentTarget.value)} />
    </div>
  );
}

export default function ProposalQuotationSettings({ onBack }: { onBack: () => void }) {
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState<ProposalQuotationSettings | null>(null);
  const query = useQuery({
    queryKey: ["admin", "proposal-quotation-settings"],
    queryFn: () => apiGet<ProposalQuotationSettings>(SETTINGS_URL),
  });

  useEffect(() => {
    if (query.data) setSettings(query.data);
  }, [query.data]);

  const save = useMutation({
    mutationFn: (body: ProposalQuotationSettings) => apiPut<ProposalQuotationSettings>(SETTINGS_URL, body),
    onSuccess: async (updated) => {
      setSettings(updated);
      await queryClient.invalidateQueries({ queryKey: ["admin", "proposal-quotation-settings"] });
      toast.success("Document defaults saved");
    },
    onError: (error) => toast.error(errorMessage(error, "Could not save document defaults")),
  });

  const patch = <K extends keyof ProposalQuotationSettings>(key: K, value: ProposalQuotationSettings[K]) => {
    setSettings((current) => current ? { ...current, [key]: value } : current);
  };
  const patchSection = (kind: ProposalDocumentKind, index: number, patchValue: Partial<ProposalSection>) => {
    if (!settings) return;
    patch("default_sections", {
      ...settings.default_sections,
      [kind]: settings.default_sections[kind].map((section, currentIndex) =>
        currentIndex === index ? { ...section, ...patchValue } : section,
      ),
    });
  };

  if (query.isLoading || !settings) {
    return (
      <div className="space-y-4">
        <Button type="button" variant="ghost" onClick={onBack}><ArrowLeft className="h-4 w-4" /> Back</Button>
        {query.isError
          ? <p className="text-sm text-red-700">{errorMessage(query.error, "Could not load document defaults")}</p>
          : <p className="text-sm text-stone">Loading document defaults…</p>}
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="proposal-quotation-settings">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Button type="button" variant="ghost" className="-ml-3 mb-2" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" /> Back to documents
          </Button>
          <h1 className="text-2xl font-semibold">Document defaults</h1>
          <p className="mt-1 text-sm text-stone">Changes apply to new documents only.</p>
        </div>
        <Button type="button" onClick={() => save.mutate(settings)} disabled={save.isPending} data-testid="proposal-settings-save">
          <Save className="h-4 w-4" /> {save.isPending ? "Saving…" : "Save defaults"}
        </Button>
      </div>

      <section className="space-y-5 rounded-lg border border-line bg-white p-5 sm:p-6">
        <h2 className="font-semibold">Business details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Business name" value={settings.business_name} onChange={(value) => patch("business_name", value)} />
          <Field label="Tagline" value={settings.tagline} onChange={(value) => patch("tagline", value)} />
          <Field label="Business email" value={settings.email} onChange={(value) => patch("email", value)} />
          <Field label="Business phone" value={settings.phone} onChange={(value) => patch("phone", value)} />
          <div className="sm:col-span-2">
            <MediaField label="Business logo" value={settings.logo_url} onChange={(value) => patch("logo_url", value)} kind="image" testId="proposal-settings-logo" />
          </div>
        </div>
      </section>

      <section className="space-y-5 rounded-lg border border-line bg-white p-5 sm:p-6">
        <h2 className="font-semibold">Default terms and tax</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Default payment terms</Label>
            <Textarea value={settings.default_payment_terms} onChange={(event) => patch("default_payment_terms", event.currentTarget.value)} rows={4} />
          </div>
          <div className="space-y-2">
            <Label>Default terms & conditions</Label>
            <Textarea value={settings.default_terms} onChange={(event) => patch("default_terms", event.currentTarget.value)} rows={4} />
          </div>
          <Field label="Default GST / tax (%)" type="number" value={String(settings.default_gst_percent)} onChange={(value) => patch("default_gst_percent", Math.max(0, Number(value) || 0))} />
        </div>
      </section>

      {KINDS.map((kind) => (
        <section key={kind} className="space-y-4 rounded-lg border border-line bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Default {kind} content</h2>
              <p className="mt-1 text-xs text-stone">Used for new {kind}s; saved documents are not changed.</p>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={() => patch("default_sections", {
              ...settings.default_sections,
              [kind]: [...settings.default_sections[kind], makeSection()],
            })}>
              <Plus className="h-4 w-4" /> Add section
            </Button>
          </div>
          <div className="space-y-3">
            {settings.default_sections[kind].map((section, index) => (
              <div key={section.id} className="grid gap-3 rounded-md border border-line p-3 sm:grid-cols-[minmax(160px,0.35fr)_minmax(0,1fr)_auto]">
                <Input aria-label={`${kind} default section ${index + 1} title`} value={section.title} onChange={(event) => patchSection(kind, index, { title: event.currentTarget.value })} />
                <Textarea aria-label={`${kind} default section ${index + 1} content`} value={section.content} onChange={(event) => patchSection(kind, index, { content: event.currentTarget.value })} rows={2} />
                <Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove ${kind} default section ${section.title}`} onClick={() => patch("default_sections", {
                  ...settings.default_sections,
                  [kind]: settings.default_sections[kind].filter((_, currentIndex) => currentIndex !== index),
                })}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}