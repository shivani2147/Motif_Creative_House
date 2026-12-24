import { useQuery } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight, Check, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { apiGet } from "@/lib/api";
import { useSeo } from "@/lib/hooks";
import type { ServiceCategory, ServicePackage, ServicesPricingConfig } from "@/lib/types";
import { cn } from "@/lib/utils";
import { btnPrimary } from "@/components/site/primitives";

const EMPTY_CONFIG: ServicesPricingConfig = {
  enabled: false,
  show_in_navigation: true,
  heading: "",
  intro: "",
  hero_image_url: "",
  show_prices: true,
  quote_target: "form",
  footer_cta_heading: "",
  footer_cta_text: "",
  footer_cta_button: "Get a Quote",
  disclaimer: "",
  terms: [],
  categories: [],
};

function priceAmount(value: number, currency: string) {
  const amount = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(value);
  return currency === "INR" ? `₹${amount}` : `${currency} ${amount}`;
}

function priceText(config: ServicesPricingConfig, pack: ServicePackage) {
  if (!config.show_prices) return "Contact for Pricing";
  if (pack.price_display === "contact" || pack.pricing_type === "custom") {
    return pack.custom_note || "Contact for Pricing";
  }
  const low = pack.min_price === null ? "" : priceAmount(pack.min_price, pack.currency);
  const high = pack.max_price === null ? low : priceAmount(pack.max_price, pack.currency);
  if (!low) return pack.custom_note || "Contact for Pricing";
  if (pack.price_display === "starting_at") return `Starting at ${low}${pack.price_suffix}`;
  if (pack.price_display === "fixed" || low === high) return `${low}${pack.price_suffix}`;
  return `${low}–${high}${pack.price_suffix}`;
}

function pricingLabel(type: ServicePackage["pricing_type"]) {
  if (type === "monthly") return "per month";
  if (type === "yearly") return "per year";
  if (type === "custom") return "custom quotation";
  return "one-time investment";
}

function quoteUrl(category: ServiceCategory, pack: ServicePackage, config: ServicesPricingConfig) {
  const query = new URLSearchParams({
    service: category.name,
    package: pack.name,
    budget: priceText(config, pack),
  });
  return `/contact?${query.toString()}${config.quote_target === "form" ? "#main" : ""}`;
}

function PackageCard({
  category,
  pack,
  config,
}: {
  category: ServiceCategory;
  pack: ServicePackage;
  config: ServicesPricingConfig;
}) {
  const purchaseUrl = /^https?:\/\//i.test(pack.purchase_url) ? pack.purchase_url : "";
  return (
    <article
      className={cn(
        "relative flex h-full flex-col rounded-sm border bg-white p-6 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-gold/50 hover:shadow-[0_24px_70px_-45px_rgba(31,30,29,0.5)] sm:p-7",
        pack.featured ? "border-gold/60 shadow-[0_18px_50px_-40px_rgba(158,123,53,0.7)]" : "border-line",
      )}
      data-testid={`pricing-package-${pack.id}`}
    >
      {(pack.badge || pack.featured) && (
        <span className="absolute -top-3 left-6 rounded-full bg-ink px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-gold-soft">
          {pack.badge || "Most Popular"}
        </span>
      )}
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold">{pack.name}</p>
        <p className="mt-4 min-h-12 text-sm leading-6 text-stone">{pack.description}</p>
      </div>
      <div className="mt-6 border-y border-line py-5">
        <p className="font-serif text-[28px] leading-tight tracking-tight text-ink sm:text-[32px]">
          {priceText(config, pack)}
        </p>
        <p className="mt-2 text-[10px] font-mono uppercase tracking-[0.15em] text-stone">
          {pricingLabel(pack.pricing_type)}
        </p>
        {pack.custom_note && pack.price_display !== "contact" && config.show_prices && (
          <p className="mt-3 text-xs leading-5 text-stone">{pack.custom_note}</p>
        )}
      </div>
      <ul className="mt-6 flex-1 space-y-3">
        {pack.deliverables.map((item, index) => (
          <li key={`${pack.id}-${index}`} className="flex items-start gap-2.5 text-[13px] leading-5 text-[#4A4744]">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <div className="mt-8 space-y-3">
        {pack.quote_enabled && (
          <Link
            to={quoteUrl(category, pack, config)}
            className={cn(btnPrimary, "w-full justify-center px-5 py-3 text-sm")}
            data-testid={`pricing-quote-${pack.id}`}
          >
            {pack.quote_button_text || "Get a Quote"} <ArrowUpRight className="h-4 w-4" />
          </Link>
        )}
        {purchaseUrl && (
          <a
            href={purchaseUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-line px-5 py-3 text-sm text-ink transition-colors hover:border-gold hover:text-gold"
            data-testid={`pricing-purchase-${pack.id}`}
          >
            View product <ArrowUpRight className="h-4 w-4" />
          </a>
        )}
      </div>
    </article>
  );
}

export function ServicesPricingContent({
  config,
  preview = false,
}: {
  config: ServicesPricingConfig;
  preview?: boolean;
}) {
  return (
    <div data-testid={preview ? "services-pricing-draft-preview" : "services-pricing-page"}>
      <section className="relative isolate overflow-hidden border-b border-line bg-[#F0E9DE]">
        {config.hero_image_url && (
          <div className="absolute inset-0 -z-10">
            <img src={config.hero_image_url} alt="" className="h-full w-full object-cover opacity-15" />
          </div>
        )}
        <div className="container-x relative pb-16 pt-36 sm:pb-24 sm:pt-44">
          <div className="max-w-3xl">
            <p className="eyebrow flex items-center gap-2"><Sparkles className="h-3.5 w-3.5" /> MOTIF / SERVICES & INVESTMENT</p>
            <h1 className="mt-6 font-serif text-4xl leading-[1.08] tracking-tight sm:text-6xl lg:text-7xl">
              {config.heading}
            </h1>
            <p className="mt-6 max-w-2xl text-sm leading-7 text-stone sm:text-base sm:leading-8">
              {config.intro}
            </p>
          </div>
          <a href="#service-categories" className="mt-10 inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.15em] text-gold-ink transition-colors hover:text-ink">
            Explore services <ArrowDownRight className="h-4 w-4" />
          </a>
        </div>
        <div className="absolute bottom-8 right-[8%] hidden h-36 w-36 rounded-full border border-gold/25 lg:block" />
        <div className="absolute bottom-16 right-[10%] hidden h-20 w-20 rounded-full border border-gold/25 lg:block" />
      </section>

      <nav id="service-categories" aria-label="Service categories" className="sticky top-[73px] z-40 border-b border-line bg-white">
        <div className="container-x overflow-x-auto py-5">
          <div className="mx-auto flex w-max gap-6 text-sm font-bold sm:text-base">
            {config.categories.map((category) => (
              <a key={category.id} href={`#category-${category.id}`} className="shrink-0 text-stone transition-colors hover:text-gold">
                {category.name}
              </a>
            ))}
          </div>
        </div>
      </nav>

      <div className="container-x py-16 sm:py-24">
        <div className="space-y-20 sm:space-y-28">
          {config.categories.map((category, categoryIndex) => (
            <section key={category.id} id={`category-${category.id}`} className="scroll-mt-24" data-testid={`pricing-category-${category.id}`}>
              <div className="mb-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(220px,0.4fr)] lg:items-end">
                <div>
                  {category.icon && !category.image_url && (
                    <span className="mb-4 inline-flex h-10 min-w-10 items-center justify-center rounded-full bg-champagne px-3 text-sm text-gold-ink" aria-hidden="true">
                      {category.icon}
                    </span>
                  )}
                  <p className="eyebrow">{String(categoryIndex + 1).padStart(2, "0")} / SERVICE CATEGORY</p>
                  <h2 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">{category.name}</h2>
                  <p className="mt-3 max-w-2xl text-sm leading-7 text-stone">{category.description}</p>
                </div>
                {category.image_url && (
                  <img src={category.image_url} alt="" loading="lazy" className="hidden h-24 w-full rounded-sm object-cover lg:block" />
                )}
              </div>
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {category.packages.map((pack) => (
                  <PackageCard key={pack.id} category={category} pack={pack} config={config} />
                ))}
              </div>
            </section>
          ))}
        </div>

        {config.disclaimer && (
          <p className="mt-16 border-l-2 border-gold px-5 py-2 text-xs leading-6 text-stone" data-testid="pricing-disclaimer">
            {config.disclaimer}
          </p>
        )}

        {config.terms.length > 0 && (
          <section className="mt-12 border-y border-line py-6">
            <h2 className="font-serif text-xl">Terms & Conditions</h2>
            <ol className="mt-6 list-decimal space-y-3 pl-5 text-sm leading-6 text-stone">
              {config.terms.map((term, index) => <li key={index}>{term}</li>)}
            </ol>
          </section>
        )}
      </div>

      <section className="bg-ink text-ivory">
        <div className="container-x flex flex-col gap-7 py-16 sm:flex-row sm:items-center sm:justify-between sm:py-20">
          <div className="max-w-2xl">
            <p className="eyebrow text-gold-soft">A tailored engagement</p>
            <h2 className="mt-3 font-serif text-3xl sm:text-4xl">{config.footer_cta_heading}</h2>
            <p className="mt-3 text-sm leading-6 text-[#C7C2BA]">{config.footer_cta_text}</p>
          </div>
          <Link to="/contact#main" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-gold-soft px-6 py-3 text-sm text-gold-soft transition-colors hover:bg-gold-soft hover:text-ink">
            {config.footer_cta_button} <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}

export default function ServicesPricing() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["public", "services-pricing"],
    queryFn: () => apiGet<ServicesPricingConfig>("/public/services-pricing"),
  });
  const config = data ?? EMPTY_CONFIG;
  useSeo(config.heading || "Services & Pricing", config.intro);

  if (isLoading) return <div className="min-h-screen pt-40" data-testid="services-pricing-loading" />;
  if (isError || !data || !data.enabled) {
    return (
      <div className="container-x min-h-[60vh] pt-44" data-testid="services-pricing-unavailable">
        <p className="eyebrow">MOTIF</p>
        <h1 className="mt-4 font-serif text-4xl">Services & Pricing</h1>
        <p className="mt-4 text-stone">This page is temporarily unavailable. Please contact us for details.</p>
      </div>
    );
  }
  return <ServicesPricingContent config={config} />;
}
