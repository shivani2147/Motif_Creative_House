"""Where is each media file referenced, and which media may the public fetch.

Content references uploaded media by URL string `/api/media/<id>`. A media file is public only
when a published item / visible section / site setting references it; drafts stay private.
"""

import json
import re
import uuid
from collections import defaultdict

from lib.auth import now_iso
from lib.db import db

MEDIA_RE = re.compile(r"/api/media/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})")

CONTENT_COLLECTIONS = [
    ("projects", "Portfolio"),
    ("films", "AI Films"),
    ("solutions", "Digital Solutions"),
    ("case_studies", "Case Studies"),
]

PUBLIC_MEDIA: set[str] = set()


def _ids(obj) -> set[str]:
    return set(MEDIA_RE.findall(json.dumps(obj, default=str)))


async def scan_usage() -> dict[str, list[dict]]:
    usage: dict[str, list[dict]] = defaultdict(list)
    for coll, where in CONTENT_COLLECTIONS:
        async for doc in db[coll].find({}, {"_id": 0}):
            for mid in _ids(doc):
                usage[mid].append({"where": where, "label": doc.get("title", ""), "published": bool(doc.get("published"))})
    async for page in db.pages.find({}, {"_id": 0}):
        for sec in page.get("sections", []):
            for mid in _ids(sec):
                usage[mid].append({
                    "where": f"Page: {page['key']}",
                    "label": sec.get("label") or sec.get("heading") or sec.get("type"),
                    "published": bool(sec.get("visible")),
                })
    settings = await db.settings.find_one({"key": "site"}, {"_id": 0})
    if settings:
        for mid in _ids(settings):
            usage[mid].append({"where": "Website Settings", "label": "Branding / SEO", "published": True})
    services = await db.services_pricing.find_one({"key": "main"}, {"_id": 0})
    if services:
        for version in ("draft", "published"):
            config = services.get(version) or {}
            for mid in _ids(config.get("hero_image_url", "")):
                usage[mid].append({
                    "where": "Services & Pricing",
                    "label": "Page hero",
                    "published": version == "published" and bool(config.get("enabled")),
                })
            for category in config.get("categories", []):
                is_public = (
                    version == "published"
                    and bool(config.get("enabled"))
                    and bool(category.get("published"))
                )
                for mid in _ids(category):
                    usage[mid].append({
                        "where": "Services & Pricing",
                        "label": category.get("name", ""),
                        "published": is_public,
                    })
    return usage


async def refresh_public_media() -> None:
    usage = await scan_usage()
    PUBLIC_MEDIA.clear()
    PUBLIC_MEDIA.update(mid for mid, uses in usage.items() if any(u["published"] for u in uses))


async def log_activity(action: str, target: str) -> None:
    await db.activity.insert_one({"id": str(uuid.uuid4()), "action": action, "target": target[:200], "created_at": now_iso()})


async def after_admin_write(action: str, target: str) -> None:
    await log_activity(action, target)
    await refresh_public_media()
