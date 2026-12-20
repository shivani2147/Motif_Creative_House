"""Default page layouts, site settings, and editable sample placeholders (no invented clients or results)."""

U = "?auto=format&fit=crop&w=1600&q=80"
IMG = {
    "fashion": "https://images.unsplash.com/photo-1613915617430-8ab0fd7c6baf" + U,
    "dramatic": "https://images.unsplash.com/photo-1653152707179-125e4e184a0b" + U,
    "space": "https://images.unsplash.com/photo-1567016376408-0226e4d0c1ea" + U,
    "curve": "https://images.unsplash.com/photo-1483366774565-c783b9f70e2c" + U,
    "founder": "https://images.unsplash.com/photo-1634510979979-4be6881d31bb" + U,
    "rings": "https://images.unsplash.com/photo-1543294001-f7cd5d7fb516" + U,
    "jewel": "https://images.unsplash.com/photo-1673131158657-4404fd1f041a" + U,
    "earrings": "https://images.unsplash.com/photo-1665159882377-385d68d2bdff" + U,
    "dash": "https://images.unsplash.com/photo-1551288049-bebda4e38f71" + U,
    "laptop": "https://images.unsplash.com/photo-1645021785273-140b720bb63f" + U,
    "code": "https://images.unsplash.com/photo-1499673610122-01c7122c5dcb" + U,
    "charts": "https://images.unsplash.com/photo-1504868584819-f8e8b4b6d7e3" + U,
}
VID = {
    "a": "https://videos.pexels.com/video-files/3129671/3129671-hd_1920_1080_30fps.mp4",
    "b": "https://videos.pexels.com/video-files/3045163/3045163-hd_1920_1080_25fps.mp4",
    "c": "https://videos.pexels.com/video-files/1918465/1918465-hd_1920_1080_24fps.mp4",
}

PORTFOLIO_CATEGORIES = [
    "AI Films", "Corporate Campaigns", "Festival Campaigns", "Product Advertisements",
    "AI UGC Ads", "Digital Solutions", "Websites & Web Applications",
]

PLACEHOLDER = "Sample placeholder — replace with your real project from the admin dashboard."


def _s(id, type, label, system=False, **kw):
    return {"id": id, "type": type, "label": label, "visible": True, "system": system, "eyebrow": "",
            "heading": "", "subheading": "", "body": "", "image_url": "", "video_url": "", "cta_label": "",
            "cta_link": "", "cta2_label": "", "cta2_link": "", "items": [], **kw}


def _items(*rows):
    return [{"title": t, "text": x, "image_url": "", "link": ""} for t, x in rows]


BRANDS_SECTION = _s("home-brands", "brands", "Brands I've worked with", eyebrow="Trusted by",
                    items=[{"title": n, "text": "", "image_url": "", "link": ""}
                           for n in ["NSE", "Red Carpet", "Raheja", "L&T", "Blink Once Photography"]])

DEFAULT_PAGES = {
    "home": [
        _s("home-hero", "hero", "Hero", True, eyebrow="MOTIF", subheading="Every Idea Has a Signature.",
           heading="Where Creative Intelligence Meets Technology.",
           body="We transform ideas into impactful brand experiences through AI-powered creativity, cinematic storytelling, and intelligent digital solutions.",
           image_url=IMG["space"], video_url="", cta_label="Explore Our Work", cta_link="/work",
           cta2_label="Start a Project", cta2_link="/contact"),
        BRANDS_SECTION,
        _s("home-featured", "featured_work", "Featured Work", True, eyebrow="Featured Work",
           heading="Selected films, campaigns & digital builds.", cta_label="View all work", cta_link="/work"),
        _s("home-intro", "text_media", "Introduction to MOTIF", eyebrow="The Studio",
           heading="An AI Creative & Technology Studio with a signature of its own.",
           body="MOTIF brings together creative thinking, artificial intelligence, visual storytelling, and technology to create meaningful digital experiences for businesses.\n\nFrom cinematic AI films to custom web applications and intelligent automation, every project carries a distinct signature — crafted with intent, built to perform.",
           image_url=IMG["curve"]),
        _s("home-ai", "services", "AI Creative Production", eyebrow="01 — AI Creative Production",
           heading="Cinematic stories, crafted with AI.",
           body="Brand films, festival campaigns, product advertisements and AI UGC content — produced with creative direction and the speed of AI.",
           image_url=IMG["fashion"], cta_label="Explore AI Films", cta_link="/ai-films",
           items=_items(("AI Brand & Corporate Films", ""), ("Festival Campaigns", ""), ("Product Advertisements", ""),
                        ("AI UGC Ads & AI Avatars", ""), ("Cinematic Storytelling", ""))),
        _s("home-digital", "services", "Digital Solutions", eyebrow="02 — Digital Solutions",
           heading="Websites, web apps & intelligent automation.",
           body="Digital products designed to work smarter — from brand websites to CRM platforms, dashboards and AI voice agents.",
           image_url=IMG["laptop"], cta_label="Explore Digital Solutions", cta_link="/digital-solutions",
           items=_items(("Corporate & Brand Websites", ""), ("Custom Web Applications", ""), ("CRM & Dashboards", ""),
                        ("AI Workflows & Automation", ""), ("AI Voice-Calling Agents", ""))),
        _s("home-cases", "case_studies", "Selected Case Studies", True, eyebrow="Case Studies",
           heading="Inside the work.", cta_label="All case studies", cta_link="/case-studies"),
        _s("home-process", "process", "Our Creative Process", eyebrow="Process", heading="How an idea becomes a signature.",
           items=_items(("Discover", "We understand your brand, audience and the outcome you need."),
                        ("Concept", "Creative direction, scripts and technical planning take shape."),
                        ("Create", "AI production, design and development — refined in iterations."),
                        ("Deliver", "Final assets, launch support and handover, ready to perform."))),
        _s("home-founder", "founder", "About the Founder", eyebrow="Founder", heading="Shivani Singh",
           subheading="AI Creative Technologist & Digital Solutions Specialist",
           body="I help brands turn ideas into impactful digital experiences through AI-powered creativity and technology.",
           image_url=IMG["founder"], cta_label="Read my story", cta_link="/about"),
        _s("home-cta", "cta", "Contact CTA", eyebrow="Start a Project", heading="Have an idea worth signing?",
           body="Tell us about your brand, your goals and your timeline. We'll shape the rest together.",
           cta_label="Start a Project", cta_link="/contact"),
    ],
    "work": [
        _s("work-header", "page_header", "Page header", eyebrow="Work", heading="Selected Work",
           body="AI films, corporate campaigns, product advertisements and digital products crafted by MOTIF."),
        _s("work-grid", "projects_grid", "Portfolio gallery", True),
        _s("work-cta", "cta", "Call to action", heading="Let's create the next one together.", cta_label="Start a Project", cta_link="/contact"),
    ],
    "ai-films": [
        _s("films-hero", "page_header", "Page header", eyebrow="AI Films",
           heading="Stories Beyond Imagination. Crafted with AI.",
           body="Cinematic brand films, festival campaigns and product advertisements — conceived with human creativity and produced with AI.",
           image_url=IMG["dramatic"], video_url=VID["b"]),
        _s("films-services", "services", "Services", eyebrow="What we create", heading="AI creative production services.",
           items=_items(("AI Festival Campaigns", ""), ("Corporate Brand Films", ""), ("Product Advertisements", ""),
                        ("AI UGC Advertisements", ""), ("AI Avatar Videos", ""), ("Cinematic Storytelling", ""),
                        ("Event Promotional Films", ""), ("Concept-Based Creative Films", ""), ("AI-Powered Visual Experiences", ""))),
        _s("films-process", "process", "Production process", eyebrow="Creative Production Process", heading="From concept to final delivery.",
           items=_items(("Concept Development", ""), ("Creative Direction", ""), ("Scriptwriting & Storytelling", ""),
                        ("Visual Development", ""), ("Storyboarding", ""), ("AI Video Production", ""),
                        ("Editing & Post-Production", ""), ("Final Delivery", ""))),
        _s("films-gallery", "films_gallery", "Video gallery", True, eyebrow="Film Gallery", heading="Recent AI films."),
        _s("films-cta", "cta", "Call to action", heading="Create Your Next Campaign.",
           body="From festive films to product launches — let's bring your story to the screen.",
           cta_label="Create Your Next Campaign", cta_link="/contact"),
    ],
    "digital-solutions": [
        _s("ds-hero", "page_header", "Page header", eyebrow="Digital Solutions",
           heading="Digital Experiences Designed to Work Smarter.",
           body="Websites, custom web applications and AI-powered automation that help businesses operate and grow.",
           image_url=IMG["laptop"]),
        _s("ds-pillars", "columns", "Service pillars", eyebrow="Capabilities", heading="Three disciplines, one studio.",
           items=_items(
               ("Website Development", "Corporate Websites\nBusiness Websites\nPortfolio Websites\nLanding Pages\nBrand Websites"),
               ("Web Application Development", "Custom Business Applications\nCRM Platforms\nInternal Management Systems\nWorkflow Management Systems\nDashboard-Based Applications"),
               ("AI & Automation", "AI-Powered Workflows\nAI Voice-Calling Agents\nBusiness Process Automation\nIntelligent Business Solutions\nThird-Party Integrations"))),
        _s("ds-gallery", "solutions_gallery", "Visual previews", True, eyebrow="Previews", heading="Websites, dashboards & applications."),
        _s("ds-cta", "cta", "Call to action", heading="Discuss Your Digital Project.",
           body="Share what you want to build — we'll recommend the right approach.",
           cta_label="Discuss Your Digital Project", cta_link="/contact"),
    ],
    "case-studies": [
        _s("cs-header", "page_header", "Page header", eyebrow="Case Studies", heading="The thinking behind the work.",
           body="Selected projects, from the brief to the final deliverables."),
        _s("cs-list", "case_studies_list", "Case study list", True),
    ],
    "about": [
        _s("about-intro", "about_intro", "Introduction", True, eyebrow="About Me",
           heading="Hi, I'm Shivani Singh, an AI Creative Technologist and Digital Solutions Specialist.",
           body="I help brands turn ideas into impactful digital experiences through AI-powered creativity and technology.\n\nMy expertise includes AI video production, cinematic brand campaigns, AI UGC ads, AI avatars, website and web application development, AI automations, AI voice-calling agents, and Meta Ads.\n\nI've worked on creative projects for reputed brands such as NSE, Red Carpet, Raheja, L&T, Blink Once Photography and others, delivering engaging visual content and innovative digital solutions.",
           image_url=IMG["founder"], cta_label="Follow My Creative Journey", cta_link="https://www.instagram.com/adcraft.ai.creative/"),
        _s("about-skills", "services", "Capabilities & expertise", eyebrow="Capabilities", heading="Capabilities & expertise.",
           items=_items(("AI Video Production", ""), ("Cinematic Brand Campaigns", ""), ("AI UGC Ads", ""), ("AI Avatars", ""),
                        ("Website Development", ""), ("Web Application Development", ""), ("AI Automations", ""),
                        ("AI Voice-Calling Agents", ""), ("Meta Ads", ""))),
        _s("about-why", "text_media", "Why I focus on AI", eyebrow="My Approach to AI", heading="Why I Focus on AI",
           body="I believe AI is transforming the way businesses create, communicate, and operate.\n\nWhat excites me most about AI is its ability to turn ambitious ideas into reality, make creative production more accessible, and help businesses achieve more through technology.\n\nI see AI not as a replacement for creativity, but as a powerful tool that expands creative possibilities and makes innovation more practical.\n\nMy focus is on combining human creativity, strategic thinking, and AI technology to create meaningful solutions that deliver real business value.",
           image_url=IMG["curve"]),
        _s("about-vision", "quote", "My vision", eyebrow="My Vision",
           heading="To build a business that empowers other businesses to grow through innovative AI-powered creative, digital, and automation solutions.",
           body="I aim to help brands strengthen their presence, reach more customers, streamline operations, and unlock new growth opportunities."),
        _s("about-cta", "cta", "Instagram", eyebrow="@adcraft.ai.creative", heading="Follow My Creative Journey.",
           body="Behind-the-scenes, new AI films and experiments — on Instagram.",
           cta_label="Follow My Creative Journey", cta_link="https://www.instagram.com/adcraft.ai.creative/"),
    ],
    "contact": [
        _s("contact-header", "page_header", "Page header", eyebrow="Contact",
           heading="Have a Project in Mind? Let's Create Something Meaningful.",
           body="Share a few details and we'll get back to you within two business days."),
        _s("contact-form", "contact_form", "Enquiry form & details", True),
    ],
}

DEFAULT_SETTINGS = {
    "key": "site", "site_name": "MOTIF", "tagline": "Every Idea Has a Signature.",
    "logo_url": "", "favicon_url": "", "accent_color": "#9E7B35", "background_color": "#FAF8F5", "text_color": "#1F1E1D",
    "heading_font": "Playfair Display", "body_font": "DM Sans",
    "seo_title": "MOTIF — AI Creative & Technology Studio | Every Idea Has a Signature.",
    "meta_description": "MOTIF is an AI Creative & Technology Studio by Shivani Singh — AI films, corporate campaigns, websites, web applications and intelligent automation.",
    "og_image_url": "/og-image.jpg",
    "footer_text": "MOTIF is an AI Creative & Technology Studio founded by Shivani Singh — combining AI-powered creative production, cinematic storytelling, web development and intelligent automation.",
    "nav": {}, "portfolio_categories": PORTFOLIO_CATEGORIES,
    "privacy_policy": "This Privacy Policy explains how MOTIF collects and uses information submitted through this website.\n\nInformation we collect: When you submit an enquiry, we collect the details you provide (such as your name, company, email, phone number and project information).\n\nHow we use it: Solely to respond to your enquiry and discuss potential work. We do not sell your data.\n\nContact: Reach out via the contact page to request access to or deletion of your data.\n\n(Placeholder — edit this policy in Admin → Website Settings.)",
    "terms": "By using this website you agree to these terms.\n\nAll portfolio content, films and imagery are the property of MOTIF or its clients and may not be reused without permission.\n\n(Placeholder — edit these terms in Admin → Website Settings.)",
    "contact": {
        "email": "hello@yourdomain.com", "whatsapp": "+91 00000 00000", "phone": "",
        "instagram_url": "https://www.instagram.com/adcraft.ai.creative/",
        "linkedin_url": "https://www.linkedin.com/", "booking_url": "https://calendly.com/",
        "location": "India · Working worldwide", "form_enabled": True,
        "alert_email": "shivani.2147.singh@gmail.com", "alerts_enabled": True,
        "success_message": "Thank you — your enquiry has been received. We'll be in touch within two business days.",
        "services": ["AI Film / Advertisement", "Corporate Brand Campaign", "Festival Campaign", "AI UGC / AI Avatar",
                     "Website Development", "Web Application", "AI Automation", "AI Voice Agent", "Meta Ads", "Other"],
        "budgets": ["Under ₹50,000", "₹50,000 – ₹1,50,000", "₹1,50,000 – ₹5,00,000", "₹5,00,000+", "Not sure yet"],
        "timelines": ["Within 2 weeks", "2–4 weeks", "1–3 months", "Flexible"],
    },
}


def _project(title, category, cover, aspect, video="", featured=False):
    return {"title": title, "client": "Client / Brand Name", "category": category, "description": PLACEHOLDER,
            "details": "Use this space for the brief, your creative direction, tools used and final deliverables.",
            "cover_url": cover, "video_url": video, "aspect_ratio": aspect, "gallery": [], "external_link": "",
            "published": True, "featured": featured}


SAMPLE_PROJECTS = [
    _project("Sample Project — AI Brand Film", "AI Films", IMG["dramatic"], "16:9", VID["a"], True),
    _project("Sample Project — Festival Campaign", "Festival Campaigns", IMG["jewel"], "9:16", VID["b"], True),
    _project("Sample Project — Product Advertisement", "Product Advertisements", IMG["rings"], "1:1", VID["c"], True),
    _project("Sample Project — Corporate Campaign", "Corporate Campaigns", IMG["space"], "16:9"),
    _project("Sample Project — AI UGC Ad", "AI UGC Ads", IMG["fashion"], "9:16"),
    _project("Sample Project — Brand Website", "Websites & Web Applications", IMG["laptop"], "16:9"),
    _project("Sample Project — Business Dashboard", "Digital Solutions", IMG["dash"], "1:1"),
]

SAMPLE_FILMS = [
    {"title": "Sample Film — Brand Story", "description": PLACEHOLDER, "category": "Brand Films", "video_url": VID["a"],
     "thumbnail_url": IMG["dramatic"], "aspect_ratio": "16:9", "published": True},
    {"title": "Sample Film — Festive Reel", "description": PLACEHOLDER, "category": "Festival Campaigns", "video_url": VID["b"],
     "thumbnail_url": IMG["earrings"], "aspect_ratio": "9:16", "published": True},
    {"title": "Sample Film — Product Spot", "description": PLACEHOLDER, "category": "Product Ads", "video_url": VID["c"],
     "thumbnail_url": IMG["rings"], "aspect_ratio": "1:1", "published": True},
]
SAMPLE_FILM_CATEGORIES = ["Brand Films", "Festival Campaigns", "Product Ads", "AI UGC", "AI Avatars"]

SAMPLE_SOLUTIONS = [
    {"title": "Sample — Corporate Website", "kind": "Website", "description": PLACEHOLDER, "image_url": IMG["laptop"],
     "video_url": "", "gallery": [], "link": "", "published": True},
    {"title": "Sample — Operations Dashboard", "kind": "Dashboard", "description": PLACEHOLDER, "image_url": IMG["charts"],
     "video_url": "", "gallery": [], "link": "", "published": True},
    {"title": "Sample — Workflow Web App", "kind": "Web Application", "description": PLACEHOLDER, "image_url": IMG["code"],
     "video_url": "", "gallery": [], "link": "", "published": True},
]

SAMPLE_CASE_STUDIES = [
    {"title": "Sample Case Study — Campaign Template", "client": "Client / Brand Name", "category": "AI Films",
     "cover_url": IMG["jewel"], "video_url": VID["b"],
     "overview": "A short summary of the project. (Sample template — edit in Admin → Case Studies.)",
     "background": "Who the client is, their industry and their audience.",
     "challenge": "The problem or opportunity the client brought to MOTIF.",
     "approach": "How the creative or technical direction was developed.",
     "solution": "What was produced — films, campaigns, websites or automation.",
     "deliverables": ["Deliverable one", "Deliverable two", "Deliverable three"],
     "results": "Add only verified, client-approved outcomes here.",
     "gallery": [], "published": True},
]
