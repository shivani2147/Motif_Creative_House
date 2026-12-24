import { useState } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Clapperboard, ExternalLink, FileText, FolderKanban, House, Images, Inbox, KeyRound, LayoutDashboard, LogOut, Menu,
  MonitorSmartphone, Settings as SettingsIcon, Contact, UserRound, Users, Tags,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Toaster } from "@/components/ui/sonner";
import { apiGet } from "@/lib/api";
import { endSession } from "@/lib/session";
import type { AdminMe, AuthSession } from "@/lib/types";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, id: "dashboard", end: true },
  { to: "/admin/portfolio", label: "Manage Portfolio", icon: FolderKanban, id: "portfolio" },
  { to: "/admin/ai-films", label: "Manage AI Films", icon: Clapperboard, id: "ai-films" },
  { to: "/admin/digital-solutions", label: "Digital Solutions", icon: MonitorSmartphone, id: "digital-solutions" },
  { to: "/admin/case-studies", label: "Case Studies", icon: FileText, id: "case-studies" },
  { to: "/admin/home", label: "Home Page", icon: House, id: "home" },
  { to: "/admin/about", label: "About Me", icon: UserRound, id: "about" },
  { to: "/admin/contact", label: "Contact Details", icon: Contact, id: "contact" },
  { to: "/admin/enquiries", label: "Enquiries", icon: Inbox, id: "enquiries" },
  { to: "/admin/crm", label: "CRM", icon: Users, id: "crm" },
  { to: "/admin/proposal-quotation-management", label: "Proposal & Quotation Management", icon: FileText, id: "proposal-quotation-management" },
  { to: "/admin/services-pricing", label: "Services & Pricing", icon: Tags, id: "services-pricing" },
  { to: "/admin/media", label: "Media Library", icon: Images, id: "media" },
  { to: "/admin/settings", label: "Website Settings", icon: SettingsIcon, id: "settings" },
  { to: "/admin/account", label: "Admin Account", icon: KeyRound, id: "account" },
];

export function useMe() {
  return useQuery({
    queryKey: ["admin", "me"],
    queryFn: () => apiGet<AuthSession>("/auth/session"),
    select: (s): AdminMe | null => (s.authenticated ? { username: s.username, must_change_password: s.must_change_password } : null),
  });
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="px-6 pb-6 pt-7">
        <p className="font-serif text-2xl tracking-[0.18em] text-ivory">MOTIF</p>
        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.22em] text-gold-soft">Studio CMS</p>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3" aria-label="Admin">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] transition-colors duration-200",
                isActive ? "bg-[#292725] text-ivory" : "text-[#A8A29E] hover:bg-[#22201E] hover:text-ivory",
              )
            }
            data-testid={`admin-nav-${n.id}`}
          >
            <n.icon className="h-4 w-4 shrink-0" /> {n.label}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-0.5 border-t border-[#2E2C2A] p-3">
        <a href="/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] text-[#A8A29E] hover:bg-[#22201E] hover:text-ivory" data-testid="admin-view-site-link">
          <ExternalLink className="h-4 w-4" /> View website
        </a>
        <button
          onClick={() => endSession("/admin/login")}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-[13px] text-[#A8A29E] hover:bg-[#22201E] hover:text-ivory"
          data-testid="admin-logout-button"
        >
          <LogOut className="h-4 w-4" /> Logout
        </button>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const { data: me, isLoading, isError } = useMe();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  if (isLoading) return <div className="flex min-h-screen items-center justify-center bg-ivory text-sm text-stone" data-testid="admin-loading">Checking session…</div>;
  if (me === null) return <Navigate to="/admin/login" replace state={{ from: loc.pathname }} />;
  if (isError || !me)
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory text-sm text-stone" data-testid="admin-unavailable">
        The admin service is unavailable. Please try again shortly.
      </div>
    );
  return (
    <div className="min-h-screen bg-[#F7F5F1] font-sans text-ink">
      <aside className="fixed inset-y-0 left-0 hidden w-[260px] bg-night lg:block">
        <SidebarNav />
      </aside>
      <div className="lg:pl-[260px]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-ivory/90 px-4 backdrop-blur-xl sm:px-8">
          <div className="flex items-center gap-3">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger className="flex h-9 w-9 items-center justify-center rounded-md border border-line lg:hidden" aria-label="Open admin menu" data-testid="admin-mobile-menu-button">
                <Menu className="h-4 w-4" />
              </SheetTrigger>
              <SheetContent side="left" className="w-[280px] border-0 bg-night p-0" showCloseButton={false}>
                <SheetTitle className="sr-only">Admin navigation</SheetTitle>
                <SidebarNav onNavigate={() => setOpen(false)} />
              </SheetContent>
            </Sheet>
            <Link to="/admin" className="font-serif text-lg tracking-[0.14em] lg:hidden">MOTIF</Link>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-stone sm:inline">Signed in as</span>
            <span className="rounded-full bg-cream px-3 py-1 font-mono text-xs text-gold-ink" data-testid="admin-username">{me.username}</span>
          </div>
        </header>
        {me.must_change_password && loc.pathname !== "/admin/account" && (
          <div className="border-b border-gold/30 bg-cream px-4 py-3 text-sm text-gold-ink sm:px-8" data-testid="admin-change-password-banner">
            You're using a temporary password.{" "}
            <Link to="/admin/account" className="font-medium underline underline-offset-4">Change it now</Link> to secure your account.
          </div>
        )}
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-10">
          <Outlet />
        </main>
      </div>
      <Toaster position="bottom-right" />
    </div>
  );
}
