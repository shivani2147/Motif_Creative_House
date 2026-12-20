import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiDownload } from "@/lib/api";
import { errorMessage } from "@/lib/hooks";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiGet } from "@/lib/api";

function PdfButton({ id, slug, index }: { id: string; slug: string; index: number }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="outline"
      className="mr-1"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await apiDownload(`/admin/case_studies/${id}/pdf`, `MOTIF-${slug || "case-study"}.pdf`);
          toast.success("PDF downloaded");
        } catch (e) {
          toast.error(errorMessage(e, "Could not create the PDF"));
        } finally {
          setBusy(false);
        }
      }}
      aria-label="Download PDF"
      data-testid={`case_studies-row-pdf-${index}`}
    >
      <FileDown className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{busy ? "Preparing…" : "PDF"}</span>
    </Button>
  );
}
import type { CaseStudyIn, FilmCategory, FilmCategoryIn, FilmIn, ProjectIn, Settings, SolutionIn } from "@/lib/types";
import CollectionManager from "@/components/admin/CollectionManager";
import PageEditor from "@/components/admin/PageEditor";
import { AdminHeader, type FieldDef } from "@/components/admin/fields";

const RATIOS = ["16:9", "9:16", "1:1"];

function useAdminSettings() {
  return useQuery({ queryKey: ["admin", "settings"], queryFn: () => apiGet<Settings>("/admin/settings") });
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

export function AdminPortfolio() {
  const { data: s } = useAdminSettings();
  const fields: FieldDef[] = [
    { key: "title", label: "Project title", type: "text", required: true },
    { key: "client", label: "Client / brand name", type: "text" },
    { key: "category", label: "Category", type: "select", options: s?.portfolio_categories ?? [] },
    { key: "aspect_ratio", label: "Video format", type: "select", options: RATIOS, help: "Keeps the video in its original shape." },
    { key: "description", label: "Short description", type: "textarea" },
    { key: "details", label: "Project details", type: "textarea" },
    { key: "cover_url", label: "Cover image / thumbnail", type: "image" },
    { key: "video_url", label: "Main video", type: "video" },
    { key: "gallery", label: "Gallery", type: "gallery" },
    { key: "external_link", label: "External project link (optional)", type: "text", wide: true },
    { key: "slug", label: "URL slug (optional)", type: "text", help: "Leave blank to generate from the title." },
    { key: "published", label: "Published", type: "switch" },
    { key: "featured", label: "Feature on homepage", type: "switch" },
  ];
  const empty: ProjectIn = {
    title: "", slug: "", client: "", category: s?.portfolio_categories?.[0] ?? "AI Films", description: "", details: "", cover_url: "",
    video_url: "", aspect_ratio: "16:9", gallery: [], external_link: "", published: false, featured: false,
  };
  return (
    <div>
      <AdminHeader title="Manage Portfolio" description="Projects shown on the Work page. Featured projects appear on the homepage." />
      <Tabs defaultValue="projects">
        <TabsList>
          <TabsTrigger value="projects" data-testid="portfolio-tab-projects">Projects</TabsTrigger>
          <TabsTrigger value="page" data-testid="portfolio-tab-page">Work page sections</TabsTrigger>
        </TabsList>
        <TabsContent value="projects" className="pt-4">
          <CollectionManager
            resource="projects"
            noun="Project"
            fields={fields}
            empty={empty}
            titleOf={(i) => str(i.title)}
            subtitleOf={(i) => [i.category, i.client, i.aspect_ratio].map(str).filter(Boolean).join(" · ")}
            thumbOf={(i) => str(i.cover_url) || str(i.video_url)}
            toggles={["published", "featured"]}
          />
        </TabsContent>
        <TabsContent value="page" className="pt-4">
          <PageEditor pageKey="work" title="Work page" />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export function AdminFilms() {
  const { data: cats } = useQuery({ queryKey: ["admin", "film_categories"], queryFn: () => apiGet<FilmCategory[]>("/admin/film_categories") });
  const fields: FieldDef[] = [
    { key: "title", label: "Title", type: "text", required: true },
    { key: "category", label: "Category", type: "select", options: (cats ?? []).map((c) => c.name) },
    { key: "aspect_ratio", label: "Video format", type: "select", options: RATIOS },
    { key: "description", label: "Description", type: "textarea" },
    { key: "video_url", label: "Campaign video", type: "video" },
    { key: "thumbnail_url", label: "Thumbnail", type: "image" },
    { key: "published", label: "Published", type: "switch" },
  ];
  const empty: FilmIn = { title: "", description: "", category: cats?.[0]?.name ?? "", video_url: "", thumbnail_url: "", aspect_ratio: "16:9", published: false };
  const catEmpty: FilmCategoryIn = { name: "" };
  return (
    <div>
      <AdminHeader title="Manage AI Films" description="Videos in the AI Films gallery, their categories, and the AI Films page layout." />
      <Tabs defaultValue="films">
        <TabsList>
          <TabsTrigger value="films" data-testid="films-tab-videos">Videos</TabsTrigger>
          <TabsTrigger value="categories" data-testid="films-tab-categories">Categories</TabsTrigger>
          <TabsTrigger value="page" data-testid="films-tab-page">Page sections</TabsTrigger>
        </TabsList>
        <TabsContent value="films" className="pt-4">
          <CollectionManager
            resource="films"
            noun="Film"
            fields={fields}
            empty={empty}
            titleOf={(i) => str(i.title)}
            subtitleOf={(i) => [i.category, i.aspect_ratio].map(str).filter(Boolean).join(" · ")}
            thumbOf={(i) => str(i.thumbnail_url) || str(i.video_url)}
          />
        </TabsContent>
        <TabsContent value="categories" className="pt-4">
          <CollectionManager
            resource="film_categories"
            noun="Category"
            fields={[{ key: "name", label: "Category name", type: "text", required: true, wide: true }]}
            empty={catEmpty}
            titleOf={(i) => str(i.name)}
            toggles={[]}
          />
        </TabsContent>
        <TabsContent value="page" className="pt-4">
          <PageEditor pageKey="ai-films" title="AI Films page" />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export function AdminSolutions() {
  const fields: FieldDef[] = [
    { key: "title", label: "Title", type: "text", required: true },
    { key: "kind", label: "Type", type: "select", options: ["Website", "Web Application", "Dashboard", "AI & Automation"] },
    { key: "description", label: "Project description", type: "textarea" },
    { key: "image_url", label: "Main screenshot / preview", type: "image" },
    { key: "video_url", label: "Project video (optional)", type: "video" },
    { key: "gallery", label: "More screenshots", type: "gallery" },
    { key: "link", label: "Live link (optional)", type: "text", wide: true },
    { key: "published", label: "Published", type: "switch" },
  ];
  const empty: SolutionIn = { title: "", kind: "Website", description: "", image_url: "", video_url: "", gallery: [], link: "", published: false };
  return (
    <div>
      <AdminHeader title="Manage Digital Solutions" description="Website, application and dashboard previews, plus the Digital Solutions page layout." />
      <Tabs defaultValue="items">
        <TabsList>
          <TabsTrigger value="items" data-testid="solutions-tab-items">Previews</TabsTrigger>
          <TabsTrigger value="page" data-testid="solutions-tab-page">Page sections</TabsTrigger>
        </TabsList>
        <TabsContent value="items" className="pt-4">
          <CollectionManager resource="solutions" noun="Preview" fields={fields} empty={empty} titleOf={(i) => str(i.title)} subtitleOf={(i) => str(i.kind)} thumbOf={(i) => str(i.image_url)} />
        </TabsContent>
        <TabsContent value="page" className="pt-4">
          <PageEditor pageKey="digital-solutions" title="Digital Solutions page" />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export function AdminCaseStudies() {
  const fields: FieldDef[] = [
    { key: "title", label: "Title", type: "text", required: true },
    { key: "client", label: "Client", type: "text" },
    { key: "category", label: "Category / industry", type: "text" },
    { key: "slug", label: "URL slug (optional)", type: "text" },
    { key: "cover_url", label: "Cover image", type: "image" },
    { key: "video_url", label: "Feature video", type: "video" },
    { key: "overview", label: "1. Project overview", type: "textarea" },
    { key: "background", label: "2. Client background", type: "textarea" },
    { key: "challenge", label: "3. The challenge", type: "textarea" },
    { key: "approach", label: "4. Our approach", type: "textarea" },
    { key: "solution", label: "5. Creative / technical solution", type: "textarea" },
    { key: "deliverables", label: "6. Final deliverables", type: "list" },
    { key: "results", label: "7. Results / outcomes (verified only)", type: "textarea" },
    { key: "gallery", label: "Screenshots, images & videos", type: "gallery" },
    { key: "published", label: "Published", type: "switch" },
  ];
  const empty: CaseStudyIn = {
    title: "", slug: "", client: "", category: "", cover_url: "", video_url: "", overview: "", background: "", challenge: "",
    approach: "", solution: "", deliverables: [], results: "", gallery: [], published: false,
  };
  return (
    <div>
      <AdminHeader title="Manage Case Studies" description="Reusable case-study template: every field below maps to a section on the public page." />
      <Tabs defaultValue="items">
        <TabsList>
          <TabsTrigger value="items" data-testid="case-studies-tab-items">Case studies</TabsTrigger>
          <TabsTrigger value="page" data-testid="case-studies-tab-page">Page sections</TabsTrigger>
        </TabsList>
        <TabsContent value="items" className="pt-4">
          <CollectionManager
            resource="case_studies"
            noun="Case study"
            fields={fields}
            empty={empty}
            titleOf={(i) => str(i.title)}
            subtitleOf={(i) => str(i.client)}
            thumbOf={(i) => str(i.cover_url)}
            rowActions={(i, idx) => <PdfButton id={i.id} slug={str(i.slug)} index={idx} />}
          />
        </TabsContent>
        <TabsContent value="page" className="pt-4">
          <PageEditor pageKey="case-studies" title="Case Studies page" />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export function AdminHome() {
  return (
    <div>
      <AdminHeader title="Manage Home Page" description="Edit the hero, CTAs, services and every homepage section. Featured projects are chosen in Manage Portfolio." />
      <PageEditor pageKey="home" title="Home page" />
    </div>
  );
}

export function AdminAbout() {
  return (
    <div>
      <AdminHeader title="Manage About Me" description="Your introduction, profile photo, capabilities, AI philosophy, vision and Instagram link." />
      <PageEditor pageKey="about" title="About page" />
    </div>
  );
}
