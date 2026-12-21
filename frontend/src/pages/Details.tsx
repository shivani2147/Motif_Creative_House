import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { useCaseStudy, useProject, useProjects, useSeo } from "@/lib/hooks";
import { aspectClass, btnGhost, btnPrimary, Eyebrow, Paragraphs, Reveal, RichText } from "@/components/site/primitives";
import ProjectCard from "@/components/site/ProjectCard";
import type { GalleryItem } from "@/lib/types";
import { cn } from "@/lib/utils";

function NotFoundBlock({ what, back }: { what: string; back: string }) {
  return (
    <div className="container-x min-h-[60vh] pt-44" data-testid="detail-not-found">
      <h1 className="font-serif text-4xl">{what} not found</h1>
      <p className="mt-3 text-stone">It may have been moved or is no longer published.</p>
      <Link to={back} className={cn(btnGhost, "mt-8")}>
        Go back
      </Link>
    </div>
  );
}

function GalleryGrid({ items, alt }: { items: GalleryItem[]; alt: string }) {
  if (!items.length) return null;
  return (
    <div className="columns-1 gap-6 sm:columns-2">
      {items.map((g, i) => (
        <figure key={i} className="mb-6 break-inside-avoid">
          {g.kind === "video" ? (
            <video
              src={g.url}
              controls
              controlsList="nodownload nofullscreen"
              disablePictureInPicture
              playsInline
              preload="metadata"
              className="w-full rounded-sm bg-ink"
            />
          ) : (
            <img src={g.url} alt={g.caption || alt} loading="lazy" className="w-full rounded-sm" />
          )}
          {g.caption && <figcaption className="mt-2 text-xs text-stone">{g.caption}</figcaption>}
        </figure>
      ))}
    </div>
  );
}

function Player({ video, poster, ratio, title }: { video: string; poster: string; ratio: string; title: string }) {
  const vertical = ratio === "9:16";
  return (
    <div className={cn("mx-auto overflow-hidden rounded-sm border border-line bg-white p-2", vertical ? "max-w-md" : ratio === "1:1" ? "max-w-3xl" : "")}>
      <div className={cn("overflow-hidden bg-ink", aspectClass(ratio))}>
        {video ? (
          <video
            src={video}
            poster={poster || undefined}
            controls
            controlsList="nodownload nofullscreen"
            disablePictureInPicture
            playsInline
            preload="metadata"
            className="h-full w-full object-contain"
            data-testid="detail-video-player"
          />
        ) : poster ? (
          <img src={poster} alt={title} className="h-full w-full object-cover" />
        ) : null}
      </div>
    </div>
  );
}

export function ProjectDetail() {
  const { slug = "" } = useParams();
  const { data: p, isLoading, isError } = useProject(slug);
  const { data: all } = useProjects();
  useSeo(p?.title, p?.description);
  if (isLoading) return <div className="min-h-screen pt-40" />;
  if (isError || !p) return <NotFoundBlock what="Project" back="/work" />;
  const more = (all ?? []).filter((x) => x.id !== p.id).slice(0, 3);
  return (
    <article className="pb-24 pt-32 sm:pt-40" data-testid="project-detail">
      <div className="container-x">
        <Link to="/work" className="inline-flex items-center gap-2 text-sm text-stone hover:text-gold" data-testid="project-back-link">
          <ArrowLeft className="h-4 w-4" /> All work
        </Link>
        <Reveal className="mt-10 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <Eyebrow>{p.category}</Eyebrow>
            <h1 className="mt-5 font-serif text-4xl leading-[1.08] tracking-tight sm:text-6xl" data-testid="project-title">
              {p.title}
            </h1>
          </div>
          <dl className="grid grid-cols-2 gap-6 self-end text-sm lg:col-span-4">
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.22em] text-stone">Client</dt>
              <dd className="mt-1 text-ink" data-testid="project-client">{p.client || "—"}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.22em] text-stone">Format</dt>
              <dd className="mt-1 text-ink">{p.aspect_ratio}</dd>
            </div>
          </dl>
        </Reveal>
        <Reveal delay={0.1} className="mt-14">
          <Player video={p.video_url} poster={p.cover_url} ratio={p.aspect_ratio} title={p.title} />
        </Reveal>
        <div className="mt-16 grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <RichText text={p.description} className="font-serif text-xl leading-relaxed text-ink" />
            {p.external_link && (
              <a href={p.external_link} target="_blank" rel="noopener noreferrer" className={cn(btnGhost, "mt-8")} data-testid="project-external-link">
                View project <ArrowUpRight className="h-4 w-4" />
              </a>
            )}
          </div>
          <div className="lg:col-span-7 lg:col-start-6">
            <Paragraphs text={p.details} className="leading-relaxed text-[#4A4744]" />
            <div className="mt-12">
              <GalleryGrid items={p.gallery} alt={p.title} />
            </div>
          </div>
        </div>
        {more.length > 0 && (
          <div className="mt-24 border-t border-line pt-16">
            <p className="eyebrow">More work</p>
            <div className="mt-10 columns-1 gap-8 md:columns-3">
              {more.map((x, i) => (
                <ProjectCard key={x.id} p={x} index={i} />
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

const CS_BLOCKS: { key: "overview" | "background" | "challenge" | "approach" | "solution" | "results"; label: string }[] = [
  { key: "overview", label: "Project Overview" },
  { key: "background", label: "Client Background" },
  { key: "challenge", label: "The Challenge" },
  { key: "approach", label: "Our Approach" },
  { key: "solution", label: "Creative / Technical Solution" },
];

export function CaseStudyDetail() {
  const { slug = "" } = useParams();
  const { data: c, isLoading, isError } = useCaseStudy(slug);
  useSeo(c?.title, c?.overview);
  if (isLoading) return <div className="min-h-screen pt-40" />;
  if (isError || !c) return <NotFoundBlock what="Case study" back="/case-studies" />;
  return (
    <article className="pb-24 pt-32 sm:pt-40" data-testid="case-study-detail">
      <div className="container-x">
        <Link to="/case-studies" className="inline-flex items-center gap-2 text-sm text-stone hover:text-gold" data-testid="case-study-back-link">
          <ArrowLeft className="h-4 w-4" /> All case studies
        </Link>
        <Reveal className="mt-10">
          <Eyebrow>{[c.category, c.client].filter(Boolean).join(" · ")}</Eyebrow>
          <h1 className="mt-5 max-w-4xl font-serif text-4xl leading-[1.08] tracking-tight sm:text-6xl" data-testid="case-study-title">
            {c.title}
          </h1>
        </Reveal>
        <Reveal delay={0.1} className="mt-14">
          <Player video={c.video_url} poster={c.cover_url} ratio="16:9" title={c.title} />
        </Reveal>
        <div className="mt-20 space-y-0 border-t border-line">
          {CS_BLOCKS.filter((b) => c[b.key]).map((b, i) => (
            <Reveal key={b.key}>
              <section className="grid gap-6 border-b border-line py-12 lg:grid-cols-12" data-testid={`case-study-${b.key}`}>
                <div className="lg:col-span-4">
                  <span className="font-mono text-xs text-gold">{String(i + 1).padStart(2, "0")}</span>
                  <h2 className="mt-2 font-serif text-2xl">{b.label}</h2>
                </div>
                <Paragraphs text={c[b.key]} className="leading-relaxed text-[#4A4744] lg:col-span-7 lg:col-start-6" />
              </section>
            </Reveal>
          ))}
          {c.deliverables.length > 0 && (
            <section className="grid gap-6 border-b border-line py-12 lg:grid-cols-12" data-testid="case-study-deliverables">
              <h2 className="font-serif text-2xl lg:col-span-4">Final Deliverables</h2>
              <ul className="grid gap-3 sm:grid-cols-2 lg:col-span-7 lg:col-start-6">
                {c.deliverables.map((d) => (
                  <li key={d} className="flex items-center gap-3 rounded-sm border border-line bg-white px-4 py-3 text-sm">
                    <span className="h-px w-4 bg-gold" /> {d}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {c.results && (
            <section className="grid gap-6 bg-champagne/60 px-6 py-12 lg:grid-cols-12" data-testid="case-study-results">
              <h2 className="font-serif text-2xl lg:col-span-4">Results / Outcomes</h2>
              <Paragraphs text={c.results} className="leading-relaxed text-[#4A4744] lg:col-span-7 lg:col-start-6" />
            </section>
          )}
        </div>
        <div className="mt-16">
          <GalleryGrid items={c.gallery} alt={c.title} />
        </div>
        <div className="mt-16">
          <Link to="/contact" className={btnPrimary} data-testid="case-study-contact-cta">
            Start a Project
          </Link>
        </div>
      </div>
    </article>
  );
}
