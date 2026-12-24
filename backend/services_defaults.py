"""Initial editable Services & Pricing content, stored in the database on first boot."""

from models.services_pricing import ServicesPricingConfig


def _package(
    id: str,
    name: str,
    description: str,
    deliverables: list[str],
    minimum: int | None,
    maximum: int | None = None,
    *,
    pricing_type: str = "one_time",
    price_display: str = "range",
    suffix: str = "",
    badge: str = "",
    featured: bool = False,
    purchase_url: str = "",
) -> dict:
    return {
        "id": id,
        "name": name,
        "description": description,
        "min_price": minimum,
        "max_price": maximum if maximum is not None else minimum,
        "currency": "INR",
        "pricing_type": pricing_type,
        "price_display": price_display,
        "price_suffix": suffix,
        "custom_note": "",
        "deliverables": deliverables,
        "badge": badge,
        "featured": featured,
        "published": True,
        "order": 0,
        "quote_enabled": True,
        "quote_button_text": "Get a Quote",
        "purchase_url": purchase_url,
    }


def _category(id: str, name: str, description: str, packages: list[dict]) -> dict:
    for order, package in enumerate(packages):
        package["order"] = order
    return {
        "id": id,
        "name": name,
        "description": description,
        "image_url": "",
        "icon": "",
        "order": 0,
        "published": True,
        "packages": packages,
    }


DEFAULT_SERVICES_PRICING = ServicesPricingConfig(
    heading="Our Services & Investment",
    intro=(
        "Creative thinking meets intelligent technology. Explore our services and investment options "
        "designed to help businesses build stronger brands, create impactful experiences and grow through technology."
    ),
    footer_cta_heading="Have a project in mind?",
    footer_cta_text="Tell us what you want to create. We’ll shape a customised proposal around your goals.",
    footer_cta_button="Start a Project",
    disclaimer=(
        "All prices are indicative starting quotation bands, not fixed market rates. Final pricing depends on "
        "project complexity, production requirements, revisions, integrations, support and delivery timelines. "
        "Contact MOTIF for a customised proposal."
    ),
    terms=[
        "A 50% advance payment is required before project commencement.",
        "The remaining 50% is payable before final delivery or handover, as agreed.",
        "Deliverables and revision limits will be defined in the project agreement.",
        "Additional revisions and out-of-scope requests will be charged separately.",
        "Hosting, domain, paid plugins, third-party subscriptions and external production expenses are excluded unless explicitly included in the quotation.",
        "Project timelines depend on scope, client feedback and approval cycles.",
        "Commercial usage rights and intellectual property ownership will be defined in writing.",
        "Monthly retainers are billed in advance.",
        "Website maintenance and ongoing support are separate from initial development unless included in the package.",
        "Custom quotations will be provided for projects requiring specialised features, integrations or extensive production.",
    ],
    categories=[
        _category(
            "ai-creative",
            "AI Creative & Advertising",
            "Cinematic AI-powered content, creative campaigns and visual storytelling for brands.",
            [
                _package("social-starter", "Social Starter", "A focused promotional video for your next campaign.", [
                    "1 AI-powered promotional video (up to 30 seconds).", "Concept and script development.",
                    "AI visuals and video generation.", "Background music and sound design.",
                    "Professional editing.", "2 revision rounds.", "1 final video format.",
                ], 15000, 25000),
                _package("premium-brand-film", "Premium Brand Film", "A cinematic brand story crafted to make a lasting impression.", [
                    "1 cinematic AI brand film (30–60 seconds).", "Creative direction and concept development.",
                    "Storyboard and visual planning.", "AI-generated cinematic scenes.",
                    "Product or brand-focused storytelling.", "Professional editing and sound design.",
                    "2 revision rounds.", "Up to 2 delivery formats.",
                ], 35000, 75000, badge="Most Popular", featured=True),
                _package("cinematic-campaign", "Cinematic Campaign", "A coordinated campaign built around a central cinematic idea.", [
                    "Campaign concept and creative strategy.", "Main cinematic campaign film.",
                    "Multiple supporting video creatives.", "AI character or storytelling elements, where required.",
                    "Campaign visual direction.", "Social media adaptations.",
                    "Professional sound design and editing.", "Campaign delivery coordination.",
                    "Revision limits defined by project scope.",
                ], 100000, 300000, suffix="+"),
            ],
        ),
        _category(
            "website-development",
            "Website Development",
            "Professional websites and digital experiences that strengthen your brand and help convert visitors into customers.",
            [
                _package("landing-page", "Landing Page", "A polished, focused web presence designed to generate enquiries.", [
                    "One-page responsive website.", "Premium UI design.", "About, services and contact sections.",
                    "Enquiry or lead capture form.", "WhatsApp integration.", "Basic SEO setup.",
                    "Mobile and desktop optimisation.",
                ], 15000, 25000),
                _package("business-website", "Business Website", "A considered multi-page website for your business.", [
                    "Up to 5 standard pages.", "Custom UI/UX design.",
                    "Home, About, Services, Work and Contact.", "Enquiry form and WhatsApp integration.",
                    "Basic SEO and social sharing setup.", "Responsive design.",
                    "Basic CMS or admin content management, where specified.",
                ], 35000, 75000, badge="Most Popular", featured=True),
                _package("advanced-website", "Advanced Website", "A bespoke digital experience with custom functionality.", [
                    "Custom multi-page website.", "Advanced UI/UX and interactions.",
                    "CMS or custom admin dashboard.", "Dynamic content management.",
                    "Advanced forms and enquiry workflows.", "Third-party integrations.",
                    "Advanced SEO structure.", "Performance optimisation.",
                    "Custom functionality based on requirements.",
                ], 75000, 150000, suffix="+"),
            ],
        ),
        _category(
            "custom-web-applications",
            "Custom Web Applications",
            "Custom-built digital systems that simplify business operations, manage workflows and improve efficiency.",
            [
                _package("basic-internal-tool", "Basic Internal Tool", "A focused internal dashboard built around one defined workflow.", [
                    "Custom internal dashboard.", "Admin login and authentication.", "Data entry and management.",
                    "Basic reporting.", "Search and filtering.", "One defined business workflow.",
                ], 50000, 100000),
                _package("custom-business-application", "Custom Business Application", "A connected business system designed around your team and processes.", [
                    "Custom business dashboard.", "User roles and permissions.",
                    "Customer or employee management.", "Data management and reporting.",
                    "Multiple business workflows.", "Relevant third-party integrations.",
                    "Automated notifications where required.",
                ], 100000, 250000, badge="Recommended", featured=True),
                _package("advanced-application", "Advanced Application", "A scalable multi-user platform with advanced automation and integrations.", [
                    "Advanced multi-user platform.", "Custom CRM or management system.",
                    "Multiple dashboards and user roles.", "Advanced automation.",
                    "API and third-party integrations.", "AI-powered features where applicable.",
                    "Advanced analytics and reporting.", "Scalable application architecture.",
                ], 250000, 500000, suffix="+"),
            ],
        ),
        _category(
            "monthly-creative-retainers",
            "Monthly Creative Retainers",
            "Consistent creative production and ongoing campaign support for brands that need fresh content every month.",
            [
                _package("retainer-starter", "Starter", "A steady monthly rhythm of short-form creative.", [
                    "6 short-form videos.", "Up to 30 seconds each.", "AI-powered creative production.",
                    "Basic editing and sound design.", "1 revision round per video.",
                ], 15000, pricing_type="monthly", price_display="fixed"),
                _package("retainer-growth", "Growth", "More room for regular content and a featured campaign concept.", [
                    "8 short-form videos (30–45 seconds).", "1 campaign concept video (up to 1 minute).",
                    "Creative planning.", "AI visual production.", "Editing and sound design.",
                    "2 revision rounds per main deliverable.",
                ], 30000, pricing_type="monthly", price_display="fixed", badge="Most Popular", featured=True),
                _package("retainer-premium", "Premium", "Ongoing creative direction, production and monthly campaign support.", [
                    "12 creative videos.", "Monthly creative direction.", "Campaign planning and support.",
                    "AI-powered visual storytelling.", "Brand-focused creative concepts.",
                    "Priority production scheduling.", "Monthly creative review.",
                ], 75000, 100000, pricing_type="monthly", price_display="range"),
            ],
        ),
        _category(
            "website-maintenance",
            "Website Maintenance & Support",
            "Keep your website updated, secure, optimised and running smoothly. Major redesigns, new features and development work are quoted separately.",
            [
                _package("basic-maintenance", "Basic Maintenance", "Essential upkeep and routine website checks.", [
                    "Basic website updates.", "Routine backups.", "Basic monitoring.", "Minor content updates.",
                ], 2000, 4000, pricing_type="monthly"),
                _package("business-maintenance", "Business Maintenance", "Regular technical updates and content support.", [
                    "Security and software updates.", "Website backups.", "Content and image updates.",
                    "Hosting management.", "Minor landing page changes.", "Basic performance monitoring.",
                ], 5000, 8000, pricing_type="monthly", badge="Recommended", featured=True),
                _package("premium-support", "Premium Support", "Priority support with recurring performance reviews and improvements.", [
                    "Everything in Business Maintenance.", "Priority support.", "Regular performance checks.",
                    "Monthly analytics and performance report.",
                    "Agreed landing page and content improvements.",
                ], 10000, 15000, pricing_type="monthly"),
            ],
        ),
        _category(
            "digital-products-ai-tools",
            "Digital Products & AI Tools",
            "Practical digital resources and AI-powered tools designed to make creative and business workflows easier.",
            [
                _package("ai-video-creation-kits", "AI Video Creation Kits", "Practical kits to support AI-assisted video creation.", [], 499, 2999, badge="Digital product"),
                _package("website-templates", "Website Templates", "Ready-to-customise templates for a considered web presence.", [], 999, 4999, badge="Digital product"),
                _package("recorded-ai-video-course", "Recorded AI Video Course", "A self-paced course for AI video production workflows.", [], 1499, 5999, badge="Digital course"),
                _package("ai-workflow-guides", "AI Workflow Guides", "Guides for building useful AI-assisted creative workflows.", [], 499, 1999, badge="Digital guide"),
                _package("business-campaign-templates", "Business & Campaign Templates", "Reusable templates for business and campaign planning.", [], 299, 1999, badge="Digital product"),
                _package(
                    "subscription-web-tools", "Subscription-Based Web Tools",
                    "Useful web tools offered through a monthly subscription.",
                    [], 499, 2999, pricing_type="monthly", badge="Subscription",
                ),
            ],
        ),
    ],
)

for category_order, category in enumerate(DEFAULT_SERVICES_PRICING.categories):
    category.order = category_order
