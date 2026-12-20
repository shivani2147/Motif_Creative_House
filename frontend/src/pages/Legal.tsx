import { Link } from "react-router-dom";
import { useSeo, useSettings } from "@/lib/hooks";
import { btnGhost, Paragraphs } from "@/components/site/primitives";

export function Legal({ kind }: { kind: "privacy" | "terms" }) {
  const { data: s } = useSettings();
  const title = kind === "privacy" ? "Privacy Policy" : "Terms & Conditions";
  useSeo(title);
  return (
    <div className="container-x max-w-3xl pb-24 pt-40" data-testid={`legal-${kind}`}>
      <p className="eyebrow">Legal</p>
      <h1 className="mt-4 font-serif text-4xl sm:text-5xl">{title}</h1>
      <Paragraphs text={(kind === "privacy" ? s?.privacy_policy : s?.terms) ?? ""} className="mt-10 leading-relaxed text-[#4A4744]" />
    </div>
  );
}

export function NotFound() {
  useSeo("Page not found");
  return (
    <div className="container-x min-h-[70vh] pt-44" data-testid="not-found-page">
      <p className="eyebrow">404</p>
      <h1 className="mt-4 font-serif text-5xl">This page has no signature yet.</h1>
      <Link to="/" className={`${btnGhost} mt-10`} data-testid="not-found-home-link">
        Back to home
      </Link>
    </div>
  );
}
