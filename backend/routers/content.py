"""Content: generic CRUD for portfolio collections, page sections, site settings, plus the public read API."""

import re
import uuid
from typing import Type

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel

import defaults
from lib.auth import now_iso, require_admin
from lib.db import db
from lib.pdf import build_case_study_pdf
from lib.usage import after_admin_write
from models.content import (
    CaseStudy, CaseStudyIn, Film, FilmCategory, FilmCategoryIn, FilmIn, OkOut, Page, PageUpdate,
    Project, ProjectIn, ReorderIn, Settings, Solution, SolutionIn,
)

admin_router = APIRouter(prefix="/admin", tags=["admin-content"], dependencies=[Depends(require_admin)])
public_router = APIRouter(prefix="/public", tags=["public"])

# name -> (input model, stored model, has slug, label for activity log)
COLLECTIONS: dict[str, tuple[Type[BaseModel], Type[BaseModel], bool, str]] = {
    "projects": (ProjectIn, Project, True, "project"),
    "films": (FilmIn, Film, False, "AI film"),
    "film_categories": (FilmCategoryIn, FilmCategory, False, "film category"),
    "solutions": (SolutionIn, Solution, False, "digital solution"),
    "case_studies": (CaseStudyIn, CaseStudy, True, "case study"),
}


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:80] or "item"


async def unique_slug(coll: str, base: str, exclude_id: str | None = None) -> str:
    slug, n = slugify(base), 2
    candidate = slug
    while await db[coll].find_one({"slug": candidate, **({"id": {"$ne": exclude_id}} if exclude_id else {})}):
        candidate, n = f"{slug}-{n}", n + 1
    return candidate


def _register(name: str, In: Type[BaseModel], Out: Type[BaseModel], has_slug: bool, label: str) -> None:
    title_of = lambda d: d.get("title") or d.get("name") or ""  # noqa: E731

    @admin_router.get(f"/{name}", response_model=list[Out], name=f"admin_list_{name}")
    async def admin_list():
        return await db[name].find({}, {"_id": 0}).sort("order", 1).to_list(1000)

    @admin_router.post(f"/{name}", response_model=Out, name=f"admin_create_{name}")
    async def create(body: In):  # type: ignore[valid-type]
        data = body.model_dump()
        last = await db[name].find_one({}, sort=[("order", -1)])
        doc = {**data, "id": str(uuid.uuid4()), "order": (last["order"] + 1) if last else 0,
               "created_at": now_iso(), "updated_at": now_iso()}
        if has_slug:
            doc["slug"] = await unique_slug(name, data.get("slug") or data["title"])
        await db[name].insert_one(doc.copy())
        await after_admin_write(f"Created {label}", title_of(doc))
        return doc

    @admin_router.put(f"/{name}/{{item_id}}", response_model=Out, name=f"admin_update_{name}")
    async def update(item_id: str, body: In):  # type: ignore[valid-type]
        data = body.model_dump()
        if has_slug:
            data["slug"] = await unique_slug(name, data.get("slug") or data["title"], exclude_id=item_id)
        data["updated_at"] = now_iso()
        doc = await db[name].find_one_and_update({"id": item_id}, {"$set": data}, projection={"_id": 0}, return_document=True)
        if not doc:
            raise HTTPException(404, f"{label.capitalize()} not found")
        await after_admin_write(f"Updated {label}", title_of(doc))
        return doc

    @admin_router.delete(f"/{name}/{{item_id}}", response_model=OkOut, name=f"admin_delete_{name}")
    async def delete(item_id: str):
        doc = await db[name].find_one_and_delete({"id": item_id})  # explicit admin action, single document
        if not doc:
            raise HTTPException(404, f"{label.capitalize()} not found")
        await after_admin_write(f"Deleted {label}", title_of(doc))
        return OkOut()

    @admin_router.post(f"/{name}/reorder", response_model=OkOut, name=f"admin_reorder_{name}")
    async def reorder(body: ReorderIn):
        for i, item_id in enumerate(body.ids):
            await db[name].update_one({"id": item_id}, {"$set": {"order": i}})
        await after_admin_write(f"Reordered {label}s", f"{len(body.ids)} items")
        return OkOut()

    public_filter = {} if name == "film_categories" else {"published": True}

    @public_router.get(f"/{name}", response_model=list[Out], name=f"public_list_{name}")
    async def public_list():
        return await db[name].find(public_filter, {"_id": 0}).sort("order", 1).to_list(1000)

    if has_slug:
        @public_router.get(f"/{name}/{{key}}", response_model=Out, name=f"public_get_{name}")
        async def public_get(key: str):
            doc = await db[name].find_one({**public_filter, "$or": [{"slug": key}, {"id": key}]}, {"_id": 0})
            if not doc:
                raise HTTPException(404, "Not found")
            return doc


for _name, (_In, _Out, _slug, _label) in COLLECTIONS.items():
    _register(_name, _In, _Out, _slug, _label)


# ---------- Pages ----------
async def load_page(key: str) -> dict:
    if key not in defaults.DEFAULT_PAGES:
        raise HTTPException(404, "Page not found")
    doc = await db.pages.find_one({"key": key}, {"_id": 0})
    return doc or {"key": key, "sections": defaults.DEFAULT_PAGES[key], "updated_at": ""}


@public_router.get("/pages/{key}", response_model=Page)
async def public_page(key: str):
    page = await load_page(key)
    page["sections"] = [s for s in page["sections"] if s.get("visible")]
    return page


@admin_router.get("/pages/{key}", response_model=Page)
async def admin_page(key: str):
    return await load_page(key)


@admin_router.put("/pages/{key}", response_model=Page)
async def save_page(key: str, body: PageUpdate):
    await load_page(key)
    system_ids = {s["id"] for s in defaults.DEFAULT_PAGES[key] if s["system"]}
    sections = [s.model_dump() for s in body.sections]
    ids = [s["id"] for s in sections]
    if len(ids) != len(set(ids)):
        raise HTTPException(400, "Duplicate section ids")
    missing = system_ids - set(ids)
    if missing:
        raise HTTPException(400, "Essential system sections cannot be deleted — hide them instead.")
    for s in sections:
        s["system"] = s["id"] in system_ids  # the server, not the client, decides what is essential
    doc = {"key": key, "sections": sections, "updated_at": now_iso()}
    await db.pages.update_one({"key": key}, {"$set": doc}, upsert=True)
    await after_admin_write("Updated page sections", key)
    return doc


@admin_router.post("/pages/{key}/restore", response_model=Page)
async def restore_page(key: str):
    await load_page(key)
    doc = {"key": key, "sections": defaults.DEFAULT_PAGES[key], "updated_at": now_iso()}
    await db.pages.update_one({"key": key}, {"$set": doc}, upsert=True)
    await after_admin_write("Restored default layout", key)
    return doc


# ---------- Settings ----------
async def load_settings() -> dict:
    doc = await db.settings.find_one({"key": "site"}, {"_id": 0})
    return doc or defaults.DEFAULT_SETTINGS


@public_router.get("/settings", response_model=Settings)
async def public_settings():
    s = await load_settings()
    published_services = await db.services_pricing.find_one({"key": "main"}, {"published.enabled": 1})
    published_config = (published_services or {}).get("published") or {}
    services_enabled = published_config.get("enabled", True) and published_config.get("show_in_navigation", True)
    nav = s.get("nav", {})
    visibility = {**nav.get("visibility", {}), "services_pricing": services_enabled and nav.get("visibility", {}).get("services_pricing", True)}
    # Owner-only alert config is private: strip it from the public payload.
    return {
        **s,
        "nav": {**nav, "visibility": visibility},
        "contact": {**s.get("contact", {}), "alert_email": "", "alerts_enabled": False, "followup_reminders": False},
    }


@admin_router.get("/settings", response_model=Settings)
async def admin_settings():
    return await load_settings()


@admin_router.put("/settings", response_model=Settings)
async def save_settings(body: Settings):
    doc = {**body.model_dump(), "key": "site", "updated_at": now_iso()}
    await db.settings.update_one({"key": "site"}, {"$set": doc}, upsert=True)
    await after_admin_write("Updated website settings", "Settings")
    return doc


# ---------- Backup ----------
@admin_router.get("/backup")
async def backup():
    """Full JSON export of website content (media files themselves live in persistent object storage)."""
    out = {"exported_at": now_iso()}
    for coll in ["projects", "films", "film_categories", "solutions", "case_studies", "pages", "settings", "enquiries", "media", "services_pricing"]:
        out[coll] = await db[coll].find({}, {"_id": 0}).to_list(10000)
    return out


async def migrate() -> None:
    """One-time additive updates for sites seeded before a feature existed (never overwrites owner edits)."""
    if not await db.meta.find_one({"key": "m_brands_alerts"}):
        page = await db.pages.find_one({"key": "home"})
        if page and not any(s.get("type") == "brands" for s in page.get("sections", [])):
            await db.pages.update_one({"key": "home"}, {"$push": {"sections": {"$each": [defaults.BRANDS_SECTION], "$position": 1}}})
        await db.settings.update_one(
            {"key": "site", "contact.alert_email": {"$exists": False}},
            {"$set": {"contact.alert_email": defaults.DEFAULT_SETTINGS["contact"]["alert_email"], "contact.alerts_enabled": True}},
        )
        await db.meta.insert_one({"key": "m_brands_alerts", "at": now_iso()})


@admin_router.get("/case_studies/{item_id}/pdf")
async def case_study_pdf(item_id: str):
    cs = await db.case_studies.find_one({"id": item_id}, {"_id": 0})
    if not cs:
        raise HTTPException(404, "Case study not found")
    pdf = await build_case_study_pdf(cs, await load_settings())
    name = (cs.get("slug") or slugify(cs.get("title", "case-study")))[:80]
    return Response(content=pdf, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="MOTIF-{name}.pdf"', "Cache-Control": "no-store"})


async def seed_defaults() -> None:
    """First boot only: default settings, pages and clearly-labelled sample placeholders."""
    if await db.meta.find_one({"key": "seeded"}):
        return
    if not await db.settings.find_one({"key": "site"}):
        await db.settings.insert_one({**Settings(**defaults.DEFAULT_SETTINGS).model_dump(), "key": "site", "updated_at": now_iso()})
    for key, sections in defaults.DEFAULT_PAGES.items():
        await db.pages.update_one({"key": key}, {"$setOnInsert": {"key": key, "sections": sections, "updated_at": now_iso()}}, upsert=True)
    samples = {
        "projects": defaults.SAMPLE_PROJECTS, "films": defaults.SAMPLE_FILMS, "solutions": defaults.SAMPLE_SOLUTIONS,
        "case_studies": defaults.SAMPLE_CASE_STUDIES, "film_categories": [{"name": n} for n in defaults.SAMPLE_FILM_CATEGORIES],
    }
    for coll, rows in samples.items():
        if await db[coll].count_documents({}):
            continue
        In, Out, has_slug, _ = COLLECTIONS[coll]
        for i, row in enumerate(rows):
            doc = Out(**In(**row).model_dump(), order=i, created_at=now_iso(), updated_at=now_iso()).model_dump()
            if has_slug:
                doc["slug"] = await unique_slug(coll, doc["title"])
            await db[coll].insert_one(doc)
    await db.meta.insert_one({"key": "seeded", "at": now_iso()})
