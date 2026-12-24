"""Pydantic models for every resource. Mirrored by hand in frontend/src/lib/types.ts."""

import uuid
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field

AspectRatio = Literal["16:9", "9:16", "1:1"]
EnquiryStatus = Literal["New", "Contacted", "In Discussion", "Won", "Lost"]
HEX = r"^#[0-9A-Fa-f]{6}$"


class Stored(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    order: int = 0
    created_at: str = ""
    updated_at: str = ""


class GalleryItem(BaseModel):
    url: str = Field(max_length=2000)
    kind: Literal["image", "video"] = "image"
    caption: str = Field(default="", max_length=300)


# ---------- Portfolio projects ----------
class ProjectIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    slug: str = Field(default="", max_length=200)
    client: str = Field(default="", max_length=200)
    category: str = Field(default="AI Films", max_length=100)
    description: str = Field(default="", max_length=2000)
    details: str = Field(default="", max_length=10000)
    cover_url: str = Field(default="", max_length=2000)
    video_url: str = Field(default="", max_length=2000)
    aspect_ratio: AspectRatio = "16:9"
    gallery: list[GalleryItem] = []
    external_link: str = Field(default="", max_length=2000)
    published: bool = False
    featured: bool = False


class Project(ProjectIn, Stored):
    pass


# ---------- AI films ----------
class FilmIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=2000)
    category: str = Field(default="", max_length=100)
    video_url: str = Field(default="", max_length=2000)
    thumbnail_url: str = Field(default="", max_length=2000)
    aspect_ratio: AspectRatio = "16:9"
    published: bool = False


class Film(FilmIn, Stored):
    pass


class FilmCategoryIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)


class FilmCategory(FilmCategoryIn, Stored):
    pass


# ---------- Digital solutions showcase ----------
class SolutionIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    kind: str = Field(default="Website", max_length=100)
    description: str = Field(default="", max_length=2000)
    image_url: str = Field(default="", max_length=2000)
    video_url: str = Field(default="", max_length=2000)
    gallery: list[GalleryItem] = []
    link: str = Field(default="", max_length=2000)
    published: bool = False


class Solution(SolutionIn, Stored):
    pass


# ---------- Case studies ----------
class CaseStudyIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    slug: str = Field(default="", max_length=200)
    client: str = Field(default="", max_length=200)
    category: str = Field(default="", max_length=100)
    cover_url: str = Field(default="", max_length=2000)
    video_url: str = Field(default="", max_length=2000)
    overview: str = Field(default="", max_length=5000)
    background: str = Field(default="", max_length=5000)
    challenge: str = Field(default="", max_length=5000)
    approach: str = Field(default="", max_length=5000)
    solution: str = Field(default="", max_length=5000)
    deliverables: list[str] = []
    results: str = Field(default="", max_length=5000)
    gallery: list[GalleryItem] = []
    published: bool = False


class CaseStudy(CaseStudyIn, Stored):
    pass


# ---------- Pages & sections ----------
class SectionItem(BaseModel):
    title: str = Field(default="", max_length=300)
    text: str = Field(default="", max_length=3000)
    image_url: str = Field(default="", max_length=2000)
    link: str = Field(default="", max_length=2000)


class Section(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    type: str = Field(max_length=50)
    label: str = Field(default="", max_length=120)
    visible: bool = True
    system: bool = False
    eyebrow: str = Field(default="", max_length=200)
    heading: str = Field(default="", max_length=300)
    subheading: str = Field(default="", max_length=500)
    body: str = Field(default="", max_length=8000)
    image_url: str = Field(default="", max_length=2000)
    video_url: str = Field(default="", max_length=2000)
    cta_label: str = Field(default="", max_length=100)
    cta_link: str = Field(default="", max_length=2000)
    cta2_label: str = Field(default="", max_length=100)
    cta2_link: str = Field(default="", max_length=2000)
    items: list[SectionItem] = []


class Page(BaseModel):
    key: str
    sections: list[Section]
    updated_at: str = ""


class PageUpdate(BaseModel):
    sections: list[Section]


# ---------- Settings ----------
class ContactSettings(BaseModel):
    email: str = ""
    whatsapp: str = ""
    phone: str = ""
    instagram_url: str = ""
    linkedin_url: str = ""
    booking_url: str = ""
    location: str = ""
    form_enabled: bool = True
    success_message: str = ""
    alert_email: str = Field(default="", max_length=200)
    alerts_enabled: bool = True
    followup_reminders: bool = True
    services: list[str] = []
    budgets: list[str] = []
    timelines: list[str] = []


class NavVisibility(BaseModel):
    home: bool = True
    work: bool = True
    ai_films: bool = True
    digital_solutions: bool = True
    case_studies: bool = True
    services_pricing: bool = True
    about: bool = True
    contact: bool = True


class NavLabels(BaseModel):
    home: str = "Home"
    work: str = "Work"
    ai_films: str = "AI Films"
    digital_solutions: str = "Digital Solutions"
    case_studies: str = "Case Studies"
    services_pricing: str = "Services & Pricing"
    about: str = "About"
    contact: str = "Contact"
    visibility: NavVisibility = NavVisibility()


class Settings(BaseModel):
    site_name: str = Field(default="MOTIF", max_length=60)
    tagline: str = Field(default="", max_length=200)
    logo_url: str = ""
    favicon_url: str = ""
    accent_color: str = Field(default="#9E7B35", pattern=HEX)
    background_color: str = Field(default="#FAF8F5", pattern=HEX)
    text_color: str = Field(default="#1F1E1D", pattern=HEX)
    heading_font: Literal["Playfair Display", "Lora"] = "Playfair Display"
    body_font: Literal["DM Sans", "Manrope", "Instrument Sans"] = "DM Sans"
    seo_title: str = Field(default="", max_length=120)
    meta_description: str = Field(default="", max_length=320)
    og_image_url: str = ""
    footer_text: str = Field(default="", max_length=600)
    nav: NavLabels = NavLabels()
    portfolio_categories: list[str] = []
    privacy_policy: str = Field(default="", max_length=30000)
    terms: str = Field(default="", max_length=30000)
    contact: ContactSettings = ContactSettings()
    updated_at: str = ""


# ---------- Enquiries ----------
class EnquiryIn(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    company: str = Field(default="", max_length=160)
    email: EmailStr
    phone: str = Field(default="", max_length=40)
    service: str = Field(default="", max_length=160)
    selected_package: str = Field(default="", max_length=160)
    budget: str = Field(default="", max_length=500)
    description: str = Field(min_length=5, max_length=5000)
    timeline: str = Field(default="", max_length=100)
    website: str = Field(default="", max_length=200)  # honeypot: humans leave it blank


class Enquiry(BaseModel):
    id: str
    full_name: str
    company: str = ""
    email: str
    phone: str = ""
    service: str = ""
    selected_package: str = ""
    budget: str = ""
    description: str
    timeline: str = ""
    status: EnquiryStatus = "New"
    notes: str = ""
    created_at: str
    updated_at: str = ""


class EnquiryUpdate(BaseModel):
    status: Optional[EnquiryStatus] = None
    notes: Optional[str] = Field(default=None, max_length=10000)


class EnquiryAck(BaseModel):
    ok: bool
    message: str


# ---------- Media ----------
class MediaUsage(BaseModel):
    where: str
    label: str
    published: bool


class Media(BaseModel):
    id: str
    url: str
    filename: str
    kind: Literal["image", "video", "icon"]
    content_type: str
    size: int
    alt: str = ""
    width: int = 0
    height: int = 0
    version: int = 1
    created_at: str
    updated_at: str = ""
    usage: list[MediaUsage] = []


class MediaUpdate(BaseModel):
    alt: str = Field(default="", max_length=300)
    filename: str = Field(min_length=1, max_length=200)


# ---------- Auth & dashboard ----------
class LoginIn(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=200)


class AdminMe(BaseModel):
    username: str
    must_change_password: bool


class AuthSession(BaseModel):
    authenticated: bool
    username: str = ""
    must_change_password: bool = False


class PasswordChangeIn(BaseModel):
    current_password: str = Field(min_length=1, max_length=200)
    new_password: str = Field(min_length=10, max_length=200)


class OkOut(BaseModel):
    ok: bool = True


class ReorderIn(BaseModel):
    ids: list[str]


class Activity(BaseModel):
    id: str
    action: str
    target: str
    created_at: str


class DashboardStats(BaseModel):
    total_projects: int
    published_projects: int
    total_videos: int
    total_images: int
    total_case_studies: int
    new_enquiries: int
    total_enquiries: int
    recent_activity: list[Activity]
    recent_enquiries: list[Enquiry]
