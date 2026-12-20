import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import type { Project } from "@/lib/types";
import { HoverVideo } from "./primitives";

export default function ProjectCard({ p, index = 0 }: { p: Project; index?: number }) {
  return (
    <Link
      to={`/work/${p.slug}`}
      className="group mb-8 block break-inside-avoid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-4"
      data-testid={`project-card-${p.slug}`}
    >
      <div className="overflow-hidden rounded-sm border border-line bg-white p-2 transition-[transform,box-shadow] duration-500 ease-out group-hover:-translate-y-1.5 group-hover:shadow-[0_20px_40px_-15px_rgba(31,30,29,0.12)]">
        <HoverVideo cover={p.cover_url} video={p.video_url} alt={`${p.title} — ${p.client}`} ratio={p.aspect_ratio} className="rounded-[2px]" />
      </div>
      <div className="mt-4 flex items-start justify-between gap-4 px-1">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-gold">
            {String(index + 1).padStart(2, "0")} · {p.category}
          </p>
          <h3 className="mt-2 font-serif text-xl leading-snug text-ink transition-colors group-hover:text-gold">{p.title}</h3>
          {p.client && <p className="mt-1 text-sm text-stone">{p.client}</p>}
        </div>
        <ArrowUpRight className="mt-6 h-4 w-4 shrink-0 text-stone transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-gold" />
      </div>
    </Link>
  );
}
