import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiGet, apiPost, apiPut } from "@/lib/api";
import { errorMessage } from "@/lib/hooks";
import type { ContactSettings, NavLabels, OkOut, Settings } from "@/lib/types";
import { AdminHeader, FormFields, type FieldDef } from "@/components/admin/fields";
import PageEditor from "@/components/admin/PageEditor";
import { useMe } from "@/components/admin/AdminLayout";

function Card({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-white p-5 sm:p-6">
      <h2 className="text-sm font-semibold">{title}</h2>
      {description && <p className="mt-1 text-xs text-stone">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function useSettingsDraft() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin", "settings"], queryFn: () => apiGet<Settings>("/admin/settings") });
  const [draft, setDraft] = useState<Settings | null>(null);
  useEffect(() => {
    if (data) setDraft(data);
  }, [data]);
  const save = useMutation({
    mutationFn: (s: Settings) => apiPut<Settings>("/admin/settings", s),
    onSuccess: (s) => {
      qc.setQueryData(["admin", "settings"], s);
      qc.invalidateQueries({ queryKey: ["public"] });
      toast.success("Settings saved — live on the website");
    },
    onError: (e) => toast.error(errorMessage(e, "Could not save settings")),
  });
  return { draft, setDraft, save };
}

function SaveBar({ onSave, pending, testId }: { onSave: () => void; pending: boolean; testId: string }) {
  return (
    <div className="sticky bottom-4 z-10 mt-6 flex justify-end">
      <Button onClick={onSave} disabled={pending} className="shadow-lg" data-testid={testId}>
        {pending ? "Saving…" : "Save changes"}
      </Button>
    </div>
  );
}

const NAV_FIELDS: FieldDef[] = (["home", "work", "ai_films", "digital_solutions", "case_studies", "about", "contact"] as const).map((k) => ({
  key: k,
  label: k.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()),
  type: "text",
}));

function ColorField({ label, value, onChange, testId }: { label: string; value: string; onChange: (v: string) => void; testId: string }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex items-center gap-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="h-9 w-12 cursor-pointer rounded border border-line" data-testid={`${testId}-picker`} />
        <Input value={value} onChange={(e) => onChange(e.target.value)} className="font-mono" data-testid={`${testId}-input`} />
      </div>
    </div>
  );
}

export function AdminSettings() {
  const { draft, setDraft, save } = useSettingsDraft();
  const [downloading, setDownloading] = useState(false);
  if (!draft) return <p className="text-sm text-stone">Loading…</p>;
  const set = (patch: Partial<Settings>) => setDraft({ ...draft, ...patch });
  const backup = async () => {
    setDownloading(true);
    try {
      const data = await apiGet<unknown>("/admin/backup");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `motif-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      toast.error(errorMessage(e, "Backup failed"));
    } finally {
      setDownloading(false);
    }
  };
  return (
    <div>
      <AdminHeader
        title="Website Settings"
        description="Branding, colours, typography, SEO, navigation, footer and legal pages."
        actions={
          <Button variant="outline" onClick={backup} disabled={downloading} data-testid="settings-backup-button">
            <Download className="h-4 w-4" /> {downloading ? "Preparing…" : "Download backup"}
          </Button>
        }
      />
      <div className="space-y-6">
        <Card title="Brand">
          <FormFields
            prefix="settings-brand"
            value={draft}
            onChange={setDraft}
            fields={[
              { key: "site_name", label: "Site name", type: "text" },
              { key: "tagline", label: "Tagline", type: "text" },
              { key: "logo_url", label: "Logo (leave empty to use the MOTIF wordmark)", type: "image" },
              { key: "favicon_url", label: "Favicon (PNG or ICO)", type: "image" },
            ]}
          />
        </Card>
        <Card title="Colours & typography" description="Applied across the public website.">
          <div className="grid gap-5 sm:grid-cols-3">
            <ColorField label="Accent (gold)" value={draft.accent_color} onChange={(v) => set({ accent_color: v })} testId="settings-accent-color" />
            <ColorField label="Background (ivory)" value={draft.background_color} onChange={(v) => set({ background_color: v })} testId="settings-background-color" />
            <ColorField label="Text (charcoal)" value={draft.text_color} onChange={(v) => set({ text_color: v })} testId="settings-text-color" />
          </div>
          <div className="mt-5">
            <FormFields
              prefix="settings-type"
              value={draft}
              onChange={setDraft}
              fields={[
                { key: "heading_font", label: "Heading font", type: "select", options: ["Playfair Display", "Lora"] },
                { key: "body_font", label: "Body font", type: "select", options: ["DM Sans", "Manrope", "Instrument Sans"] },
              ]}
            />
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="mt-4"
            onClick={() => set({ accent_color: "#9E7B35", background_color: "#FAF8F5", text_color: "#1F1E1D", heading_font: "Playfair Display", body_font: "DM Sans" })}
            data-testid="settings-reset-theme-button"
          >
            Reset to MOTIF defaults
          </Button>
        </Card>
        <Card title="SEO & social sharing" description="Shown in search results and when your link is shared on WhatsApp, LinkedIn and more.">
          <FormFields
            prefix="settings-seo"
            value={draft}
            onChange={setDraft}
            fields={[
              { key: "seo_title", label: "SEO title", type: "text", wide: true },
              { key: "meta_description", label: "Meta description", type: "textarea" },
              { key: "og_image_url", label: "Social sharing image (1200×630 recommended)", type: "image" },
            ]}
          />
        </Card>
        <Card title="Navigation labels">
          <FormFields<NavLabels> prefix="settings-nav" value={draft.nav} onChange={(nav) => set({ nav })} fields={NAV_FIELDS} />
        </Card>
        <Card title="Portfolio categories" description="Filter tabs on the Work page and options when adding a project.">
          <FormFields prefix="settings-categories" value={draft} onChange={setDraft} fields={[{ key: "portfolio_categories", label: "Categories", type: "list" }]} />
        </Card>
        <Card title="Footer & legal pages">
          <FormFields
            prefix="settings-legal"
            value={draft}
            onChange={setDraft}
            fields={[
              { key: "footer_text", label: "Footer text", type: "textarea" },
              { key: "privacy_policy", label: "Privacy Policy (/privacy)", type: "textarea" },
              { key: "terms", label: "Terms (/terms)", type: "textarea" },
            ]}
          />
        </Card>
      </div>
      <SaveBar onSave={() => save.mutate(draft)} pending={save.isPending} testId="settings-save-button" />
    </div>
  );
}

export function AdminContact() {
  const { draft, setDraft, save } = useSettingsDraft();
  if (!draft) return <p className="text-sm text-stone">Loading…</p>;
  const setContact = (contact: ContactSettings) => setDraft({ ...draft, contact });
  return (
    <div>
      <AdminHeader title="Manage Contact Details" description="Business email, WhatsApp, social links, meeting booking and enquiry form options." />
      <div className="space-y-6">
        <Card title="Contact details">
          <FormFields<ContactSettings>
            prefix="contact"
            value={draft.contact}
            onChange={setContact}
            fields={[
              { key: "email", label: "Business email", type: "text" },
              { key: "whatsapp", label: "WhatsApp number (with country code)", type: "text" },
              { key: "phone", label: "Phone (optional)", type: "text" },
              { key: "location", label: "Location line", type: "text" },
              { key: "instagram_url", label: "Instagram URL", type: "text" },
              { key: "linkedin_url", label: "LinkedIn URL", type: "text" },
              { key: "booking_url", label: "Meeting booking URL (Calendly / Cal.com)", type: "text", wide: true },
            ]}
          />
        </Card>
        <Card title="Enquiry form settings">
          <FormFields<ContactSettings>
            prefix="contact-form"
            value={draft.contact}
            onChange={setContact}
            fields={[
              { key: "form_enabled", label: "Accept new enquiries", type: "switch" },
              { key: "alerts_enabled", label: "Email me when an enquiry arrives", type: "switch" },
              { key: "followup_reminders", label: "Email me each morning (8:30am IST) with CRM follow-ups due", type: "switch" },
              { key: "alert_email", label: "Alert & reminder email address (private, never shown on the website)", type: "text" },
              { key: "success_message", label: "Confirmation message shown to visitors", type: "textarea" },
              { key: "services", label: "Service options", type: "list" },
              { key: "budgets", label: "Budget options", type: "list" },
              { key: "timelines", label: "Timeline options", type: "list" },
            ]}
          />
        </Card>
      </div>
      <SaveBar onSave={() => save.mutate(draft)} pending={save.isPending} testId="contact-save-button" />
      <div className="mt-10">
        <h2 className="mb-4 text-sm font-semibold">Contact page sections</h2>
        <PageEditor pageKey="contact" title="Contact page" />
      </div>
    </div>
  );
}

export function AdminAccount() {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const [form, setForm] = useState({ current_password: "", new_password: "", confirm: "" });
  const change = useMutation({
    mutationFn: () => apiPost<OkOut>("/auth/change-password", { current_password: form.current_password, new_password: form.new_password }),
    onSuccess: () => {
      setForm({ current_password: "", new_password: "", confirm: "" });
      qc.invalidateQueries({ queryKey: ["admin", "me"] });
      toast.success("Password changed. Other sessions were signed out.");
    },
    onError: (e) => toast.error(errorMessage(e, "Could not change password")),
  });
  const mismatch = form.confirm.length > 0 && form.confirm !== form.new_password;
  return (
    <div>
      <AdminHeader title="Admin Account" description="Your private owner account. There is no public registration." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Account">
          <p className="text-sm">
            Username: <span className="font-mono" data-testid="account-username">{me?.username}</span>
          </p>
          {me?.must_change_password && (
            <p className="mt-3 rounded-md bg-cream px-3 py-2 text-sm text-gold-ink" data-testid="account-temp-password-warning">
              You're using the temporary password. Please set a new one.
            </p>
          )}
          <p className="mt-4 text-xs text-stone">Passwords are stored as salted scrypt hashes. Sessions are secure, http-only cookies that expire after 7 days.</p>
        </Card>
        <Card title="Change password" description="At least 10 characters.">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!mismatch) change.mutate();
            }}
            data-testid="change-password-form"
          >
            {(
              [
                ["current_password", "Current password", "current-password"],
                ["new_password", "New password", "new-password"],
                ["confirm", "Confirm new password", "new-password"],
              ] as const
            ).map(([k, l, ac]) => (
              <div key={k} className="space-y-2">
                <Label htmlFor={k}>{l}</Label>
                <Input
                  id={k}
                  type="password"
                  required
                  minLength={k === "current_password" ? 1 : 10}
                  autoComplete={ac}
                  value={form[k]}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                  data-testid={`change-password-${k.replace(/_/g, "-")}-input`}
                />
              </div>
            ))}
            {mismatch && <p className="text-xs text-destructive">Passwords don't match.</p>}
            <Button type="submit" disabled={change.isPending || mismatch} data-testid="change-password-submit-button">
              {change.isPending ? "Updating…" : "Update password"}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
