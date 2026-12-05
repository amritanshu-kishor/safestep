import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  HelpCircle,
  ShieldAlert,
} from "lucide-react";
import { Link } from "react-router";
import { ServiceNotice } from "@/components/feedback/ServiceNotice";
import { SentinelMascot, type SentinelState } from "@/components/mascot/SentinelMascot";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge, type SecurityTone } from "@/components/ui/StatusBadge";
import { generateIncidentReport } from "@/services/api/incidents";
import type { AnalysisResult, IncidentReport, ThreatSeverity, VerificationState } from "@/services/api/types";
import { useTheme } from "@/services/theme/ThemeContext";

function mapSeverityTone(severity: ThreatSeverity): SecurityTone {
  if (severity === "CRITICAL" || severity === "HIGH" || severity === "FAILED") return "danger";
  if (severity === "MEDIUM") return "warning";
  if (severity === "SAFE" || severity === "LOW") return "safe";
  return "neutral";
}

function mapVerificationTone(status: VerificationState): SecurityTone {
  if (status === "CONFIRMED_FRAUD") return "danger";
  if (status === "SUSPICIOUS") return "warning";
  if (status === "INDEPENDENTLY_CONFIRMED_LEGITIMATE") return "safe";
  return "neutral";
}

function mapMascotState(severity: ThreatSeverity): SentinelState {
  if (severity === "CRITICAL" || severity === "FAILED") return "critical";
  if (severity === "HIGH" || severity === "MEDIUM") return "warning";
  if (severity === "SAFE") return "safe";
  return "idle";
}

function formatVerificationLabel(status: VerificationState): string {
  switch (status) {
    case "INDEPENDENTLY_CONFIRMED_LEGITIMATE":
      return "Independently confirmed legitimate";
    case "CONFIRMED_FRAUD":
      return "Confirmed fraud";
    case "SUSPICIOUS":
      return "Suspicious / unconfirmed";
    case "UNAVAILABLE":
      return "Verification source unavailable";
    default:
      return "Unverified";
  }
}

/**
 * Structured, explainable Analysis Results interface that keeps Threat Severity,
 * Detection Confidence, Verification Status, Evidence Completeness, and
 * Recommended Actions strictly distinct.
 */
export function AnalysisResultView({ result }: { result: AnalysisResult }) {
  const { theme } = useTheme();
  const [report, setReport] = useState<IncidentReport | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [generatingReport, setGeneratingReport] = useState(false);

  const handleGenerateReport = async () => {
    setGeneratingReport(true);
    setReportError(null);
    try {
      const data = await generateIncidentReport(result.incidentId);
      setReport(data);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : "Unable to generate incident report.");
    } finally {
      setGeneratingReport(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {result.isDevPreview && (
        <ServiceNotice
          tone="warning"
          title="Development Preview Fixture"
          detail="This record is a non-production UI fixture and does not represent an actual threat assessment."
        />
      )}

      {result.isBackendStub && (
        <ServiceNotice
          tone="neutral"
          title="Partial Backend Analysis Engine"
          detail="The connected backend returned a placeholder assessment for this modality. Do not treat this result as security clearance; verify independently."
        />
      )}

      {/* Overall Assessment Header */}
      <Card padding="lg">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "1rem",
          }}
        >
          <div style={{ flex: "1 1 320px" }}>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.5rem" }}>
              <span className="mono" style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>
                Case {result.incidentId}
              </span>
              <span style={{ color: "var(--text-muted)" }}>·</span>
              <span className="eyebrow">{result.inputType} analysis</span>
            </div>
            <h2 style={{ margin: "0.4rem 0 0.5rem", fontSize: "1.375rem", fontWeight: 600 }}>
              {result.scamCategory ?? "Assessment Summary"}
            </h2>
            <p style={{ margin: 0, color: "var(--text-secondary)", lineHeight: 1.6 }}>
              {result.threatSummary}
            </p>
          </div>

          <SentinelMascot
            state={mapMascotState(result.threatSeverity)}
            variant="compact"
            background={theme === "dark" ? "#14161A" : "#FFFFFF"}
            follow="frame"
          />
        </div>

        {/* Five Strictly Separated Assessment Dimensions */}
        <div
          className="grid-4"
          style={{
            marginTop: "1.5rem",
            paddingTop: "1.25rem",
            borderTop: "1px solid var(--border-subtle)",
          }}
        >
          <div>
            <div className="eyebrow" style={{ marginBottom: "0.375rem" }}>
              1. Threat Severity
            </div>
            <StatusBadge tone={mapSeverityTone(result.threatSeverity)}>
              {result.threatSeverity}
            </StatusBadge>
          </div>

          <div>
            <div className="eyebrow" style={{ marginBottom: "0.375rem" }}>
              2. Detection Confidence
            </div>
            <div className="tabular" style={{ fontSize: "0.9375rem", fontWeight: 600 }}>
              {result.detectionConfidence !== null
                ? `${Math.round(result.detectionConfidence * 100)}% calibrated`
                : "Not calibrated / unavailable"}
            </div>
          </div>

          <div>
            <div className="eyebrow" style={{ marginBottom: "0.375rem" }}>
              3. Verification Status
            </div>
            <StatusBadge tone={mapVerificationTone(result.verificationStatus)}>
              {formatVerificationLabel(result.verificationStatus)}
            </StatusBadge>
          </div>

          <div>
            <div className="eyebrow" style={{ marginBottom: "0.375rem" }}>
              4. Evidence Completeness
            </div>
            <StatusBadge tone="neutral">{result.evidenceCompleteness}</StatusBadge>
          </div>
        </div>
      </Card>

      {/* Evidence, Indicators & Recommended Actions */}
      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card padding="md">
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
            <ShieldAlert size={17} aria-hidden="true" />
            <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 600 }}>
              Evidence & Indicators Detected
            </h3>
          </div>
          {result.redFlagsDetected.length > 0 ? (
            <ul style={{ margin: 0, paddingLeft: "1.2rem", display: "flex", flexDirection: "column", gap: "0.5rem", fontSize: "0.9375rem" }}>
              {result.redFlagsDetected.map((flag, idx) => (
                <li key={idx}>{flag}</li>
              ))}
            </ul>
          ) : (
            <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--text-muted)" }}>
              No specific fraud indicators were returned for this submission.
            </p>
          )}

          {result.evidenceReferences.length > 0 && (
            <div style={{ marginTop: "1rem", paddingTop: "0.875rem", borderTop: "1px solid var(--border-subtle)" }}>
              <div className="eyebrow" style={{ marginBottom: "0.375rem" }}>
                Evidence References
              </div>
              <ul className="mono" style={{ margin: 0, paddingLeft: "1.2rem", fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
                {result.evidenceReferences.map((ref, idx) => (
                  <li key={idx}>{ref}</li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card padding="md">
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
            <CheckCircle2 size={17} aria-hidden="true" />
            <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 600 }}>
              5. Recommended Next Steps
            </h3>
          </div>
          {result.immediateActions.length > 0 ? (
            <ol style={{ margin: 0, paddingLeft: "1.25rem", display: "flex", flexDirection: "column", gap: "0.5rem", fontSize: "0.9375rem" }}>
              {result.immediateActions.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          ) : (
            <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--text-muted)" }}>
              No automated recommendations provided. Verify directly with the official organization.
            </p>
          )}

          {result.recommendedNextAction && (
            <div
              className="surface-subdued"
              style={{ marginTop: "1rem", padding: "0.75rem 0.875rem", fontSize: "0.875rem" }}
            >
              <strong>Primary Guidance:</strong> {result.recommendedNextAction}
            </div>
          )}
        </Card>
      </div>

      {/* Contributing Modules & Uncertainty */}
      <div className="grid-2" style={{ alignItems: "start" }}>
        <Card padding="md">
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
            <FileCheck2 size={17} aria-hidden="true" />
            <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 600 }}>Contributing Analysis Modules</h3>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            {result.contributingModules.map((mod) => (
              <div
                key={mod.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "0.5rem 0.625rem",
                  borderRadius: "var(--radius-xs)",
                  background: "var(--bg-surface-subdued)",
                  fontSize: "0.875rem",
                }}
              >
                <span>{mod.label}</span>
                <StatusBadge tone={mod.status === "RUN" ? "safe" : mod.status === "FAILED" ? "danger" : "neutral"}>
                  {mod.status}
                </StatusBadge>
              </div>
            ))}
          </div>
        </Card>

        <Card padding="md">
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
            <HelpCircle size={17} aria-hidden="true" />
            <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 600 }}>Uncertainty & Limitations</h3>
          </div>
          {result.uncertaintyNotes.length > 0 ? (
            <ul style={{ margin: 0, paddingLeft: "1.2rem", display: "flex", flexDirection: "column", gap: "0.5rem", fontSize: "0.875rem", color: "var(--text-secondary)" }}>
              {result.uncertaintyNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          ) : (
            <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--text-muted)" }}>
              No additional limitations reported for this assessment.
            </p>
          )}
        </Card>
      </div>

      {/* Incident Actions & Report */}
      <Card padding="md">
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <AlertTriangle size={17} aria-hidden="true" />
            <span style={{ fontSize: "0.9375rem", fontWeight: 600 }}>
              Incident Record & Reporting
            </span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.625rem" }}>
            <Link to={`/app/incidents/${result.incidentId}`} className="btn btn-secondary btn-sm">
              Open Incident Record
            </Link>
            <Button
              variant="primary"
              size="sm"
              loading={generatingReport}
              onClick={handleGenerateReport}
            >
              {generatingReport ? "Generating report..." : "Generate Assessment Report"}
            </Button>
          </div>
        </div>

        {reportError && (
          <div style={{ marginTop: "0.875rem" }}>
            <ServiceNotice tone="danger" title="Report generation failed" detail={reportError} />
          </div>
        )}

        {report && (
          <div
            className="surface-subdued"
            style={{ marginTop: "1rem", padding: "0.875rem 1rem", fontSize: "0.875rem" }}
          >
            <div className="eyebrow" style={{ marginBottom: "0.375rem" }}>
              {report.reportType} {report.generatedAt ? `· ${new Date(report.generatedAt).toLocaleString()}` : ""}
            </div>
            <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{report.content}</p>
          </div>
        )}
      </Card>
    </div>
  );
}
