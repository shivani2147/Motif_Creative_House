from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from models.content import EnquiryIn
from models.services_pricing import ServicesPricingConfig
from routers import services_pricing
from services_defaults import DEFAULT_SERVICES_PRICING


def test_default_services_and_pricing_content():
    config = DEFAULT_SERVICES_PRICING
    assert config.heading == "Our Services & Investment"
    assert len(config.categories) == 6
    assert sum(len(category.packages) for category in config.categories) == 21
    assert config.categories[0].packages[0].min_price == 15000
    assert config.categories[0].packages[0].max_price == 25000
    maintenance = next(category for category in config.categories if category.id == "website-maintenance")
    assert "quoted separately" in maintenance.description
    products = next(category for category in config.categories if category.id == "digital-products-ai-tools")
    assert all(not package.purchase_url for package in products.packages)


def test_public_config_excludes_unpublished_categories_and_packages():
    raw = DEFAULT_SERVICES_PRICING.model_dump()
    raw["categories"][0]["order"] = 1
    raw["categories"][1]["order"] = 0
    raw["categories"][0]["packages"][0]["published"] = False
    raw["categories"][2]["published"] = False

    public = services_pricing._public_config(raw)

    assert public["categories"][0]["id"] == raw["categories"][1]["id"]
    assert all(category["id"] != raw["categories"][2]["id"] for category in public["categories"])
    first_category = next(category for category in public["categories"] if category["id"] == raw["categories"][0]["id"])
    assert all(package["id"] != raw["categories"][0]["packages"][0]["id"] for package in first_category["packages"])


def test_duplicate_ids_are_rejected():
    raw = DEFAULT_SERVICES_PRICING.model_dump()
    raw["categories"][1]["packages"][0]["id"] = raw["categories"][0]["id"]
    config = ServicesPricingConfig.model_validate(raw)

    with pytest.raises(HTTPException) as error:
        services_pricing._validate_ids(config)
    assert error.value.status_code == 400


def test_quote_enquiry_accepts_selected_service_package_and_budget():
    enquiry = EnquiryIn(
        full_name="Studio Visitor",
        email="visitor@example.com",
        service="AI Creative & Advertising",
        selected_package="Premium Brand Film",
        budget="₹35,000–₹75,000",
        description="A brand film for an upcoming launch.",
    )

    assert enquiry.selected_package == "Premium Brand Film"
    assert enquiry.budget == "₹35,000–₹75,000"


@pytest.mark.asyncio
async def test_public_page_is_unavailable_when_published_config_is_disabled(monkeypatch):
    disabled = DEFAULT_SERVICES_PRICING.model_dump()
    disabled["enabled"] = False

    class ServicesCollection:
        async def find_one(self, query, projection):
            return {"published": disabled, "draft": disabled}

    monkeypatch.setattr(services_pricing, "db", SimpleNamespace(services_pricing=ServicesCollection()))

    with pytest.raises(HTTPException) as error:
        await services_pricing.public_services_pricing()
    assert error.value.status_code == 404


@pytest.mark.asyncio
async def test_draft_changes_persist_separately_until_published(monkeypatch):
    class ServicesCollection:
        def __init__(self):
            self.document = None

        async def find_one(self, query, projection):
            return dict(self.document) if self.document else None

        async def update_one(self, query, update, upsert=False):
            if self.document is None:
                self.document = dict(update.get("$setOnInsert", {}))
            self.document.update(update.get("$set", {}))

    collection = ServicesCollection()
    async def ignore_activity(*args):
        return None

    monkeypatch.setattr(services_pricing, "db", SimpleNamespace(services_pricing=collection))
    monkeypatch.setattr(services_pricing, "after_admin_write", ignore_activity)

    draft = DEFAULT_SERVICES_PRICING.model_copy(deep=True)
    draft.categories[0].packages[0].min_price = 16000
    saved = await services_pricing.save_services_pricing_draft(draft)

    assert saved["draft"]["categories"][0]["packages"][0]["min_price"] == 16000
    assert saved["published"]["categories"][0]["packages"][0]["min_price"] == 15000

    published = await services_pricing.publish_services_pricing()
    assert published["published"]["categories"][0]["packages"][0]["min_price"] == 16000
