import { usePage, useSeo } from "@/lib/hooks";
import type { PageKey } from "@/lib/types";
import { SectionRenderer } from "@/components/site/Sections";

const TITLES: Record<PageKey, string | undefined> = {
  home: undefined,
  work: "Work",
  "ai-films": "AI Films",
  "digital-solutions": "Digital Solutions",
  "case-studies": "Case Studies",
  about: "About Shivani Singh",
  contact: "Contact",
};

/** Every public page is an ordered list of admin-managed sections. */
export default function SitePage({ pageKey }: { pageKey: PageKey }) {
  const { data, isLoading, isError } = usePage(pageKey);
  const header = data?.sections.find((s) => ["page_header", "hero", "about_intro"].includes(s.type));
  useSeo(TITLES[pageKey], header?.body?.split("\n")[0]);
  if (isLoading) return <div className="min-h-screen pt-40" data-testid="page-loading" />;
  if (isError || !data)
    return (
      <div className="container-x min-h-[60vh] pt-44" data-testid="page-unavailable">
        <p className="eyebrow">MOTIF</p>
        <h1 className="mt-4 font-serif text-4xl">Every Idea Has a Signature.</h1>
        <p className="mt-4 text-stone">This page is temporarily unavailable. Please check back shortly.</p>
      </div>
    );
  return (
    <div data-testid={`page-${pageKey}`}>
      {data.sections.map((s, i) => (
        <SectionRenderer key={s.id} s={s} index={i} />
      ))}
    </div>
  );
}
