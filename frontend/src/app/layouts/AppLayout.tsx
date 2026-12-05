import {
  AlertTriangle,
  History,
  LayoutDashboard,
  LogOut,
  Radar,
  ScanSearch,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import { ErrorBoundary } from "@/components/feedback/ErrorBoundary";
import { ServiceNotice } from "@/components/feedback/ServiceNotice";
import { LiquidGlassDock, type DockNavItem } from "@/components/navigation/LiquidGlassDock";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/services/auth/AuthContext";
import { useTheme } from "@/services/theme/ThemeContext";

const DOCK_ITEMS: DockNavItem[] = [
  {
    id: "overview",
    label: "Overview",
    path: "/app/overview",
    icon: <LayoutDashboard size={20} strokeWidth={1.85} />,
  },
  {
    id: "analyze",
    label: "Analyze",
    path: "/app/analyze",
    icon: <ScanSearch size={20} strokeWidth={1.85} />,
  },
  {
    id: "incidents",
    label: "Incidents",
    path: "/app/incidents",
    icon: <AlertTriangle size={20} strokeWidth={1.85} />,
  },
  {
    id: "intelligence",
    label: "Threat Intel",
    path: "/app/threat-intelligence",
    icon: <Radar size={20} strokeWidth={1.85} />,
  },
  {
    id: "guardian",
    label: "Family Guardian",
    path: "/app/guardian",
    icon: <Users size={20} strokeWidth={1.85} />,
  },
  {
    id: "activity",
    label: "Activity",
    path: "/app/activity",
    icon: <History size={20} strokeWidth={1.85} />,
  },
  {
    id: "settings",
    label: "Settings",
    path: "/app/settings",
    icon: <Settings size={20} strokeWidth={1.85} />,
  },
];

/**
 * Authenticated workspace shell with theme-adaptive header, VenomButton theme toggle,
 * ErrorBoundary, and persistent LiquidGlassDock navigation.
 */
export function AppLayout() {
  const { session, logout } = useAuth();
  const { theme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div
      data-surface={theme}
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        background: "var(--bg-page)",
        color: "var(--text-primary)",
      }}
    >
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 30,
          background: "var(--bg-header)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <div
          className="container"
          style={{
            height: 60,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <Link
              to="/app/overview"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.55rem",
                fontWeight: 600,
                letterSpacing: "-0.02em",
                fontSize: "0.9375rem",
              }}
            >
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: "var(--radius-sm)",
                  background: "var(--btn-primary-bg)",
                  color: "var(--btn-primary-fg)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ShieldCheck size={16} aria-hidden="true" />
              </span>
              <span>ScamShield Sentinel</span>
            </Link>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
            {session?.user && (
              <span
                style={{
                  fontSize: "0.8125rem",
                  color: "var(--text-muted)",
                  maxWidth: 200,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                title={session.user.email}
              >
                {session.user.email}
              </span>
            )}
            <ThemeToggle />
            <Link to="/app/analyze/text" className="btn btn-primary btn-sm">
              New Analysis
            </Link>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={15} aria-hidden="true" />
              <span>Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main
        style={{
          flex: 1,
          paddingTop: "1.5rem",
          paddingBottom: "var(--dock-clearance)",
        }}
      >
        {import.meta.env.DEV && session?.isDevPreview && (
          <div className="container" style={{ marginBottom: "1rem" }}>
            <ServiceNotice
              tone="warning"
              title="Development Preview Session Active"
              detail="You entered the workspace via a dev-only session because backend authentication routes are not yet mounted. Live analysis endpoints still execute against your configured API server."
            />
          </div>
        )}
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>

      <LiquidGlassDock
        items={DOCK_ITEMS}
        activePath={location.pathname}
        onNavigate={(path) => navigate(path)}
      />
    </div>
  );
}
