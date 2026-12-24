import { useEffect, useState, type SyntheticEvent } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowUpRight, Menu } from "lucide-react";
import { SiInstagram } from "@icons-pack/react-simple-icons";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Toaster } from "@/components/ui/sonner";
import { useSettings } from "@/lib/hooks";
import type { NavVisibility, Settings } from "@/lib/types";
import { cn } from "@/lib/utils";
import { btnPrimary, RichText } from "./primitives";

const HEADING_FONTS: Record<string, string> = { "Playfair Display": "'Playfair Display Variable'", Lora: "'Lora Variable'" };
const BODY_FONTS: Record<string, string> = {
  "DM Sans": "'DM Sans Variable'",
  Manrope: "'Manrope Variable'",
  "Instrument Sans": "'Instrument Sans Variable'",
};

function applyTheme(s: Settings) {
  const root = document.documentElement.style;
  root.setProperty("--motif-accent", s.accent_color);
  root.setProperty("--motif-bg", s.background_color);
  root.setProperty("--motif-ink", s.text_color);
  root.setProperty("--motif-heading", HEADING_FONTS[s.heading_font] ?? HEADING_FONTS["Playfair Display"]);
  root.setProperty("--motif-body", BODY_FONTS[s.body_font] ?? BODY_FONTS["DM Sans"]);
  if (s.favicon_url) {
    document.querySelectorAll<HTMLLinkElement>("link[rel~='icon']").forEach((l) => (l.href = s.favicon_url));
  }
}

function preventMediaDownload(event: SyntheticEvent<HTMLDivElement>) {
  if (event.target instanceof Element && event.target.closest("img, video")) event.preventDefault();
}

function useNavItems(s?: Settings) {
  const n = s?.nav;
  const items: { key: keyof NavVisibility; to: string; label: string; id: string }[] = [
    { key: "work", to: "/work", label: n?.work || "Work", id: "work" },
    { key: "ai_films", to: "/ai-films", label: n?.ai_films || "AI Films", id: "ai-films" },
    { key: "digital_solutions", to: "/digital-solutions", label: n?.digital_solutions || "Digital Solutions", id: "digital-solutions" },
    { key: "case_studies", to: "/case-studies", label: n?.case_studies || "Case Studies", id: "case-studies" },
    { key: "services_pricing", to: "/services-pricing", label: n?.services_pricing || "Services & Pricing", id: "services-pricing" },
    { key: "about", to: "/about", label: n?.about || "About", id: "about" },
  ];
  return items.filter(({ key }) => n?.visibility?.[key] !== false);
}

function Logo({ s }: { s?: Settings }) {
  return (
    <Link to="/" className="group flex items-baseline gap-3" data-testid="nav-logo-link" aria-label="MOTIF home">
      {s?.logo_url ? (
        <img src={s.logo_url} alt={s.site_name} className="h-8 w-auto" />
      ) : (
        <span className="font-serif text-2xl tracking-[0.18em] text-ink transition-colors duration-300 group-hover:text-gold">
          {s?.site_name || "MOTIF"}
        </span>
      )}
    </Link>
  );
}

function Navbar({ s }: { s?: Settings }) {
  const items = useNavItems(s);
  const mobileItems = [
    ...(s?.nav?.visibility?.home === false ? [] : [{ to: "/", label: s?.nav?.home || "Home", id: "home" }]),
    ...items,
    ...(s?.nav?.visibility?.contact === false ? [] : [{ to: "/contact", label: s?.nav?.contact || "Contact", id: "contact" }]),
  ];
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const linkCls = ({ isActive }: { isActive: boolean }) =>
    cn(
      "relative text-[13px] tracking-wide transition-colors duration-300 after:absolute after:-bottom-1.5 after:left-0 after:h-px after:w-full after:origin-left after:bg-gold after:transition-transform after:duration-500",
      isActive ? "text-ink after:scale-x-100" : "text-stone hover:text-ink after:scale-x-0 hover:after:scale-x-100",
    );
  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-500",
        scrolled ? "border-b border-line/80 bg-ivory/85 backdrop-blur-xl" : "border-b border-transparent bg-transparent",
      )}
      data-testid="site-header"
    >
      <div className="container-x flex h-[72px] items-center justify-between">
        <Logo s={s} />
        <nav className="hidden items-center gap-8 lg:flex" aria-label="Primary">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} className={linkCls} data-testid={`nav-link-${i.id}`}>
              {i.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          {s?.nav?.visibility?.contact !== false && (
            <Link to="/contact" className={cn(btnPrimary, "hidden px-5 py-2.5 text-[13px] sm:inline-flex")} data-testid="nav-cta-start-project">
              {s?.nav?.contact && s.nav.contact !== "Contact" ? s.nav.contact : "Start a Project"}
            </Link>
          )}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-ink lg:hidden"
              aria-label="Open menu"
              data-testid="nav-mobile-menu-button"
            >
              <Menu className="h-4 w-4" />
            </SheetTrigger>
            <SheetContent side="right" className="w-full border-line bg-ivory sm:max-w-sm">
              <SheetTitle className="px-6 pt-6 font-serif text-2xl tracking-[0.18em]">MOTIF</SheetTitle>
              <nav className="flex flex-col gap-1 px-6 py-8" aria-label="Mobile">
                {mobileItems.map((i) => (
                  <NavLink
                    key={i.to}
                    to={i.to}
                    end
                    className={({ isActive }) =>
                      cn("border-b border-line py-4 font-serif text-2xl transition-colors", isActive ? "text-gold" : "text-ink hover:text-gold")
                    }
                    data-testid={`mobile-nav-link-${i.id}`}
                  >
                    {i.label}
                  </NavLink>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

function Footer({ s }: { s?: Settings }) {
  const items = useNavItems(s);
  const c = s?.contact;
  return (
    <footer className="bg-ink text-ivory" data-testid="site-footer">
      <div className="container-x py-20">
        <div className="grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="font-serif text-5xl tracking-[0.12em] sm:text-7xl">{s?.site_name || "MOTIF"}</p>
            <p className="mt-3 font-serif text-lg italic text-gold-soft">{s?.tagline || "Every Idea Has a Signature."}</p>
            <RichText text={s?.footer_text ?? ""} className="mt-8 max-w-md text-sm leading-relaxed text-[#C7C2BA]" testId="footer-text" />
          </div>
          <div className="lg:col-span-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-gold-soft">Explore</p>
            <ul className="mt-5 space-y-3 text-sm">
              {items.map((i) => (
                <li key={i.to}>
                  <Link to={i.to} className="text-[#C7C2BA] transition-colors hover:text-ivory" data-testid={`footer-link-${i.id}`}>
                    {i.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-gold-soft">Contact</p>
            <ul className="mt-5 space-y-3 text-sm text-[#C7C2BA]">
              {c?.email && (
                <li>
                  <a href={`mailto:${c.email}`} className="transition-colors hover:text-ivory" data-testid="footer-email-link">
                    {c.email}
                  </a>
                </li>
              )}
              {c?.instagram_url && (
                <li>
                  <a href={c.instagram_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 transition-colors hover:text-ivory" data-testid="footer-instagram-link">
                    <SiInstagram size={14} /> @adcraft.ai.creative
                  </a>
                </li>
              )}
              {c?.linkedin_url && (
                <li>
                  <a href={c.linkedin_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 transition-colors hover:text-ivory" data-testid="footer-linkedin-link">
                    LinkedIn <ArrowUpRight className="h-3 w-3" />
                  </a>
                </li>
              )}
              <li>
                <Link to="/contact" className="text-gold-soft transition-colors hover:text-ivory" data-testid="footer-contact-link">
                  Start a Project →
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-16 flex flex-col gap-4 border-t border-[#363330] pt-8 text-xs text-[#A8A29E] sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {s?.site_name || "MOTIF"}. Founded by Shivani Singh.
          </p>
          <div className="flex gap-6">
            <Link to="/privacy" className="hover:text-ivory" data-testid="footer-privacy-link">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-ivory" data-testid="footer-terms-link">
              Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default function SiteLayout() {
  const { data: s } = useSettings();
  const loc = useLocation();
  useEffect(() => {
    if (s) applyTheme(s);
  }, [s]);
  useEffect(() => {
    if (!loc.hash) window.scrollTo({ top: 0 });
  }, [loc.pathname, loc.hash]);
  return (
    <div
      className="min-h-screen bg-ivory text-ink"
      onContextMenu={preventMediaDownload}
      onDragStart={preventMediaDownload}
    >
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded focus:bg-ink focus:px-4 focus:py-2 focus:text-ivory">
        Skip to content
      </a>
      <Navbar s={s} />
      <motion.main
        id="main"
        key={loc.pathname}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        <Outlet />
      </motion.main>
      <Footer s={s} />
      <Toaster position="bottom-right" />
    </div>
  );
}
