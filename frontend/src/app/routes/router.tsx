import { createBrowserRouter, Link, Navigate } from "react-router";
import { AppLayout } from "@/app/layouts/AppLayout";
import { ProtectedRoute } from "@/app/routes/ProtectedRoute";
import { ActivityPage } from "@/features/activity/ActivityPage";
import { AnalysisDetailPage } from "@/features/analysis/AnalysisDetailPage";
import { AnalyzeWorkspacePage } from "@/features/analysis/AnalyzeWorkspacePage";
import { ForgotPasswordPage, LoginPage, RegisterPage } from "@/features/auth/AuthPages";
import { OverviewPage } from "@/features/dashboard/OverviewPage";
import { GuardianContactsPage, GuardianPage } from "@/features/guardian/GuardianPage";
import { IncidentDetailPage } from "@/features/incidents/IncidentDetailPage";
import { IncidentsPage } from "@/features/incidents/IncidentsPage";
import { ThreatIntelligencePage } from "@/features/intelligence/ThreatIntelligencePage";
import { LandingPage } from "@/features/landing/LandingPage";
import { SettingsPage } from "@/features/settings/SettingsPage";

function NotFoundPage() {
  return (
    <div className="container" style={{ paddingBlock: "4rem", maxWidth: 560 }}>
      <div className="surface-card" style={{ padding: "2rem" }}>
        <span className="eyebrow">404 — Route Not Found</span>
        <h1 style={{ margin: "0.5rem 0", fontSize: "1.5rem" }}>Page does not exist</h1>
        <p style={{ margin: "0 0 1.25rem", color: "var(--text-secondary)" }}>
          The requested ScamShield Sentinel route could not be found.
        </p>
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <Link to="/" className="btn btn-secondary btn-sm">
            Home
          </Link>
          <Link to="/app/overview" className="btn btn-primary btn-sm">
            Open Workspace
          </Link>
        </div>
      </div>
    </div>
  );
}

export const routerConfig = [
  { path: "/", element: <LandingPage /> },
  { path: "/login", element: <LoginPage /> },
  { path: "/register", element: <RegisterPage /> },
  { path: "/forgot-password", element: <ForgotPasswordPage /> },
  {
    path: "/app",
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <Navigate to="/app/overview" replace /> },
          { path: "overview", element: <OverviewPage /> },
          { path: "analyze", element: <Navigate to="/app/analyze/text" replace /> },
          { path: "analyze/text", element: <AnalyzeWorkspacePage mode="text" /> },
          { path: "analyze/audio", element: <AnalyzeWorkspacePage mode="audio" /> },
          { path: "analyze/document", element: <AnalyzeWorkspacePage mode="document" /> },
          { path: "analyze/url", element: <AnalyzeWorkspacePage mode="url" /> },
          { path: "analyze/payment", element: <AnalyzeWorkspacePage mode="payment" /> },
          { path: "analyze/multimodal", element: <AnalyzeWorkspacePage mode="multimodal" /> },
          { path: "analysis/:analysisId", element: <AnalysisDetailPage /> },
          { path: "incidents", element: <IncidentsPage /> },
          { path: "incidents/:incidentId", element: <IncidentDetailPage /> },
          { path: "threat-intelligence", element: <ThreatIntelligencePage /> },
          { path: "guardian", element: <GuardianPage /> },
          { path: "guardian/contacts", element: <GuardianContactsPage /> },
          { path: "activity", element: <ActivityPage /> },
          { path: "settings", element: <SettingsPage /> },
        ],
      },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
];

export const appRouter = createBrowserRouter(routerConfig, {
  basename: import.meta.env.BASE_URL,
});
