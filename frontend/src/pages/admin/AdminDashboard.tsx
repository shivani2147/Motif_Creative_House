import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Clapperboard, FileText, FolderKanban, ImageIcon, Inbox, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { apiGet } from "@/lib/api";
import type { DashboardStats } from "@/lib/types";
import { AdminHeader } from "@/components/admin/fields";

function fmt(d: string) {
  try {
    return format(new Date(d), "d MMM, HH:mm");
  } catch {
    return d;
  }
}

export default function AdminDashboard() {
  const { data } = useQuery({ queryKey: ["admin", "dashboard"], queryFn: () => apiGet<DashboardStats>("/admin/dashboard") });
  const stats = [
    { label: "Total Projects", value: data?.total_projects, sub: `${data?.published_projects ?? 0} published`, icon: FolderKanban, id: "projects", to: "/admin/portfolio" },
    { label: "Total Videos", value: data?.total_videos, sub: "in portfolio & library", icon: Clapperboard, id: "videos", to: "/admin/media" },
    { label: "Total Images", value: data?.total_images, sub: "in media library", icon: ImageIcon, id: "images", to: "/admin/media" },
    { label: "Case Studies", value: data?.total_case_studies, sub: "all statuses", icon: FileText, id: "case-studies", to: "/admin/case-studies" },
    { label: "New Enquiries", value: data?.new_enquiries, sub: `${data?.total_enquiries ?? 0} total`, icon: Inbox, id: "enquiries", to: "/admin/enquiries" },
  ];
  return (
    <div>
      <AdminHeader
        title="Dashboard"
        description="An overview of your studio website."
        actions={
          <>
            <Link to="/admin/portfolio" className={buttonVariants()} data-testid="dashboard-add-project-link">
              <Plus className="h-4 w-4" /> New project
            </Link>
            <Link to="/admin/media" className={buttonVariants({ variant: "outline" })} data-testid="dashboard-upload-media-link">
              Upload media
            </Link>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {stats.map((s) => (
          <Link key={s.id} to={s.to} className="group rounded-lg border border-line bg-white p-5 transition-[border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-gold" data-testid={`dashboard-stat-${s.id}`}>
            <s.icon className="h-4 w-4 text-gold" />
            <p className="mt-4 text-3xl font-semibold tracking-tight" data-testid={`dashboard-stat-${s.id}-value`}>{s.value ?? "—"}</p>
            <p className="mt-1 text-sm font-medium">{s.label}</p>
            <p className="text-xs text-stone">{s.sub}</p>
          </Link>
        ))}
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-line bg-white" data-testid="dashboard-recent-enquiries">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-sm font-semibold">Latest enquiries</h2>
            <Link to="/admin/enquiries" className="text-xs text-gold hover:underline">View all</Link>
          </div>
          {(data?.recent_enquiries ?? []).map((e) => (
            <Link key={e.id} to={`/admin/enquiries?id=${e.id}`} className="flex items-center justify-between gap-3 border-b border-line px-5 py-3 last:border-0 hover:bg-champagne/50">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{e.full_name}{e.company && <span className="text-stone"> · {e.company}</span>}</p>
                <p className="truncate text-xs text-stone">{e.service || "General enquiry"} · {fmt(e.created_at)}</p>
              </div>
              <Badge variant={e.status === "New" ? "default" : "outline"}>{e.status}</Badge>
            </Link>
          ))}
          {data && data.recent_enquiries.length === 0 && <p className="px-5 py-8 text-sm text-stone">No enquiries yet.</p>}
        </section>
        <section className="rounded-lg border border-line bg-white" data-testid="dashboard-recent-activity">
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-sm font-semibold">Recent activity</h2>
          </div>
          <ul>
            {(data?.recent_activity ?? []).map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 border-b border-line px-5 py-3 text-sm last:border-0">
                <span className="min-w-0 truncate">
                  {a.action} <span className="text-stone">— {a.target}</span>
                </span>
                <span className="shrink-0 text-xs text-stone">{fmt(a.created_at)}</span>
              </li>
            ))}
          </ul>
          {data && data.recent_activity.length === 0 && <p className="px-5 py-8 text-sm text-stone">No activity yet.</p>}
        </section>
      </div>
    </div>
  );
}
