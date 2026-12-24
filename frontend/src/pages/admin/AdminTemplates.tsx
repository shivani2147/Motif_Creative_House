import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import {
  ArrowUpRight,
  Check,
  Clock3,
  Download,
  Eye,
  FileText,
  Layers3,
  PencilLine,
  RotateCcw,
  Trash2,
  Share2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { AdminHeader } from "@/components/admin/fields";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import { errorMessage } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type {
  DocumentTemplate,
  OkOut,
  SavedDocument,
  SavedDocumentDetails,
  TemplateKind,
} from "@/lib/types";

const TEMPLATE_META: Record<TemplateKind, { label: string; eyebrow: string; description: string }> = {
  proposal: {
    label: "Project Proposal",
    eyebrow: "01 / Pitch document",
    description: "Present the thinking, approach, scope and commercial structure.",
  },
  quotation: {
    label: "Quotation",
    eyebrow: "02 / Commercial document",
    description: "Communicate pricing, inclusions and payment terms with clarity.",
  },
};

function savedDocumentDisplayTitle(saved: Pick<SavedDocument, "kind" | "document_number" | "title">) {
  const number = saved.kind === "proposal"
    ? String(saved.document_number).padStart(2, "0")
    : String(saved.document_number);
  const documentType = saved.kind === "proposal" ? "Proposal" : "Quotation";
  const legacyTitle = saved.kind === "proposal"
    ? saved.title.match(/^(?:Project )?Proposal(?:\s*[-–—]\s*(.+))?$/i)
    : saved.title.match(/^Quotation(?:\s*[-–—]\s*(.+))?$/i);
  const clientName = legacyTitle?.[1]?.trim();
  const usefulClientName = clientName && !/^\[.*\]$/.test(clientName) ? clientName : "";

  return legacyTitle
    ? [number, usefulClientName, documentType].filter(Boolean).join(" ")
    : saved.title;
}

async function downloadPreviewPdf(element: HTMLElement, filename: string) {
  await document.fonts.ready;
  const canvas = await html2canvas(element, {
    backgroundColor: "#FAF8F5",
    logging: false,
    onclone: (clonedDocument) => {
      const preview = clonedDocument.querySelector<HTMLElement>('[data-testid="template-preview"]');
      const context = clonedDocument.createElement("canvas").getContext("2d", { willReadFrequently: true });
      const view = clonedDocument.defaultView;
      if (!preview || !context || !view) throw new Error("Could not prepare the document preview");

      const colorProperties = [
        "color",
        "background-color",
        "border-top-color",
        "border-right-color",
        "border-bottom-color",
        "border-left-color",
        "outline-color",
        "text-decoration-color",
        "column-rule-color",
      ];
      for (const node of [preview, ...preview.querySelectorAll<HTMLElement>("*")]) {
        const computed = view.getComputedStyle(node);
        for (const property of colorProperties) {
          const color = computed.getPropertyValue(property);
          if (!/(?:oklab|oklch|lab|lch|color-mix)\(/i.test(color)) continue;
          context.clearRect(0, 0, 1, 1);
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
          const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
          node.style.setProperty(property, `rgba(${red}, ${green}, ${blue}, ${alpha / 255})`);
        }
      }
    },
    scale: 2,
    useCORS: true,
  });
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const pageCanvasHeight = Math.floor((canvas.width * pageHeight) / pageWidth);
  const pageCanvas = document.createElement("canvas");
  pageCanvas.width = canvas.width;
  const context = pageCanvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the PDF canvas");

  for (let offsetY = 0; offsetY < canvas.height; offsetY += pageCanvasHeight) {
    const sliceHeight = Math.min(pageCanvasHeight, canvas.height - offsetY);
    pageCanvas.height = sliceHeight;
    context.clearRect(0, 0, pageCanvas.width, sliceHeight);
    context.drawImage(
      canvas,
      0,
      offsetY,
      canvas.width,
      sliceHeight,
      0,
      0,
      pageCanvas.width,
      sliceHeight,
    );
    if (offsetY > 0) pdf.addPage();
    pdf.addImage(
      pageCanvas.toDataURL("image/png"),
      "PNG",
      0,
      0,
      pageWidth,
      (sliceHeight * pageWidth) / canvas.width,
    );
  }

  canvas.width = 0;
  canvas.height = 0;
  const downloadUrl = URL.createObjectURL(pdf.output("blob"));
  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
}

function Preview({
  kind,
  content,
  documentNumber,
}: {
  kind: TemplateKind;
  content: string;
  documentNumber: number;
}) {
  const displayDocumentNumber = kind === "proposal"
    ? String(documentNumber).padStart(2, "0")
    : String(documentNumber);
  const quotationNumberPattern = /^(Quotation\s+no\.\s*:\s*).*$/im;
  const previewContent = kind === "quotation"
    ? quotationNumberPattern.test(content)
      ? content.replace(quotationNumberPattern, (_, prefix: string) => `${prefix}${documentNumber}`)
      : `Quotation no.: ${documentNumber}\n${content}`
    : content;
  const lines = previewContent.split("\n");
  const sectionPattern = /^(?:\d+[.)]\s+)?[A-Z][A-Z\s/&_-]{2,}:?$|^\d+\.\s/;
  let inSection = false;
  const previewLines = lines.map((raw, index) => {
    const line = raw.trim();
    const isSection = sectionPattern.test(line);
    if (isSection) inSection = true;
    return { index, line, inSection };
  });

  return (
    <article
      className="relative mx-auto min-h-[820px] w-full max-w-none overflow-hidden bg-[#FAF8F5] text-[#1F1E1D] shadow-[0_30px_90px_-28px_rgba(31,30,29,0.38)]"
      data-testid="template-preview"
    >
      <div className="absolute right-0 top-0 h-44 w-44 rounded-bl-[100%] bg-[radial-gradient(circle_at_top_right,rgba(158,123,53,0.30),rgba(158,123,53,0.06)_58%,transparent_59%)]" />
      <div className="absolute bottom-20 right-[-70px] h-36 w-36 rounded-full border border-[#9E7B35]/20" />
      <div className="absolute bottom-28 right-[-42px] h-24 w-24 rounded-full border border-[#9E7B35]/25" />

      <header className="relative px-8 pt-9 sm:px-12 sm:pt-11">
        <div className="flex items-start justify-between border-b border-[#D9D0C1] pb-7">
          <div>
            <p className="font-serif text-[31px] leading-none tracking-[0.16em]">MOTIF</p>
            <p className="mt-2 text-[7px] font-bold uppercase tracking-[0.30em] text-[#9E7B35]">
              EVERY IDEA HAS A SIGNATURE
            </p>
          </div>
          <div className="relative border-l border-[#D9D0C1] pl-5 text-right">
            <p className="text-[8px] font-bold uppercase tracking-[0.20em] text-[#9E7B35]">
              {kind === "proposal" ? "PROPOSAL" : "QUOTATION"}
            </p>
            <p className="mt-2 font-mono text-[7.5px] uppercase tracking-[0.08em] text-[#68625C]">
              MOTIF / {displayDocumentNumber}
            </p>
          </div>
        </div>

        <div className="relative py-8">
          <div className="absolute left-0 top-8 h-16 w-[3px] bg-[#9E7B35]" />
          <div className="pl-6">
            <p className="mb-3 text-[8px] font-bold uppercase tracking-[0.24em] text-[#9E7B35]">
              {kind === "proposal" ? "A considered creative partnership" : "Commercial summary"}
            </p>
            <h1 className="max-w-[430px] font-serif text-[38px] leading-[1.02] tracking-[-0.025em]">
              {kind === "proposal" ? "Project Proposal" : "Service Quotation"}
            </h1>
          </div>
          <div className="absolute bottom-3 right-0 flex items-center gap-2">
            <span className="h-px w-8 bg-[#9E7B35]" />
            <span className="text-[7px] font-bold uppercase tracking-[0.16em] text-[#68625C]">Prepared with purpose</span>
          </div>
        </div>
      </header>

      <div className="relative px-8 pb-12 sm:px-12">
        {previewLines.map(({ index, line, inSection }) => {
          if (!line) return <div key={index} className="h-2" />;
          if (["MOTIF", "CREATIVE & TECHNOLOGY STUDIO", "EVERY IDEA HAS A SIGNATURE", "PROJECT PROPOSAL", "QUOTATION"].includes(line)) return null;

          if (sectionPattern.test(line)) {
            const sectionNumber = line.match(/^(\d+)[.)]\s+/)?.[1] ?? "•";
            return (
              <div key={index} className="mb-3 mt-5 flex items-stretch first:mt-0">
                <div className="w-[42px] shrink-0 bg-[#1F1E1D] px-2 py-2.5 text-center font-mono text-[8px] tracking-[0.08em] text-[#D4B26F]">
                  {sectionNumber}
                </div>
                <h2 className="flex-1 border-y border-r border-[#E2DBCF] bg-white/70 px-3 py-2.5 text-[10.5px] font-bold uppercase tracking-[0.13em]">
                  {line.replace(/^\d+[.)]\s*/, "")}
                </h2>
              </div>
            );
          }
          if (/^[•\-—]/.test(line)) {
            return (
              <div key={index} className={cn("mb-1.5 flex gap-2.5 text-[10.5px] leading-5 text-[#4A4744]", inSection ? "ml-[54px]" : "ml-1")}>
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[#9E7B35]" />
                <span>{line.replace(/^[•\-—]\s*/, "")}</span>
              </div>
            );
          }
          if (line.includes(":") && line.length < 110) {
            const colon = line.indexOf(":");
            return (
              <div key={index} className={cn("grid grid-cols-[130px_1fr] border-b border-[#E9E3DA] py-2 text-[10px]", inSection && "ml-[54px]")}>
                <span className="font-bold uppercase tracking-[0.08em] text-[#68625C]">{line.slice(0, colon)}</span>
                <span className="text-[#48443F]">{line.slice(colon + 1).trim()}</span>
              </div>
            );
          }
          return <p key={index} className={cn("mb-2 text-[10.5px] leading-[1.65] text-[#48443F]", inSection && "ml-[54px]")}>{line}</p>;
        })}
      </div>

      <footer className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-8 pb-7 text-[7.5px] uppercase tracking-[0.12em] text-[#68625C] sm:px-12">
        <span>Every Idea Has a Signature</span>
        <span className="h-px w-12 bg-[#9E7B35]" />
        <span>MOTIF / {displayDocumentNumber}</span>
      </footer>
    </article>
  );
}

type DownloadRequest =
  | { source: "live"; kind: TemplateKind; filename: string }
  | { source: "saved"; kind: TemplateKind; documentId: string; filename: string };

export default function AdminTemplates() {
  const qc = useQueryClient();
  const [active, setActive] = useState<TemplateKind>("proposal");
  const [drafts, setDrafts] = useState<Record<TemplateKind, string>>({ proposal: "", quotation: "" });
  const [selectedSavedDocumentId, setSelectedSavedDocumentId] = useState<string | null>(null);
  const [downloadRequest, setDownloadRequest] = useState<DownloadRequest | null>(null);
  const downloadStarted = useRef<DownloadRequest | null>(null);
  const { data: templates, isLoading } = useQuery({
    queryKey: ["admin", "templates"],
    queryFn: () => apiGet<DocumentTemplate[]>("/admin/templates"),
  });
  const savedDocumentsQuery = useQuery({
    queryKey: ["admin", "saved-documents"],
    queryFn: () => apiGet<SavedDocument[]>("/admin/templates/saved-documents"),
  });
  const nextSavedDocumentNumberQuery = useQuery({
    queryKey: ["admin", "saved-document-next-number", active],
    queryFn: () =>
      apiGet<{ document_number: number }>(
        `/admin/templates/saved-documents/next-number/${active}`,
      ),
  });
  const savedDocumentPreviewQuery = useQuery({
    queryKey: ["admin", "saved-document-preview", selectedSavedDocumentId],
    queryFn: () => {
      if (!selectedSavedDocumentId) throw new Error("No saved document selected");
      return apiGet<SavedDocumentDetails>(
        `/admin/templates/saved-documents/${encodeURIComponent(selectedSavedDocumentId)}`,
      );
    },
    enabled: Boolean(selectedSavedDocumentId),
  });

  useEffect(() => {
    if (!templates) return;
    setDrafts({
      proposal: templates.find((template) => template.kind === "proposal")?.content ?? "",
      quotation: templates.find((template) => template.kind === "quotation")?.content ?? "",
    });
  }, [templates]);

  const save = useMutation({
    mutationFn: ({ kind, content }: { kind: TemplateKind; content: string }) =>
      apiPut<DocumentTemplate>(`/admin/templates/${kind}`, { content }),
    onSuccess: (saved) => {
      qc.setQueryData<DocumentTemplate[]>(["admin", "templates"], (current) =>
        (current ?? []).map((template) => (template.kind === saved.kind ? saved : template)),
      );
      toast.success(`${saved.title} saved`);
    },
    onError: (e) => toast.error(errorMessage(e, "Could not save template")),
  });

  const reset = useMutation({
    mutationFn: (kind: TemplateKind) => apiPost<DocumentTemplate>(`/admin/templates/${kind}/reset`),
    onSuccess: (saved) => {
      setDrafts((current) => ({ ...current, [saved.kind]: saved.content }));
      qc.setQueryData<DocumentTemplate[]>(["admin", "templates"], (current) =>
        (current ?? []).map((template) => (template.kind === saved.kind ? saved : template)),
      );
      toast.success(`${saved.title} reset to the default`);
    },
    onError: (e) => toast.error(errorMessage(e, "Could not reset template")),
  });

  const saveDocument = useMutation({
    mutationFn: ({ kind, content }: { kind: TemplateKind; content: string }) =>
      apiPost<SavedDocument>("/admin/templates/saved-documents", {
        kind,
        content,
      }),
    onSuccess: async (saved) => {
      await qc.invalidateQueries({ queryKey: ["admin", "saved-documents"] });
      await qc.invalidateQueries({
        queryKey: ["admin", "saved-document-next-number", saved.kind],
      });
      toast.success(`${saved.title} saved`);
    },
    onError: (e) => toast.error(errorMessage(e, "Could not save document")),
  });

  const deleteSavedDocument = useMutation({
    mutationFn: (id: string) => apiDelete<OkOut>(`/admin/templates/saved-documents/${id}`),
    onSuccess: async (_, deletedId) => {
      if (selectedSavedDocumentId === deletedId) setSelectedSavedDocumentId(null);
      await qc.invalidateQueries({ queryKey: ["admin", "saved-documents"] });
      toast.success("Saved document deleted");
    },
    onError: (e) => toast.error(errorMessage(e, "Could not delete saved document")),
  });

  const getPdf = async (kind: TemplateKind): Promise<Blob> => {
    const response = await fetch(`/api/admin/templates/${kind}/pdf`, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: drafts[kind] }),
    });
    if (!response.ok) throw new Error("Could not generate PDF");
    return response.blob();
  };

  const download = (kind: TemplateKind) => {
    setActive(kind);
    setSelectedSavedDocumentId(null);
    const filename = kind === "proposal" ? "MOTIF-Project-Proposal.pdf" : "MOTIF-Quotation.pdf";
    setDownloadRequest({ source: "live", kind, filename });
  };

  const share = async (kind: TemplateKind) => {
    try {
      const blob = await getPdf(kind);
      const fileName = kind === "proposal" ? "MOTIF-Project-Proposal.pdf" : "MOTIF-Quotation.pdf";
      const file = new File([blob], fileName, { type: "application/pdf" });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({ title: kind === "proposal" ? "MOTIF Project Proposal" : "MOTIF Quotation", files: [file] });
        return;
      }
      await navigator.clipboard.writeText(drafts[kind]);
      toast.success("PDF sharing is unavailable here, so the template text was copied");
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      toast.error("Could not share the PDF");
    }
  };

  const downloadSavedDocument = (saved: SavedDocument) => {
    setSelectedSavedDocumentId(saved.id);
    const filename = `${savedDocumentDisplayTitle(saved).replace(/[^\w.-]+/g, "-") || "saved-document"}.pdf`;
    setDownloadRequest({ source: "saved", kind: saved.kind, documentId: saved.id, filename });
  };

  const template = templates?.find((item) => item.kind === active);
  const draft = drafts[active] ?? "";
  const dirty = template ? draft !== template.content : false;
  const savedPreview = savedDocumentPreviewQuery.data;
  const visibleSavedDocuments = (savedDocumentsQuery.data ?? []).filter(
    (saved) => saved.kind === active,
  );

  useEffect(() => {
    if (!downloadRequest) return;
    const previewReady = downloadRequest.source === "saved"
      ? savedPreview?.id === downloadRequest.documentId
      : active === downloadRequest.kind
        && selectedSavedDocumentId === null
        && Boolean(nextSavedDocumentNumberQuery.data);
    if (!previewReady) {
      if (
        downloadRequest.source === "saved"
        && selectedSavedDocumentId === downloadRequest.documentId
        && savedDocumentPreviewQuery.isError
      ) {
        toast.error(errorMessage(savedDocumentPreviewQuery.error, "Could not load saved document"));
        setDownloadRequest(null);
      } else if (
        downloadRequest.source === "live"
        && active === downloadRequest.kind
        && nextSavedDocumentNumberQuery.isError
      ) {
        toast.error(errorMessage(nextSavedDocumentNumberQuery.error, "Could not load document number"));
        setDownloadRequest(null);
      }
      return;
    }
    if (downloadStarted.current === downloadRequest) return;
    downloadStarted.current = downloadRequest;
    const preview = document.querySelector<HTMLElement>('[data-testid="template-preview"]');
    if (!preview) {
      toast.error("Document preview is unavailable");
      downloadStarted.current = null;
      setDownloadRequest(null);
      return;
    }
    void downloadPreviewPdf(preview, downloadRequest.filename)
      .then(() => toast.success("PDF downloaded"))
      .catch((error: unknown) =>
        toast.error(error instanceof Error ? error.message : errorMessage(error, "Could not download PDF")),
      )
      .finally(() => {
        if (downloadStarted.current === downloadRequest) downloadStarted.current = null;
        setDownloadRequest((current) => current === downloadRequest ? null : current);
      });
  }, [
    active,
    downloadRequest,
    nextSavedDocumentNumberQuery.data,
    nextSavedDocumentNumberQuery.error,
    nextSavedDocumentNumberQuery.isError,
    savedDocumentPreviewQuery.error,
    savedDocumentPreviewQuery.isError,
    savedPreview,
    selectedSavedDocumentId,
  ]);

  return (
    <div>
      <AdminHeader
        title="Studio Documents"
        description="Create distinctive proposals and quotations for every client."
      />
      <section className="relative mb-6 grid overflow-hidden rounded-xl border border-[#2F2D2A] bg-[#1F1E1D] lg:grid-cols-[1.55fr_0.45fr]">
        <div className="relative p-6 sm:p-8">
          <div className="absolute right-8 top-0 h-full w-px bg-gradient-to-b from-transparent via-[#C5A869]/30 to-transparent" />
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#C5A869]">MOTIF Document Studio</p>
          <h2 className="mt-3 max-w-xl font-serif text-3xl leading-[1.08] tracking-tight text-[#FAF8F5] sm:text-[42px]">
            Turn every proposal into a lasting first impression.
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-6 text-[#C7C2BA]">
            Shape the narrative, review every detail live and deliver a polished document that feels unmistakably MOTIF.
          </p>
        </div>
        <div className="grid grid-cols-2 border-t border-[#363330] lg:grid-cols-1 lg:border-l lg:border-t-0">
          <div className="flex items-center gap-3 border-r border-[#363330] p-5 lg:border-b lg:border-r-0">
            <Layers3 className="h-5 w-5 text-[#C5A869]" />
            <div>
              <p className="text-[9px] uppercase tracking-[0.16em] text-[#A8A29E]">Output</p>
              <p className="mt-1 text-sm font-semibold text-[#FAF8F5]">A4 PDF</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-5">
            <Sparkles className="h-5 w-5 text-[#C5A869]" />
            <div>
              <p className="text-[9px] uppercase tracking-[0.16em] text-[#A8A29E]">Identity</p>
              <p className="mt-1 text-sm font-semibold text-[#FAF8F5]">MOTIF</p>
            </div>
          </div>
        </div>
      </section>

      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        {(["proposal", "quotation"] as TemplateKind[]).map((kind) => {
          const selected = active === kind;
          return (
            <button
              key={kind}
              type="button"
              onClick={() => {
                setActive(kind);
                setSelectedSavedDocumentId(null);
              }}
              className={cn(
                "group flex items-center gap-4 rounded-xl border p-4 text-left transition-all duration-300",
                selected
                  ? "border-[#9E7B35] bg-white shadow-[0_12px_30px_-18px_rgba(158,123,53,0.45)]"
                  : "border-[#E8E3DC] bg-white/70 hover:-translate-y-0.5 hover:border-[#C6B99F]",
              )}
              data-testid={`template-tab-${kind}`}
            >
              <span className={cn(
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border",
                selected ? "border-[#9E7B35] bg-[#EFE7D8] text-[#634E24]" : "border-[#E8E3DC] bg-[#F3EFEA] text-[#68625C]",
              )}>
                {kind === "proposal" ? <Sparkles className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{TEMPLATE_META[kind].label}</span>
                <span className="mt-1 block truncate text-xs text-[#68625C]">{TEMPLATE_META[kind].description}</span>
              </span>
                {selected ? (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1F1E1D] text-[#C5A869]">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                ) : (
                  <span className="font-mono text-[10px] tracking-[0.08em] text-[#9E7B35]">{TEMPLATE_META[kind].eyebrow.slice(0, 2)}</span>
                )}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="grid min-h-[680px] place-items-center rounded-xl border border-[#E8E3DC] bg-white text-sm text-[#68625C]">
          Preparing document studio…
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(190px,0.55fr)_minmax(280px,0.85fr)_minmax(430px,1.45fr)]">
          <section className="overflow-hidden rounded-xl border border-[#E8E3DC] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E3DC] px-5 py-4">
              <div>
                <p className="text-[9px] font-mono uppercase tracking-[0.18em] text-[#9E7B35]">Document library</p>
                <h2 className="mt-1 text-lg font-semibold">Saved Documents</h2>
                <p className="mt-1 text-xs text-[#68625C]">Select a document to preview it.</p>
              </div>
              <span className="rounded-full bg-[#F3EFEA] px-3 py-1 text-xs text-[#68625C]">
                {visibleSavedDocuments.length} saved
              </span>
            </div>

            {savedDocumentsQuery.isLoading ? (
              <p className="px-5 py-8 text-center text-sm text-[#68625C]">Loading saved documents…</p>
            ) : savedDocumentsQuery.isError ? (
              <p className="px-5 py-8 text-center text-sm text-red-700">
                {errorMessage(savedDocumentsQuery.error, "Could not load saved documents")}
              </p>
            ) : visibleSavedDocuments.length ? (
              <div className="divide-y divide-[#E8E3DC]">
                {visibleSavedDocuments.map((saved) => {
                  const displayTitle = savedDocumentDisplayTitle(saved);
                  return (
                    <div key={saved.id} className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() => setSelectedSavedDocumentId(saved.id)}
                        aria-pressed={selectedSavedDocumentId === saved.id}
                        className={cn(
                          "flex w-full min-w-0 items-center gap-3 rounded-md p-1 text-left hover:bg-[#FCFBF8]",
                          selectedSavedDocumentId === saved.id && "bg-[#FCFBF8]",
                        )}
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFE7D8] text-[#634E24]">
                          <FileText className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold">{displayTitle}</span>
                          <span className="mt-1 block text-xs text-[#68625C]">
                            {TEMPLATE_META[saved.kind].label} · {new Date(saved.created_at).toLocaleString()}
                          </span>
                        </span>
                      </button>
                      <div className="mt-2 flex items-center gap-2 pl-14">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => downloadSavedDocument(saved)}
                          aria-label={`Download ${displayTitle}`}
                        >
                          <Download className="h-3 w-3" /> Download
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          className="text-red-700 hover:bg-red-50 hover:text-red-800"
                          onClick={() => {
                            if (window.confirm(`Delete "${displayTitle}"?`)) {
                              deleteSavedDocument.mutate(saved.id);
                            }
                          }}
                          disabled={deleteSavedDocument.isPending}
                          aria-label={`Delete ${displayTitle}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="px-5 py-8 text-center text-sm text-[#68625C]">
                No saved {active === "proposal" ? "proposals" : "quotations"} yet. Save one to keep a PDF copy here.
              </p>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-[#E8E3DC] bg-white">
            <div className="flex items-center justify-between border-b border-[#E8E3DC] px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EFE7D8] text-[#634E24]">
                  <PencilLine className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[9px] font-mono uppercase tracking-[0.18em] text-[#9E7B35]">Document editor</p>
                  <h2 className="mt-0.5 text-sm font-semibold">{template?.title}</h2>
                </div>
              </div>
              {dirty ? (
                <span className="flex items-center gap-1.5 rounded-full bg-[#FFF7E8] px-2.5 py-1 text-[10px] font-medium text-[#7A6332]">
                  <Clock3 className="h-3 w-3" /> Unsaved
                </span>
              ) : (
                <span className="flex items-center gap-1.5 rounded-full bg-[#EDF5EF] px-2.5 py-1 text-[10px] font-medium text-[#15803D]">
                  <Check className="h-3 w-3" /> Saved
                </span>
              )}
            </div>

            <div className="p-4">
              <Textarea
                value={draft}
                onChange={(event) => {
                  const content = event.currentTarget.value;
                  setDrafts((current) => ({ ...current, [active]: content }));
                }}
                className="min-h-[650px] resize-y rounded-lg border-[#DDD5C8] bg-[#FCFBF8] p-5 font-mono text-[12px] leading-7 shadow-inner"
                aria-label={`${template?.title} content`}
                data-testid={`template-${active}-textarea`}
              />
            </div>

            <div className="flex flex-wrap gap-2 border-t border-[#E8E3DC] bg-[#FCFBF8] px-4 py-3">
              <Button
                onClick={() => save.mutate({ kind: active, content: draft })}
                disabled={!dirty || save.isPending}
                data-testid={`template-${active}-save-button`}
              >
                {save.isPending ? "Saving…" : "Save changes"}
              </Button>
              <Button
                variant="outline"
                onClick={() => saveDocument.mutate({ kind: active, content: draft })}
                disabled={!draft.trim() || saveDocument.isPending}
                data-testid={`template-${active}-save-document-button`}
              >
                <FileText className="h-4 w-4" />
                {saveDocument.isPending ? "Saving document…" : "Save Document"}
              </Button>
              <Button variant="outline" onClick={() => download(active)} data-testid={`template-${active}-download-button`}>
                <Download className="h-4 w-4" /> Download PDF
              </Button>
              <Button variant="outline" onClick={() => share(active)} data-testid={`template-${active}-share-button`}>
                <Share2 className="h-4 w-4" /> Share
              </Button>
              <Button variant="ghost" onClick={() => reset.mutate(active)} disabled={reset.isPending} data-testid={`template-${active}-reset-button`}>
                <RotateCcw className="h-4 w-4" /> Reset
              </Button>
            </div>
          </section>

          <section className="relative overflow-hidden rounded-xl border border-[#DED5C6] bg-[#ECE7DE]">
            <div className="absolute inset-0 opacity-40 [background-image:radial-gradient(#C9BFAF_1px,transparent_1px)] [background-size:18px_18px]" />
            <div className="relative z-10 flex items-center justify-between border-b border-[#DED5C6] bg-[#ECE7DE]/95 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#634E24]">
                  <Eye className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[9px] font-mono uppercase tracking-[0.18em] text-[#8C7A5B]">
                    {selectedSavedDocumentId ? "Saved document" : "Live document"}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold">A4 preview</p>
                </div>
              </div>
              <span className="rounded-full bg-white/70 px-2.5 py-1 text-[10px] text-[#68625C]">
                {selectedSavedDocumentId
                  ? savedDocumentPreviewQuery.isLoading
                    ? "Loading saved document…"
                    : "Saved snapshot"
                  : "Updates as you type"}
              </span>
            </div>
            <div className="p-2 sm:p-3">
              {selectedSavedDocumentId ? (
                savedDocumentPreviewQuery.isLoading ? (
                  <p className="p-8 text-center text-sm text-[#68625C]">Loading saved document preview…</p>
                ) : savedDocumentPreviewQuery.isError ? (
                  <p className="p-8 text-center text-sm text-red-700">
                    {errorMessage(savedDocumentPreviewQuery.error, "Could not load saved document preview")}
                  </p>
                ) : savedPreview ? (
                  <Preview
                    kind={savedPreview.kind}
                    content={savedPreview.content}
                    documentNumber={savedPreview.document_number}
                  />
                ) : (
                  <p className="p-8 text-center text-sm text-red-700">Saved document preview is unavailable.</p>
                )
              ) : (
                nextSavedDocumentNumberQuery.isError ? (
                  <p className="p-8 text-center text-sm text-red-700">
                    {errorMessage(nextSavedDocumentNumberQuery.error, "Could not load document number")}
                  </p>
                ) : !nextSavedDocumentNumberQuery.data ? (
                  <p className="p-8 text-center text-sm text-[#68625C]">Loading document number…</p>
                ) : (
                  <Preview
                    kind={active}
                    content={draft}
                    documentNumber={nextSavedDocumentNumberQuery.data.document_number}
                  />
                )
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
