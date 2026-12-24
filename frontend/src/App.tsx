import { Routes, Route } from "react-router-dom";
import SiteLayout from "@/components/site/SiteLayout";
import AdminLayout from "@/components/admin/AdminLayout";
import SitePage from "@/pages/SitePage";
import { CaseStudyDetail, ProjectDetail } from "@/pages/Details";
import { Legal, NotFound } from "@/pages/Legal";
import ServicesPricing from "@/pages/ServicesPricing";
import AdminLogin from "@/pages/admin/AdminLogin";
import AdminDashboard from "@/pages/admin/AdminDashboard";
import AdminMedia from "@/pages/admin/AdminMedia";
import AdminEnquiries from "@/pages/admin/AdminEnquiries";
import AdminCRM from "@/pages/admin/AdminCRM";
import AdminProposalManagement from "@/pages/admin/AdminProposalManagement";
import AdminServicesPricing from "@/pages/admin/AdminServicesPricing";
import { AdminAbout, AdminCaseStudies, AdminFilms, AdminHome, AdminPortfolio, AdminSolutions } from "@/pages/admin/Managers";
import { AdminAccount, AdminContact, AdminSettings } from "@/pages/admin/AdminSettings";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route path="/" element={<SitePage key="home" pageKey="home" />} />
        <Route path="/work" element={<SitePage key="work" pageKey="work" />} />
        <Route path="/work/:slug" element={<ProjectDetail />} />
        <Route path="/ai-films" element={<SitePage key="ai-films" pageKey="ai-films" />} />
        <Route path="/digital-solutions" element={<SitePage key="ds" pageKey="digital-solutions" />} />
        <Route path="/services-pricing" element={<ServicesPricing />} />
        <Route path="/case-studies" element={<SitePage key="cs" pageKey="case-studies" />} />
        <Route path="/case-studies/:slug" element={<CaseStudyDetail />} />
        <Route path="/about" element={<SitePage key="about" pageKey="about" />} />
        <Route path="/contact" element={<SitePage key="contact" pageKey="contact" />} />
        <Route path="/privacy" element={<Legal kind="privacy" />} />
        <Route path="/terms" element={<Legal kind="terms" />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="portfolio" element={<AdminPortfolio />} />
        <Route path="ai-films" element={<AdminFilms />} />
        <Route path="digital-solutions" element={<AdminSolutions />} />
        <Route path="case-studies" element={<AdminCaseStudies />} />
        <Route path="home" element={<AdminHome />} />
        <Route path="about" element={<AdminAbout />} />
        <Route path="contact" element={<AdminContact />} />
        <Route path="enquiries" element={<AdminEnquiries />} />
        <Route path="crm" element={<AdminCRM />} />
        <Route path="proposal-quotation-management" element={<AdminProposalManagement />} />
        <Route path="services-pricing" element={<AdminServicesPricing />} />
        <Route path="media" element={<AdminMedia />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="account" element={<AdminAccount />} />
        <Route path="*" element={<AdminDashboard />} />
      </Route>
    </Routes>
  );
}
