import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Plus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AdminHeader } from "@/components/admin/fields";
import { MediaField, StringListField } from "@/components/admin/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { apiGet, apiPost, apiPut } from "@/lib/api";
import { errorMessage } from "@/lib/hooks";
import type {
  ServiceCategory,
  ServicePackage,
  ServicesPricingConfig,
  ServicesPricingState,
} from "@/lib/types";
import { ServicesPricingContent } from "@/pages/ServicesPricing";

const makeId = () => crypto.randomUUID();

function pricingType(value: string): ServicePackage["pricing_type"] {
  if (value === "one_time" || value === "monthly" || value === "yearly" || value === "custom") return value;
  throw new Error(`Unknown pricing type: ${value}`);
}

function priceDisplay(value: string): ServicePackage["price_display"] {
  if (value === "fixed" || value === "range" || value === "starting_at" || value === "contact") return value;
  throw new Error(`Unknown price display: ${value}`);
}

function quoteTarget(value: string): ServicesPricingConfig["quote_target"] {
  if (value === "contact" || value === "form") return value;
  throw new Error(`Unknown quote destination: ${value}`);
}

function moved<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function InputField({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  testId,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  testId?: string;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input
        type={type}
        min={type === "number" ? 0 : undefined}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.currentTarget.value)}
        data-testid={testId}
      />
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Textarea value={value} rows={rows} onChange={(event) => onChange(event.currentTarget.value)} />
    </div>
  );
}

function ToggleField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2.5 text-sm">
      {label}
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

function PackageEditor({
  pack,
  index,
  count,
  onChange,
  onMove,
  onDelete,
  onDuplicate,
}: {
  pack: ServicePackage;
  index: number;
  count: number;
  onChange: (changes: Partial<ServicePackage>) => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}) {
  const [newDeliverable, setNewDeliverable] = useState("");
  const changeDeliverable = (deliverableIndex: number, value: string) => {
    onChange({
      deliverables: pack.deliverables.map((item, current) => current === deliverableIndex ? value : item),
    });
  };
  const moveDeliverable = (deliverableIndex: number, direction: -1 | 1) => {
    onChange({ deliverables: moved(pack.deliverables, deliverableIndex, direction) });
  };

  return (
    <details className="group rounded-md border border-line bg-white" data-testid={`service-package-editor-${pack.id}`}>
      <summary className="flex cursor-pointer list-none items-center gap-3 p-3">
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{pack.name || "Untitled package"}</span>
        <span className="hidden text-xs text-stone sm:inline">{pack.pricing_type.replace("_", " ")}</span>
        <span className={`rounded-full px-2 py-1 text-[10px] ${pack.published ? "bg-[#EDF5EF] text-[#15803D]" : "bg-[#F1E6E4] text-[#8A3A2E]"}`}>
          {pack.published ? "Published" : "Draft"}
        </span>
        <span className="text-xs text-stone group-open:hidden">Edit</span>
      </summary>
      <div className="space-y-5 border-t border-line p-4">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp className="h-3.5 w-3.5" /> Move up</Button>
          <Button size="sm" variant="outline" disabled={index === count - 1} onClick={() => onMove(1)}><ArrowDown className="h-3.5 w-3.5" /> Move down</Button>
          <Button size="sm" variant="outline" onClick={onDuplicate}><Copy className="h-3.5 w-3.5" /> Duplicate</Button>
          <Button size="sm" variant="outline" className="text-destructive" onClick={onDelete}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <InputField label="Package name" value={pack.name} onChange={(name) => onChange({ name })} />
          <InputField label="Badge (optional)" value={pack.badge} onChange={(badge) => onChange({ badge })} placeholder="Most Popular" />
          <div className="sm:col-span-2"><TextField label="Short description" value={pack.description} onChange={(description) => onChange({ description })} rows={2} /></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          <InputField label="Minimum / fixed price" type="number" value={pack.min_price ?? ""} onChange={(value) => onChange({ min_price: value === "" ? null : Number(value) })} />
          <InputField label="Maximum price" type="number" value={pack.max_price ?? ""} onChange={(value) => onChange({ max_price: value === "" ? null : Number(value) })} />
          <InputField label="Currency code" value={pack.currency} onChange={(currency) => onChange({ currency: currency.toUpperCase() })} placeholder="INR" />
          <InputField label="Price suffix" value={pack.price_suffix} onChange={(price_suffix) => onChange({ price_suffix })} placeholder="+" />
          <div className="space-y-2">
            <Label>Pricing type</Label>
            <Select value={pack.pricing_type} onValueChange={(value) => onChange({ pricing_type: pricingType(value) })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="one_time">One-time</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                  <SelectItem value="custom">Custom quotation</SelectItem>
                </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Price display</Label>
            <Select value={pack.price_display} onValueChange={(value) => onChange({ price_display: priceDisplay(value) })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="fixed">Fixed</SelectItem>
                <SelectItem value="range">Price range</SelectItem>
                <SelectItem value="starting_at">Starting at</SelectItem>
                <SelectItem value="contact">Contact for pricing</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-2"><InputField label="Custom pricing note" value={pack.custom_note} onChange={(custom_note) => onChange({ custom_note })} placeholder="Optional note displayed with pricing" /></div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <ToggleField label="Featured package" checked={pack.featured} onChange={(featured) => onChange({ featured })} />
          <ToggleField label="Published" checked={pack.published} onChange={(published) => onChange({ published })} />
          <ToggleField label="Enable Get a Quote" checked={pack.quote_enabled} onChange={(quote_enabled) => onChange({ quote_enabled })} />
        </div>
        <div className="space-y-3">
          <Label>Deliverables</Label>
          {pack.deliverables.map((item, deliverableIndex) => (
            <div key={`${pack.id}-deliverable-${deliverableIndex}`} className="flex items-center gap-2">
              <Input value={item} onChange={(event) => changeDeliverable(deliverableIndex, event.currentTarget.value)} aria-label={`Deliverable ${deliverableIndex + 1} for ${pack.name}`} />
              <Button type="button" size="icon-sm" variant="outline" disabled={deliverableIndex === 0} onClick={() => moveDeliverable(deliverableIndex, -1)} aria-label="Move deliverable up"><ArrowUp className="h-3.5 w-3.5" /></Button>
              <Button type="button" size="icon-sm" variant="outline" disabled={deliverableIndex === pack.deliverables.length - 1} onClick={() => moveDeliverable(deliverableIndex, 1)} aria-label="Move deliverable down"><ArrowDown className="h-3.5 w-3.5" /></Button>
              <Button type="button" size="icon-sm" variant="ghost" onClick={() => onChange({ deliverables: pack.deliverables.filter((_, current) => current !== deliverableIndex) })} aria-label="Remove deliverable"><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
            </div>
          ))}
          <div className="flex gap-2">
            <Input value={newDeliverable} onChange={(event) => setNewDeliverable(event.currentTarget.value)} placeholder="Add a deliverable" onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                if (newDeliverable.trim()) onChange({ deliverables: [...pack.deliverables, newDeliverable.trim()] });
                setNewDeliverable("");
              }
            }} />
            <Button type="button" variant="outline" onClick={() => {
              if (newDeliverable.trim()) onChange({ deliverables: [...pack.deliverables, newDeliverable.trim()] });
              setNewDeliverable("");
            }}><Plus className="h-4 w-4" /> Add</Button>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <InputField label="Quote button text" value={pack.quote_button_text} onChange={(quote_button_text) => onChange({ quote_button_text })} />
          <InputField label="Optional purchase URL (shown only when set)" value={pack.purchase_url} onChange={(purchase_url) => onChange({ purchase_url })} placeholder="https://…" />
        </div>
      </div>
    </details>
  );
}

export default function AdminServicesPricing() {
  const qc = useQueryClient();
  const [config, setConfig] = useState<ServicesPricingConfig | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["admin", "services-pricing"],
    queryFn: () => apiGet<ServicesPricingState>("/admin/services-pricing"),
  });
  useEffect(() => {
    if (data) setConfig(data.draft);
  }, [data]);

  const saveDraft = useMutation({
    mutationFn: (next: ServicesPricingConfig) =>
      apiPut<ServicesPricingState>("/admin/services-pricing/draft", next),
    onSuccess: (saved) => {
      setConfig(saved.draft);
      qc.setQueryData(["admin", "services-pricing"], saved);
      toast.success("Draft saved");
    },
    onError: (e) => toast.error(errorMessage(e, "Could not save draft")),
  });
  const publish = useMutation({
    mutationFn: async (next: ServicesPricingConfig) => {
      await apiPut<ServicesPricingState>("/admin/services-pricing/draft", next);
      return apiPost<ServicesPricingState>("/admin/services-pricing/publish");
    },
    onSuccess: (published) => {
      setConfig(published.draft);
      qc.setQueryData(["admin", "services-pricing"], published);
      qc.invalidateQueries({ queryKey: ["public", "services-pricing"] });
      qc.invalidateQueries({ queryKey: ["public", "settings"] });
      toast.success("Services & Pricing published");
    },
    onError: (e) => toast.error(errorMessage(e, "Could not publish changes")),
  });

  if (isError) return <p className="text-sm text-destructive">{errorMessage(error, "Could not load Services & Pricing")}</p>;
  if (isLoading || !config) return <p className="text-sm text-stone">Loading Services & Pricing…</p>;

  const patch = (changes: Partial<ServicesPricingConfig>) => setConfig((current) => current ? { ...current, ...changes } : current);
  const updateCategory = (categoryId: string, changes: Partial<ServiceCategory>) =>
    patch({ categories: config.categories.map((category) => category.id === categoryId ? { ...category, ...changes } : category) });
  const updatePackage = (categoryId: string, packageId: string, changes: Partial<ServicePackage>) =>
    updateCategory(categoryId, {
      packages: config.categories.find((category) => category.id === categoryId)?.packages.map((pack) =>
        pack.id === packageId ? { ...pack, ...changes } : pack,
      ) ?? [],
    });
  const reorderCategories = (next: ServiceCategory[]) => patch({
    categories: next.map((category, order) => ({ ...category, order })),
  });
  const reorderPackages = (categoryId: string, next: ServicePackage[]) =>
    updateCategory(categoryId, { packages: next.map((pack, order) => ({ ...pack, order })) });

  const addCategory = () => patch({
    categories: [...config.categories, {
      id: makeId(),
      name: "New service category",
      description: "",
      image_url: "",
      icon: "",
      order: config.categories.length,
      published: false,
      packages: [],
    }],
  });
  const addPackage = (category: ServiceCategory) => updateCategory(category.id, {
    packages: [...category.packages, {
      id: makeId(),
      name: "New package",
      description: "",
      min_price: null,
      max_price: null,
      currency: "INR",
      pricing_type: "one_time",
      price_display: "range",
      price_suffix: "",
      custom_note: "",
      deliverables: [],
      badge: "",
      featured: false,
      published: false,
      order: category.packages.length,
      quote_enabled: true,
      quote_button_text: "Get a Quote",
      purchase_url: "",
    }],
  });

  return (
    <div>
      <AdminHeader title="Services & Pricing Management" description="Manage the public service catalogue, package details, pricing, visibility and terms." />

      <section className="rounded-lg border border-line bg-white p-5 sm:p-6">
        <h2 className="text-sm font-semibold">Page content & publishing</h2>
        <p className="mt-1 text-xs text-stone">Save changes as a draft, preview them here, then publish to update the public website.</p>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <InputField label="Main page heading" value={config.heading} onChange={(heading) => patch({ heading })} />
          <div className="md:col-span-2"><TextField label="Introductory description" value={config.intro} onChange={(intro) => patch({ intro })} rows={3} /></div>
          <div className="md:col-span-2"><MediaField label="Hero image or background" value={config.hero_image_url} onChange={(hero_image_url) => patch({ hero_image_url })} kind="image" testId="services-pricing-hero-image" /></div>
          <ToggleField label="Enable public page" checked={config.enabled} onChange={(enabled) => patch({ enabled })} />
          <ToggleField label="Show in main navigation" checked={config.show_in_navigation} onChange={(show_in_navigation) => patch({ show_in_navigation })} />
          <ToggleField label="Show package prices" checked={config.show_prices} onChange={(show_prices) => patch({ show_prices })} />
          <div className="space-y-2">
            <Label>Get a Quote destination</Label>
            <Select value={config.quote_target} onValueChange={(value) => patch({ quote_target: quoteTarget(value) })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="form">Contact enquiry form</SelectItem>
                <SelectItem value="contact">Contact page</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <InputField label="Footer CTA heading" value={config.footer_cta_heading} onChange={(footer_cta_heading) => patch({ footer_cta_heading })} />
          <InputField label="Footer CTA button text" value={config.footer_cta_button} onChange={(footer_cta_button) => patch({ footer_cta_button })} />
          <div className="md:col-span-2"><TextField label="Footer CTA description" value={config.footer_cta_text} onChange={(footer_cta_text) => patch({ footer_cta_text })} rows={2} /></div>
          <div className="md:col-span-2"><TextField label="Pricing disclaimer" value={config.disclaimer} onChange={(disclaimer) => patch({ disclaimer })} rows={3} /></div>
          <div className="md:col-span-2">
            <StringListField label="Terms & Conditions" value={config.terms} onChange={(terms) => patch({ terms })} testId="services-pricing-terms" placeholder="Add a term" />
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-lg border border-line bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Service categories & packages</h2>
            <p className="mt-1 text-xs text-stone">Only published categories and packages appear on the public page.</p>
          </div>
          <Button variant="outline" onClick={addCategory}><Plus className="h-4 w-4" /> Add category</Button>
        </div>
        <div className="mt-5 space-y-5">
          {config.categories.map((category, categoryIndex) => (
            <section key={category.id} className="rounded-lg border border-line bg-[#FCFBF8] p-4 sm:p-5" data-testid={`service-category-editor-${category.id}`}>
              <div className="flex flex-wrap items-center gap-2">
                <Input className="min-w-[220px] flex-1 font-medium" value={category.name} onChange={(event) => updateCategory(category.id, { name: event.currentTarget.value })} aria-label="Category name" />
                <span className={`rounded-full px-2 py-1 text-[10px] ${category.published ? "bg-[#EDF5EF] text-[#15803D]" : "bg-[#F1E6E4] text-[#8A3A2E]"}`}>
                  {category.published ? "Published" : "Draft"}
                </span>
                <Button size="icon-sm" variant="outline" disabled={categoryIndex === 0} onClick={() => reorderCategories(moved(config.categories, categoryIndex, -1))} aria-label="Move category up"><ArrowUp className="h-4 w-4" /></Button>
                <Button size="icon-sm" variant="outline" disabled={categoryIndex === config.categories.length - 1} onClick={() => reorderCategories(moved(config.categories, categoryIndex, 1))} aria-label="Move category down"><ArrowDown className="h-4 w-4" /></Button>
                <Button size="icon-sm" variant="outline" onClick={() => updateCategory(category.id, { published: !category.published })} aria-label={category.published ? "Unpublish category" : "Publish category"}>
                  {category.published ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </Button>
                <Button size="icon-sm" variant="ghost" onClick={() => {
                  if (window.confirm(`Delete "${category.name}" and all its packages?`)) {
                    reorderCategories(config.categories.filter((item) => item.id !== category.id));
                  }
                }} aria-label="Delete category"><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <TextField label="Category description" value={category.description} onChange={(description) => updateCategory(category.id, { description })} rows={2} />
                <div className="space-y-3">
                  <MediaField label="Category image or icon" value={category.image_url} onChange={(image_url) => updateCategory(category.id, { image_url })} kind="image" testId={`service-category-${category.id}-image`} />
                  <InputField label="Icon text or symbol (optional)" value={category.icon} onChange={(icon) => updateCategory(category.id, { icon })} placeholder="✦" />
                </div>
              </div>
              <div className="mt-5 border-t border-line pt-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wide">Packages ({category.packages.length})</h3>
                  <Button size="sm" variant="outline" onClick={() => addPackage(category)}><Plus className="h-3.5 w-3.5" /> Add package</Button>
                </div>
                <div className="space-y-3">
                  {category.packages.map((pack, packageIndex) => (
                    <PackageEditor
                      key={pack.id}
                      pack={pack}
                      index={packageIndex}
                      count={category.packages.length}
                      onChange={(changes) => updatePackage(category.id, pack.id, changes)}
                      onMove={(direction) => reorderPackages(category.id, moved(category.packages, packageIndex, direction))}
                      onDelete={() => {
                        if (window.confirm(`Delete "${pack.name}"?`)) {
                          reorderPackages(category.id, category.packages.filter((item) => item.id !== pack.id));
                        }
                      }}
                      onDuplicate={() => reorderPackages(category.id, [
                        ...category.packages,
                        { ...pack, id: makeId(), name: `${pack.name} copy`, published: false, order: category.packages.length },
                      ])}
                    />
                  ))}
                  {category.packages.length === 0 && <p className="rounded-md border border-dashed border-line p-5 text-center text-xs text-stone">No packages yet.</p>}
                </div>
              </div>
            </section>
          ))}
        </div>
      </section>

      <div className="sticky bottom-4 z-20 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-ivory/95 p-3 shadow-lg backdrop-blur">
        <Button type="button" variant="outline" onClick={() => setShowPreview((current) => !current)} data-testid="services-pricing-preview-toggle">
          <Eye className="h-4 w-4" /> {showPreview ? "Hide draft preview" : "Preview draft"}
        </Button>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => saveDraft.mutate(config)} disabled={saveDraft.isPending || publish.isPending} data-testid="services-pricing-save-draft">
            {saveDraft.isPending ? "Saving…" : "Save draft"}
          </Button>
          <Button type="button" onClick={() => publish.mutate(config)} disabled={saveDraft.isPending || publish.isPending} data-testid="services-pricing-publish">
            <Send className="h-4 w-4" /> {publish.isPending ? "Publishing…" : "Publish changes"}
          </Button>
        </div>
      </div>
      {showPreview && (
        <div className="mt-8 overflow-hidden rounded-lg border border-line bg-white">
          <p className="border-b border-line bg-cream px-4 py-3 text-xs font-medium text-gold-ink">Unpublished draft preview</p>
          <ServicesPricingContent config={config} preview />
        </div>
      )}
    </div>
  );
}
