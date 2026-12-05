import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ServiceNotice } from "@/components/feedback/ServiceNotice";
import { Card } from "@/components/ui/Card";
import { StatusBadge, type SecurityTone } from "@/components/ui/StatusBadge";
import { listIncidents } from "@/services/api/incidents";
import type { IncidentSummary, ThreatSeverity } from "@/services/api/types";

const SEVERITY_RANK: Record<ThreatSeverity, number> = {
  CRITICAL: 5,
  HIGH: 4,
  MEDIUM: 3,
  LOW: 2,
  SAFE: 1,
  UNVERIFIED: 0,
  INSUFFICIENT_INFO: 0,
  FAILED: 4,
};

function severityTone(severity: ThreatSeverity): SecurityTone {
  if (severity === "CRITICAL" || severity === "HIGH" || severity === "FAILED") return "danger";
  if (severity === "MEDIUM") return "warning";
  if (severity === "SAFE" || severity === "LOW") return "safe";
  return "neutral";
}

export function IncidentsPage() {
  const [items, setItems] = useState<IncidentSummary[]>([]);
  const [usingDevPreview, setUsingDevPreview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [severityFilter, setSeverityFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<"newest" | "severity">("newest");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    listIncidents(controller.signal)
      .then((res) => {
        setItems(res.items);
        setUsingDevPreview(res.usingDevPreview);
        setError(null);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Unable to load incidents.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const filtered = useMemo(() => {
    const base = items.filter((item) => {
      if (severityFilter !== "ALL" && item.threatSeverity !== severityFilter) return false;
      if (typeFilter !== "ALL" && item.inputType !== typeFilter) return false;
      return true;
    });

    return [...base].sort((a, b) => {
      if (sortBy === "severity") {
        return SEVERITY_RANK[b.threatSeverity] - SEVERITY_RANK[a.threatSeverity];
      }
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    });
  }, [items, severityFilter, typeFilter, sortBy]);

  return (
    <div className="container" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
        <div>
          <span className="eyebrow">Case Management</span>
          <h1 style={{ margin: "0.25rem 0 0", fontSize: "1.5rem", fontWeight: 600 }}>Incidents</h1>
        </div>
        <Link to="/app/analyze/text" className="btn btn-primary btn-sm">
          New Investigation
        </Link>
      </div>

      {usingDevPreview && (
        <ServiceNotice
          tone="warning"
          title="Showing Development Preview Incidents"
          detail="Live backend incidents could not be retrieved; displaying dev-only fixtures."
        />
      )}

      <Card padding="md">
        <div className="grid-3">
          <div>
            <label htmlFor="filter-severity" className="field-label">
              Filter by severity
            </label>
            <select
              id="filter-severity"
              className="select"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
            >
              <option value="ALL">All severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
              <option value="SAFE">Safe</option>
              <option value="UNVERIFIED">Unverified</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-type" className="field-label">
              Filter by evidence type
            </label>
            <select
              id="filter-type"
              className="select"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="ALL">All modalities</option>
              <option value="text">Text</option>
              <option value="url">URL</option>
              <option value="document">Document</option>
              <option value="audio">Audio</option>
              <option value="payment">Payment</option>
              <option value="multimodal">Multimodal</option>
            </select>
          </div>

          <div>
            <label htmlFor="sort-incidents" className="field-label">
              Sort order
            </label>
            <select
              id="sort-incidents"
              className="select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "newest" | "severity")}
            >
              <option value="newest">Most recent first</option>
              <option value="severity">Highest severity first</option>
            </select>
          </div>
        </div>
      </Card>

      {error && <ServiceNotice tone="danger" title="Failed to load incidents" detail={error} />}

      {!loading && !error && filtered.length === 0 ? (
        <EmptyState
          icon={<AlertTriangle size={20} />}
          title="No matching incidents"
          description="Adjust your filters or submit new evidence in the Analyze workspace."
          action={
            <Link to="/app/analyze/text" className="btn btn-primary btn-sm">
              Analyze evidence
            </Link>
          }
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
          {filtered.map((inc) => (
            <Link
              key={inc.incidentId}
              to={`/app/incidents/${inc.incidentId}`}
              className="surface-card"
              style={{
                padding: "1rem 1.25rem",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "1rem",
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", flexWrap: "wrap" }}>
                  <span className="mono" style={{ fontWeight: 600 }}>
                    {inc.incidentId}
                  </span>
                  <span className="eyebrow">{inc.inputType}</span>
                  <StatusBadge tone={severityTone(inc.threatSeverity)}>
                    {inc.threatSeverity}
                  </StatusBadge>
                </div>
                <div style={{ marginTop: "0.35rem", fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                  {inc.scamCategory ?? "Category unverified"}{" "}
                  {inc.createdAt ? `· Recorded ${new Date(inc.createdAt).toLocaleString()}` : ""}
                </div>
              </div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", fontSize: "0.8125rem", fontWeight: 500 }}>
                <span>Inspect timeline</span>
                <ArrowRight size={15} aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
