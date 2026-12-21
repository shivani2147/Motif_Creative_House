import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { Maximize2, Minimize2, Pause, Play, Volume2, VolumeX } from "lucide-react";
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

function formatVideoTime(time: number) {
  const seconds = Number.isFinite(time) ? Math.floor(time) : 0;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Ambient video with playback controls and a portrait fullscreen view. */
export function AmbientVideo({ src, poster, className }: { src: string; poster: string; className?: string }) {
  const [reduced, setReduced] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  useEffect(() => {
    const updateFullscreen = () => setFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => document.removeEventListener("fullscreenchange", updateFullscreen);
  }, []);
  const toggleFullscreen = async () => {
    const container = containerRef.current;
    if (!container) return;
    try {
      if (document.fullscreenElement === container) await document.exitFullscreen();
      else await container.requestFullscreen();
      setFullscreenError(false);
    } catch {
      setFullscreenError(true);
    }
  };
  const togglePlayback = async () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      try {
        await video.play();
        setPlaybackError(false);
      } catch {
        setPlaybackError(true);
      }
    } else {
      video.pause();
    }
  };
  const toggleSound = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  };
  const seek = (value: string) => {
    const time = Number(value);
    if (!Number.isFinite(time)) return;
    if (videoRef.current) videoRef.current.currentTime = time;
    setCurrentTime(time);
  };
  if (!src) return poster ? <img src={poster} alt="" className={cn("h-full w-full object-cover", className)} /> : null;
  return (
    <div ref={containerRef} className={cn("relative h-full w-full", fullscreen && "flex items-center justify-center bg-black", className)}>
      <video
        ref={videoRef}
        src={src}
        poster={poster || undefined}
        autoPlay={!reduced}
        muted
        loop={!reduced}
        playsInline
        tabIndex={0}
        aria-label={playing ? "Video playing. Press Space to pause." : "Video paused. Press Space to play."}
        className={cn("h-full w-full object-cover", fullscreen && "object-contain")}
        style={fullscreen ? { aspectRatio: "9 / 16", height: "min(100dvh, 177.7778vw)", maxWidth: "100vw", width: "auto" } : undefined}
        onClick={() => void togglePlayback()}
        onKeyDown={(event) => {
          if (event.key === " " || event.key === "Enter") {
            event.preventDefault();
            void togglePlayback();
          }
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onDurationChange={(event) => setDuration(event.currentTarget.duration)}
        onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
        onError={() => setPlaybackError(true)}
      />
      <button
        type="button"
        onClick={() => void toggleFullscreen()}
        aria-label={fullscreen ? "Exit fullscreen" : "View video fullscreen in 9:16"}
        title={fullscreen ? "Exit fullscreen" : "View video fullscreen"}
        className="absolute right-3 top-3 z-10 rounded-full bg-black/70 p-2 text-white transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
      </button>
      <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-3 pb-3 pt-9 text-white">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => void togglePlayback()} aria-label={playing ? "Pause video" : "Play video"} className="rounded p-1 hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
          </button>
          <span className="min-w-[5.5rem] font-mono text-xs tabular-nums">{formatVideoTime(currentTime)} / {formatVideoTime(duration)}</span>
          <input
            type="range"
            min="0"
            max={duration || 0}
            step="0.1"
            value={Math.min(currentTime, duration || 0)}
            onChange={(event) => seek(event.currentTarget.value)}
            aria-label="Seek video"
            disabled={!duration}
            className="h-1 min-w-0 flex-1 cursor-pointer accent-gold disabled:cursor-not-allowed"
          />
          <button type="button" onClick={toggleSound} aria-label={muted ? "Turn sound on" : "Mute video"} aria-pressed={!muted} className="rounded p-1 hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>
      {fullscreenError && <p role="alert" className="absolute bottom-14 left-3 rounded bg-black/80 px-3 py-2 text-sm text-white">Fullscreen is unavailable in this browser.</p>}
      {playbackError && <p role="alert" className="absolute left-3 top-3 rounded bg-black/80 px-3 py-2 text-sm text-white">Video playback failed. Try again or choose another video.</p>}
    </div>
  );
}
