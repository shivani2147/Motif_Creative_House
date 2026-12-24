"""Admin-only proposal and quotation document templates."""

import io
import re
from html import escape
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from reportlab.lib.colors import HexColor
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from pypdf import PdfReader
from pymongo import ReturnDocument

from lib.auth import now_iso, require_admin
from lib.db import db
from lib.usage import log_activity

router = APIRouter(prefix="/admin/templates", tags=["templates"], dependencies=[Depends(require_admin)])

TemplateKind = Literal["proposal", "quotation"]

DEFAULTS: dict[str, str] = {
    "proposal": """MOTIF
EVERY IDEA HAS A SIGNATURE

PROJECT PROPOSAL

A CONSIDERED CREATIVE PARTNERSHIP

Prepared for: [Client / Company Name]
Date: [DD MMM YYYY]
Prepared by: MOTIF

1. PROJECT OVERVIEW
We propose a focused creative engagement for [project or campaign name].
Our aim is to transform [challenge or opportunity] into a distinctive, meaningful and commercially effective outcome.

2. SCOPE OF WORK
• [Primary strategic or creative deliverable]
• [Production, design or technology deliverable]
• [Supporting asset or implementation deliverable]
• [Review and refinement stage]

3. APPROACH & TIMELINE
Discovery & direction — [duration]
Concept development — [duration]
Production & refinement — [duration]
Final delivery — [duration]

4. COMMERCIALS
Project fee: ₹[Amount]
Proposal valid until: [Date]
Currency: INR

5. ENGAGEMENT TERMS
• 50% advance to begin the engagement
• 50% balance prior to final asset release
• Scope changes are reviewed before additional work begins
• Ownership and usage terms are confirmed in the final agreement

LET'S CREATE SOMETHING MEANINGFUL
Email: [Email]
Phone / WhatsApp: [Phone / WhatsApp]""",
    "quotation": """MOTIF
EVERY IDEA HAS A SIGNATURE

QUOTATION

COMMERCIAL SUMMARY

Quotation no.: 501
Date: [DD MMM YYYY]
Valid until: [DD MMM YYYY]

CLIENT
[Client / Company Name]
[Email / Phone]
[Address]

1. ITEM / SERVICE
• [Item 1] — [Description] — ₹[Amount]
• [Item 2] — [Description] — ₹[Amount]
• [Item 3] — [Description] — ₹[Amount]

2. INVESTMENT SUMMARY
Subtotal                                                         ₹[Amount]
Taxes / GST                                                      ₹[Amount]
TOTAL                                                            ₹[Amount]

3. PAYMENT TERMS
• [Advance percentage / amount] to confirm the project
• [Balance terms] before final delivery
• This quotation is valid for [number] days
• Scope changes may require revised pricing

4. NEXT STEPS
Reply to confirm this quotation and share the approved project brief.

THANK YOU
Email: [Email]
Phone / WhatsApp: [Phone / WhatsApp]""",
}


class TemplateIn(BaseModel):
    content: str = Field(min_length=1, max_length=100000)


class Template(BaseModel):
    kind: TemplateKind
    title: str
    content: str
    updated_at: str = ""


class SavedDocumentIn(BaseModel):
    kind: TemplateKind
    content: str = Field(min_length=1, max_length=100000)


class SavedDocumentOut(BaseModel):
    id: str
    kind: TemplateKind
    document_number: int
    title: str
    created_at: str


class SavedDocumentNumberOut(BaseModel):
    document_number: int


class SavedDocumentPreviewOut(SavedDocumentOut):
    page_count: int
    content: str


class SavedDocumentDeleteOut(BaseModel):
    ok: bool


SAVED_DOCUMENT_NUMBER_START: dict[TemplateKind, int] = {
    "proposal": 1,
    "quotation": 501,
}
SAVED_DOCUMENT_CONTENT_VERSION = 2


def _saved_document_numbering_version(kind: TemplateKind) -> int:
    return 2


def _saved_document_counter_id(kind: TemplateKind) -> str:
    return f"saved-documents:{kind}:v2"


def _saved_document_client_name(kind: TemplateKind, content: str) -> str:
    lines = [re.sub(r"\s+", " ", line).strip() for line in content.splitlines()]
    if kind == "proposal":
        client_name = ""
        for index, line in enumerate(lines):
            match = re.match(r"^Prepared for\s*:?\s*(.*)$", line, re.IGNORECASE)
            if match:
                client_name = match.group(1).strip()
                if not client_name and index + 1 < len(lines):
                    next_line = lines[index + 1]
                    if not re.match(r"^(?:Date|Prepared by)\s*:", next_line, re.IGNORECASE):
                        client_name = next_line
                break
    else:
        client_heading = next(
            (index for index, line in enumerate(lines) if line.upper() == "CLIENT"),
            -1,
        )
        client_name = next(
            (line for line in lines[client_heading + 1:] if line),
            "",
        ) if client_heading >= 0 else ""

    client_name = re.sub(r"\s+", " ", client_name).strip()
    if re.fullmatch(r"\[.*\]", client_name):
        return ""
    return client_name[:120]


def _saved_document_title(kind: TemplateKind, content: str, document_number: int) -> str:
    document_type = "Proposal" if kind == "proposal" else "Quotation"
    client_name = _saved_document_client_name(kind, content)
    number = f"{document_number:02d}" if kind == "proposal" else str(document_number)
    return " ".join(part for part in (number, client_name, document_type) if part)


def _apply_quotation_number(content: str, document_number: int) -> str:
    pattern = re.compile(r"(?im)^(Quotation\s+no\.\s*:\s*).*$")
    if pattern.search(content):
        return pattern.sub(lambda match: f"{match.group(1)}{document_number}", content)
    return f"Quotation no.: {document_number}\n{content}"


def _normalize_legacy_pdf_text(text: str, kind: TemplateKind) -> str:
    title = "Project Proposal" if kind == "proposal" else "Quotation"
    eyebrow = (
        "A CONSIDERED CREATIVE PARTNERSHIP"
        if kind == "proposal"
        else "COMMERCIAL SUMMARY"
    )
    lines = []
    skipped_eyebrow = False
    text = re.sub(
        r"\s+(?=(?:LET'S CREATE SOMETHING MEANINGFUL|THANK YOU)\b)",
        "\n",
        text,
    )
    text = re.sub(r"\s+(?=\[(?:Email / Phone|Address)\])", "\n", text)
    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        if (
            line == "MOTIF"
            or line == "EVERY IDEA HAS A SIGNATURE"
            or line == title
            or re.fullmatch(r"MOTIF\s*/\s*\d+", line)
            or re.fullmatch(
                r"MOTIF\s*\|\s*Every Idea Has a Signature(?:\s+\d+)?",
                line,
                re.IGNORECASE,
            )
        ):
            continue
        if line == eyebrow and not skipped_eyebrow:
            skipped_eyebrow = True
            continue

        is_bullet = line.startswith(("\x7f", "•"))
        if is_bullet:
            line = line[1:].strip()
        line = line.replace("\u25a0", "₹")
        line = re.sub(r"^(\d+)\s+(?=[A-Z])", r"\1. ", line)
        line = re.sub(
            r"^(Prepared for|Prepared by|Date|Valid until|Quotation no\.|"
            r"Project fee|Proposal valid until|Currency|Email|Phone / WhatsApp"
            r")\s+(?!:)",
            r"\1: ",
            line,
            flags=re.IGNORECASE,
        )
        line = re.sub(
            r"\b(For project enquiries)\s+(?!:)",
            r"\1: ",
            line,
            flags=re.IGNORECASE,
        )
        line = re.sub(
            r"^(Subtotal|Taxes / GST|Total):\s+",
            r"\1 ",
            line,
            flags=re.IGNORECASE,
        )
        is_section = bool(
            re.fullmatch(r"(?:\d+\.\s+)?[A-Z][A-Z\s/&_-]{2,}:?", line)
        )
        if is_bullet and not is_section:
            line = f"• {line}"
        elif is_bullet:
            line = line.strip()
        if not line:
            if is_bullet:
                lines.append("•")
            continue

        heading_with_body = re.match(
            r"^((?:\d+\.\s+)?[A-Z][A-Z\s/&_-]{2,}?)\s+(?=[A-Z][a-z])(.+)$",
            line,
        )
        if heading_with_body:
            lines.extend(part.strip() for part in heading_with_body.groups())
        else:
            lines.append(line)

    reflowed = []
    for line in lines:
        begins_block = (
            line.startswith("•")
            or bool(re.match(r"^(?:\d+\.\s+)?[A-Z][A-Z\s/&_-]{2,}:?$", line))
            or bool(
                re.match(
                    r"^(Prepared for|Prepared by|Date|Valid until|Quotation no\.|"
                    r"Project fee|Proposal valid until|Currency|Email|Phone / WhatsApp|"
                    r"For project enquiries):",
                    line,
                    re.IGNORECASE,
                )
            )
            or bool(re.fullmatch(r"\[(?:Email / Phone|Address)\]", line))
            or " — " in line
        )
        previous_is_complete = bool(
            reflowed and re.search(r"[.!?;:\]]$", reflowed[-1])
        )
        previous_is_block = bool(
            reflowed
            and (
                reflowed[-1].startswith("•")
                or re.fullmatch(
                    r"(?:\d+\.\s+)?[A-Z][A-Z\s/&_-]{2,}:?",
                    reflowed[-1],
                )
                or " — " in reflowed[-1]
                or re.match(
                    r"^(Prepared for|Prepared by|Date|Valid until|Quotation no\.|"
                    r"Project fee|Proposal valid until|Currency|Email|Phone / WhatsApp|"
                    r"For project enquiries):",
                    reflowed[-1],
                    re.IGNORECASE,
                )
            )
        )
        if reflowed and not begins_block and not previous_is_complete and not previous_is_block:
            reflowed[-1] = f"{reflowed[-1]} {line}"
        else:
            reflowed.append(line)
    return "\n".join(reflowed)


def _legacy_pdf_content(pdf: bytes, kind: TemplateKind) -> str:
    reader = PdfReader(io.BytesIO(pdf))
    text = "\n".join(page.extract_text() or "" for page in reader.pages)
    return _normalize_legacy_pdf_text(text, kind)


async def _saved_document_number_floor(kind: TemplateKind) -> int:
    query = {"kind": kind, "document_number": {"$exists": True}}
    query["numbering_version"] = _saved_document_numbering_version(kind)
    existing_numbers = await db.saved_documents.find(
        query,
        {"_id": 0, "document_number": 1},
    ).sort("document_number", -1).to_list(1)
    counter_id = _saved_document_counter_id(kind)
    counter = await db.saved_document_counters.find_one(
        {"_id": counter_id},
        {"_id": 0, "last_number": 1},
    )
    return max(
        SAVED_DOCUMENT_NUMBER_START[kind] - 1,
        existing_numbers[0]["document_number"] if existing_numbers else 0,
        counter.get("last_number", 0) if counter else 0,
    )


async def _preview_saved_document_number(kind: TemplateKind) -> int:
    number = await _saved_document_number_floor(kind) + 1
    while await db.saved_documents.find_one(
        {"kind": kind, "document_number": number}, {"_id": 1}
    ):
        number += 1
    return number


async def _next_saved_document_number(kind: TemplateKind) -> int:
    counters = db.saved_document_counters
    counter_id = _saved_document_counter_id(kind)
    await counters.update_one(
        {"_id": counter_id},
        {"$max": {"last_number": await _saved_document_number_floor(kind)}},
        upsert=True,
    )
    while True:
        counter = await counters.find_one_and_update(
            {"_id": counter_id},
            {"$inc": {"last_number": 1}},
            return_document=ReturnDocument.AFTER,
        )
        document_number = counter["last_number"]
        if not await db.saved_documents.find_one(
            {"kind": kind, "document_number": document_number}, {"_id": 1}
        ):
            return document_number


async def _migrate_legacy_saved_documents() -> None:
    documents = await db.saved_documents.find(
        {"document_number": {"$exists": False}},
        {"_id": 0, "id": 1, "kind": 1, "title": 1},
    ).sort("created_at", 1).to_list(500)
    for document in documents:
        stored_pdf = await db.saved_documents.find_one(
            {"id": document["id"]}, {"_id": 0, "pdf": 1}
        )
        pdf = stored_pdf.get("pdf") if stored_pdf else None
        pdf_text = ""
        if isinstance(pdf, bytes):
            pdf_text = "\n".join(
                page.extract_text() or "" for page in PdfReader(io.BytesIO(pdf)).pages
            )

        document_number = await _next_saved_document_number(document["kind"])
        title = _saved_document_title(
            document["kind"],
            pdf_text or document["title"],
            document_number,
        )
        await db.saved_documents.update_one(
            {"id": document["id"], "document_number": {"$exists": False}},
            {
                "$set": {
                    "document_number": document_number,
                    "numbering_version": _saved_document_numbering_version(document["kind"]),
                    "title": title,
                }
            },
        )


async def _get(kind: TemplateKind) -> dict:
    if kind not in DEFAULTS:
        raise HTTPException(404, "Template not found")
    doc = await db.templates.find_one({"kind": kind}, {"_id": 0})
    if doc:
        content = doc.get("content")
        if isinstance(content, str):
            doc["content"] = re.sub(
                r"(?m)^CREATIVE & TECHNOLOGY STUDIO(?=\r?$)",
                "EVERY IDEA HAS A SIGNATURE",
                content,
            )
            if kind == "quotation":
                doc["content"] = re.sub(
                    r"(?im)^(Quotation\s+no\.\s*:\s*)\[.*\]\s*$",
                    r"\g<1>501",
                    doc["content"],
                )
        return doc
    return {"kind": kind, "title": "Project Proposal" if kind == "proposal" else "Quotation", "content": DEFAULTS[kind], "updated_at": ""}


@router.get("", response_model=list[Template])
async def list_templates():
    return [
        await _get("proposal"),
        await _get("quotation"),
    ]


@router.put("/{kind}", response_model=Template)
async def update_template(kind: TemplateKind, body: TemplateIn):
    title = "Project Proposal" if kind == "proposal" else "Quotation"
    doc = {"kind": kind, "title": title, "content": body.content, "updated_at": now_iso()}
    await db.templates.replace_one({"kind": kind}, doc, upsert=True)
    await log_activity("Updated document template", title)
    return doc


@router.post("/{kind}/reset", response_model=Template)
async def reset_template(kind: TemplateKind):
    title = "Project Proposal" if kind == "proposal" else "Quotation"
    doc = {"kind": kind, "title": title, "content": DEFAULTS[kind], "updated_at": now_iso()}
    await db.templates.replace_one({"kind": kind}, doc, upsert=True)
    await log_activity("Reset document template", title)
    return doc


def _pdf_template(
    kind: TemplateKind,
    content: str,
    document_number: int | None = None,
) -> bytes:
    quotation_number = ""
    if kind == "quotation":
        number_match = re.search(r"(?im)^Quotation\s+no\.\s*:\s*(\d+)\b", content)
        quotation_number = str(
            document_number or (int(number_match.group(1)) if number_match else 501)
        )
        content = _apply_quotation_number(content, int(quotation_number))
    proposal_number = (
        f"{document_number:02d}"
        if kind == "proposal" and document_number is not None
        else "01"
    )

    buffer = io.BytesIO()
    ivory = HexColor("#FAF8F5")
    ink = HexColor("#1F1E1D")
    gold = HexColor("#9E7B35")
    stone = HexColor("#68625C")
    rule_color = HexColor("#E4DDD2")

    title = "PROJECT PROPOSAL" if kind == "proposal" else "QUOTATION"

    def page(canvas, document):
        canvas.saveState()
        canvas.setFillColor(ivory)
        canvas.rect(0, 0, A4[0], A4[1], fill=1, stroke=0)
        canvas.setFillColor(HexColor("#F1ECE3"))
        canvas.circle(A4[0] - 8 * mm, A4[1] - 8 * mm, 24 * mm, fill=1, stroke=0)
        canvas.setFillColor(ink)
        canvas.setFont("Helvetica-Bold", 12)
        canvas.drawString(18 * mm, A4[1] - 16 * mm, "MOTIF")
        canvas.setFillColor(gold)
        canvas.setFont("Helvetica-Bold", 6.5)
        canvas.drawString(18 * mm, A4[1] - 21 * mm, "EVERY IDEA HAS A SIGNATURE")
        canvas.setStrokeColor(gold)
        canvas.setLineWidth(0.8)
        canvas.line(18 * mm, A4[1] - 25 * mm, 42 * mm, A4[1] - 25 * mm)
        canvas.setStrokeColor(rule_color)
        canvas.line(18 * mm, 17 * mm, A4[0] - 18 * mm, 17 * mm)
        canvas.setFillColor(stone)
        canvas.setFont("Helvetica", 8)
        canvas.drawString(18 * mm, 11 * mm, "MOTIF  |  Every Idea Has a Signature")
        canvas.drawRightString(A4[0] - 18 * mm, 11 * mm, str(document.page))
        canvas.restoreState()

    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=28 * mm,
        bottomMargin=24 * mm,
        title=f"MOTIF {title}",
        author="MOTIF",
    )
    content_width = A4[0] - document.leftMargin - document.rightMargin
    styles = {
        "title": ParagraphStyle("template-title", fontName="Times-Bold", fontSize=31, leading=34, textColor=ink, alignment=TA_LEFT, spaceAfter=10),
        "eyebrow": ParagraphStyle("template-eyebrow", fontName="Helvetica-Bold", fontSize=8, leading=11, textColor=gold, spaceAfter=5),
        "body": ParagraphStyle("template-body", fontName="Helvetica", fontSize=9.5, leading=14, textColor=HexColor("#48443F"), spaceAfter=5),
        "section": ParagraphStyle("template-section", fontName="Helvetica-Bold", fontSize=10.5, leading=14, textColor=ink, spaceBefore=8, spaceAfter=4),
        "small": ParagraphStyle("template-small", fontName="Helvetica", fontSize=8.5, leading=12, textColor=stone, spaceAfter=4),
        "tagline": ParagraphStyle("template-tagline", fontName="Helvetica-Bold", fontSize=7.5, leading=10, textColor=gold, spaceAfter=4),
    }
    section_content_indent = 12 * mm + 8
    styles["section-body"] = ParagraphStyle(
        "template-section-body",
        parent=styles["body"],
        leftIndent=section_content_indent,
    )
    story = [
        Paragraph("A CONSIDERED CREATIVE PARTNERSHIP" if kind == "proposal" else "COMMERCIAL SUMMARY", styles["tagline"]),
        Paragraph(title.title(), styles["title"]),
        Table(
            [["", Paragraph(
                "MOTIF / " + (
                    proposal_number if kind == "proposal" else quotation_number
                ),
                styles["small"],
            )]],
            colWidths=[content_width - 30 * mm, 30 * mm],
            style=TableStyle([
                ("BACKGROUND", (0, 0), (0, 0), HexColor("#F3EFEA")),
                ("BACKGROUND", (1, 0), (1, 0), gold),
                ("TEXTCOLOR", (1, 0), (1, 0), HexColor("#FFFFFF")),
                ("ALIGN", (1, 0), (1, 0), "CENTER"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]),
        ),
        Spacer(1, 5 * mm),
    ]
    section_re = re.compile(r"^(?:\d+[.)]\s+)?[A-Z][A-Z\s/&_-]{2,}:?$")
    first_field = True
    in_section = False
    for raw in content.splitlines():
        line = raw.strip()
        if not line:
            story.append(Spacer(1, 2 * mm))
            continue
        upper = line.rstrip(":").strip()
        if upper in {"MOTIF", "CREATIVE & TECHNOLOGY STUDIO", "EVERY IDEA HAS A SIGNATURE", "PROJECT PROPOSAL", "QUOTATION"}:
            continue
        if section_re.match(line) or re.match(r"^\d+\.\s", line):
            section_number = re.match(r"^(\d+)[.)]\s*", line)
            number = section_number.group(1) if section_number else "•"
            label = re.sub(r"^\d+[.)]\s*", "", line).strip()
            section = Table(
                [[
                    Paragraph(f"<font color='#FAF8F5'><b>{escape(number)}</b></font>", styles["small"]),
                    Paragraph(f"<b>{escape(label)}</b>", styles["section"]),
                ]],
                colWidths=[12 * mm, content_width - 12 * mm],
                style=TableStyle([
                    ("BACKGROUND", (0, 0), (0, 0), gold),
                    ("BACKGROUND", (1, 0), (1, 0), HexColor("#F3EFEA")),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("ALIGN", (0, 0), (0, 0), "CENTER"),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                    ("LEFTPADDING", (1, 0), (1, 0), 8),
                    ("RIGHTPADDING", (1, 0), (1, 0), 8),
                ]),
            )
            story.append(Spacer(1, 3 * mm))
            story.append(section)
            in_section = True
        elif line.startswith(("•", "-", "—")):
            body_style = styles["section-body"] if in_section else styles["body"]
            story.append(Paragraph(f"<font color='#9E7B35'>•</font>&nbsp;&nbsp;{escape(line.lstrip('•-— ').strip())}", body_style))
        elif ":" in line and len(line) < 110:
            label, value = line.split(":", 1)
            if in_section:
                label_column = 1
                row_data = [[
                    "",
                    Paragraph(f"<b>{escape(label.strip())}</b>", styles["small"]),
                    Paragraph(escape(value.strip()), styles["body"]),
                ]]
                row_widths = [
                    section_content_indent,
                    38 * mm,
                    content_width - section_content_indent - 38 * mm,
                ]
            else:
                label_column = 0
                row_data = [[
                    Paragraph(f"<b>{escape(label.strip())}</b>", styles["small"]),
                    Paragraph(escape(value.strip()), styles["body"]),
                ]]
                row_widths = [38 * mm, content_width - 38 * mm]
            row = Table(row_data, colWidths=row_widths)
            row.setStyle(TableStyle([
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LINEBELOW", (label_column, 0), (-1, -1), 0.35, rule_color),
                ("LEFTPADDING", (label_column, 0), (label_column, 0), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
            ]))
            story.append(row)
            first_field = False
        else:
            body_style = styles["section-body"] if in_section else styles["body"]
            story.append(Paragraph(escape(line), body_style))
    document.build(story, onFirstPage=page, onLaterPages=page)
    return buffer.getvalue()


@router.post("/saved-documents", response_model=SavedDocumentOut, status_code=201)
async def save_document(body: SavedDocumentIn):
    await _migrate_legacy_saved_documents()
    document_number = await _next_saved_document_number(body.kind)
    content = (
        _apply_quotation_number(body.content, document_number)
        if body.kind == "quotation"
        else body.content
    )
    title = _saved_document_title(body.kind, content, document_number)
    pdf = _pdf_template(body.kind, content, document_number)
    doc = {
        "id": str(uuid4()),
        "kind": body.kind,
        "document_number": document_number,
        "numbering_version": _saved_document_numbering_version(body.kind),
        "title": title,
        "content": content,
        "content_version": SAVED_DOCUMENT_CONTENT_VERSION,
        "created_at": now_iso(),
        "page_count": len(PdfReader(io.BytesIO(pdf)).pages),
        "pdf": pdf,
    }
    await db.saved_documents.insert_one(doc)
    await log_activity("Saved document", title)
    return SavedDocumentOut(**{key: value for key, value in doc.items() if key != "pdf"})


@router.get(
    "/saved-documents/next-number/{kind}",
    response_model=SavedDocumentNumberOut,
)
async def get_next_saved_document_number(kind: TemplateKind):
    await _migrate_legacy_saved_documents()
    return {"document_number": await _preview_saved_document_number(kind)}


@router.get("/saved-documents", response_model=list[SavedDocumentOut])
async def list_saved_documents():
    await _migrate_legacy_saved_documents()
    return await db.saved_documents.find(
        {}, {"_id": 0, "content": 0, "pdf": 0}
    ).sort("created_at", -1).to_list(500)


@router.get("/saved-documents/{document_id}", response_model=SavedDocumentPreviewOut)
async def get_saved_document(document_id: str):
    await _migrate_legacy_saved_documents()
    doc = await db.saved_documents.find_one(
        {"id": document_id},
        {
            "_id": 0,
            "id": 1,
            "kind": 1,
            "document_number": 1,
            "title": 1,
            "created_at": 1,
            "page_count": 1,
            "content": 1,
            "content_version": 1,
        },
    )
    if not doc:
        raise HTTPException(404, "Saved document not found")
    content = doc.get("content")
    page_count = doc.get("page_count")
    if not isinstance(content, str) or not isinstance(page_count, int):
        stored_pdf = await db.saved_documents.find_one(
            {"id": document_id}, {"_id": 0, "pdf": 1}
        )
        pdf = stored_pdf.get("pdf") if stored_pdf else None
        if not isinstance(pdf, bytes):
            raise HTTPException(500, "Saved document PDF is unavailable")
        reader = PdfReader(io.BytesIO(pdf))
        if not isinstance(page_count, int):
            page_count = len(reader.pages)
        if not isinstance(content, str):
            content = "\n".join(page.extract_text() or "" for page in reader.pages).strip()
    if doc.get("content_version") != SAVED_DOCUMENT_CONTENT_VERSION:
        content = _normalize_legacy_pdf_text(content, doc["kind"])
    doc["page_count"] = max(1, page_count)
    doc["content"] = content or doc["title"]
    return doc


@router.get("/saved-documents/{document_id}/pdf")
async def download_saved_document(document_id: str, inline: bool = False):
    await _migrate_legacy_saved_documents()
    doc = await db.saved_documents.find_one(
        {"id": document_id}, {"_id": 0, "title": 1, "pdf": 1}
    )
    if not doc:
        raise HTTPException(404, "Saved document not found")
    pdf = doc.get("pdf")
    if not isinstance(pdf, bytes):
        raise HTTPException(500, "Saved document PDF is unavailable")
    filename = re.sub(r"[^A-Za-z0-9._-]+", "-", doc["title"]).strip("-.") or "saved-document"
    disposition = "inline" if inline else "attachment"
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'{disposition}; filename="{filename}.pdf"'},
    )


@router.delete("/saved-documents/{document_id}", response_model=SavedDocumentDeleteOut)
async def delete_saved_document(document_id: str):
    doc = await db.saved_documents.find_one(
        {"id": document_id}, {"_id": 0, "title": 1}
    )
    if not doc:
        raise HTTPException(404, "Saved document not found")
    result = await db.saved_documents.delete_one({"id": document_id})
    if result.deleted_count == 0:
        raise HTTPException(404, "Saved document not found")
    await log_activity("Deleted saved document", doc["title"])
    return {"ok": True}


@router.post("/{kind}/pdf")
async def generate_template_pdf(kind: TemplateKind, body: TemplateIn):
    await _migrate_legacy_saved_documents()
    document_number = await _preview_saved_document_number(kind)
    pdf = _pdf_template(kind, body.content, document_number)
    filename = "MOTIF-Project-Proposal.pdf" if kind == "proposal" else "MOTIF-Quotation.pdf"
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/{kind}/download")
async def download_template(kind: TemplateKind):
    template = await _get(kind)
    await _migrate_legacy_saved_documents()
    document_number = await _preview_saved_document_number(kind)
    pdf = _pdf_template(kind, template["content"], document_number)
    filename = "MOTIF-Project-Proposal.pdf" if kind == "proposal" else "MOTIF-Quotation.pdf"
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
