"""Platform cron webhooks (.emergent/crons.yml) + the daily CRM follow-up reminder email."""

import asyncio
import hmac
import logging
import os

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from pymongo.errors import DuplicateKeyError

from emailer import followup_reminder_html, send_email
from lib.auth import now_iso, require_admin
from lib.dates import today_iso
from lib.db import db
from lib.usage import log_activity

logger = logging.getLogger(__name__)
router = APIRouter(tags=["cron"])
_TASKS: set[asyncio.Task] = set()


class ReminderResult(BaseModel):
    due: int
    sent: bool
    to: str = ""
    message: str


def site_base(request: Request | None) -> str:
    host = (request.headers.get("x-forwarded-host") or request.headers.get("host", "")) if request else ""
    if host and not host.startswith(("localhost", "127.")):
        return f"https://{host}"
    return (os.environ.get("APP_URL") or "").rstrip("/")


async def send_followup_reminder(base_url: str, key: str) -> ReminderResult:
    settings = await db.settings.find_one({"key": "site"}, {"_id": 0}) or {}
    contact = settings.get("contact", {})
    to = contact.get("alert_email", "")
    if not to or not contact.get("followup_reminders", True):
        return ReminderResult(due=0, sent=False, message="Reminders are switched off or no alert email is set")
    today = today_iso()
    due = await db.crm_clients.find(
        {"next_follow_up": {"$ne": "", "$lte": today}, "stage": {"$ne": "Past Client"}}, {"_id": 0}
    ).sort("next_follow_up", 1).to_list(200)
    if not due:
        return ReminderResult(due=0, sent=False, to=to, message="No follow-ups due today — no email sent")
    n = len(due)
    subject = f"{n} follow-up{'s' if n != 1 else ''} due today — MOTIF CRM"
    await send_email(to=[to], subject=subject, html=followup_reminder_html(due, today, f"{base_url}/admin/crm"),
                     idempotency_key=f"followups-{key}")
    await log_activity("Sent follow-up reminder", f"{n} contact{'s' if n != 1 else ''}")
    return ReminderResult(due=n, sent=True, to=to, message=f"Reminder sent for {n} contact{'s' if n != 1 else ''}")


async def _run_cron(run_id: str, base_url: str) -> None:
    try:
        r = await send_followup_reminder(base_url, f"{today_iso()}")
        await db.cron_runs.update_one({"run_id": run_id}, {"$set": {"status": "done", "result": r.model_dump(), "finished_at": now_iso()}})
    except Exception as exc:
        logger.warning("Follow-up cron %s failed: %s", run_id, exc)
        await db.cron_runs.update_one({"run_id": run_id}, {"$set": {"status": "failed", "error": str(exc)[:300]}})


@router.post("/cron/follow-ups", status_code=202)
async def cron_follow_ups(request: Request):
    # Cron endpoints must ack 2xx immediately; enqueue/background the actual work.
    secret = os.environ.get("WEBHOOK_CRON_SECRET", "")
    auth = request.headers.get("authorization", "")
    token = auth[7:] if auth.startswith("Bearer ") else ""
    if not secret or not token or not hmac.compare_digest(token, secret):
        raise HTTPException(401, "Unauthorized")
    try:
        envelope = await request.json()
    except Exception:
        envelope = None
    if envelope is not None and not isinstance(envelope, dict):
        raise HTTPException(400, "Invalid body")
    run_id = request.headers.get("x-webhook-id") or (envelope or {}).get("run_id") or ""
    if not run_id:
        raise HTTPException(400, "Missing run id")
    try:
        await db.cron_runs.insert_one({"run_id": run_id, "job": "crm-follow-ups", "status": "queued", "created_at": now_iso()})
    except DuplicateKeyError:
        return {"accepted": True, "duplicate": True}
    task = asyncio.create_task(_run_cron(run_id, site_base(request)))
    _TASKS.add(task)
    task.add_done_callback(_TASKS.discard)
    return {"accepted": True}


@router.post("/admin/crm/send-reminder", response_model=ReminderResult, dependencies=[Depends(require_admin)])
async def send_reminder_now(request: Request):
    """Owner-triggered: send today's follow-up reminder immediately (e.g. to check it)."""
    return await send_followup_reminder(site_base(request), f"manual-{now_iso()}")
