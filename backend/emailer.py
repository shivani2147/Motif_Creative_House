import logging
import os
from html import escape

import httpx
from fastapi import HTTPException

from email_guard import _assert_safe_email

logger = logging.getLogger(__name__)
# `or`, not a default= argument: the platform sets this to "" when it has no value.
EMAIL_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
EMAIL_FROM_NAME = "MOTIF"
EMAIL_REPLY_TO = None
BILLING_CODES = ("insufficient_credits", "integration_disabled", "daily_limit_reached")


async def send_email(*, to: list[str], subject: str, html: str, idempotency_key: str | None = None) -> str:
    """Send one email; `html` comes from a server-side template (G4). Returns the provider id."""
    _assert_safe_email(subject, html)
    key = os.environ.get("EMERGENT_EMAIL_KEY")
    if not key:
        raise HTTPException(503, "Email is not configured yet")
    payload = {"to": to, "subject": subject, "html": html, "from_name": EMAIL_FROM_NAME}
    if EMAIL_REPLY_TO:
        payload["contact_email"] = EMAIL_REPLY_TO
    if idempotency_key:
        payload["idempotency_key"] = idempotency_key
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(f"{EMAIL_BASE.rstrip('/')}/api/v1/email/send",
                                 headers={"X-Email-Key": key}, json=payload)
    if resp.status_code == 202:
        return resp.json().get("id", "")
    try:
        err = resp.json()
    except ValueError:
        err = {}
    if err.get("code") in BILLING_CODES:
        logger.warning("Email paused: %s: %s", err.get("code"), err.get("message", ""))
        raise HTTPException(503, "Email is temporarily unavailable")
    if resp.status_code == 422:
        logger.warning("Email rejected: %s", err.get("error") or resp.text[:200])
        raise HTTPException(422, "This email could not be sent")
    if resp.status_code == 429:
        raise HTTPException(429, "Too many emails, try again in a few minutes")
    logger.error("Email send failed: %s %s", resp.status_code, resp.text[:200])
    raise HTTPException(502, "Failed to send email")


def followup_reminder_html(contacts: list[dict], today: str, crm_url: str) -> str:
    """Daily owner reminder listing CRM contacts whose follow-up date is today or earlier."""
    rows = ""
    for c in contacts:
        overdue = c.get("next_follow_up", "") < today
        when = "Overdue since " + escape(c["next_follow_up"]) if overdue else "Today"
        value = f"₹{int(c.get('deal_value') or 0):,}" if c.get("deal_value") else ""
        sub = " · ".join(escape(x) for x in [c.get("company", ""), c.get("stage", ""), c.get("service", ""), value] if x)
        rows += (
            '<tr><td style="padding:12px 0;border-bottom:1px solid #E8E3DC">'
            f'<div style="font-family:Georgia,serif;font-size:16px;color:#1F1E1D">{escape(c.get("name", ""))}</div>'
            f'<div style="font-family:Arial,sans-serif;font-size:12px;color:#5C5854;margin-top:2px">{sub}</div></td>'
            f'<td align="right" style="padding:12px 0;border-bottom:1px solid #E8E3DC;font-family:Arial,sans-serif;font-size:12px;'
            f'color:{"#B91C1C" if overdue else "#9E7B35"};white-space:nowrap">{when}</td></tr>'
        )
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF8F5;padding:32px 0">'
        '<tr><td align="center"><table role="presentation" width="560" cellpadding="0" cellspacing="0" '
        'style="background:#FFFFFF;border:1px solid #E8E3DC;font-family:Georgia,serif">'
        '<tr><td style="padding:28px 32px 8px;font-size:26px;letter-spacing:6px;color:#1F1E1D">MOTIF</td></tr>'
        '<tr><td style="padding:0 32px 18px;font-family:Arial,sans-serif;font-size:11px;letter-spacing:2px;color:#9E7B35;text-transform:uppercase">'
        f'Follow-ups due · {escape(today)}</td></tr>'
        f'<tr><td style="padding:0 32px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">{rows}</table></td></tr>'
        f'<tr><td style="padding:22px 32px 28px;font-family:Arial,sans-serif"><a href="{escape(crm_url)}" '
        'style="display:inline-block;background:#1F1E1D;color:#FAF8F5;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:13px">'
        'Open your CRM</a></td></tr>'
        '<tr><td style="padding:16px 32px;border-top:1px solid #E8E3DC;font-family:Arial,sans-serif;font-size:11px;color:#8C8782">'
        'Your daily MOTIF CRM reminder. Turn it off anytime in Admin → Contact Details.</td></tr>'
        '</table></td></tr></table>'
    )


def enquiry_alert_html(enq: dict, admin_url: str) -> str:
    """Owner alert. Every value comes from the stored enquiry and is escaped."""
    rows = "".join(
        f'<tr><td style="padding:6px 0;color:#8C7A5B;font-size:11px;letter-spacing:2px;text-transform:uppercase;width:130px">{escape(label)}</td>'
        f'<td style="padding:6px 0;color:#1F1E1D;font-size:14px">{escape(enq.get(key) or "—")}</td></tr>'
        for label, key in [("Name", "full_name"), ("Company", "company"), ("Email", "email"), ("Phone", "phone"),
                           ("Service", "service"), ("Budget", "budget"), ("Timeline", "timeline")]
    )
    desc = escape(enq.get("description", "")).replace("\n", "<br>")
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF8F5;padding:32px 0">'
        '<tr><td align="center"><table role="presentation" width="560" cellpadding="0" cellspacing="0" '
        'style="background:#FFFFFF;border:1px solid #E8E3DC;font-family:Georgia,serif">'
        '<tr><td style="padding:28px 32px 8px;font-size:26px;letter-spacing:6px;color:#1F1E1D">MOTIF</td></tr>'
        '<tr><td style="padding:0 32px 20px;font-family:Arial,sans-serif;font-size:11px;letter-spacing:2px;color:#9E7B35;text-transform:uppercase">New enquiry received</td></tr>'
        f'<tr><td style="padding:0 32px;font-family:Arial,sans-serif"><table role="presentation" width="100%">{rows}</table></td></tr>'
        f'<tr><td style="padding:16px 32px;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#4A4744">'
        f'<div style="background:#F3EFEA;padding:14px 16px">{desc}</div></td></tr>'
        f'<tr><td style="padding:8px 32px 28px;font-family:Arial,sans-serif"><a href="{escape(admin_url)}" '
        'style="display:inline-block;background:#1F1E1D;color:#FAF8F5;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:13px">'
        'Open in your dashboard</a></td></tr>'
        '<tr><td style="padding:16px 32px;border-top:1px solid #E8E3DC;font-family:Arial,sans-serif;font-size:11px;color:#8C8782">'
        'Sent by MOTIF — Every Idea Has a Signature. This alert goes only to the studio owner.</td></tr>'
        '</table></td></tr></table>'
    )
