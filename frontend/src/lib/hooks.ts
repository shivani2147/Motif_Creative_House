import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { ApiError, apiGet } from "@/lib/api";
import type { CaseStudy, Film, FilmCategory, Page, PageKey, Project, Settings, Solution } from "@/lib/types";

// Public content always revalidates on mount/focus so admin edits show up on the next page view.
const FIVE_MIN = 0;

export function useSettings() {
  return useQuery({ queryKey: ["public", "settings"], queryFn: () => apiGet<Settings>("/public/settings"), staleTime: FIVE_MIN });
}

export function usePage(key: PageKey) {
  return useQuery({ queryKey: ["public", "page", key], queryFn: () => apiGet<Page>(`/public/pages/${key}`), staleTime: FIVE_MIN });
}

export function useProjects() {
  return useQuery({ queryKey: ["public", "projects"], queryFn: () => apiGet<Project[]>("/public/projects"), staleTime: FIVE_MIN });
}

export function useFilms() {
  return useQuery({ queryKey: ["public", "films"], queryFn: () => apiGet<Film[]>("/public/films"), staleTime: FIVE_MIN });
}

export function useFilmCategories() {
  return useQuery({
    queryKey: ["public", "film_categories"],
    queryFn: () => apiGet<FilmCategory[]>("/public/film_categories"),
    staleTime: FIVE_MIN,
  });
}

export function useSolutions() {
  return useQuery({ queryKey: ["public", "solutions"], queryFn: () => apiGet<Solution[]>("/public/solutions"), staleTime: FIVE_MIN });
}

export function useCaseStudies() {
  return useQuery({
    queryKey: ["public", "case_studies"],
    queryFn: () => apiGet<CaseStudy[]>("/public/case_studies"),
    staleTime: FIVE_MIN,
  });
}

export function useProject(slug: string) {
  return useQuery({
    queryKey: ["public", "project", slug],
    queryFn: () => apiGet<Project>(`/public/projects/${slug}`),
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  });
}

export function useCaseStudy(slug: string) {
  return useQuery({
    queryKey: ["public", "case_study", slug],
    queryFn: () => apiGet<CaseStudy>(`/public/case_studies/${slug}`),
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  });
}

function setMeta(attr: "name" | "property", key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", value);
}

/** Per-page SEO: title, description and Open Graph tags. */
export function useSeo(title?: string, description?: string) {
  const { data: s } = useSettings();
  useEffect(() => {
    const base = s?.seo_title || "MOTIF — AI Creative & Technology Studio";
    const fullTitle = title ? `${title} — ${s?.site_name || "MOTIF"}` : base;
    const desc = description || s?.meta_description || "";
    document.title = fullTitle;
    setMeta("name", "description", desc);
    setMeta("property", "og:title", fullTitle);
    setMeta("property", "og:description", desc);
    setMeta("property", "og:url", window.location.href);
    if (s?.og_image_url) setMeta("property", "og:image", new URL(s.og_image_url, window.location.origin).href);
  }, [title, description, s]);
}

export function errorMessage(e: unknown, fallback = "Something went wrong"): string {
  if (e instanceof ApiError) {
    const body = e.body as { detail?: unknown } | null;
    const d = body?.detail;
    if (typeof d === "string") return d;
    if (Array.isArray(d) && d[0] && typeof d[0] === "object" && "msg" in d[0]) {
      const first = d[0] as { msg: string; loc?: unknown[] };
      const field = Array.isArray(first.loc) ? String(first.loc[first.loc.length - 1]) : "";
      return field ? `${field.replace(/_/g, " ")}: ${first.msg}` : first.msg;
    }
    if (d && typeof d === "object" && "message" in d) return String((d as { message: string }).message);
  }
  return fallback;
}
