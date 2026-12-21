import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { SiInstagram } from "@icons-pack/react-simple-icons";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useCaseStudies, useFilmCategories, useFilms, useProjects, useSettings, useSolutions } from "@/lib/hooks";
import type { AspectRatio, Film, Section, Solution } from "@/lib/types";
import { cn } from "@/lib/utils";
import ContactForm from "./ContactForm";
import ProjectCard from "./ProjectCard";
import { AmbientVideo, aspectClass, btnGhost, btnPrimary, Eyebrow, HoverVideo, Paragraphs, Reveal, RichText, RichTextContent, SmartLink } from "./primitives";

type Props = { s: Section };

function Ctas({ s, dark = false }: { s: Section; dark?: boolean }) {
  if (!s.cta_label && !s.cta2_label) return null;
  return (
    <div className="mt-10 flex flex-wrap gap-4">
      {s.cta_label && (
        <SmartLink href={s.cta_link} className={cn(btnPrimary, dark && "bg-ivory text-ink hover:bg-gold-soft")} testId={`${s.id}-cta-primary`}>
          {s.cta_label} <ArrowRight className="h-4 w-4" />
        </SmartLink>
      )}
      {s.cta2_label && (
        <SmartLink href={s.cta2_link} className={cn(btnGhost, dark && "border-ivory/30 text-ivory")} testId={`${s.id}-cta-secondary`}>
          {s.cta2_label}
        </SmartLink>
      )}
    </div>
  );
}

function Head({ s, className }: { s: Section; className?: string }) {
  return (
    <div className={className}>
      <Eyebrow>{s.eyebrow}</Eyebrow>
      {s.heading && <h2 className="mt-5 max-w-3xl font-serif text-3xl leading-[1.12] tracking-tight text-ink sm:text-4xl lg:text-5xl">{s.heading}</h2>}
      {s.subheading && <p className="mt-4 max-w-2xl text-lg text-stone">{s.subheading}</p>}
    </div>
  );
}

const sectionPad = "py-20 sm:py-28 lg:py-32";

function Showreel({ src, poster }: { src: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ref.current?.pause();
      setPlaying(false);
    }
  }, []);
  const toggleSound = () => {
    const v = ref.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (!v.muted && v.paused) v.play().then(() => setPlaying(true)).catch(() => undefined);
  };
  const togglePlay = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) v.play().then(() => setPlaying(true)).catch(() => undefined);
    else {
      v.pause();
      setPlaying(false);
    }
  };
  const ctl =
    "flex h-11 items-center gap-2 rounded-full border border-ink/15 bg-ivory/80 px-4 text-xs font-medium tracking-wide text-ink shadow-sm backdrop-blur-md transition-[background-color,color,transform] duration-300 hover:-translate-y-0.5 hover:bg-ink hover:text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold";
  return (
    <>
      <video ref={ref} src={src} poster={poster || undefined} autoPlay muted loop playsInline className="h-full w-full object-cover" data-testid="hero-showreel-video" />
      <div className="absolute bottom-6 right-5 z-20 flex gap-2 sm:bottom-10 sm:right-10">
        <button type="button" onClick={togglePlay} className={ctl} aria-label={playing ? "Pause showreel" : "Play showreel"} data-testid="hero-showreel-play-toggle">
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
        <button type="button" onClick={toggleSound} className={ctl} aria-pressed={!muted} aria-label={muted ? "Turn sound on" : "Mute showreel"} data-testid="hero-showreel-sound-toggle">
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4 text-gold" />}
          <span className="hidden sm:inline">{muted ? "Sound on" : "Sound off"}</span>
        </button>
      </div>
    </>
  );
}

function Hero({ s }: Props) {
  return (
    <section className="relative flex min-h-[100svh] items-end overflow-hidden bg-champagne" data-testid="home-hero">
      <div className={cn("absolute inset-0", !s.video_url && "animate-slow-zoom")}>
        {s.video_url ? <Showreel src={s.video_url} poster={s.image_url} /> : <AmbientVideo src="" poster={s.image_url} />}
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(250,248,245,0.96)_0%,rgba(250,248,245,0.82)_45%,rgba(250,248,245,0.15)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ivory to-transparent" />
      <div className="container-x relative pb-20 pt-36 sm:pb-28">
        <Reveal>
          <p className="font-serif text-6xl tracking-[0.16em] text-ink sm:text-8xl lg:text-[9rem] lg:leading-none" data-testid="hero-brand">
            {s.eyebrow || "MOTIF"}
          </p>
        </Reveal>
        <Reveal delay={0.1}>
          <div className="mt-5 flex items-center gap-4">
            <span className="gold-rule" />
            <p className="font-serif text-lg italic text-gold sm:text-xl" data-testid="hero-tagline">{s.subheading}</p>
          </div>
        </Reveal>
        <Reveal delay={0.2}>
          <h1 className="mt-10 max-w-2xl font-serif text-3xl leading-[1.12] tracking-tight text-ink sm:text-5xl" data-testid="hero-heading">
            {s.heading}
          </h1>
        </Reveal>
        <Reveal delay={0.3}>
          <RichText text={s.body} className="mt-6 max-w-xl text-base leading-relaxed text-[#4A4744] sm:text-lg" />
          <Ctas s={s} />
        </Reveal>
      </div>
    </section>
  );
}

function PageHeader({ s }: Props) {
  const media = s.video_url || s.image_url;
  return (
    <section className="pt-36 sm:pt-44" data-testid={`section-${s.id}`}>
      <div className="container-x">
        <Reveal>
          <Eyebrow>{s.eyebrow}</Eyebrow>
          <h1 className="mt-6 max-w-4xl font-serif text-4xl leading-[1.06] tracking-tight sm:text-6xl lg:text-7xl">{s.heading}</h1>
          {s.body && <RichText text={s.body} className="mt-8 max-w-2xl text-lg leading-relaxed text-stone" />}
          <Ctas s={s} />
        </Reveal>
        {media && (
          <Reveal delay={0.15} className="mt-16 overflow-hidden rounded-sm border border-line bg-white p-2">
            <div className="aspect-[21/9] overflow-hidden">
              <AmbientVideo src={s.video_url} poster={s.image_url} />
            </div>
          </Reveal>
        )}
      </div>
    </section>
  );
}

function FeaturedWork({ s }: Props) {
  const { data } = useProjects();
  const featured = (data ?? []).filter((p) => p.featured).slice(0, 6);
  return (
    <section className={sectionPad} data-testid="section-featured-work">
      <div className="container-x">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Head s={s} />
          {s.cta_label && (
            <SmartLink href={s.cta_link} className="group inline-flex items-center gap-2 text-sm text-ink hover:text-gold" testId="featured-view-all-link">
              {s.cta_label} <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </SmartLink>
          )}
        </div>
        <div className="mt-14 columns-1 gap-8 md:columns-2 lg:columns-3">
          {featured.map((p, i) => (
            <Reveal key={p.id} delay={i * 0.05}>
              <ProjectCard p={p} index={i} />
            </Reveal>
          ))}
        </div>
        {featured.length === 0 && <p className="mt-10 text-stone">Featured projects will appear here.</p>}
      </div>
    </section>
  );
}

function TextMedia({ s, flip = false }: Props & { flip?: boolean }) {
  return (
    <section className={sectionPad} data-testid={`section-${s.id}`}>
      <div className="container-x grid items-center gap-14 lg:grid-cols-12">
        <Reveal className={cn("lg:col-span-6", flip && "lg:order-2 lg:col-start-7")}>
          <Head s={s} />
          <Paragraphs text={s.body} className="mt-8 max-w-xl text-base leading-relaxed text-[#4A4744]" />
          <Ctas s={s} />
        </Reveal>
        {(s.image_url || s.video_url) && (
          <Reveal delay={0.1} className={cn("lg:col-span-5", flip ? "lg:order-1" : "lg:col-start-8")}>
            <div className="relative">
              <div className="absolute -left-4 -top-4 h-full w-full border border-gold/40" />
              <div className="relative aspect-[4/5] overflow-hidden bg-champagne">
                <AmbientVideo src={s.video_url} poster={s.image_url} />
              </div>
            </div>
          </Reveal>
        )}
      </div>
    </section>
  );
}

function Services({ s }: Props) {
  return (
    <section className={cn(sectionPad, "border-t border-line")} data-testid={`section-${s.id}`}>
      <div className="container-x grid gap-14 lg:grid-cols-12">
        <Reveal className="lg:col-span-5">
          <Head s={s} />
          {s.body && <RichText text={s.body} className="mt-6 max-w-md leading-relaxed text-stone" />}
          <Ctas s={s} />
          {s.image_url && (
            <div className="mt-12 hidden aspect-[4/3] overflow-hidden rounded-sm lg:block">
              <img src={s.image_url} alt={s.heading} loading="lazy" className="h-full w-full object-cover" />
            </div>
          )}
        </Reveal>
        <div className="lg:col-span-6 lg:col-start-7">
          <ul className="border-t border-line">
            {s.items.map((it, i) => (
              <Reveal key={i} delay={i * 0.04}>
                <li className="group flex items-baseline gap-6 border-b border-line py-6 transition-colors" data-testid={`${s.id}-item-${i}`}>
                  <span className="font-mono text-xs text-gold">{String(i + 1).padStart(2, "0")}</span>
                  <div className="flex-1">
                    <p className="font-serif text-xl text-ink transition-transform duration-500 group-hover:translate-x-2 sm:text-2xl">{it.title}</p>
                    {it.text && <RichText text={it.text} className="mt-2 text-sm text-stone" />}
                  </div>
                </li>
              </Reveal>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Columns({ s }: Props) {
  return (
    <section className={cn(sectionPad, "bg-champagne/60")} data-testid={`section-${s.id}`}>
      <div className="container-x">
        <Reveal>
          <Head s={s} />
        </Reveal>
        <div className="mt-16 grid gap-px overflow-hidden rounded-sm border border-line bg-line md:grid-cols-3">
          {s.items.map((it, i) => (
            <Reveal key={i} delay={i * 0.08} className="bg-ivory p-8 sm:p-10">
              <span className="font-mono text-xs text-gold">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-6 font-serif text-2xl">{it.title}</h3>
              <ul className="mt-6 space-y-3">
                {it.text
                  .split("\n")
                  .filter(Boolean)
                  .map((line) => (
                    <li key={line} className="flex items-center gap-3 text-sm text-[#4A4744]">
                      <span className="h-px w-4 bg-gold" /> <RichTextContent text={line} />
                    </li>
                  ))}
              </ul>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function Process({ s }: Props) {
  return (
    <section className={cn(sectionPad, "bg-ink text-ivory")} data-testid={`section-${s.id}`}>
      <div className="container-x">
        <Reveal>
          <Eyebrow className="[&_.eyebrow]:text-gold-soft">{s.eyebrow}</Eyebrow>
          <h2 className="mt-5 max-w-3xl font-serif text-3xl leading-[1.12] sm:text-5xl">{s.heading}</h2>
        </Reveal>
        <ol className={cn("mt-16 grid gap-px overflow-hidden bg-[#363330] sm:grid-cols-2", s.items.length > 4 ? "lg:grid-cols-4" : "lg:grid-cols-4")}>
          {s.items.map((it, i) => (
            <Reveal key={i} delay={i * 0.05} className="group bg-ink p-8 transition-colors duration-500 hover:bg-[#292725]">
              <li data-testid={`${s.id}-step-${i}`}>
                <span className="font-serif text-4xl text-gold-soft">{String(i + 1).padStart(2, "0")}</span>
                <p className="mt-6 font-serif text-xl">{it.title}</p>
                {it.text && <RichText text={it.text} className="mt-3 text-sm leading-relaxed text-[#C7C2BA]" />}
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

function CaseStudiesPreview({ s, all = false }: Props & { all?: boolean }) {
  const { data } = useCaseStudies();
  const list = (data ?? []).slice(0, all ? 100 : 3);
  return (
    <section className={all ? "pb-24 pt-16" : cn(sectionPad, "border-t border-line")} data-testid={`section-${s.id}`}>
      <div className="container-x">
        {!all && (
          <div className="flex flex-wrap items-end justify-between gap-6">
            <Head s={s} />
            {s.cta_label && (
              <SmartLink href={s.cta_link} className="group inline-flex items-center gap-2 text-sm hover:text-gold" testId="case-studies-view-all-link">
                {s.cta_label} <ArrowUpRight className="h-4 w-4" />
              </SmartLink>
            )}
          </div>
        )}
        <div className={cn("grid gap-10", !all && "mt-14", all ? "lg:grid-cols-2" : "md:grid-cols-3")}>
          {list.map((c, i) => (
            <Reveal key={c.id} delay={i * 0.06}>
              <Link to={`/case-studies/${c.slug}`} className="group block" data-testid={`case-study-card-${c.slug}`}>
                <div className={cn("overflow-hidden rounded-sm bg-champagne", all ? "aspect-[16/10]" : "aspect-[4/5]")}>
                  {c.cover_url && (
                    <img src={c.cover_url} alt={c.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
                  )}
                </div>
                <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.22em] text-gold">{[c.category, c.client].filter(Boolean).join(" · ")}</p>
                <h3 className="mt-2 font-serif text-2xl leading-snug transition-colors group-hover:text-gold">{c.title}</h3>
                {c.overview && <RichText text={c.overview} className="mt-3 line-clamp-2 text-sm text-stone" />}
              </Link>
            </Reveal>
          ))}
        </div>
        {list.length === 0 && <p className="text-stone">Case studies will appear here soon.</p>}
      </div>
    </section>
  );
}

function Founder({ s }: Props) {
  return (
    <section className={cn(sectionPad, "bg-champagne/60")} data-testid={`section-${s.id}`}>
      <div className="container-x grid items-center gap-14 lg:grid-cols-12">
        <Reveal className="lg:col-span-5">
          <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-cream">
            {s.image_url && <img src={s.image_url} alt={`${s.heading} — founder of MOTIF`} loading="lazy" className="h-full w-full object-cover grayscale-[20%]" />}
          </div>
        </Reveal>
        <Reveal delay={0.1} className="lg:col-span-6 lg:col-start-7">
          <Eyebrow>{s.eyebrow}</Eyebrow>
          <h2 className="mt-5 font-serif text-4xl sm:text-6xl">{s.heading}</h2>
          {s.subheading && <p className="mt-3 font-serif text-lg italic text-gold">{s.subheading}</p>}
          <RichText text={s.body} className="mt-8 max-w-lg text-lg leading-relaxed text-[#4A4744]" />
          <Ctas s={s} />
        </Reveal>
      </div>
    </section>
  );
}

function Cta({ s }: Props) {
  return (
    <section className="py-16 sm:py-24" data-testid={`section-${s.id}`}>
      <div className="container-x">
        <Reveal className="relative overflow-hidden rounded-sm bg-ink px-8 py-16 text-ivory sm:px-16 sm:py-24">
          <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gold/25 blur-3xl" />
          <div className="relative max-w-3xl">
            {s.eyebrow && <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-gold-soft">{s.eyebrow}</p>}
            <h2 className="mt-5 font-serif text-3xl leading-[1.1] sm:text-5xl lg:text-6xl">{s.heading}</h2>
            {s.body && <RichText text={s.body} className="mt-6 max-w-xl text-[#C7C2BA]" />}
            <Ctas s={s} dark />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Quote({ s }: Props) {
  return (
    <section className={cn(sectionPad, "border-y border-line bg-cream/40")} data-testid={`section-${s.id}`}>
      <div className="container-x max-w-5xl">
        <Reveal>
          <Eyebrow>{s.eyebrow}</Eyebrow>
          <blockquote className="mt-8 whitespace-pre-wrap font-serif text-3xl leading-[1.2] tracking-tight sm:text-5xl">“<RichTextContent text={s.heading} />”</blockquote>
          {s.body && <RichText text={s.body} className="mt-8 max-w-2xl text-lg leading-relaxed text-stone" />}
        </Reveal>
      </div>
    </section>
  );
}

function Gallery({ s }: Props) {
  return (
    <section className={sectionPad} data-testid={`section-${s.id}`}>
      <div className="container-x">
        <Reveal>
          <Head s={s} />
        </Reveal>
        <div className="mt-12 columns-1 gap-6 sm:columns-2 lg:columns-3">
          {s.items.map((it, i) => (
            <Reveal key={i} className="mb-6 break-inside-avoid">
              {it.image_url && <img src={it.image_url} alt={it.title || s.heading} loading="lazy" className="w-full rounded-sm" />}
              {it.title && <p className="mt-3 font-serif text-lg">{it.title}</p>}
              {it.text && <RichText text={it.text} className="text-sm text-stone" />}
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function BrandMark({ it, i, dup }: { it: Section["items"][number]; i: number; dup?: boolean }) {
  return (
    <li className="flex shrink-0 items-center gap-12 px-6" aria-hidden={dup || undefined} data-testid={dup ? undefined : `brand-item-${i}`}>
      {it.image_url ? (
        <img src={it.image_url} alt={it.title || "Brand logo"} loading="lazy" className="h-8 w-auto max-w-[160px] object-contain opacity-70 grayscale transition-[opacity,filter] duration-500 hover:opacity-100 hover:grayscale-0 sm:h-10" />
      ) : (
        <span className="whitespace-nowrap font-serif text-2xl tracking-[0.06em] text-ink/70 transition-colors duration-500 hover:text-ink sm:text-3xl">{it.title}</span>
      )}
      <span className="h-1.5 w-1.5 rotate-45 bg-gold/70" />
    </li>
  );
}

function Brands({ s }: Props) {
  if (!s.items.length) return null;
  return (
    <section className="border-y border-line bg-ivory py-12 sm:py-14" data-testid={`section-${s.id}`} aria-label={s.eyebrow || "Brands"}>
      <div className="container-x flex flex-col gap-8 lg:flex-row lg:items-center lg:gap-14">
        {s.eyebrow && <p className="eyebrow shrink-0">{s.eyebrow}</p>}
        <div className="group relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
          <ul className="flex w-max animate-marquee items-center group-hover:[animation-play-state:paused]">
            {s.items.map((it, i) => (
              <BrandMark key={`a${i}`} it={it} i={i} />
            ))}
            {s.items.map((it, i) => (
              <BrandMark key={`b${i}`} it={it} i={i} dup />
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function FilterPills({ options, value, onChange, prefix }: { options: string[]; value: string; onChange: (v: string) => void; prefix: string }) {
  return (
    <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist">
      {options.map((o) => (
        <button
          key={o}
          role="tab"
          aria-selected={value === o}
          onClick={() => onChange(o)}
          className={cn(
            "shrink-0 rounded-full border px-4 py-2 text-[13px] transition-[background-color,color,border-color] duration-300",
            value === o ? "border-ink bg-ink text-ivory" : "border-line bg-white text-stone hover:border-gold hover:text-ink",
          )}
          data-testid={`${prefix}-filter-${o.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

function ProjectsGrid({ s }: Props) {
  const { data, isLoading } = useProjects();
  const { data: settings } = useSettings();
  const [cat, setCat] = useState("All Projects");
  const cats = ["All Projects", ...(settings?.portfolio_categories ?? [])];
  const list = (data ?? []).filter((p) => cat === "All Projects" || p.category === cat);
  return (
    <section className="pb-24 pt-14" data-testid={`section-${s.id}`}>
      <div className="container-x">
        <div className="sticky top-[72px] z-30 -mx-5 bg-ivory/90 px-5 py-4 backdrop-blur-xl sm:mx-0 sm:px-0">
          <FilterPills options={cats} value={cat} onChange={setCat} prefix="work" />
        </div>
        <div className="mt-10 columns-1 gap-8 md:columns-2 lg:columns-3" data-testid="work-grid">
          {list.map((p, i) => (
            <ProjectCard key={p.id} p={p} index={i} />
          ))}
        </div>
        {!isLoading && list.length === 0 && (
          <p className="py-20 text-center text-stone" data-testid="work-empty">
            No projects in this category yet.
          </p>
        )}
      </div>
    </section>
  );
}

export function VideoDialog({
  open,
  onOpenChange,
  title,
  description,
  video,
  poster,
  ratio,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  video: string;
  poster?: string;
  ratio: AspectRatio | string;
}) {
  const vertical = ratio === "9:16";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("border-line bg-ivory p-3 sm:p-4", vertical ? "sm:max-w-md" : ratio === "1:1" ? "sm:max-w-2xl" : "sm:max-w-5xl")}>
        <div className={cn("overflow-hidden rounded-sm bg-ink", aspectClass(ratio), vertical && "max-h-[75vh] mx-auto")}>
          {video ? (
            <video
              src={video}
              poster={poster}
              controls
              controlsList="nodownload nofullscreen"
              disablePictureInPicture
              autoPlay
              playsInline
              className="h-full w-full object-contain"
              data-testid="video-dialog-player"
            />
          ) : poster ? (
            <img src={poster} alt={title} className="h-full w-full object-cover" />
          ) : null}
        </div>
        <div className="px-1 pb-1 pt-2">
          <DialogTitle className="font-serif text-xl">{title}</DialogTitle>
          {description && <DialogDescription className="mt-1 whitespace-pre-wrap text-sm text-stone"><RichTextContent text={description} /></DialogDescription>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function FilmsGallery({ s }: Props) {
  const { data } = useFilms();
  const { data: cats } = useFilmCategories();
  const [cat, setCat] = useState("All");
  const [active, setActive] = useState<Film | null>(null);
  const used = useMemo(() => new Set((data ?? []).map((f) => f.category)), [data]);
  const options = ["All", ...(cats ?? []).map((c) => c.name).filter((n) => used.has(n))];
  const list = (data ?? []).filter((f) => cat === "All" || f.category === cat);
  return (
    <section className={cn(sectionPad, "border-t border-line")} data-testid={`section-${s.id}`}>
      <div className="container-x">
        <Reveal>
          <Head s={s} />
        </Reveal>
        <div className="mt-10">
          <FilterPills options={options} value={cat} onChange={setCat} prefix="films" />
        </div>
        <div className="mt-10 columns-1 gap-8 md:columns-2 lg:columns-3">
          {list.map((f) => (
            <button key={f.id} onClick={() => setActive(f)} className="group mb-8 block w-full break-inside-avoid text-left" data-testid={`film-card-${f.id}`}>
              <div className="overflow-hidden rounded-sm border border-line bg-white p-2 transition-[transform,box-shadow] duration-500 group-hover:-translate-y-1 group-hover:shadow-[0_20px_40px_-15px_rgba(31,30,29,0.12)]">
                <HoverVideo cover={f.thumbnail_url} video={f.video_url} alt={f.title} ratio={f.aspect_ratio} />
              </div>
              <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.22em] text-gold">{f.category}</p>
              <p className="mt-1 font-serif text-xl group-hover:text-gold">{f.title}</p>
              {f.description && <RichText text={f.description} className="mt-1 line-clamp-2 text-sm text-stone" />}
            </button>
          ))}
        </div>
        {list.length === 0 && <p className="text-stone">Films will appear here soon.</p>}
      </div>
      {active && (
        <VideoDialog
          open={!!active}
          onOpenChange={(o) => !o && setActive(null)}
          title={active.title}
          description={active.description}
          video={active.video_url}
          poster={active.thumbnail_url}
          ratio={active.aspect_ratio}
        />
      )}
    </section>
  );
}

function SolutionsGallery({ s }: Props) {
  const { data } = useSolutions();
  const [active, setActive] = useState<Solution | null>(null);
  return (
    <section className={sectionPad} data-testid={`section-${s.id}`}>
      <div className="container-x">
        <Reveal>
          <Head s={s} />
        </Reveal>
        <div className="mt-14 grid gap-10 md:grid-cols-2">
          {(data ?? []).map((x, i) => (
            <Reveal key={x.id} delay={i * 0.05} className={cn(i % 3 === 0 && "md:col-span-2")}>
              <button onClick={() => setActive(x)} className="group block w-full text-left" data-testid={`solution-card-${x.id}`}>
                <div className="overflow-hidden rounded-sm border border-line bg-white p-2">
                  <div className="rounded-t-[2px] border-b border-line bg-champagne px-3 py-2">
                    <span className="flex gap-1.5">
                      <i className="h-2 w-2 rounded-full bg-line" />
                      <i className="h-2 w-2 rounded-full bg-line" />
                      <i className="h-2 w-2 rounded-full bg-line" />
                    </span>
                  </div>
                  <HoverVideo cover={x.image_url} video={x.video_url} alt={x.title} ratio="16:9" className={i % 3 === 0 ? "md:aspect-[21/9]" : ""} />
                </div>
                <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.22em] text-gold">{x.kind}</p>
                <p className="mt-1 font-serif text-2xl group-hover:text-gold">{x.title}</p>
                {x.description && <RichText text={x.description} className="mt-2 max-w-xl text-sm text-stone" />}
              </button>
            </Reveal>
          ))}
        </div>
      </div>
      {active && (
        <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
          <DialogContent className="max-h-[90vh] overflow-y-auto border-line bg-ivory sm:max-w-4xl">
            <DialogTitle className="font-serif text-2xl">{active.title}</DialogTitle>
            <DialogDescription className="whitespace-pre-wrap text-stone"><RichTextContent text={active.description} /></DialogDescription>
            <div className="space-y-4">
              {active.video_url ? (
                <video
                  src={active.video_url}
                  poster={active.image_url}
                  controls
                  controlsList="nodownload nofullscreen"
                  disablePictureInPicture
                  playsInline
                  className="w-full rounded-sm"
                />
              ) : (
                active.image_url && <img src={active.image_url} alt={active.title} className="w-full rounded-sm" />
              )}
              {active.gallery.map((g, i) =>
                g.kind === "video" ? (
                  <video
                    key={i}
                    src={g.url}
                    controls
                    controlsList="nodownload nofullscreen"
                    disablePictureInPicture
                    playsInline
                    className="w-full rounded-sm"
                  />
                ) : (
                  <img key={i} src={g.url} alt={g.caption || active.title} loading="lazy" className="w-full rounded-sm" />
                ),
              )}
              {active.link && (
                <a href={active.link} target="_blank" rel="noopener noreferrer" className={btnGhost} data-testid="solution-external-link">
                  Visit project <ArrowUpRight className="h-4 w-4" />
                </a>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}

function AboutIntro({ s }: Props) {
  const [first, ...rest] = s.body.split(/\n{2,}/);
  return (
    <section className="pb-20 pt-36 sm:pt-44" data-testid={`section-${s.id}`}>
      <div className="container-x grid gap-14 lg:grid-cols-12">
        <Reveal className="lg:col-span-5">
          <div className="relative">
            <div className="absolute -bottom-5 -right-5 h-full w-full border border-gold/40" />
            <div className="relative aspect-[4/5] overflow-hidden bg-cream">
              {s.image_url ? (
                <img src={s.image_url} alt="Shivani Singh, founder of MOTIF" className="h-full w-full object-cover" data-testid="about-founder-photo" />
              ) : (
                <div className="flex h-full items-center justify-center font-serif text-stone/50">Founder portrait</div>
              )}
            </div>
          </div>
        </Reveal>
        <Reveal delay={0.1} className="lg:col-span-6 lg:col-start-7 lg:pt-10">
          <Eyebrow>{s.eyebrow}</Eyebrow>
          <h1 className="mt-6 font-serif text-3xl leading-[1.15] tracking-tight sm:text-5xl" data-testid="about-heading">
            {s.heading}
          </h1>
          {first && <RichText text={first} className="mt-8 font-serif text-xl italic leading-relaxed text-gold" />}
          <Paragraphs text={rest.join("\n\n")} className="mt-6 leading-relaxed text-[#4A4744]" />
          {s.cta_label && (
            <SmartLink href={s.cta_link} className={cn(btnPrimary, "mt-10")} testId="about-instagram-button">
              <SiInstagram size={15} /> {s.cta_label}
            </SmartLink>
          )}
        </Reveal>
      </div>
    </section>
  );
}

function ContactSection({ s }: Props) {
  return (
    <section className="pb-24 pt-14" data-testid={`section-${s.id}`}>
      <div className="container-x">
        <ContactForm />
      </div>
    </section>
  );
}

export function SectionRenderer({ s, index }: { s: Section; index: number }) {
  switch (s.type) {
    case "hero":
      return <Hero s={s} />;
    case "page_header":
      return <PageHeader s={s} />;
    case "featured_work":
      return <FeaturedWork s={s} />;
    case "text_media":
      return <TextMedia s={s} flip={index % 2 === 0} />;
    case "services":
      return <Services s={s} />;
    case "columns":
      return <Columns s={s} />;
    case "process":
      return <Process s={s} />;
    case "case_studies":
      return <CaseStudiesPreview s={s} />;
    case "case_studies_list":
      return <CaseStudiesPreview s={s} all />;
    case "founder":
      return <Founder s={s} />;
    case "cta":
      return <Cta s={s} />;
    case "quote":
      return <Quote s={s} />;
    case "gallery":
      return <Gallery s={s} />;
    case "brands":
      return <Brands s={s} />;
    case "projects_grid":
      return <ProjectsGrid s={s} />;
    case "films_gallery":
      return <FilmsGallery s={s} />;
    case "solutions_gallery":
      return <SolutionsGallery s={s} />;
    case "about_intro":
      return <AboutIntro s={s} />;
    case "contact_form":
      return <ContactSection s={s} />;
    default:
      return null;
  }
}

export function PlayBadge() {
  return (
    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ivory/90 text-gold shadow">
      <Play className="h-5 w-5 fill-current" />
    </span>
  );
}
