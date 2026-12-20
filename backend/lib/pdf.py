"""Branded MOTIF case-study PDF (reportlab, built-in fonts so no font files are needed)."""

import io
import re
from datetime import datetime, timezone

import httpx
from reportlab.lib.colors import HexColor
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.platypus import Image, KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from starlette.concurrency import run_in_threadpool
from xml.sax.saxutils import escape

from lib.db import db
from storage import get_object

IVORY, INK, GOLD, STONE, LINE, CHAMPAGNE = (HexColor(c) for c in ("#FAF8F5", "#1F1E1D", "#9E7B35", "#5C5854", "#E8E3DC", "#F3EFEA"))
MEDIA_RE = re.compile(r"^/api/media/([0-9a-f-]{36})")

S = {
    "eyebrow": ParagraphStyle("eyebrow", fontName="Helvetica", fontSize=8, textColor=GOLD, leading=12, spaceAfter=6),
    "title": ParagraphStyle("title", fontName="Times-Roman", fontSize=30, leading=34, textColor=INK, spaceAfter=10),
    "meta": ParagraphStyle("meta", fontName="Helvetica", fontSize=9, textColor=STONE, leading=13),
    "h2": ParagraphStyle("h2", fontName="Times-Roman", fontSize=16, leading=20, textColor=INK, spaceAfter=6),
    "num": ParagraphStyle("num", fontName="Helvetica", fontSize=8, textColor=GOLD, leading=10),
    "body": ParagraphStyle("body", fontName="Helvetica", fontSize=10, leading=15.5, textColor=HexColor("#4A4744"), alignment=TA_LEFT, spaceAfter=6),
}


async def _image_bytes(url: str) -> bytes | None:
    if not url:
        return None
    try:
        m = MEDIA_RE.match(url)
        if m:
            doc = await db.media.find_one({"id": m.group(1), "is_deleted": False}, {"_id": 0})
            if not doc or doc["kind"] == "video":
                return None
            from routers.media import _cache_path  # local import avoids a cycle
            path = _cache_path(doc)
            if path.exists():
                return path.read_bytes()
            data, _ = await run_in_threadpool(get_object, doc["storage_path"])
            return data
        if url.startswith("https://"):
            async with httpx.AsyncClient(timeout=20, follow_redirects=True) as c:
                r = await c.get(url)
                if r.status_code == 200 and r.headers.get("content-type", "").startswith("image/"):
                    return r.content
    except Exception:
        return None
    return None


def _paras(text: str) -> list:
    return [Paragraph(escape(p).replace("\n", "<br/>"), S["body"]) for p in re.split(r"\n{2,}", text.strip()) if p.strip()]


def _fit(data: bytes, max_w: float, max_h: float) -> Image | None:
    try:
        reader = ImageReader(io.BytesIO(data))
        w, h = reader.getSize()
        scale = min(max_w / w, max_h / h)
        return Image(io.BytesIO(data), width=w * scale, height=h * scale)
    except Exception:
        return None


async def build_case_study_pdf(cs: dict, settings: dict) -> bytes:
    buf = io.BytesIO()
    contact = settings.get("contact", {})
    site = settings.get("site_name") or "MOTIF"
    tagline = settings.get("tagline") or "Every Idea Has a Signature."

    def page(canvas, doc):
        canvas.saveState()
        canvas.setFillColor(IVORY)
        canvas.rect(0, 0, A4[0], A4[1], stroke=0, fill=1)
        canvas.setFillColor(INK)
        canvas.setFont("Times-Roman", 15)
        canvas.drawString(20 * mm, A4[1] - 16 * mm, " ".join(site.upper()))
        canvas.setFillColor(GOLD)
        canvas.setFont("Times-Italic", 9)
        canvas.drawRightString(A4[0] - 20 * mm, A4[1] - 16 * mm, tagline)
        canvas.setStrokeColor(GOLD)
        canvas.setLineWidth(0.6)
        canvas.line(20 * mm, A4[1] - 19.5 * mm, 36 * mm, A4[1] - 19.5 * mm)
        canvas.setStrokeColor(LINE)
        canvas.line(20 * mm, 16 * mm, A4[0] - 20 * mm, 16 * mm)
        canvas.setFillColor(STONE)
        canvas.setFont("Helvetica", 7.5)
        foot = " · ".join(x for x in [f"{site} — AI Creative & Technology Studio", contact.get("email", ""), "instagram.com/adcraft.ai.creative"] if x)
        canvas.drawString(20 * mm, 11 * mm, foot)
        canvas.drawRightString(A4[0] - 20 * mm, 11 * mm, f"{doc.page}")
        canvas.restoreState()

    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm, topMargin=28 * mm, bottomMargin=24 * mm,
                            title=f"{cs.get('title', '')} — {site} Case Study", author=site)
    width = A4[0] - 40 * mm
    story: list = []
    story.append(Paragraph(escape(" · ".join(x for x in ["CASE STUDY", (cs.get("category") or "").upper()] if x)), S["eyebrow"]))
    story.append(Paragraph(escape(cs.get("title", "")), S["title"]))
    meta = " &nbsp;&nbsp;|&nbsp;&nbsp; ".join(f"<font color='#9E7B35'>{k}</font>&nbsp; {escape(v)}" for k, v in
                                               [("CLIENT", cs.get("client", "")), ("DATE", datetime.now(timezone.utc).strftime("%B %Y"))] if v)
    story.append(Paragraph(meta, S["meta"]))
    story.append(Spacer(1, 8 * mm))
    cover = await _image_bytes(cs.get("cover_url", ""))
    img = _fit(cover, width, 95 * mm) if cover else None
    if img:
        story += [img, Spacer(1, 8 * mm)]

    blocks = [("Project Overview", "overview"), ("Client Background", "background"), ("The Challenge", "challenge"),
              ("Our Approach", "approach"), ("Creative / Technical Solution", "solution")]
    n = 0
    for label, key in blocks:
        if not (cs.get(key) or "").strip():
            continue
        n += 1
        story.append(KeepTogether([Paragraph(f"{n:02d}", S["num"]), Paragraph(escape(label), S["h2"]), *_paras(cs[key]), Spacer(1, 5 * mm)]))
    if cs.get("deliverables"):
        n += 1
        rows = [[Paragraph(f"<font color='#9E7B35'>—</font>&nbsp; {escape(d)}", S["body"])] for d in cs["deliverables"]]
        t = Table(rows, colWidths=[width])
        t.setStyle(TableStyle([("LINEBELOW", (0, 0), (-1, -1), 0.4, LINE), ("TOPPADDING", (0, 0), (-1, -1), 4)]))
        story.append(KeepTogether([Paragraph(f"{n:02d}", S["num"]), Paragraph("Final Deliverables", S["h2"]), t, Spacer(1, 6 * mm)]))
    if (cs.get("results") or "").strip():
        n += 1
        box = Table([[[Paragraph(f"{n:02d}", S["num"]), Paragraph("Results / Outcomes", S["h2"]), *_paras(cs["results"])]]], colWidths=[width])
        box.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), CHAMPAGNE), ("LEFTPADDING", (0, 0), (-1, -1), 12),
                                 ("RIGHTPADDING", (0, 0), (-1, -1), 12), ("TOPPADDING", (0, 0), (-1, -1), 10), ("BOTTOMPADDING", (0, 0), (-1, -1), 10)]))
        story += [box, Spacer(1, 6 * mm)]

    images = [g for g in cs.get("gallery", []) if g.get("kind") == "image"][:6]
    if images:
        story.append(Paragraph("Selected Visuals", S["h2"]))
        for g in images:
            data = await _image_bytes(g.get("url", ""))
            gi = _fit(data, width, 90 * mm) if data else None
            if gi:
                parts = [gi]
                if g.get("caption"):
                    parts.append(Paragraph(escape(g["caption"]), S["meta"]))
                story.append(KeepTogether([*parts, Spacer(1, 5 * mm)]))

    story.append(Spacer(1, 6 * mm))
    contact_line = " · ".join(x for x in [contact.get("email", ""), contact.get("whatsapp", "") and f"WhatsApp {contact['whatsapp']}"] if x)
    story.append(Paragraph(f"Let's create something meaningful. <font color='#9E7B35'>{escape(contact_line)}</font>", S["body"]))
    doc.build(story, onFirstPage=page, onLaterPages=page)
    return buf.getvalue()
