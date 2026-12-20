import asyncio
import logging
import os
import re
import time
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request

from emailer import enquiry_alert_html, send_email
from lib.auth import now_iso, require_admin

logger = logging.getLogger(__name__)
from lib.db import db
from lib.usage import log_activity
from models.content import (
    Activity, DashboardStats, Enquiry, EnquiryAck, EnquiryIn, EnquiryUpdate, OkOut,
)
from routers.content import load_settings

public_router = APIRouter(prefix="/public", tags=["enquiries"])
admin_router = APIRouter(prefix="/admin", tags=["admin-enquiries"], dependencies=[Depends(require_admin)])

_RATE: dict[str, list[float]] = {}


@public_router.post("/enquiries", response_model=EnquiryAck)
async def submit_enquiry(body: EnquiryIn, request: Request):
    settings = await load_settings()
    contact = settings.get("contact", {})
    if not contact.get("form_enabled", True):
        raise HTTPException(403, "The enquiry form is currently closed. Please email us instead.")
    message = contact.get("success_message") or "Thank you — your enquiry has been received."
    if body.website:  # honeypot tripped: pretend success, store nothing
        return EnquiryAck(ok=True, message=message)
    ip = request.headers.get("x-forwarded-for", request.client.host if request.client else "?").split(",")[0].strip()
    now = time.time()
    recent = [t for t in _RATE.get(ip, []) if now - t < 600]
    if len(recent) >= 5:
        raise HTTPException(429, "Too many enquiries from this connection. Please try again later.")
    _RATE[ip] = recent + [now]
    doc = {**body.model_dump(exclude={"website"}), "id": str(uuid.uuid4()), "status": "New", "notes": "",
           "email": str(body.email), "created_at": now_iso(), "updated_at": now_iso()}
    await db.enquiries.insert_one(doc.copy())
    await log_activity("New enquiry received", body.full_name)
    if contact.get("alerts_enabled", True) and contact.get("alert_email"):
        task = asyncio.create_task(_send_alert(doc, contact["alert_email"], _admin_url(request, doc["id"])))
        _TASKS.add(task)
        task.add_done_callback(_TASKS.discard)
    return EnquiryAck(ok=True, message=message)


_TASKS: set[asyncio.Task] = set()


def _admin_url(request: Request, eid: str) -> str:
    host = request.headers.get("x-forwarded-host") or request.headers.get("host", "")
    base = f"https://{host}" if host and not host.startswith(("localhost", "127.")) else (os.environ.get("APP_URL") or "").rstrip("/")
    return f"{base}/admin/enquiries?id={eid}"


async def _send_alert(enq: dict, to: str, admin_url: str) -> None:
    """Owner-only alert; recipient comes from server-side settings, never the request (G4)."""
    try:
        subject = f"New enquiry: {enq['full_name']}" + (f" — {enq['service']}" if enq.get("service") else "")
        await send_email(to=[to], subject=subject[:200], html=enquiry_alert_html(enq, admin_url), idempotency_key=f"enquiry-{enq['id']}")
        await db.enquiries.update_one({"id": enq["id"]}, {"$set": {"alert_sent": True}})
    except Exception as exc:  # never fail the visitor's submission because of email
        logger.warning("Enquiry alert failed for %s: %s", enq["id"], exc)
        await db.enquiries.update_one({"id": enq["id"]}, {"$set": {"alert_sent": False}})


@admin_router.get("/enquiries", response_model=list[Enquiry])
async def list_enquiries(q: str = "", status: str = ""):
    query: dict = {}
    if status:
        query["status"] = status
    if q:
        rx = {"$regex": re.escape(q[:100]), "$options": "i"}
        query["$or"] = [{"full_name": rx}, {"company": rx}, {"email": rx}, {"description": rx}, {"service": rx}]
    return await db.enquiries.find(query, {"_id": 0}).sort("created_at", -1).to_list(2000)


@admin_router.patch("/enquiries/{eid}", response_model=Enquiry)
async def update_enquiry(eid: str, body: EnquiryUpdate):
    changes = {k: v for k, v in body.model_dump().items() if v is not None}
    changes["updated_at"] = now_iso()
    doc = await db.enquiries.find_one_and_update({"id": eid}, {"$set": changes}, projection={"_id": 0}, return_document=True)
    if not doc:
        raise HTTPException(404, "Enquiry not found")
    if body.status:
        await log_activity(f"Enquiry marked {body.status}", doc["full_name"])
    return doc


@admin_router.delete("/enquiries/{eid}", response_model=OkOut)
async def delete_enquiry(eid: str):
    doc = await db.enquiries.find_one_and_delete({"id": eid})  # explicit admin action, single document
    if not doc:
        raise HTTPException(404, "Enquiry not found")
    await log_activity("Deleted enquiry", doc["full_name"])
    return OkOut()


@admin_router.get("/dashboard", response_model=DashboardStats)
async def dashboard():
    live = {"is_deleted": False}
    film_videos = await db.films.count_documents({"video_url": {"$ne": ""}})
    project_videos = await db.projects.count_documents({"video_url": {"$ne": ""}})
    return DashboardStats(
        total_projects=await db.projects.count_documents({}),
        published_projects=await db.projects.count_documents({"published": True}),
        total_videos=max(await db.media.count_documents({**live, "kind": "video"}), film_videos + project_videos),
        total_images=await db.media.count_documents({**live, "kind": {"$in": ["image", "icon"]}}),
        total_case_studies=await db.case_studies.count_documents({}),
        new_enquiries=await db.enquiries.count_documents({"status": "New"}),
        total_enquiries=await db.enquiries.count_documents({}),
        recent_activity=[Activity(**a) for a in await db.activity.find({}, {"_id": 0}).sort("created_at", -1).to_list(12)],
        recent_enquiries=await db.enquiries.find({}, {"_id": 0}).sort("created_at", -1).to_list(5),
    )
