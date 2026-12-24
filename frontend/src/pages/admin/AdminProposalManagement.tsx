import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import {
  ArrowDownToLine,
  Eye,
  FilePlus2,
  FileText,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { AdminHeader } from "@/components/admin/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import { errorMessage } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type {
  NextProposalDocumentNumber,
  ProposalDocument,
  ProposalDocumentInput,
  ProposalDocumentKind,
  ProposalLineItem,
  ProposalQuotationSettings,
  ProposalSection,
} from "@/lib/proposalTypes";
import ProposalQuotationSettingsPage from "./ProposalQuotationSettings";

const API = "/admin/proposal-quotation-management";
const KINDS: ProposalDocumentKind[] = ["proposal", "quotation"];
const TABS = ["saved", "editor"] as const;
type DocumentTab = (typeof TABS)[number];
type Draft = Omit<ProposalDocumentInput, "kind">;

const SECTION_TITLES: Record<ProposalDocumentKind, string[]> = {
  proposal: [
    "Introduction",
    "Project Overview",
    "Scope of Work",
    "Deliverables",
    "Timeline",
    "Payment Terms",
    "Terms & Conditions",
    "Closing Note",
  ],
  quotation: [
    "Introduction",
    "Project Overview",
    "Scope of Work",
    "Deliverables",
    "Timeline",
    "Payment Terms",
    "Terms & Conditions",
    "Closing Note",
  ],
};

function makeSection(title: string, content = ""): ProposalSection {
  return { id: crypto.randomUUID(), title, content };
}

function makeLineItem(): ProposalLineItem {
  return { id: crypto.randomUUID(), name: "", description: "", quantity: 1, price: 0, total: 0 };
}

function newDraft(kind: ProposalDocumentKind, settings: ProposalQuotationSettings): Draft {
  const defaultSections = settings.default_sections?.[kind] ?? [];
  const sections = settings.default_sections?.[kind]
    ? defaultSections.map((section) => ({ ...section, id: crypto.randomUUID() }))
    : SECTION_TITLES[kind].map((title) => makeSection(title));
  const paymentTermsIndex = sections.findIndex((section) => section.title.toLowerCase() === "payment terms");
  if (paymentTermsIndex >= 0 && settings.default_payment_terms) {
    sections[paymentTermsIndex].content = settings.default_payment_terms;
  }
  const termsIndex = sections.findIndex((section) => section.title.toLowerCase() === "terms & conditions");
  if (termsIndex >= 0 && settings.default_terms) {
    sections[termsIndex].content = settings.default_terms;
  }
  const today = new Date();
  return {
    client_name: "",
    company_name: "",
    email: "",
    phone: "",
    document_date: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`,
    project_name: "",
    valid_until: "",
    sections,
    items: [makeLineItem()],
    subtotal: 0,
    discount: 0,
    tax_percent: settings.default_gst_percent,
    tax_amount: 0,
    total_amount: 0,
    status: "Draft",
  };
}

function draftFromDocument(document: ProposalDocument): Draft {
  return {
    client_name: document.client_name,
    company_name: document.company_name,
    email: document.email,
    phone: document.phone,
    document_date: document.document_date,
    project_name: document.project_name,
    valid_until: document.valid_until,
    sections: document.sections,
    items: document.items,
    subtotal: document.subtotal,
    discount: document.discount,
    tax_percent: document.tax_percent,
    tax_amount: document.tax_amount,
    total_amount: document.total_amount,
    status: document.status,
  };
}

function documentName(document: Pick<ProposalDocument, "kind" | "document_number" | "client_name" | "title">) {
  const number = document.kind === "proposal"
    ? String(document.document_number).padStart(2, "0")
    : String(document.document_number);
  const clientName = document.client_name.trim() || "Client";
  return `${number} ${clientName} ${document.kind === "proposal" ? "Proposal" : "Quotation"}`;
}

function documentFileName(name: string) {
  return `${name.replace(/[<>:"/\\|?*]/g, "-").replace(/\s+/g, " ").trim()}.pdf`;
}

async function downloadPreviewPdf(element: HTMLElement, filename: string) {
  await document.fonts.ready;
  const pages = Array.from(element.querySelectorAll<HTMLElement>("[data-document-page-index]"));
  if (!pages.length) throw new Error("Document preview has no pages");
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const colorProperties = [
    "color", "background-color", "border-top-color", "border-right-color",
    "border-bottom-color", "border-left-color", "outline-color", "text-decoration-color",
  ];

  for (const [pageIndex, page] of pages.entries()) {
    const canvas = await html2canvas(page, {
      backgroundColor: "#FAF8F5",
      logging: false,
      scale: 2,
      useCORS: true,
      onclone: (clonedDocument) => {
        const clonedPage = clonedDocument.querySelector<HTMLElement>(`[data-document-page-index="${pageIndex}"]`);
        const context = clonedDocument.createElement("canvas").getContext("2d", { willReadFrequently: true });
        const view = clonedDocument.defaultView;
        if (!clonedPage || !context || !view) throw new Error("Could not prepare a document page");
        for (const node of [clonedPage, ...clonedPage.querySelectorAll<HTMLElement>("*")]) {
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
    });
    if (pageIndex > 0) pdf.addPage();
    pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, pageWidth, pageHeight);
    canvas.width = 0;
    canvas.height = 0;
  }

  const url = URL.createObjectURL(pdf.output("blob"));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input type={type} value={value} placeholder={placeholder} onChange={(event) => onChange(event.currentTarget.value)} />
    </div>
  );
}

type DocumentPreviewBlock =
  | { id: string; type: "section"; section: ProposalSection; sectionNumber: number; continued: boolean }
  | { id: string; type: "pricing"; items: ProposalLineItem[]; first: boolean; last: boolean };

function splitSectionContent(content: string, maximumLength = 1600) {
  if (content.length <= maximumLength) return [content];
  const chunks: string[] = [];
  let start = 0;
  while (start < content.length) {
    let end = Math.min(start + maximumLength, content.length);
    if (end < content.length) {
      const breakAt = Math.max(content.lastIndexOf("\n", end), content.lastIndexOf(" ", end));
      if (breakAt > start + maximumLength * 0.65) end = breakAt + 1;
    }
    chunks.push(content.slice(start, end));
    start = end;
  }
  return chunks;
}

function DocumentPreview({
  kind,
  documentNumber,
  draft,
  settings,
}: {
  kind: ProposalDocumentKind;
  documentNumber: number;
  draft: Draft;
  settings: ProposalQuotationSettings;
}) {
  const formattedNumber = kind === "proposal" ? String(documentNumber).padStart(2, "0") : String(documentNumber);
  const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
  const subtotal = draft.items.reduce((sum, item) => sum + Math.max(0, Number(item.quantity) || 0) * Math.max(0, Number(item.price) || 0), 0);
  const discount = Math.min(subtotal, Math.max(0, Number(draft.discount) || 0));
  const taxAmount = (subtotal - discount) * Math.max(0, Number(draft.tax_percent) || 0) / 100;
  const total = subtotal - discount + taxAmount;
  const pricedItems = useMemo(
    () => draft.items.filter((item) => item.name || item.description || item.price),
    [draft.items],
  );
  const blocks = useMemo<DocumentPreviewBlock[]>(() => {
    const sectionBlocks = draft.sections.flatMap((section, index) =>
      splitSectionContent(section.content).map((content, chunkIndex, chunks) => ({
        id: `section-${section.id}-${chunkIndex}`,
        type: "section" as const,
        section: { ...section, content },
        sectionNumber: index + 1,
        continued: chunkIndex > 0 || chunks.length > 1,
      })),
    );
    const itemGroups: ProposalLineItem[][] = [];
    for (let index = 0; index < pricedItems.length; index += 8) {
      itemGroups.push(pricedItems.slice(index, index + 8));
    }
    if (!itemGroups.length) itemGroups.push([]);
    return [
      ...sectionBlocks,
      ...itemGroups.map((items, index) => ({
        id: `pricing-${index}`,
        type: "pricing" as const,
        items,
        first: index === 0,
        last: index === itemGroups.length - 1,
      })),
    ];
  }, [draft.sections, pricedItems]);
  const measureRef = useRef<HTMLDivElement>(null);
  const [pageGroups, setPageGroups] = useState<number[][]>([]);

  useLayoutEffect(() => {
    const measure = measureRef.current;
    if (!measure) return;
    const blockHeights = blocks.map((_, index) =>
      measure.querySelector<HTMLElement>(`[data-document-measure="${index}"]`)?.offsetHeight ?? 0,
    );
    const pages: number[][] = [];
    let page: number[] = [];
    let usedHeight = 0;

    blockHeights.forEach((height, index) => {
      const capacity = pages.length === 0 ? 700 : 930;
      const nextHeight = height + (page.length ? 12 : 0);
      if (page.length && usedHeight + nextHeight > capacity) {
        pages.push(page);
        page = [];
        usedHeight = 0;
      }
      page.push(index);
      usedHeight += height + (page.length > 1 ? 12 : 0);
    });
    if (page.length) pages.push(page);
    const nextPageGroups = pages.length ? pages : [[]];
    setPageGroups((current) => {
      const unchanged = current.length === nextPageGroups.length
        && current.every((currentPage, index) =>
          currentPage.length === nextPageGroups[index]?.length
          && currentPage.every((blockIndex, blockPosition) => blockIndex === nextPageGroups[index]?.[blockPosition]),
        );
      return unchanged ? current : nextPageGroups;
    });
  }, [blocks, draft.discount, draft.tax_percent]);

  const visiblePageGroups = pageGroups.length && pageGroups.flat().every((index) => index < blocks.length)
    ? pageGroups
    : [blocks.map((_, index) => index)];
  const renderBlock = (block: DocumentPreviewBlock) => {
    if (block.type === "section") {
      return (
        <section>
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-[9px] font-medium tracking-[0.08em] text-[#9E7B35]">
              {String(block.sectionNumber).padStart(2, "0")}
            </span>
            <h2 className="text-[13px] font-bold tracking-[0.01em]">
              {block.section.title}{block.continued && <span className="ml-1 font-normal text-[#82796C]">(continued)</span>}
            </h2>
            <span className="h-px flex-1 bg-[#E5DED3]" />
          </div>
          {block.section.content && (
            <p className="ml-[26px] mt-1 break-words whitespace-pre-wrap text-[11px] leading-[1.5] text-[#4A4744]">
              {block.section.content}
            </p>
          )}
        </section>
      );
    }

    return (
      <section>
        <div className="mb-2 flex items-end justify-between border-b border-[#D9D0C1] pb-2">
          <div>
            <p className="text-[7px] font-bold uppercase tracking-[0.2em] text-[#9E7B35]">
              {block.first ? "Investment overview" : "Investment overview · continued"}
            </p>
            <h2 className="mt-0.5 font-serif text-[20px] leading-tight">
              {block.first ? "Pricing" : "Pricing · continued"}
            </h2>
          </div>
          <span className="rounded-full border border-[#D9D0C1] px-2 py-1 text-[7px] font-semibold uppercase tracking-[0.12em] text-[#68625C]">INR</span>
        </div>
        <table className="w-full table-fixed border-collapse text-left text-[10px]">
          <colgroup>
            <col className="w-[27%]" />
            <col className="w-[31%]" />
            <col className="w-[9%]" />
            <col className="w-[16.5%]" />
            <col className="w-[16.5%]" />
          </colgroup>
          <thead>
            <tr className="bg-[#292725] text-[8px] font-semibold uppercase tracking-[0.1em] text-[#F7F1E7]">
              <th className="px-2 py-2">Service / Item</th>
              <th className="px-2 py-2">Description</th>
              <th className="px-1 py-2 text-right">Qty</th>
              <th className="px-2 py-2 text-right">Price</th>
              <th className="px-2 py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {block.items.map((item) => {
              const lineTotal = Math.max(0, Number(item.quantity) || 0) * Math.max(0, Number(item.price) || 0);
              return (
                <tr key={item.id} className="border-b border-[#E5DED3] even:bg-[#F3EEE6]">
                  <td className="break-words px-2 py-2.5 font-semibold">{item.name || "—"}</td>
                  <td className="break-words px-2 py-2.5 text-[#68625C]">{item.description || "—"}</td>
                  <td className="px-1 py-2.5 text-right">{item.quantity}</td>
                  <td className="break-words px-2 py-2.5 text-right">{currency.format(item.price)}</td>
                  <td className="break-words px-2 py-2.5 text-right font-semibold">{currency.format(lineTotal)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {block.last && (
          <div className="ml-auto mt-3 w-[285px] max-w-full text-[10px]">
            <div className="flex justify-between border-b border-[#E5DED3] py-1.5 text-[#68625C]">
              <span>Subtotal</span><span>{currency.format(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between border-b border-[#E5DED3] py-1.5 text-[#68625C]">
                <span>Discount</span><span>− {currency.format(discount)}</span>
              </div>
            )}
            {draft.tax_percent > 0 && (
              <div className="flex justify-between border-b border-[#E5DED3] py-1.5 text-[#68625C]">
                <span>GST / Tax ({draft.tax_percent}%)</span><span>{currency.format(taxAmount)}</span>
              </div>
            )}
            <div className="mt-2 flex items-center justify-between rounded bg-[#292725] px-3 py-2.5 text-[#F7F1E7]">
              <span className="text-[8px] font-semibold uppercase tracking-[0.13em]">Total investment</span>
              <span className="font-serif text-[17px] font-semibold text-[#E1C586]">{currency.format(total)}</span>
            </div>
          </div>
        )}
      </section>
    );
  };

  const pageHeader = (
    <header className="relative mx-[52px] flex items-start justify-between border-b border-[#D9D0C1] pb-3 pt-8">
      <div>
        {settings.logo_url ? (
          <img src={settings.logo_url} alt={settings.business_name || "MOTIF"} className="mb-1 max-h-10 max-w-[170px] object-contain object-left" />
        ) : (
          <p className="font-serif text-[27px] leading-none tracking-[0.14em]">{settings.business_name || "MOTIF"}</p>
        )}
        <p className="mt-1.5 text-[7px] font-bold uppercase tracking-[0.24em] text-[#9E7B35]">
          {settings.tagline || "Every Idea Has a Signature."}
        </p>
        {(settings.email || settings.phone) && (
          <p className="mt-1 text-[8px] text-[#68625C]">{[settings.email, settings.phone].filter(Boolean).join(" · ")}</p>
        )}
      </div>
      <div className="flex items-center gap-3 text-right">
        <div>
          <p className="text-[7px] font-bold uppercase tracking-[0.18em] text-[#9E7B35]">
            {kind === "proposal" ? "Proposal" : "Quotation"}
          </p>
          <p className="mt-1 font-mono text-[11px] font-medium text-[#292725]">{formattedNumber}</p>
          <p className="mt-1 text-[8px] text-[#68625C]">{draft.document_date}</p>
        </div>
        <span className="h-10 w-px bg-[#D9D0C1]" />
      </div>
    </header>
  );

  return (
    <article
      className="mx-auto flex w-[794px] flex-col gap-5 text-[#292725]"
      data-testid="proposal-document-preview"
    >
      {visiblePageGroups.map((group, pageIndex) => (
        <section
          key={`page-${pageIndex}`}
          className="relative mx-auto h-[1123px] w-[794px] shrink-0 overflow-hidden bg-[#FAF8F5] text-[#292725] shadow-[0_16px_50px_-25px_rgba(31,30,29,0.38)]"
          data-document-page-index={pageIndex}
        >
          <div className="absolute inset-x-0 top-0 h-[3px] bg-[#9E7B35]" />
          {pageHeader}
          {pageIndex === 0 && (
            <section className="mx-[52px] mt-2.5 flex items-center justify-between gap-4 border-b border-[#E5DED3] pb-2.5">
              <div className="shrink-0">
                <p className="text-[7px] font-bold uppercase tracking-[0.17em] text-[#9E7B35]">Prepared by</p>
                <p className="mt-1 text-[9px] font-semibold">
                  Shivani Singh <span className="font-semibold text-[#68625C]">· Founder of MOTIF</span>
                </p>
              </div>
              <div className="min-w-0 text-right text-[7px] leading-[1.55] text-[#68625C]">
                <p><span className="font-bold text-[#4A4744]">Contact:</span> <span className="font-medium">+91 85915 07832</span></p>
                <p><span className="font-bold text-[#4A4744]">Email:</span> <span className="font-medium">shivani.2147.singh@gmail.com</span></p>
                <a
                  href="https://motifcreativehouse.blinkoncehub.tech/"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[#9E7B35] underline decoration-[#D9D0C1] underline-offset-2"
                >
                  https://motifcreativehouse.blinkoncehub.tech/
                </a>
              </div>
            </section>
          )}
          {pageIndex === 0 && (
            <>
              <section className="relative mx-[52px] mt-4 border-l-[3px] border-[#9E7B35] bg-[#F0E9DE] px-5 py-4">
                <p className="text-[7px] font-bold uppercase tracking-[0.22em] text-[#9E7B35]">
                  {kind === "proposal" ? "A considered creative partnership" : "A clear investment overview"}
                </p>
                <div className="mt-1 flex items-end justify-between gap-4">
                  <div>
                    <h1 className="font-serif text-[31px] leading-[1.08] tracking-[-0.02em]">
                      {kind === "proposal" ? "Project Proposal" : "Service Quotation"}
                    </h1>
                    <p className="mt-1 text-[12px] font-medium text-[#4A4744]">{draft.project_name || "Project / Service Name"}</p>
                  </div>
                  <span className="font-serif text-[27px] leading-none text-[#9E7B35]/70">{formattedNumber}</span>
                </div>
              </section>
              <section className="mx-[52px] mt-3 grid grid-cols-2 gap-3 text-[9px]">
                <div className="border border-[#E5DED3] border-l-2 border-l-[#9E7B35] bg-white/70 px-3 py-2.5">
                  <p className="text-[7px] font-bold uppercase tracking-[0.16em] text-[#9E7B35]">Prepared exclusively for</p>
                  <p className="mt-1 font-semibold">{draft.client_name || "Client name"}</p>
                  {draft.company_name && <p className="mt-0.5 text-[#68625C]">{draft.company_name}</p>}
                  {draft.email && <p className="mt-0.5 text-[#68625C]">{draft.email}</p>}
                  {draft.phone && <p className="mt-0.5 text-[#68625C]">{draft.phone}</p>}
                </div>
                <div className="border border-[#E5DED3] bg-white/50 px-3 py-2.5 text-right">
                  <p className="text-[7px] font-bold uppercase tracking-[0.16em] text-[#9E7B35]">Project details</p>
                  <p className="mt-1 font-medium">{draft.project_name || "Project / Service Name"}</p>
                  {draft.valid_until && <p className="mt-0.5 text-[#68625C]">Valid until {draft.valid_until}</p>}
                </div>
              </section>
            </>
          )}
          {pageIndex > 0 && (
            <div className="mx-[52px] mt-3 flex items-center justify-between border-b border-[#E5DED3] pb-2 text-[8px] text-[#68625C]">
              <span>{draft.project_name || (kind === "proposal" ? "Project Proposal" : "Service Quotation")}</span>
              <span>{draft.document_date}</span>
            </div>
          )}
          <div
            className={cn(
              "mx-[52px] flex flex-col gap-3 overflow-hidden",
              pageIndex === 0 ? "mt-4 h-[700px]" : "mt-4 h-[930px]",
            )}
            data-document-page-content
          >
            {group.map((blockIndex) => {
              const block = blocks[blockIndex];
              return block ? (
                <div key={block.id} className="w-full shrink-0">
                  {renderBlock(block)}
                </div>
              ) : null;
            })}
          </div>
          <footer className="absolute bottom-0 left-[52px] right-[52px] flex items-center justify-between border-t border-[#D9D0C1] bg-[#FAF8F5] py-3 text-[7px] uppercase tracking-[0.12em] text-[#68625C]">
            <span>{settings.business_name || "MOTIF"} · {settings.tagline || "Every Idea Has a Signature."}</span>
            <span className="font-semibold text-[#9E7B35]">Page {String(pageIndex + 1).padStart(2, "0")} / {String(visiblePageGroups.length).padStart(2, "0")}</span>
            <span>{formattedNumber}</span>
          </footer>
        </section>
      ))}
      <div ref={measureRef} className="pointer-events-none absolute left-[-10000px] top-0 flex w-[690px] flex-col gap-3 opacity-0" aria-hidden="true">
        {blocks.map((block, index) => (
          <div key={block.id} className="w-full" data-document-measure={index}>
            {renderBlock(block)}
          </div>
        ))}
      </div>
    </article>
  );
}

function ScaledDocumentPreview(props: {
  kind: ProposalDocumentKind;
  documentNumber: number;
  draft: Draft;
  settings: ProposalQuotationSettings;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(1123);

  useEffect(() => {
    const viewport = viewportRef.current;
    const preview = previewRef.current;
    if (!viewport || !preview) return;
    const updateSize = () => {
      const nextScale = Math.min(1, Math.max(0.1, (viewport.clientWidth - 16) / 794));
      const nextHeight = Math.max(1123, preview.scrollHeight);
      setScale((current) => Math.abs(current - nextScale) > 0.001 ? nextScale : current);
      setHeight((current) => current === nextHeight ? current : nextHeight);
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(viewport);
    observer.observe(preview);
    return () => observer.disconnect();
  }, [props.draft, props.documentNumber, props.kind, props.settings]);

  return (
    <div ref={viewportRef} className="w-full overflow-hidden p-2" data-testid="proposal-preview-viewport">
      <div style={{ width: `${794 * scale}px`, height: `${height * scale}px` }}>
        <div
          ref={previewRef}
          style={{ width: "794px", transform: `scale(${scale})`, transformOrigin: "top left" }}
        >
          <DocumentPreview {...props} />
        </div>
      </div>
    </div>
  );
}

export default function AdminProposalManagement() {
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<ProposalDocumentKind>("proposal");
  const [tab, setTab] = useState<DocumentTab>("saved");
  const [showSettings, setShowSettings] = useState(false);
  const [search, setSearch] = useState("");
  const [drafts, setDrafts] = useState<Record<ProposalDocumentKind, Draft | null>>({ proposal: null, quotation: null });
  const [editingIds, setEditingIds] = useState<Record<ProposalDocumentKind, string | null>>({ proposal: null, quotation: null });
  const [selectedIds, setSelectedIds] = useState<Record<ProposalDocumentKind, string | null>>({ proposal: null, quotation: null });
  const [viewingIds, setViewingIds] = useState<Record<ProposalDocumentKind, string | null>>({ proposal: null, quotation: null });
  const [downloadIntent, setDownloadIntent] = useState<{ kind: ProposalDocumentKind; id?: string } | null>(null);
  const downloadInProgress = useRef(false);

  const settingsQuery = useQuery({
    queryKey: ["admin", "proposal-quotation-settings"],
    queryFn: () => apiGet<ProposalQuotationSettings>(`${API}/settings`),
  });
  const settings = settingsQuery.data;
  const documentsQuery = useQuery({
    queryKey: ["admin", "proposal-quotation-documents", kind],
    queryFn: () => apiGet<ProposalDocument[]>(`${API}/documents?kind=${kind}`),
  });
  const nextNumberQuery = useQuery({
    queryKey: ["admin", "proposal-quotation-next-number", kind],
    queryFn: () => apiGet<NextProposalDocumentNumber>(`${API}/documents/next-number/${kind}`),
  });
  const selectedId = selectedIds[kind];
  const selectedDocumentQuery = useQuery({
    queryKey: ["admin", "proposal-quotation-document", selectedId],
    queryFn: () => apiGet<ProposalDocument>(`${API}/documents/${encodeURIComponent(selectedId ?? "")}`),
    enabled: Boolean(selectedId),
  });
  const selectedDocument = selectedDocumentQuery.data;
  const draft = drafts[kind];
  const editingId = editingIds[kind];
  const viewingId = viewingIds[kind];

  useEffect(() => {
    if (!settings || !nextNumberQuery.data) return;
    setDrafts((current) => current[kind] ? current : { ...current, [kind]: newDraft(kind, settings) });
  }, [kind, nextNumberQuery.data, settings]);

  useEffect(() => {
    if (!selectedDocument || (selectedDocument.id !== editingId && selectedDocument.id !== viewingId)) return;
    setDrafts((current) => ({ ...current, [kind]: draftFromDocument(selectedDocument) }));
  }, [editingId, kind, selectedDocument, viewingId]);

  const createDocument = useMutation({
    mutationFn: (body: ProposalDocumentInput) => apiPost<ProposalDocument>(`${API}/documents`, body),
    onSuccess: async (created) => {
      const savedDraft = draftFromDocument(created);
      setDrafts((current) => ({ ...current, [created.kind]: savedDraft }));
      setEditingIds((current) => ({ ...current, [created.kind]: created.id }));
      setSelectedIds((current) => ({ ...current, [created.kind]: created.id }));
      setViewingIds((current) => ({ ...current, [created.kind]: null }));
      await queryClient.invalidateQueries({ queryKey: ["admin", "proposal-quotation-documents", created.kind] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "proposal-quotation-next-number", created.kind] });
      toast.success(`${created.title} saved`);
    },
    onError: (error) => toast.error(errorMessage(error, "Could not save document")),
  });
  const updateDocument = useMutation({
    mutationFn: ({ id, body }: { id: string; body: ProposalDocumentInput }) =>
      apiPut<ProposalDocument>(`${API}/documents/${encodeURIComponent(id)}`, body),
    onSuccess: async (updated) => {
      setDrafts((current) => ({ ...current, [updated.kind]: draftFromDocument(updated) }));
      await queryClient.invalidateQueries({ queryKey: ["admin", "proposal-quotation-documents", updated.kind] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "proposal-quotation-document", updated.id] });
      toast.success("Document updated");
    },
    onError: (error) => toast.error(errorMessage(error, "Could not update document")),
  });
  const deleteDocument = useMutation({
    mutationFn: (id: string) => apiDelete<{ ok: boolean }>(`${API}/documents/${encodeURIComponent(id)}`),
    onSuccess: async (_, id) => {
      setSelectedIds((current) => ({ ...current, [kind]: current[kind] === id ? null : current[kind] }));
      setEditingIds((current) => ({ ...current, [kind]: current[kind] === id ? null : current[kind] }));
      setViewingIds((current) => ({ ...current, [kind]: current[kind] === id ? null : current[kind] }));
      await queryClient.invalidateQueries({ queryKey: ["admin", "proposal-quotation-documents", kind] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "proposal-quotation-next-number", kind] });
      toast.success("Document deleted");
    },
    onError: (error) => toast.error(errorMessage(error, "Could not delete document")),
  });

  const visibleDocuments = useMemo(() => (documentsQuery.data ?? []).filter((document) => {
    const query = search.trim().toLowerCase();
    return !query || document.client_name.toLowerCase().includes(query) || String(document.document_number).includes(query);
  }), [documentsQuery.data, search]);

  const totals = useMemo(() => {
    const subtotal = (draft?.items ?? []).reduce(
      (sum, item) => sum + Math.max(0, Number(item.quantity) || 0) * Math.max(0, Number(item.price) || 0),
      0,
    );
    const discount = Math.min(subtotal, Math.max(0, Number(draft?.discount) || 0));
    const taxPercent = Math.max(0, Number(draft?.tax_percent) || 0);
    const taxAmount = (subtotal - discount) * taxPercent / 100;
    return { subtotal, discount, taxPercent, taxAmount, total: subtotal - discount + taxAmount };
  }, [draft]);

  const updateDraft = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDrafts((current) => current[kind] ? { ...current, [kind]: { ...current[kind]!, [key]: value } } : current);
  };
  const updateItem = (id: string, update: Partial<ProposalLineItem>) => {
    if (!draft) return;
    updateDraft("items", draft.items.map((item) => {
      if (item.id !== id) return item;
      const next = { ...item, ...update };
      next.total = Math.max(0, Number(next.quantity) || 0) * Math.max(0, Number(next.price) || 0);
      return next;
    }));
  };
  const updateSection = (id: string, update: Partial<ProposalSection>) => {
    if (!draft) return;
    updateDraft("sections", draft.sections.map((section) => section.id === id ? { ...section, ...update } : section));
  };
  const startNew = () => {
    if (!settings) return;
    setDrafts((current) => ({ ...current, [kind]: newDraft(kind, settings) }));
    setEditingIds((current) => ({ ...current, [kind]: null }));
    setSelectedIds((current) => ({ ...current, [kind]: null }));
    setViewingIds((current) => ({ ...current, [kind]: null }));
    setTab("editor");
  };
  const editDocument = (document: ProposalDocument) => {
    setEditingIds((current) => ({ ...current, [kind]: document.id }));
    setSelectedIds((current) => ({ ...current, [kind]: document.id }));
    setViewingIds((current) => ({ ...current, [kind]: null }));
    setTab("editor");
  };
  const openPreview = (document: ProposalDocument) => {
    setEditingIds((current) => ({ ...current, [kind]: null }));
    setSelectedIds((current) => ({ ...current, [kind]: document.id }));
    setViewingIds((current) => ({ ...current, [kind]: document.id }));
    setTab("editor");
  };
  const documentPayload = (): ProposalDocumentInput | null => {
    if (!draft) return null;
    return {
      kind,
      ...draft,
      items: draft.items.map((item) => ({
        ...item,
        quantity: Math.max(0, Number(item.quantity) || 0),
        price: Math.max(0, Number(item.price) || 0),
        total: Math.max(0, Number(item.quantity) || 0) * Math.max(0, Number(item.price) || 0),
      })),
      subtotal: totals.subtotal,
      discount: totals.discount,
      tax_percent: totals.taxPercent,
      tax_amount: totals.taxAmount,
      total_amount: totals.total,
    };
  };
  const saveCurrent = () => {
    const body = documentPayload();
    if (!body) return;
    if (!body.client_name.trim()) {
      toast.error("Enter a client name before saving");
      return;
    }
    if (editingId) updateDocument.mutate({ id: editingId, body });
    else createDocument.mutate(body);
  };

  const previewNumber = selectedDocument && (editingId === selectedDocument.id || viewingId === selectedDocument.id)
    ? selectedDocument.document_number
    : nextNumberQuery.data?.document_number ?? (kind === "proposal" ? 1 : 501);

  useEffect(() => {
    if (!downloadIntent || downloadIntent.kind !== kind || downloadInProgress.current) return;
    const ready = downloadIntent.id
      ? selectedDocument?.id === downloadIntent.id && tab === "editor"
      : tab === "editor" && Boolean(draft);
    if (!ready) return;
    const timer = window.setTimeout(() => {
      const preview = document.querySelector<HTMLElement>('[data-testid="proposal-document-preview"]');
      if (!preview) {
        toast.error("Document preview is unavailable");
        setDownloadIntent(null);
        return;
      }
      downloadInProgress.current = true;
      const name = downloadIntent.id && selectedDocument
        ? documentName(selectedDocument)
        : `${kind === "proposal" ? String(previewNumber).padStart(2, "0") : previewNumber} ${draft?.client_name || "Client"} ${kind === "proposal" ? "Proposal" : "Quotation"}`;
      void downloadPreviewPdf(preview, documentFileName(name))
        .then(() => toast.success("PDF downloaded"))
        .catch((error: unknown) => toast.error(errorMessage(error, "Could not download PDF")))
        .finally(() => {
          downloadInProgress.current = false;
          setDownloadIntent(null);
        });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [draft, downloadIntent, kind, previewNumber, selectedDocument, tab]);

  if (showSettings) {
    return <ProposalQuotationSettingsPage onBack={() => setShowSettings(false)} />;
  }

  const previewDraft = viewingId
    ? (selectedDocument?.id === viewingId ? draftFromDocument(selectedDocument) : null)
    : draft;
  const selectedDocumentName = selectedDocument ? documentName(selectedDocument) : "";
  const isViewingDocument = Boolean(viewingId && viewingId === selectedId);

  return (
    <div data-testid="proposal-quotation-management">
      <AdminHeader
        title="Proposal & Quotation Management"
        description="Create, preview, save and download client-ready documents."
        actions={(
          <Button type="button" variant="outline" onClick={() => setShowSettings(true)} data-testid="proposal-document-settings">
            <Settings2 className="h-4 w-4" /> Document defaults
          </Button>
        )}
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2" role="tablist" aria-label="Document type">
        {KINDS.map((documentKind) => (
          <button
            key={documentKind}
            type="button"
            role="tab"
            aria-selected={kind === documentKind}
            onClick={() => { setKind(documentKind); setSearch(""); }}
            className={cn(
              "rounded-lg border px-4 py-3 text-left transition-colors",
              kind === documentKind ? "border-gold bg-white shadow-sm" : "border-line bg-white/60 hover:bg-white",
            )}
            data-testid={`proposal-kind-${documentKind}`}
          >
            <span className="block font-semibold">{documentKind === "proposal" ? "Proposals" : "Quotations"}</span>
            <span className="mt-1 block text-xs text-stone">
              {documentKind === "proposal" ? "Create and manage project proposals" : "Create and manage client quotations"}
            </span>
          </button>
        ))}
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg border border-line bg-white p-1" role="tablist" aria-label={`${kind} workspace`}>
          {TABS.map((tabKey) => {
            const label = tabKey === "saved" ? "Saved Documents" : "Document Editor";
            return (
              <button
                key={tabKey}
                type="button"
                role="tab"
                aria-selected={tab === tabKey}
                onClick={() => setTab(tabKey)}
                className={cn("rounded-md px-3 py-2 text-sm transition-colors", tab === tabKey ? "bg-night text-white" : "text-stone hover:bg-cream hover:text-ink")}
                data-testid={`proposal-tab-${tabKey}`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <Button type="button" onClick={startNew} disabled={!settings} data-testid="proposal-create-new">
          <FilePlus2 className="h-4 w-4" /> Create New
        </Button>
      </div>

      {tab === "saved" && (
        <section className="rounded-lg border border-line bg-white" data-testid="proposal-saved-documents">
          <div className="flex flex-col gap-4 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold">Saved {kind === "proposal" ? "Proposals" : "Quotations"}</h2>
              <p className="mt-1 text-xs text-stone">Open a document to edit, preview, download or delete it.</p>
            </div>
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" />
              <Input value={search} onChange={(event) => setSearch(event.currentTarget.value)} placeholder="Search client or number" className="pl-9" aria-label="Search saved documents" data-testid="proposal-document-search" />
            </div>
          </div>
          {documentsQuery.isLoading ? (
            <p className="p-8 text-center text-sm text-stone">Loading saved documents…</p>
          ) : documentsQuery.isError ? (
            <p className="p-8 text-center text-sm text-red-700">{errorMessage(documentsQuery.error, "Could not load saved documents")}</p>
          ) : visibleDocuments.length ? (
            <div className="divide-y divide-line">
              {visibleDocuments.map((document) => (
                <div key={document.id} className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1.3fr)_repeat(4,minmax(100px,0.6fr))_auto] lg:items-center" data-testid={`proposal-saved-${document.id}`}>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{documentName(document)}</p>
                    <p className="mt-1 truncate text-xs text-stone">{document.project_name || "No project name"}</p>
                  </div>
                  <div><p className="text-xs text-stone">Created</p><p className="mt-1 text-sm">{new Date(document.created_at).toLocaleDateString()}</p></div>
                  <div><p className="text-xs text-stone">Type</p><p className="mt-1 text-sm capitalize">{document.kind}</p></div>
                  <div><p className="text-xs text-stone">Total</p><p className="mt-1 text-sm">{new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(document.total_amount)}</p></div>
                  <div><p className="text-xs text-stone">Status</p><p className="mt-1 text-sm">{document.status}</p></div>
                  <div className="flex flex-wrap gap-1">
                    <Button type="button" size="icon-sm" variant="ghost" aria-label={`Edit ${documentName(document)}`} onClick={() => editDocument(document)}><Pencil className="h-4 w-4" /></Button>
                    <Button type="button" size="icon-sm" variant="ghost" aria-label={`Preview ${documentName(document)}`} onClick={() => openPreview(document)}><Eye className="h-4 w-4" /></Button>
                    <Button type="button" size="icon-sm" variant="ghost" aria-label={`Download ${documentName(document)}`} onClick={() => {
                      setEditingIds((current) => ({ ...current, [kind]: null }));
                      setSelectedIds((current) => ({ ...current, [kind]: document.id }));
                      setViewingIds((current) => ({ ...current, [kind]: document.id }));
                      setTab("editor");
                      setDownloadIntent({ kind, id: document.id });
                    }}><ArrowDownToLine className="h-4 w-4" /></Button>
                    <Button type="button" size="icon-sm" variant="ghost" className="text-destructive" aria-label={`Delete ${documentName(document)}`} disabled={deleteDocument.isPending} onClick={() => {
                      if (window.confirm(`Delete "${documentName(document)}"? This cannot be undone.`)) deleteDocument.mutate(document.id);
                    }}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-10 text-center">
              <FileText className="mx-auto h-8 w-8 text-stone" />
              <p className="mt-3 text-sm font-medium">{search ? "No matching documents" : `No saved ${kind === "proposal" ? "proposals" : "quotations"} yet`}</p>
              <p className="mt-1 text-xs text-stone">{search ? "Try a different client name or document number." : "Create a new document to get started."}</p>
            </div>
          )}
        </section>
      )}

      {tab === "editor" && (
        !draft || !settings || (isViewingDocument && !selectedDocument) ? (
          <p className="rounded-lg border border-line bg-white p-8 text-center text-sm text-stone">
            {selectedDocumentQuery.isLoading
              ? "Loading saved document…"
              : settingsQuery.isError
                ? errorMessage(settingsQuery.error, "Could not load document defaults")
                : "Preparing the editor…"}
          </p>
        ) : (
          <div className="grid gap-4 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]" data-testid="proposal-document-editor">
            <section className="h-[68vh] min-h-[480px] overflow-y-auto overscroll-contain rounded-lg xl:h-[calc(100vh-280px)] xl:min-h-[520px]" data-testid="proposal-editor-scroll">
              <div className="space-y-5 pr-1">
                {isViewingDocument && selectedDocument && (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-white p-4">
                    <p className="text-sm text-stone">Previewing a saved document.</p>
                    <Button type="button" size="sm" onClick={() => editDocument(selectedDocument)}>
                      <Pencil className="h-4 w-4" /> Edit this document
                    </Button>
                  </div>
                )}
                <fieldset disabled={isViewingDocument} className="min-w-0 space-y-5 border-0 p-0 disabled:opacity-70">
                  <section className="space-y-4 rounded-lg border border-line bg-white p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Client and project details</h2>
                {editingId && <span className="text-xs text-stone">Editing {selectedDocumentName || `document ${selectedDocument?.document_number ?? ""}`}</span>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Client name" value={draft.client_name} onChange={(value) => updateDraft("client_name", value)} />
                <Field label="Company name (optional)" value={draft.company_name} onChange={(value) => updateDraft("company_name", value)} />
                <Field label="Email address" type="email" value={draft.email} onChange={(value) => updateDraft("email", value)} />
                <Field label="Phone number" value={draft.phone} onChange={(value) => updateDraft("phone", value)} />
                <Field label="Document date" type="date" value={draft.document_date} onChange={(value) => updateDraft("document_date", value)} />
                <Field label="Project / Service name" value={draft.project_name} onChange={(value) => updateDraft("project_name", value)} />
                <Field label="Valid until (optional)" type="date" value={draft.valid_until} onChange={(value) => updateDraft("valid_until", value)} />
              </div>
                  </section>

                  <section className="space-y-4 rounded-lg border border-line bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="font-semibold">Document content</h2><p className="mt-1 text-xs text-stone">Edit, remove or add sections as needed.</p></div>
                <Button type="button" size="sm" variant="outline" onClick={() => updateDraft("sections", [...draft.sections, makeSection("Additional section")])}>
                  <Plus className="h-4 w-4" /> Add section
                </Button>
              </div>
              <div className="space-y-4">
                {draft.sections.map((section, index) => (
                  <div key={section.id} className="grid gap-3 rounded-md border border-line p-3 sm:grid-cols-[minmax(180px,0.35fr)_minmax(0,1fr)_auto]">
                    <div className="space-y-2"><Label>Section title</Label><Input value={section.title} onChange={(event) => updateSection(section.id, { title: event.currentTarget.value })} /></div>
                    <div className="space-y-2"><Label>Content</Label><Textarea rows={3} value={section.content} onChange={(event) => updateSection(section.id, { content: event.currentTarget.value })} aria-label={`${section.title || `Section ${index + 1}`} content`} /></div>
                    <Button type="button" size="icon-sm" variant="ghost" className="self-end text-destructive" aria-label={`Remove ${section.title || `section ${index + 1}`}`} onClick={() => updateDraft("sections", draft.sections.filter((item) => item.id !== section.id))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
                  </section>

                  <section className="space-y-4 rounded-lg border border-line bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="font-semibold">Pricing</h2><p className="mt-1 text-xs text-stone">Line totals and document totals update automatically.</p></div>
                <Button type="button" size="sm" variant="outline" onClick={() => updateDraft("items", [...draft.items, makeLineItem()])}>
                  <Plus className="h-4 w-4" /> Add item
                </Button>
              </div>
              <div className="space-y-3">
                {draft.items.map((item, index) => (
                  <div key={item.id} className="grid gap-3 rounded-md border border-line p-3 sm:grid-cols-2">
                    <div className="space-y-2"><Label>Service / Item</Label><Input value={item.name} onChange={(event) => updateItem(item.id, { name: event.currentTarget.value })} aria-label={`Service item ${index + 1}`} /></div>
                    <div className="space-y-2"><Label>Description</Label><Input value={item.description} onChange={(event) => updateItem(item.id, { description: event.currentTarget.value })} aria-label={`Description ${index + 1}`} /></div>
                    <div className="space-y-2"><Label>Quantity</Label><Input type="number" min="0" step="1" value={item.quantity} onChange={(event) => updateItem(item.id, { quantity: Number(event.currentTarget.value) || 0 })} /></div>
                    <div className="space-y-2"><Label>Price</Label><Input type="number" min="0" step="0.01" value={item.price} onChange={(event) => updateItem(item.id, { price: Number(event.currentTarget.value) || 0 })} /></div>
                    <div className="space-y-2"><Label>Total</Label><Input readOnly value={new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(item.quantity * item.price)} /></div>
                    <Button type="button" size="icon-sm" variant="ghost" className="self-end text-destructive" aria-label={`Remove item ${index + 1}`} disabled={draft.items.length === 1} onClick={() => updateDraft("items", draft.items.filter((line) => line.id !== item.id))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
              <div className="ml-auto grid max-w-xl gap-3 sm:grid-cols-3">
                <div className="space-y-2"><Label>Discount</Label><Input type="number" min="0" step="0.01" value={draft.discount} onChange={(event) => updateDraft("discount", Number(event.currentTarget.value) || 0)} /></div>
                <div className="space-y-2"><Label>GST / Tax (%)</Label><Input type="number" min="0" step="0.01" value={draft.tax_percent} onChange={(event) => updateDraft("tax_percent", Number(event.currentTarget.value) || 0)} /></div>
                <div className="rounded-md bg-cream p-3"><p className="text-xs text-stone">Final amount</p><p className="mt-1 font-semibold">{new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(totals.total)}</p></div>
              </div>
                  </section>
                </fieldset>

                <div className="sticky bottom-0 z-10 flex flex-wrap justify-end gap-2 border-t border-line bg-[#F7F5F1]/95 py-3 backdrop-blur">
                  {!isViewingDocument && (
                    <Button type="button" disabled={createDocument.isPending || updateDocument.isPending} onClick={saveCurrent} data-testid="proposal-save-document">
                      <FileText className="h-4 w-4" /> {createDocument.isPending || updateDocument.isPending ? "Saving…" : "Save Document"}
                    </Button>
                  )}
                  <Button type="button" variant="outline" onClick={() => {
                    const documentId = editingId ?? viewingId;
                    setDownloadIntent({ kind, ...(documentId ? { id: documentId } : {}) });
                  }} data-testid="proposal-download-pdf">
                    <ArrowDownToLine className="h-4 w-4" /> Download PDF
                  </Button>
                </div>
              </div>
            </section>

            <section className="h-[68vh] min-h-[480px] overflow-y-auto overscroll-contain rounded-lg border border-line bg-[#ECE7DE] xl:h-[calc(100vh-280px)] xl:min-h-[520px]" data-testid="proposal-live-preview">
              <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#DED5C6] bg-[#ECE7DE]/95 px-4 py-3 backdrop-blur">
                <div className="flex items-center gap-2">
                  <Eye className="h-4 w-4 text-gold-ink" />
                  <div>
                    <h2 className="text-sm font-semibold">Live Preview</h2>
                    <p className="text-[11px] text-stone">A4 · Updates as you edit</p>
                  </div>
                </div>
                {isViewingDocument && <span className="text-xs text-stone">Saved snapshot</span>}
              </div>
              {!previewDraft || !settings ? (
                selectedDocumentQuery.isLoading
                  ? <p className="p-10 text-center text-sm text-stone">Loading document…</p>
                  : <p className="p-10 text-center text-sm text-stone">Create a new document to see the live preview.</p>
              ) : (
                <ScaledDocumentPreview kind={kind} documentNumber={previewNumber} draft={previewDraft} settings={settings} />
              )}
            </section>
          </div>
        )
      )}
    </div>
  );
}