// Hand-written mirrors of backend/models/content.py — keep in sync.

export type AspectRatio = "16:9" | "9:16" | "1:1";
export type EnquiryStatus = "New" | "Contacted" | "In Discussion" | "Won" | "Lost";
export const ENQUIRY_STATUSES: EnquiryStatus[] = ["New", "Contacted", "In Discussion", "Won", "Lost"];

export interface Stored {
  id: string;
  order: number;
  created_at: string;
  updated_at: string;
}

export interface GalleryItem {
  url: string;
  kind: "image" | "video";
  caption: string;
}

export interface ProjectIn {
  title: string;
  slug: string;
  client: string;
  category: string;
  description: string;
  details: string;
  cover_url: string;
  video_url: string;
  aspect_ratio: AspectRatio;
  gallery: GalleryItem[];
  external_link: string;
  published: boolean;
  featured: boolean;
}
export interface Project extends ProjectIn, Stored {}

export interface FilmIn {
  title: string;
  description: string;
  category: string;
  video_url: string;
  thumbnail_url: string;
  aspect_ratio: AspectRatio;
  published: boolean;
}
export interface Film extends FilmIn, Stored {}

export interface FilmCategoryIn {
  name: string;
}
export interface FilmCategory extends FilmCategoryIn, Stored {}

export interface SolutionIn {
  title: string;
  kind: string;
  description: string;
  image_url: string;
  video_url: string;
  gallery: GalleryItem[];
  link: string;
  published: boolean;
}
export interface Solution extends SolutionIn, Stored {}

export interface CaseStudyIn {
  title: string;
  slug: string;
  client: string;
  category: string;
  cover_url: string;
  video_url: string;
  overview: string;
  background: string;
  challenge: string;
  approach: string;
  solution: string;
  deliverables: string[];
  results: string;
  gallery: GalleryItem[];
  published: boolean;
}
export interface CaseStudy extends CaseStudyIn, Stored {}

export interface SectionItem {
  title: string;
  text: string;
  image_url: string;
  link: string;
}

export interface Section {
  id: string;
  type: string;
  label: string;
  visible: boolean;
  system: boolean;
  eyebrow: string;
  heading: string;
  subheading: string;
  body: string;
  image_url: string;
  video_url: string;
  cta_label: string;
  cta_link: string;
  cta2_label: string;
  cta2_link: string;
  items: SectionItem[];
}

export interface Page {
  key: string;
  sections: Section[];
  updated_at: string;
}

export interface ContactSettings {
  email: string;
  whatsapp: string;
  phone: string;
  instagram_url: string;
  linkedin_url: string;
  booking_url: string;
  location: string;
  form_enabled: boolean;
  success_message: string;
  alert_email: string;
  alerts_enabled: boolean;
  followup_reminders: boolean;
  services: string[];
  budgets: string[];
  timelines: string[];
}

export interface NavVisibility {
  home: boolean;
  work: boolean;
  ai_films: boolean;
  digital_solutions: boolean;
  case_studies: boolean;
  services_pricing: boolean;
  about: boolean;
  contact: boolean;
}

export interface NavLabels {
  home: string;
  work: string;
  ai_films: string;
  digital_solutions: string;
  case_studies: string;
  services_pricing: string;
  about: string;
  contact: string;
  visibility: NavVisibility;
}

export type TemplateKind = "proposal" | "quotation";

export interface DocumentTemplate {
  kind: TemplateKind;
  title: string;
  content: string;
  updated_at: string;
}

export interface SavedDocument {
  id: string;
  kind: TemplateKind;
  document_number: number;
  title: string;
  created_at: string;
}

export interface SavedDocumentDetails extends SavedDocument {
  page_count: number;
  content: string;
}

export interface Settings {
  site_name: string;
  tagline: string;
  logo_url: string;
  favicon_url: string;
  accent_color: string;
  background_color: string;
  text_color: string;
  heading_font: "Playfair Display" | "Lora";
  body_font: "DM Sans" | "Manrope" | "Instrument Sans";
  seo_title: string;
  meta_description: string;
  og_image_url: string;
  footer_text: string;
  nav: NavLabels;
  portfolio_categories: string[];
  privacy_policy: string;
  terms: string;
  contact: ContactSettings;
  updated_at: string;
}

export interface EnquiryIn {
  full_name: string;
  company: string;
  email: string;
  phone: string;
  service: string;
  selected_package: string;
  budget: string;
  description: string;
  timeline: string;
  website: string;
}

export interface Enquiry {
  id: string;
  full_name: string;
  company: string;
  email: string;
  phone: string;
  service: string;
  selected_package: string;
  budget: string;
  description: string;
  timeline: string;
  status: EnquiryStatus;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface EnquiryAck {
  ok: boolean;
  message: string;
}

export interface MediaUsage {
  where: string;
  label: string;
  published: boolean;
}

export interface Media {
  id: string;
  url: string;
  filename: string;
  kind: "image" | "video" | "icon";
  content_type: string;
  size: number;
  alt: string;
  width: number;
  height: number;
  version: number;
  created_at: string;
  updated_at: string;
  usage: MediaUsage[];
}

export interface AdminMe {
  username: string;
  must_change_password: boolean;
}

export interface AuthSession {
  authenticated: boolean;
  username: string;
  must_change_password: boolean;
}

export interface OkOut {
  ok: boolean;
}

export interface Activity {
  id: string;
  action: string;
  target: string;
  created_at: string;
}

export interface DashboardStats {
  total_projects: number;
  published_projects: number;
  total_videos: number;
  total_images: number;
  total_case_studies: number;
  new_enquiries: number;
  total_enquiries: number;
  recent_activity: Activity[];
  recent_enquiries: Enquiry[];
}

export type CollectionName = "projects" | "films" | "film_categories" | "solutions" | "case_studies";

// ---------- CRM (backend/routers/crm.py) ----------
export type CrmStage = "Lead" | "In Talks" | "Proposal Sent" | "Active Client" | "Past Client";
export const CRM_STAGES: CrmStage[] = ["Lead", "In Talks", "Proposal Sent", "Active Client", "Past Client"];

export interface ClientIn {
  name: string;
  company: string;
  email: string;
  phone: string;
  service: string;
  source: string;
  stage: CrmStage;
  deal_value: number;
  next_follow_up: string;
  notes: string;
}

export interface Client extends ClientIn {
  id: string;
  enquiry_id: string;
  created_at: string;
  updated_at: string;
}

export interface StageCount {
  stage: CrmStage;
  count: number;
  value: number;
}

export interface ReminderResult {
  due: number;
  sent: boolean;
  to: string;
  message: string;
}

export interface CrmSummary {
  today: string;
  stages: StageCount[];
  open_pipeline_value: number;
  follow_ups_due: number;
}
export type PageKey = "home" | "work" | "ai-films" | "digital-solutions" | "case-studies" | "about" | "contact";

export type ServicePricingType = "one_time" | "monthly" | "yearly" | "custom";
export type ServicePriceDisplay = "fixed" | "range" | "starting_at" | "contact";

export interface ServicePackage {
  id: string;
  name: string;
  description: string;
  min_price: number | null;
  max_price: number | null;
  currency: string;
  pricing_type: ServicePricingType;
  price_display: ServicePriceDisplay;
  price_suffix: string;
  custom_note: string;
  deliverables: string[];
  badge: string;
  featured: boolean;
  published: boolean;
  order: number;
  quote_enabled: boolean;
  quote_button_text: string;
  purchase_url: string;
}

export interface ServiceCategory {
  id: string;
  name: string;
  description: string;
  image_url: string;
  icon: string;
  order: number;
  published: boolean;
  packages: ServicePackage[];
}

export interface ServicesPricingConfig {
  enabled: boolean;
  show_in_navigation: boolean;
  heading: string;
  intro: string;
  hero_image_url: string;
  show_prices: boolean;
  quote_target: "contact" | "form";
  footer_cta_heading: string;
  footer_cta_text: string;
  footer_cta_button: string;
  disclaimer: string;
  terms: string[];
  categories: ServiceCategory[];
}

export interface ServicesPricingState {
  draft: ServicesPricingConfig;
  published: ServicesPricingConfig;
  updated_at: string;
}
