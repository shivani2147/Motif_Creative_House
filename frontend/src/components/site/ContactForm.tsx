import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { CalendarDays, CheckCircle2, Mail, MessageCircle } from "lucide-react";
import { SiInstagram } from "@icons-pack/react-simple-icons";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiPost } from "@/lib/api";
import { errorMessage, useSettings } from "@/lib/hooks";
import type { EnquiryAck, EnquiryIn } from "@/lib/types";
import { btnPrimary, RichText } from "./primitives";

const EMPTY: EnquiryIn = { full_name: "", company: "", email: "", phone: "", service: "", selected_package: "", budget: "", description: "", timeline: "", website: "" };

function waLink(num: string) {
  const digits = num.replace(/[^\d]/g, "");
  return digits ? `https://wa.me/${digits}` : "";
}

function PickField({ id, label, value, options, onChange }: { id: string; label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="font-mono text-[11px] uppercase tracking-[0.18em] text-stone">
        {label}
      </Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="h-12 w-full rounded-none border-0 border-b border-ink/20 bg-transparent px-0 shadow-none focus-visible:ring-0" data-testid={`enquiry-${id}-select`}>
          <SelectValue>{(v) => (v ? String(v) : <span className="text-stone/70">Select…</span>)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o} data-testid={`enquiry-${id}-option-${o.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export default function ContactForm() {
  const { data: s } = useSettings();
  const [searchParams] = useSearchParams();
  const c = s?.contact;
  const [form, setForm] = useState<EnquiryIn>(() => ({
    ...EMPTY,
    service: searchParams.get("service") ?? "",
    selected_package: searchParams.get("package") ?? "",
    budget: searchParams.get("budget") ?? "",
  }));
  const [done, setDone] = useState<string | null>(null);
  const set = (k: keyof EnquiryIn) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const submit = useMutation({
    mutationFn: (body: EnquiryIn) => apiPost<EnquiryAck>("/public/enquiries", body),
    onSuccess: (r) => {
      setDone(r.message);
      setForm(EMPTY);
      toast.success("Enquiry sent");
    },
    onError: (e) => toast.error(errorMessage(e, "Could not send your enquiry. Please try again.")),
  });
  const inputCls = "h-12 rounded-none border-0 border-b border-ink/20 bg-transparent px-0 shadow-none focus-visible:border-gold focus-visible:ring-0";
  const labelCls = "font-mono text-[11px] uppercase tracking-[0.18em] text-stone";
  const wa = c?.whatsapp ? waLink(c.whatsapp) : "";

  return (
    <div className="grid gap-16 lg:grid-cols-12">
      <div className="lg:col-span-7">
        {done ? (
          <div className="rounded-sm border border-line bg-white p-10" data-testid="enquiry-success-message">
            <CheckCircle2 className="h-8 w-8 text-gold" />
            <h2 className="mt-6 font-serif text-3xl">Thank you.</h2>
            <RichText text={done} className="mt-3 max-w-md leading-relaxed text-stone" />
            <button className="mt-8 text-sm text-gold underline-offset-4 hover:underline" onClick={() => setDone(null)} data-testid="enquiry-send-another-button">
              Send another enquiry
            </button>
          </div>
        ) : c && !c.form_enabled ? (
          <div className="rounded-sm border border-line bg-white p-10 text-stone" data-testid="enquiry-form-closed">
            The enquiry form is currently closed. Please reach out by email or WhatsApp.
          </div>
        ) : (
          <form
            className="grid gap-x-8 gap-y-8 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              submit.mutate(form);
            }}
            data-testid="enquiry-form"
          >
            <div className="space-y-2">
              <Label htmlFor="full_name" className={labelCls}>Full Name *</Label>
              <Input id="full_name" required value={form.full_name} onChange={(e) => set("full_name")(e.target.value)} className={inputCls} data-testid="enquiry-full-name-input" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="company" className={labelCls}>Company Name</Label>
              <Input id="company" value={form.company} onChange={(e) => set("company")(e.target.value)} className={inputCls} data-testid="enquiry-company-input" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email" className={labelCls}>Business Email *</Label>
              <Input id="email" type="email" required value={form.email} onChange={(e) => set("email")(e.target.value)} className={inputCls} data-testid="enquiry-email-input" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone" className={labelCls}>Phone Number</Label>
              <Input id="phone" type="tel" value={form.phone} onChange={(e) => set("phone")(e.target.value)} className={inputCls} data-testid="enquiry-phone-input" />
            </div>
            <PickField id="service" label="Service Required" value={form.service} options={[...new Set([...(c?.services ?? []), form.service].filter(Boolean))]} onChange={set("service")} />
            <PickField id="budget" label="Estimated Budget" value={form.budget} options={[...new Set([...(c?.budgets ?? []), form.budget].filter(Boolean))]} onChange={set("budget")} />
            <div className="sm:col-span-2">
              <PickField id="timeline" label="Expected Timeline" value={form.timeline} options={c?.timelines ?? []} onChange={set("timeline")} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="selected_package" className={labelCls}>Selected Package</Label>
              <Input id="selected_package" value={form.selected_package} onChange={(e) => set("selected_package")(e.target.value)} className={inputCls} data-testid="enquiry-package-input" />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="description" className={labelCls}>Project Description *</Label>
              <Textarea
                id="description"
                required
                minLength={5}
                rows={5}
                value={form.description}
                onChange={(e) => set("description")(e.target.value)}
                className="rounded-none border-0 border-b border-ink/20 bg-transparent px-0 shadow-none focus-visible:border-gold focus-visible:ring-0"
                placeholder="Tell us about your brand, goals and what you'd like to create."
                data-testid="enquiry-description-input"
              />
            </div>
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="absolute left-[-9999px] h-0 w-0 opacity-0"
              value={form.website}
              onChange={(e) => set("website")(e.target.value)}
              name="website"
            />
            <div className="sm:col-span-2">
              <button type="submit" disabled={submit.isPending} className={`${btnPrimary} disabled:opacity-60`} data-testid="enquiry-submit-button">
                {submit.isPending ? "Sending…" : "Submit Enquiry"}
              </button>
            </div>
          </form>
        )}
      </div>
      <aside className="space-y-10 lg:col-span-4 lg:col-start-9" data-testid="contact-details">
        <div className="rounded-sm border border-line bg-champagne/60 p-8">
          <p className="eyebrow">Direct</p>
          <ul className="mt-6 space-y-5 text-sm">
            {c?.email && (
              <li>
                <a href={`mailto:${c.email}`} className="flex items-center gap-3 text-ink transition-colors hover:text-gold" data-testid="contact-email-link">
                  <Mail className="h-4 w-4 text-gold" /> {c.email}
                </a>
              </li>
            )}
            {wa && (
              <li>
                <a href={wa} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-ink transition-colors hover:text-gold" data-testid="contact-whatsapp-link">
                  <MessageCircle className="h-4 w-4 text-gold" /> WhatsApp {c?.whatsapp}
                </a>
              </li>
            )}
            {c?.instagram_url && (
              <li>
                <a href={c.instagram_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-ink transition-colors hover:text-gold" data-testid="contact-instagram-link">
                  <SiInstagram size={15} className="text-gold" /> @adcraft.ai.creative
                </a>
              </li>
            )}
            {c?.linkedin_url && (
              <li>
                <a href={c.linkedin_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-ink transition-colors hover:text-gold" data-testid="contact-linkedin-link">
                  <span className="flex h-4 w-4 items-center justify-center text-[11px] font-semibold text-gold">in</span> LinkedIn
                </a>
              </li>
            )}
          </ul>
          {c?.location && <p className="mt-6 border-t border-line pt-6 text-sm text-stone">{c.location}</p>}
        </div>
        {c?.booking_url && (
          <div className="rounded-sm bg-ink p-8 text-ivory">
            <CalendarDays className="h-6 w-6 text-gold-soft" />
            <p className="mt-5 font-serif text-2xl">Prefer to talk?</p>
            <p className="mt-2 text-sm text-[#C7C2BA]">Book a discovery call at a time that suits you.</p>
            <a
              href={c.booking_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex rounded-full border border-gold-soft px-5 py-2.5 text-sm text-gold-soft transition-colors hover:bg-gold-soft hover:text-ink"
              data-testid="contact-booking-link"
            >
              Book a meeting
            </a>
          </div>
        )}
      </aside>
    </div>
  );
}
