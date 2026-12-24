"""Published Services & Pricing content and authenticated draft management."""

from fastapi import APIRouter, Depends, HTTPException

from lib.auth import now_iso, require_admin
from lib.db import db
from lib.usage import after_admin_write
from models.services_pricing import ServicesPricingConfig, ServicesPricingState
from services_defaults import DEFAULT_SERVICES_PRICING

router = APIRouter(tags=["services-pricing"])

DEFAULT_CONFIG = DEFAULT_SERVICES_PRICING.model_dump()


def _validate_ids(config: ServicesPricingConfig) -> None:
    category_ids = [category.id for category in config.categories]
    package_ids = [
        package.id
        for category in config.categories
        for package in category.packages
    ]
    all_ids = category_ids + package_ids
    if len(all_ids) != len(set(all_ids)):
        raise HTTPException(400, "Category and package IDs must be unique")


def _public_config(raw: dict) -> dict:
    config = ServicesPricingConfig.model_validate(raw).model_dump()
    config["categories"] = [
        category
        for category in config["categories"]
        if category["published"]
    ]
    for category in config["categories"]:
        category["packages"] = [
            package
            for package in category["packages"]
            if package["published"]
        ]
    config["categories"].sort(key=lambda category: category["order"])
    for category in config["categories"]:
        category["packages"].sort(key=lambda package: package["order"])
    return config


async def _state() -> dict:
    doc = await db.services_pricing.find_one({"key": "main"}, {"_id": 0})
    if doc:
        return {
            "draft": doc.get("draft", DEFAULT_CONFIG),
            "published": doc.get("published", DEFAULT_CONFIG),
            "updated_at": doc.get("updated_at", ""),
        }
    return {"draft": DEFAULT_CONFIG, "published": DEFAULT_CONFIG, "updated_at": ""}


@router.get("/public/services-pricing", response_model=ServicesPricingConfig)
async def public_services_pricing():
    state = await _state()
    published = ServicesPricingConfig.model_validate(state["published"])
    if not published.enabled:
        raise HTTPException(404, "Services & Pricing is not available")
    return _public_config(state["published"])


@router.get(
    "/admin/services-pricing",
    response_model=ServicesPricingState,
    dependencies=[Depends(require_admin)],
)
async def admin_services_pricing():
    return await _state()


@router.put(
    "/admin/services-pricing/draft",
    response_model=ServicesPricingState,
    dependencies=[Depends(require_admin)],
)
async def save_services_pricing_draft(body: ServicesPricingConfig):
    _validate_ids(body)
    draft = body.model_dump()
    updated_at = now_iso()
    await db.services_pricing.update_one(
        {"key": "main"},
        {
            "$set": {"draft": draft, "updated_at": updated_at},
            "$setOnInsert": {"key": "main", "published": DEFAULT_CONFIG},
        },
        upsert=True,
    )
    await after_admin_write("Saved Services & Pricing draft", "Services & Pricing")
    return await _state()


@router.post(
    "/admin/services-pricing/publish",
    response_model=ServicesPricingState,
    dependencies=[Depends(require_admin)],
)
async def publish_services_pricing():
    state = await _state()
    draft = ServicesPricingConfig.model_validate(state["draft"])
    _validate_ids(draft)
    published = draft.model_dump()
    updated_at = now_iso()
    await db.services_pricing.update_one(
        {"key": "main"},
        {
            "$set": {"draft": published, "published": published, "updated_at": updated_at},
            "$setOnInsert": {"key": "main"},
        },
        upsert=True,
    )
    await after_admin_write("Published Services & Pricing", "Services & Pricing")
    return await _state()


async def seed_services_pricing() -> None:
    await db.services_pricing.update_one(
        {"key": "main"},
        {
            "$setOnInsert": {
                "key": "main",
                "draft": DEFAULT_CONFIG,
                "published": DEFAULT_CONFIG,
                "updated_at": now_iso(),
            }
        },
        upsert=True,
    )
