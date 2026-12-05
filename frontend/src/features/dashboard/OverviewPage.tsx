import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  FileText,
  Globe,
  Layers,
  MessageSquare,
  Mic,
  QrCode,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Link } from "react-router";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ServiceNotice } from "@/components/feedback/ServiceNotice";
import { SentinelMascot, type SentinelState } from "@/components/mascot/SentinelMascot";
import { Card } from "@/components/ui/Card";
import { StatusBadge, type SecurityTone } from "@/components/ui/StatusBadge";
import { checkBackendHealth } from "@/services/api/analysis";
import { ApiError } from "@/services/api/client";
import { listIncidents } from "@/services/api/incidents";
import { fetchGuardianContacts } from "@/services/api/modules";
import type { GuardianContact, HealthResponse, IncidentSummary } from "@/services/api/types";
import { useTheme } from "@/services/theme/ThemeContext";

function severityTone(severity: string): SecurityTone {
  if (severity === "CRITICAL" || severity === "HIGH") return "danger";
  if (severity === "MEDIUM") return "warning";
  if (severity === "SAFE" || severity === "LOW") return "safe";
  return "neutral";
}

function deriveMascotState(incidents: IncidentSummary[]): SentinelState {
  if (incidents.some((i) => i.threatSeverity === "CRITICAL")) return "critical";
  if (incidents.some((i) => i.threatSeverity === "HIGH" || i.threatSeverity === "MEDIUM")) {
    return "warning";
  }
  if (incidents.some((i) => i.threatSeverity === "SAFE")) return "safe";
  return "idle";
}

const QUICK_MODES = [
  { label: "Message / Text", path: "/app/analyze/text", icon: MessageSquare, desc: "SMS, chat, email" },
  { label: "Link / URL", path: "/app/analyze/url", icon: Globe, desc: "Phishing & domain check" },
  { label: "Document", path: "/app/analyze/document", icon: FileText, desc: "Notices, PDFs, images" },
  { label: "Audio / Call", path: "/app/analyze/audio", icon: Mic, desc: "Recordings & voice" },
  { label: "Payment / UPI", path: "/app/analyze/payment", icon: QrCode, desc: "Payee & collect checks" },
  { label: "Multimodal", path: "/app/analyze/multimodal", icon: Layers, desc: "Combined evidence" },
];

/**
 * Authenticated Overview dashboard displaying real backend health, incidents,
 * active attention items, and quick analysis entry points.
 */
export function OverviewPage() {
  const { theme } = useTheme();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [incidents, setIncidents] = useState<IncidentSummary[]>([]);
  const [incidentsError, setIncidentsError] = useState<string | null>(null);
  const [usingDevIncidents, setUsingDevIncidents] = useState(false);
  const [contacts, setContacts] = useState<GuardianContact[]>([]);
  const [guardianNotice, setGuardianNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      setLoading(true);
      await Promise.allSettled([
        checkBackendHealth(controller.signal)
          .then((res) => {
            setHealth(res);
            setHealthError(null);
          })
          .catch((err) => {
            if (err instanceof DOMException && err.name === "AbortError") return;
            setHealthError(
              err instanceof Error ? err.message : "Backend health check could not be reached."
            );
          }),
        listIncidents(controller.signal)
          .then((res) => {
            setIncidents(res.items);
            setUsingDevIncidents(res.usingDevPreview);
            setIncidentsError(null);
          })
          .catch((err) => {
            if (err instanceof DOMException && err.name === "AbortError") return;
            setIncidentsError(
              err instanceof ApiError ? err.message : "Unable to load recorded incidents."
            );
          }),
        fetchGuardianContacts(controller.signal)
          .then((res) => {
            setContacts(res.data);
            setGuardianNotice(res.notice ?? null);
          })
          .catch(() => {
            setGuardianNotice("Family Guardian status unavailable.");
          }),
      ]);
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }

    loadDashboard();
    return () => controller.abort();
  }, []);

  const activeHighIncidents = incidents.filter(
    (inc) => inc.threatSeverity === "CRITICAL" || inc.threatSeverity === "HIGH"
  );
  const mascotState = deriveMascotState(incidents);

  return (
    <div className="container" style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* Welcome Hero with Sentinel Mascot */}
      <Card
        variant="elevated"
        padding="lg"
        style={{
          display: "grid",
          gridTemplateColumns: "1fr auto",
          alignItems: "center",
          gap: "1.5rem",
        }}
      >
        <div>
          <span className="eyebrow">Security Overview</span>
          <h1
            style={{
              margin: "0.375rem 0 0.5rem",
              fontSize: "clamp(1.375rem, 2.5vw, 1.875rem)",
              fontWeight: 600,
              letterSpacing: "-0.025em",
            }}
          >
            {activeHighIncidents.length > 0
              ? `${activeHighIncidents.length} high-priority incident${activeHighIncidents.length > 1 ? "s" : ""} require review`
              : "No confirmed high-risk incidents on record"}
          </h1>
          <p style={{ margin: 0, color: "var(--text-secondary)", maxWidth: 620, fontSize: "0.9375rem" }}>
            Submit suspicious messages, URLs, documents, audio recordings, or payment requests for
            isolated verification before responding.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.75rem", marginTop: "1rem" }}>
            <Link to="/app/analyze/text" className="btn btn-primary btn-sm">
              Analyze suspicious item
            </Link>
            <Link to="/app/incidents" className="btn btn-secondary btn-sm">
              Review incidents
            </Link>
          </div>
        </div>

        <div style={{ justifySelf: "end" }}>
          <SentinelMascot
            state={mascotState}
            variant="compact"
            background={theme === "dark" ? "#24262A" : "#FFFFFF"}
            follow="page"
          />
        </div>
      </Card>

      {/* Backend Connectivity & Security Status Summary */}
      <div className="grid-3">
        <Card padding="md">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="eyebrow">API Service</span>
            <StatusBadge tone={health ? "safe" : healthError ? "danger" : "neutral"}>
              {health ? "Connected" : healthError ? "Unreachable" : "Checking"}
            </StatusBadge>
          </div>
          <div style={{ marginTop: "0.625rem", fontSize: "0.9375rem", fontWeight: 600 }}>
            {health ? `Healthy (${health.environment ?? "backend"})` : "Backend status unavailable"}
          </div>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.8125rem", color: "var(--text-muted)" }}>
            {healthError ?? "Live requests connect directly to the FastAPI intelligence boundary."}
          </p>
        </Card>

        <Card padding="md">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="eyebrow">Recorded Incidents</span>
            <StatusBadge tone={activeHighIncidents.length > 0 ? "danger" : "neutral"}>
              {loading ? "Loading" : `${activeHighIncidents.length} High/Critical`}
            </StatusBadge>
          </div>
          <div className="tabular" style={{ marginTop: "0.625rem", fontSize: "1.375rem", fontWeight: 600 }}>
            {loading ? "—" : incidents.length}
          </div>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.8125rem", color: "var(--text-muted)" }}>
            {usingDevIncidents
              ? "Includes dev-only preview fixtures."
              : "Total cases persisted in backend storage."}
          </p>
        </Card>

        <Card padding="md">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="eyebrow">Family Guardian</span>
            <StatusBadge tone={contacts.some((c) => c.consentStatus === "authorized") ? "safe" : "neutral"}>
              {contacts.length > 0 ? `${contacts.length} Authorized` : "Not configured"}
            </StatusBadge>
          </div>
          <div style={{ marginTop: "0.625rem", fontSize: "0.9375rem", fontWeight: 600 }}>
            {contacts.length > 0 ? "Trusted relay ready" : "No authorized contacts"}
          </div>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.8125rem", color: "var(--text-muted)" }}>
            {guardianNotice ?? "Manage explicit contact consent in Family Guardian."}
          </p>
        </Card>
      </div>

      {/* Quick Analysis Actions */}
      <section aria-labelledby="quick-analyze-heading">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "0.75rem" }}>
          <h2 id="quick-analyze-heading" style={{ margin: 0, fontSize: "1.0625rem", fontWeight: 600 }}>
            Quick Analysis
          </h2>
          <Link to="/app/analyze" style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>
            Open full workspace
          </Link>
        </div>
        <div className="grid-3">
          {QUICK_MODES.map((mode) => {
            const Icon = mode.icon;
            return (
              <Link
                key={mode.path}
                to={mode.path}
                className="surface-card"
                style={{
                  padding: "1rem 1.125rem",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "0.75rem",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                  <span
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: "var(--radius-sm)",
                      background: "var(--bg-surface-subdued)",
                      border: "1px solid var(--border-subtle)",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon size={17} aria-hidden="true" />
                  </span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "0.9375rem" }}>{mode.label}</div>
                    <div style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>{mode.desc}</div>
                  </div>
                </div>
                <ArrowRight size={16} color="var(--text-muted)" aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Recent Analyses & Active Incidents */}
      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card padding="md">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Activity size={17} aria-hidden="true" />
              <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 600 }}>Recent Analyses & Cases</h2>
            </div>
            <Link to="/app/incidents" style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>
              View all
            </Link>
          </div>

          {incidentsError ? (
            <ServiceNotice
              tone="danger"
              title="Could not retrieve incidents"
              detail={incidentsError}
            />
          ) : incidents.length === 0 && !loading ? (
            <EmptyState
              icon={<ShieldCheck size={20} />}
              title="No analyses recorded yet"
              description="Submit a suspicious message, URL, document, or payment request to create your first verified record."
              action={
                <Link to="/app/analyze/text" className="btn btn-primary btn-sm">
                  Start first analysis
                </Link>
              }
            />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
              {incidents.slice(0, 5).map((inc) => (
                <Link
                  key={inc.incidentId}
                  to={`/app/incidents/${inc.incidentId}`}
                  className="surface-subdued"
                  style={{
                    padding: "0.75rem 0.875rem",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.75rem",
                  }}
                >
                  <div>
                    <div style={{ fontSize: "0.875rem", fontWeight: 600 }}>
                      <span className="mono">{inc.incidentId}</span> · {inc.inputType.toUpperCase()}
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>
                      {inc.scamCategory ?? "Category unverified"}{" "}
                      {inc.createdAt ? `· ${new Date(inc.createdAt).toLocaleString()}` : ""}
                    </div>
                  </div>
                  <StatusBadge tone={severityTone(inc.threatSeverity)}>
                    {inc.threatSeverity}
                  </StatusBadge>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card padding="md">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Users size={17} aria-hidden="true" />
              <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 600 }}>Attention & Guardian Status</h2>
            </div>
            <Link to="/app/guardian" style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>
              Manage
            </Link>
          </div>

          {activeHighIncidents.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
              {activeHighIncidents.slice(0, 3).map((inc) => (
                <Link
                  key={inc.incidentId}
                  to={`/app/incidents/${inc.incidentId}`}
                  style={{
                    padding: "0.75rem 0.875rem",
                    borderRadius: "var(--radius-sm)",
                    background: "var(--state-danger-bg)",
                    border: "1px solid var(--state-danger-border)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.75rem",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <AlertTriangle size={16} color="var(--state-danger-fg)" aria-hidden="true" />
                    <div>
                      <div style={{ fontSize: "0.875rem", fontWeight: 600, color: "var(--state-danger-fg)" }}>
                        {inc.scamCategory ?? "High-priority incident"} ({inc.incidentId})
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                        Open incident timeline for immediate protective actions.
                      </div>
                    </div>
                  </div>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Users size={20} />}
              title="No active escalations"
              description={
                guardianNotice ??
                "When you authorize trusted family contacts, high-risk alerts and consent logs appear here."
              }
              action={
                <Link to="/app/guardian/contacts" className="btn btn-secondary btn-sm">
                  Review trusted contacts
                </Link>
              }
            />
          )}
        </Card>
      </div>
    </div>
  );
}
