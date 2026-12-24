export type ProposalDocumentKind = "proposal" | "quotation";

export interface ProposalSection {
  id: string;
  title: string;
  content: string;
}

export interface ProposalLineItem {
  id: string;
  name: string;
  description: string;
  quantity: number;
  price: number;
  total: number;
}

export interface ProposalDocumentInput {
  kind: ProposalDocumentKind;
  client_name: string;
  company_name: string;
  email: string;
  phone: string;
  document_date: string;
  project_name: string;
  valid_until: string;
  sections: ProposalSection[];
  items: ProposalLineItem[];
  subtotal: number;
  discount: number;
  tax_percent: number;
  tax_amount: number;
  total_amount: number;
  status: string;
}

export interface ProposalDocument extends ProposalDocumentInput {
  id: string;
  document_number: number;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface ProposalQuotationSettings {
  business_name: string;
  tagline: string;
  logo_url: string;
  email: string;
  phone: string;
  default_terms: string;
  default_payment_terms: string;
  default_gst_percent: number;
  default_sections: Record<ProposalDocumentKind, ProposalSection[]>;
}

export interface NextProposalDocumentNumber {
  document_number: number;
}
