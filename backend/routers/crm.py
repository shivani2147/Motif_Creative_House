"""Simple CRM: clients & leads with a pipeline stage, deal value, follow-up date and notes (admin only)."""

import re
import uuid
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from lib.auth import now_iso, require_admin
from lib.dates import today_iso
from lib.db import db
from lib.usage import log_activity
from models.content import OkOut

router = APIRouter(prefix="/admin/crm", tags=["crm"], dependencies=[Depends(require_admin)])

Stage = Literal["Lead", "In Talks", "Proposal Sent", "Active Client", "Past Client"]
STAGES = ["Lead", "In Talks", "Proposal Sent", "Active Client", "Past Client"]
OPEN_STAGES = ["Lead", "In Talks", "Proposal Sent"]


class ClientIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    company: str = Field(default="", max_length=160)
    email: str = Field(default="", max_length=200)
    phone: str = Field(default="", max_length=40)
    service: str = Field(default="", max_length=100)
    source: str = Field(default="", max_length=60)
    stage: Stage = "Lead"
    deal_value: float = Field(default=0, ge=0, le=1_000_000_000)
    next_follow_up: str = Field(default="", pattern=r"^(\d{4}-\d{2}-\d{2})?$")
    notes: str = Field(default="", max_length=10000)


class Client(ClientIn):
    id: str
    enquiry_id: str = ""
    created_at: str
    updated_at: str = ""


class StageCount(BaseModel):
    stage: Stage
    count: int
    value: float


class CrmSummary(BaseModel):
    today: str
    stages: list[StageCount]
    open_pipeline_value: float
    follow_ups_due: int


@router.get("/clients", response_model=list[Client])
async def list_clients(q: str = "", stage: str = ""):
    query: dict = {}
    if stage in STAGES:
        query["stage"] = stage
    if q:
        rx = {"$regex": re.escape(q[:100]), "$options": "i"}
        query["$or"] = [{"name": rx}, {"company": rx}, {"email": rx}, {"notes": rx}, {"service": rx}]
    return await db.crm_clients.find(query, {"_id": 0}).sort("updated_at", -1).to_list(2000)


@router.post("/clients", response_model=Client)
async def create_client(body: ClientIn):
    doc = {**body.model_dump(), "id": str(uuid.uuid4()), "enquiry_id": "", "created_at": now_iso(), "updated_at": now_iso()}
    await db.crm_clients.insert_one(doc.copy())
    await log_activity("Added CRM contact", body.name)
    return doc


@router.put("/clients/{cid}", response_model=Client)
async def update_client(cid: str, body: ClientIn):
    old = await db.crm_clients.find_one({"id": cid}, {"_id": 0, "stage": 1})
    if not old:
        raise HTTPException(404, "Contact not found")
    doc = await db.crm_clients.find_one_and_update(
        {"id": cid}, {"$set": {**body.model_dump(), "updated_at": now_iso()}}, projection={"_id": 0}, return_document=True)
    if old["stage"] != body.stage:
        await log_activity(f"CRM: moved to {body.stage}", body.name)
    return doc


@router.delete("/clients/{cid}", response_model=OkOut)
async def delete_client(cid: str):
    doc = await db.crm_clients.find_one_and_delete({"id": cid})  # explicit admin action, single document
    if not doc:
        raise HTTPException(404, "Contact not found")
    await log_activity("Deleted CRM contact", doc["name"])
    return OkOut()


@router.post("/from-enquiry/{eid}", response_model=Client)
async def from_enquiry(eid: str):
    """Turn an enquiry into a CRM lead (idempotent: returns the existing contact if already added)."""
    existing = await db.crm_clients.find_one({"enquiry_id": eid}, {"_id": 0})
    if existing:
        return existing
    e = await db.enquiries.find_one({"id": eid}, {"_id": 0})
    if not e:
        raise HTTPException(404, "Enquiry not found")
    lines = [f"From website enquiry ({e['created_at'][:10]})"]
    lines += [f"{k}: {e[f]}" for k, f in [("Budget", "budget"), ("Timeline", "timeline")] if e.get(f)]
    note = "\n".join(lines) + "\n\n" + e.get("description", "")
    doc = {**ClientIn(name=e["full_name"], company=e.get("company", ""), email=e.get("email", ""), phone=e.get("phone", ""),
                      service=e.get("service", ""), source="Website enquiry", notes=note[:10000]).model_dump(),
           "id": str(uuid.uuid4()), "enquiry_id": eid, "created_at": now_iso(), "updated_at": now_iso()}
    await db.crm_clients.insert_one(doc.copy())
    await log_activity("Enquiry added to CRM", e["full_name"])
    return doc


@router.get("/summary", response_model=CrmSummary)
async def summary():
    today = today_iso()
    rows = {r["_id"]: r async for r in db.crm_clients.aggregate(
        [{"$group": {"_id": "$stage", "count": {"$sum": 1}, "value": {"$sum": "$deal_value"}}}])}
    stages = [StageCount(stage=s, count=rows.get(s, {}).get("count", 0), value=rows.get(s, {}).get("value", 0)) for s in STAGES]
    due = await db.crm_clients.count_documents({"next_follow_up": {"$ne": "", "$lte": today}, "stage": {"$ne": "Past Client"}})
    return CrmSummary(today=today, stages=stages, open_pipeline_value=sum(s.value for s in stages if s.stage in OPEN_STAGES),
                      follow_ups_due=due)
