"""Admin-only proposal and quotation document management."""

import re
import uuid
from decimal import Decimal, ROUND_HALF_UP
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator
from pymongo.errors import DuplicateKeyError

from lib.auth import now_iso, require_admin
from lib.db import db
from lib.usage import log_activity

DocumentKind = Literal["proposal", "quotation"]
DocumentStatus = Literal["Draft", "Sent", "Accepted", "Rejected", "Expired"]

router = APIRouter(
    prefix="/admin/proposal-quotation-management",
    tags=["proposal-quotation-management"],
    dependencies=[Depends(require_admin)],
)


class DocumentSection(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), min_length=1, max_length=80)
    title: str = Field(default="", max_length=200)
    content: str = Field(default="", max_length=20000)


class DocumentItemIn(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), min_length=1, max_length=80)
    name: str = Field(default="", max_length=200)
    description: str = Field(default="", max_length=2000)
    quantity: float = Field(default=1, ge=0, le=1_000_000_000)
    price: float = Field(default=0, ge=0, le=1_000_000_000_000)


class DocumentItem(DocumentItemIn):
    total: float = 0


class DocumentSettings(BaseModel):
    business_name: str = Field(default="MOTIF", max_length=200)
    tagline: str = Field(default="Every Idea Has a Signature.", max_length=300)
    logo_url: str = Field(default="", max_length=2000)
    email: str = Field(default="", max_length=200)
    phone: str = Field(default="", max_length=60)
    default_terms: str = Field(
        default="This document covers only the scope, deliverables, revision limits, fees and timeline stated here. "
        "Out-of-scope requests or additional revisions require written approval and may affect fees or delivery dates. "
        "Third-party costs, including hosting, domains, paid subscriptions and external production, are excluded unless listed. "
        "Ownership and usage rights will be confirmed in writing. Final handover follows the agreed payment terms.",
        max_length=20000,
    )
    default_payment_terms: str = Field(
        default="A 50% advance payment is due before work begins. The remaining 50% is payable before final delivery or handover. "
        "Monthly retainers are billed in advance.",
        max_length=10000,
    )
    default_gst_percent: float = Field(default=0, ge=0, le=100)
    default_sections: dict[DocumentKind, list[DocumentSection]] = Field(
        default_factory=lambda: {
            "proposal": [
                DocumentSection(
                    title="Introduction",
                    content="Thank you for considering MOTIF. We combine creative direction, AI-powered storytelling and thoughtful technology to build experiences that move your brand forward.",
                ),
                DocumentSection(
                    title="Project Overview",
                    content="This proposal reflects our understanding of your goals, audience and opportunity, and outlines a tailored approach across creative content, digital experiences or custom technology.",
                ),
                DocumentSection(
                    title="Scope of Work",
                    content="The project will follow the agreed scope and may include discovery, strategy, concept development, design, AI-assisted production, web development, integrations or implementation, as specified here.",
                ),
                DocumentSection(
                    title="Deliverables",
                    content="Deliverables, formats, revision rounds and handover requirements will be confirmed in the approved scope. They may include campaign assets, AI-generated films, responsive web pages, application features or supporting documentation, as applicable.",
                ),
                DocumentSection(
                    title="Timeline",
                    content="We will confirm milestones and delivery dates after approval and receipt of required materials. Timing depends on the agreed scope, feedback and approval cycles; any changes will be shared before they affect delivery.",
                ),
                DocumentSection(
                    title="Payment Terms",
                    content="A 50% advance payment is due before work begins. The remaining 50% is payable before final delivery or handover. Monthly retainers are billed in advance.",
                ),
                DocumentSection(
                    title="Terms & Conditions",
                    content="This document covers only the scope, deliverables, revision limits, fees and timeline stated here. Out-of-scope requests or additional revisions require written approval and may affect fees or delivery dates. Third-party costs, including hosting, domains, paid subscriptions and external production, are excluded unless listed. Ownership and usage rights will be confirmed in writing. Final handover follows the agreed payment terms.",
                ),
                DocumentSection(
                    title="Closing Note",
                    content="We would be delighted to bring this project to life with you. If this approach feels right, approve the proposal and we will confirm kickoff and next steps.",
                ),
            ],
            "quotation": [
                DocumentSection(
                    title="Introduction",
                    content="Thank you for considering MOTIF. This quotation sets out the services, deliverables and investment for your creative or technology project.",
                ),
                DocumentSection(
                    title="Project Overview",
                    content="Based on the brief shared, we recommend an approach suited to your goals. The line items below summarize the proposed services and investment for approval.",
                ),
                DocumentSection(
                    title="Scope of Work",
                    content="This quotation covers only the services and tasks described in its line items. Additional features, production, revisions or support require written approval and may be quoted separately.",
                ),
                DocumentSection(
                    title="Deliverables",
                    content="Deliverables, formats and revision limits are as specified in the selected service package or agreed scope. Final files, access and supporting documentation are handed over according to the agreed payment terms.",
                ),
                DocumentSection(
                    title="Timeline",
                    content="Work starts after quotation approval, advance payment and receipt of required materials. We will confirm milestones based on the agreed scope; timely feedback and approvals help keep delivery on schedule.",
                ),
                DocumentSection(
                    title="Payment Terms",
                    content="A 50% advance payment is due before work begins. The remaining 50% is payable before final delivery or handover. Monthly retainers are billed in advance.",
                ),
                DocumentSection(
                    title="Terms & Conditions",
                    content="This document covers only the scope, deliverables, revision limits, fees and timeline stated here. Out-of-scope requests or additional revisions require written approval and may affect fees or delivery dates. Third-party costs, including hosting, domains, paid subscriptions and external production, are excluded unless listed. Ownership and usage rights will be confirmed in writing. Final handover follows the agreed payment terms.",
                ),
                DocumentSection(
                    title="Closing Note",
                    content="To proceed, approve this quotation and confirm your preferred start date. We will then share the kickoff requirements and confirm the delivery schedule.",
                ),
            ],
        }
    )

    @model_validator(mode="after")
    def include_document_kinds(self) -> "DocumentSettings":
        self.default_sections.setdefault("proposal", [])
        self.default_sections.setdefault("quotation", [])
        return self


class DocumentSettingsOut(DocumentSettings):
    updated_at: str = ""


class DocumentIn(BaseModel):
    kind: DocumentKind
    client_name: str = Field(default="", max_length=200)
    company_name: str = Field(default="", max_length=200)
    email: str = Field(default="", max_length=200)
    phone: str = Field(default="", max_length=60)
    document_date: str = Field(default="", pattern=r"^(\d{4}-\d{2}-\d{2})?$")
    project_name: str = Field(default="", max_length=300)
    valid_until: str = Field(default="", pattern=r"^(\d{4}-\d{2}-\d{2})?$")
    sections: list[DocumentSection] = Field(default_factory=list, max_length=100)
    items: list[DocumentItemIn] = Field(default_factory=list, max_length=500)
    discount: float = Field(default=0, ge=0, le=1_000_000_000_000)
    tax_percent: float | None = Field(default=None, ge=0, le=100)
    status: DocumentStatus = "Draft"


class DocumentOut(BaseModel):
    id: str
    kind: DocumentKind
    document_number: int
    client_name: str
    company_name: str
    email: str
    phone: str
    document_date: str
    project_name: str
    valid_until: str
    sections: list[DocumentSection]
    items: list[DocumentItem]
    subtotal: float
    discount: float
    tax_percent: float
    tax_amount: float
    total_amount: float
    status: DocumentStatus
    created_at: str
    updated_at: str
    title: str


class NextNumberOut(BaseModel):
    document_number: int


class DeleteOut(BaseModel):
    ok: bool


NUMBER_START: dict[DocumentKind, int] = {"proposal": 1, "quotation": 501}
MAX_NUMBER_RETRIES = 25
_CENT = Decimal("0.01")


def _money(value: float | Decimal) -> float:
    return float(Decimal(str(value)).quantize(_CENT, rounding=ROUND_HALF_UP))


def _document_title(kind: DocumentKind, document_number: int, client: str, company: str) -> str:
    name = " ".join((client or company).split())[:120]
    kind_title = "Proposal" if kind == "proposal" else "Quotation"
    number = f"{document_number:02d}" if kind == "proposal" else str(document_number)
    return " ".join(part for part in (number, name, kind_title) if part)


async def _settings() -> dict:
    stored = await db.proposal_quotation_settings.find_one({"key": "main"}, {"_id": 0})
    if not stored:
        return DocumentSettings().model_dump()
    stored.pop("key", None)
    stored.pop("updated_at", None)
    return DocumentSettings.model_validate(stored).model_dump()


async def _occupied_numbers(kind: DocumentKind) -> set[int]:
    documents = await db.proposal_quotation_documents.find(
        {"kind": kind}, {"_id": 0, "document_number": 1}
    ).to_list(None)
    return {
        int(document["document_number"])
        for document in documents
        if isinstance(document.get("document_number"), int)
    }


def _lowest_available_number(kind: DocumentKind, occupied: set[int]) -> int:
    number = NUMBER_START[kind]
    while number in occupied:
        number += 1
    return number


async def _preview_next_number(kind: DocumentKind) -> int:
    return _lowest_available_number(kind, await _occupied_numbers(kind))


def _build_document(
    body: DocumentIn,
    document_id: str,
    document_number: int,
    settings: dict,
    created_at: str,
) -> dict:
    data = body.model_dump()
    if "sections" not in body.model_fields_set:
        data["sections"] = [
            {**section, "id": str(uuid.uuid4())}
            for section in settings["default_sections"].get(body.kind, [])
        ]
    if body.tax_percent is None:
        data["tax_percent"] = settings["default_gst_percent"]
    if not data["document_date"]:
        from datetime import datetime, timezone

        data["document_date"] = datetime.now(timezone.utc).date().isoformat()

    item_rows = []
    subtotal_decimal = Decimal("0")
    for item in data["items"]:
        line_total = Decimal(str(item["quantity"])) * Decimal(str(item["price"]))
        item["total"] = _money(line_total)
        subtotal_decimal += line_total
        item_rows.append(item)

    subtotal = _money(subtotal_decimal)
    discount = _money(data["discount"])
    if Decimal(str(discount)) > Decimal(str(subtotal)):
        raise HTTPException(422, "Discount cannot exceed the subtotal")
    tax_base = Decimal(str(subtotal)) - Decimal(str(discount))
    tax_amount = _money(tax_base * Decimal(str(data["tax_percent"])) / Decimal("100"))
    total_amount = _money(tax_base + Decimal(str(tax_amount)))
    client_name = data["client_name"].strip()
    company_name = data["company_name"].strip()
    return {
        **data,
        "id": document_id,
        "kind": body.kind,
        "document_number": document_number,
        "items": item_rows,
        "subtotal": subtotal,
        "discount": discount,
        "tax_percent": data["tax_percent"],
        "tax_amount": tax_amount,
        "total_amount": total_amount,
        "created_at": created_at,
        "updated_at": now_iso(),
        "title": _document_title(body.kind, document_number, client_name, company_name),
    }


@router.get("/settings", response_model=DocumentSettingsOut)
async def get_settings():
    stored = await db.proposal_quotation_settings.find_one(
        {"key": "main"}, {"_id": 0}
    )
    if not stored:
        return DocumentSettingsOut(**DocumentSettings().model_dump())
    return DocumentSettingsOut(**{
        **DocumentSettings.model_validate(
            {key: value for key, value in stored.items() if key not in {"key", "updated_at"}}
        ).model_dump(),
        "updated_at": stored.get("updated_at", ""),
    })


@router.put("/settings", response_model=DocumentSettingsOut)
async def put_settings(body: DocumentSettings):
    updated_at = now_iso()
    await db.proposal_quotation_settings.update_one(
        {"key": "main"},
        {"$set": {**body.model_dump(), "updated_at": updated_at},
         "$setOnInsert": {"key": "main"}},
        upsert=True,
    )
    await log_activity("Updated proposal and quotation settings", body.business_name)
    return await get_settings()


@router.get("/documents/next-number/{kind}", response_model=NextNumberOut)
async def get_next_number(kind: DocumentKind):
    return {"document_number": await _preview_next_number(kind)}


@router.get("/documents", response_model=list[DocumentOut])
async def list_documents(kind: DocumentKind | None = None, q: str = ""):
    query: dict = {}
    if kind:
        query["kind"] = kind
    if q.strip():
        pattern = {"$regex": re.escape(q.strip()[:100]), "$options": "i"}
        query["$or"] = [
            {"client_name": pattern},
            {"company_name": pattern},
            {"email": pattern},
            {"project_name": pattern},
            {"title": pattern},
        ]
    return await db.proposal_quotation_documents.find(
        query, {"_id": 0}
    ).sort("created_at", -1).to_list(1000)


@router.post("/documents", response_model=DocumentOut, status_code=201)
async def create_document(body: DocumentIn):
    settings = await _settings()
    document_id = str(uuid.uuid4())
    created_at = now_iso()
    documents = db.proposal_quotation_documents
    for _ in range(MAX_NUMBER_RETRIES):
        number = _lowest_available_number(body.kind, await _occupied_numbers(body.kind))
        document = _build_document(body, document_id, number, settings, created_at)
        try:
            await documents.insert_one(document.copy())
            await log_activity("Created proposal or quotation", document["title"])
            return document
        except DuplicateKeyError:
            # Another writer may have claimed this lowest free number after our read.
            continue
    raise HTTPException(409, "Could not allocate a document number; please retry")


@router.get("/documents/{document_id}", response_model=DocumentOut)
async def get_document(document_id: str):
    document = await db.proposal_quotation_documents.find_one(
        {"id": document_id}, {"_id": 0}
    )
    if not document:
        raise HTTPException(404, "Document not found")
    return document


@router.put("/documents/{document_id}", response_model=DocumentOut)
async def update_document(document_id: str, body: DocumentIn):
    documents = db.proposal_quotation_documents
    existing = await documents.find_one({"id": document_id}, {"_id": 0})
    if not existing:
        raise HTTPException(404, "Document not found")
    stored_kind: DocumentKind = existing["kind"]
    if body.kind != stored_kind:
        body = body.model_copy(update={"kind": stored_kind})
    document = _build_document(
        body,
        document_id,
        existing["document_number"],
        await _settings(),
        existing["created_at"],
    )
    result = await documents.update_one(
        {"id": document_id},
        {"$set": {key: value for key, value in document.items() if key not in {"id", "created_at"}}},
    )
    if not result.matched_count:
        raise HTTPException(404, "Document not found")
    await log_activity("Updated proposal or quotation", document["title"])
    return document


@router.delete("/documents/{document_id}", response_model=DeleteOut)
async def delete_document(document_id: str):
    result = await db.proposal_quotation_documents.delete_one({"id": document_id})
    if not result.deleted_count:
        raise HTTPException(404, "Document not found")
    await log_activity("Deleted proposal or quotation", document_id)
    return {"ok": True}