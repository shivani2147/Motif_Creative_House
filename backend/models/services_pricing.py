"""Models for the editable Services & Pricing catalogue."""

import uuid
from typing import Literal

from pydantic import BaseModel, Field, model_validator


PricingType = Literal["one_time", "monthly", "yearly", "custom"]
PriceDisplay = Literal["fixed", "range", "starting_at", "contact"]
QuoteTarget = Literal["contact", "form"]


class ServicePackage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), min_length=1, max_length=80)
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=800)
    min_price: int | None = Field(default=None, ge=0)
    max_price: int | None = Field(default=None, ge=0)
    currency: str = Field(default="INR", min_length=3, max_length=6)
    pricing_type: PricingType = "one_time"
    price_display: PriceDisplay = "range"
    price_suffix: str = Field(default="", max_length=20)
    custom_note: str = Field(default="", max_length=500)
    deliverables: list[str] = Field(default_factory=list, max_length=100)
    badge: str = Field(default="", max_length=60)
    featured: bool = False
    published: bool = True
    order: int = Field(default=0, ge=0)
    quote_enabled: bool = True
    quote_button_text: str = Field(default="Get a Quote", max_length=60)
    purchase_url: str = Field(default="", max_length=2000)

    @model_validator(mode="after")
    def valid_price_range(self):
        if self.min_price is not None and self.max_price is not None and self.max_price < self.min_price:
            raise ValueError("Maximum price must be greater than or equal to minimum price")
        return self


class ServiceCategory(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), min_length=1, max_length=80)
    name: str = Field(min_length=1, max_length=140)
    description: str = Field(default="", max_length=1000)
    image_url: str = Field(default="", max_length=2000)
    icon: str = Field(default="", max_length=80)
    order: int = Field(default=0, ge=0)
    published: bool = True
    packages: list[ServicePackage] = Field(default_factory=list, max_length=100)


class ServicesPricingConfig(BaseModel):
    enabled: bool = True
    show_in_navigation: bool = True
    heading: str = Field(default="Our Services & Investment", min_length=1, max_length=200)
    intro: str = Field(default="", max_length=2000)
    hero_image_url: str = Field(default="", max_length=2000)
    show_prices: bool = True
    quote_target: QuoteTarget = "form"
    footer_cta_heading: str = Field(default="", max_length=200)
    footer_cta_text: str = Field(default="", max_length=1000)
    footer_cta_button: str = Field(default="Start a Project", max_length=80)
    disclaimer: str = Field(default="", max_length=2000)
    terms: list[str] = Field(default_factory=list, max_length=50)
    categories: list[ServiceCategory] = Field(default_factory=list, max_length=50)


class ServicesPricingState(BaseModel):
    draft: ServicesPricingConfig
    published: ServicesPricingConfig
    updated_at: str = ""
