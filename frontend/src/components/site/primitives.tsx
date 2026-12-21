import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { Play } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AspectRatio } from "@/lib/types";

export function isExternal(href: string) {
  return /^(https?:|mailto:|tel:)/.test(href);
}

export function SmartLink({ href, className, children, testId }: { href: string; className?: string; children: ReactNode; testId?: string }) {
  if (!href) return null;
  if (isExternal(href))
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className} data-testid={testId}>
        {children}
      </a>
    );
  return (
    <Link to={href} className={className} data-testid={testId}>
      {children}
    </Link>
  );
}

export const btnPrimary =
  "inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-medium tracking-wide text-ivory transition-[background-color,transform] duration-300 hover:bg-gold hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2";
export const btnGhost =
  "inline-flex items-center gap-2 rounded-full border border-ink/25 px-6 py-3 text-sm font-medium tracking-wide text-ink transition-[border-color,color,background-color] duration-300 hover:border-gold hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2";

export function aspectClass(r: AspectRatio | string) {
  return r === "9:16" ? "aspect-[9/16]" : r === "1:1" ? "aspect-square" : "aspect-video";
}

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.8, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span className="gold-rule !w-8" />
      <span className="eyebrow">{children}</span>
    </div>
  );
}

export function Paragraphs({ text, className }: { text: string; className?: string }) {
  if (!text) return null;
  return (
    <div className={cn("space-y-4", className)}>
      {text.replace(/\r\n?/g, "\n").split(/\n{2,}/).map((p, i) => (
        <p key={i} className="whitespace-pre-wrap">
          <RichTextContent text={p} />
        </p>
      ))}
    </div>
  );
}

export function RichText({ text, className, testId }: { text: string; className?: string; testId?: string }) {
  if (!text) return null;
  return (
    <p className={cn("whitespace-pre-wrap", className)} data-testid={testId}>
      <RichTextContent text={text} />
    </p>
  );
}

export function RichTextContent({ text }: { text: string }) {
  return text.replace(/\r\n?/g, "\n").split(/(\*\*[\s\S]+?\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4
      ? <strong key={i}>{part.slice(2, -2)}</strong>
      : part
  );
}

/** Thumbnail that crossfades into a muted looping video preview on hover. */
export function HoverVideo({
  cover,
  video,
  alt,
  ratio,
  className,
  testId,
}: {
  cover: string;
  video: string;
  alt: string;
  ratio: AspectRatio | string;
  className?: string;
  testId?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(false);
  const enter = () => {
    if (!video || !ref.current) return;
    setActive(true);
    ref.current.play().catch(() => setActive(false));
  };
  const leave = () => {
    setActive(false);
    ref.current?.pause();
  };
  return (
    <div
      className={cn("group/hv relative overflow-hidden bg-champagne", aspectClass(ratio), className)}
      onMouseEnter={enter}
      onMouseLeave={leave}
      data-testid={testId}
    >
      {cover ? (
        <img
          src={cover}
          alt={alt}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover/hv:scale-[1.03]"
        />
      ) : video ? (
        <video src={`${video}#t=0.5`} preload="metadata" muted playsInline className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center font-serif text-2xl text-stone/40">MOTIF</div>
      )}
      {video && (
        <video
          ref={ref}
          src={video}
          muted
          loop
          playsInline
          preload="none"
          className={cn("absolute inset-0 h-full w-full object-cover transition-opacity duration-300", active ? "opacity-100" : "opacity-0")}
        />
      )}
      {video && (
        <span className="absolute bottom-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-ivory/85 text-gold shadow-sm backdrop-blur transition-transform duration-300 group-hover/hv:scale-110">
          <Play className="h-4 w-4 fill-current" />
        </span>
      )}
    </div>
  );
}

/** Ambient background video; respects reduced-motion by falling back to the poster. */
export function AmbientVideo({ src, poster, className }: { src: string; poster: string; className?: string }) {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  if (!src || reduced) return poster ? <img src={poster} alt="" className={cn("h-full w-full object-cover", className)} /> : null;
  return <video src={src} poster={poster || undefined} autoPlay muted loop playsInline className={cn("h-full w-full object-cover", className)} />;
}
