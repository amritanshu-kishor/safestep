import { useEffect, useState, type FormEvent } from "react";
import { Radar, Search } from "lucide-react";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ServiceNotice } from "@/components/feedback/ServiceNotice";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge, type SecurityTone } from "@/components/ui/StatusBadge";
import { fetchThreatIntelligence } from "@/services/api/modules";
import type { ThreatIntelligenceEntry } from "@/services/api/types";

function reputationTone(rep: ThreatIntelligenceEntry["reputation"]): SecurityTone {
  if (rep === "malicious") return "danger";
  if (rep === "suspicious") return "warning";
  if (rep === "clean") return "safe";
  return "neutral";
}

export function ThreatIntelligencePage() {
  const [query, setQuery] = useState("");
  const [entries, setEntries] = useState<ThreatIntelligenceEntry[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [endpointAvailable, setEndpointAvailable] = useState<boolean>(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadIntelligence = (search?: string, signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    fetchThreatIntelligence(search, signal)
      .then((res) => {
        setEntries(res.data);
        setEndpointAvailable(res.endpointAvailable);
        setNotice(res.notice ?? null);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Unable to query threat intelligence.");
      })
      .finally(() => {
        if (!signal?.aborted) setLoading(false);
      });
  };

  useEffect(() => {
    const controller = new AbortController();
    loadIntelligence("", controller.signal);
    return () => controller.abort();
  }, []);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    loadIntelligence(query);
  };

  return (
    <div className="container" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div>
        <span className="eyebrow">External Attribution</span>
        <h1 style={{ margin: "0.25rem 0 0", fontSize: "1.5rem", fontWeight: 600 }}>
          Threat Intelligence
        </h1>
        <p style={{ margin: "0.35rem 0 0", fontSize: "0.875rem", color: "var(--text-muted)" }}>
          Reputation indicators, source attribution, and verification timestamps returned by connected intelligence integrations.
        </p>
      </div>

      {notice && (
        <ServiceNotice
          tone={endpointAvailable ? "neutral" : "warning"}
          title={endpointAvailable ? "Intelligence Notice" : "External Intelligence Feeds Pending"}
          detail={notice}
        />
      )}

      {error && <ServiceNotice tone="danger" title="Intelligence lookup error" detail={error} />}

      <Card padding="md">
        <form onSubmit={handleSearch} style={{ display: "flex", gap: "0.625rem", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 260px" }}>
            <label htmlFor="intel-query" className="sr-only">
              Search domain, URL, or indicator
            </label>
            <input
              id="intel-query"
              type="text"
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by domain, URL, UPI handle, or fraud pattern..."
            />
          </div>
          <Button type="submit" variant="primary" loading={loading}>
            <Search size={15} aria-hidden="true" />
            <span>Query indicators</span>
          </Button>
        </form>
      </Card>

      {!loading && entries.length === 0 ? (
        <EmptyState
          icon={<Radar size={20} />}
          title="No verified threat intelligence records available"
          description="Only confirmed indicators from external integrations (such as Google Safe Browsing or URLhaus) appear here. When unavailable or inconclusive, Sentinel does not invent reputation records."
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {entries.map((entry) => (
            <Card key={entry.id} padding="md">
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                    <span className="mono" style={{ fontWeight: 600 }}>{entry.indicator}</span>
                    <span className="eyebrow">{entry.indicatorType}</span>
                  </div>
                  <p style={{ margin: "0.35rem 0 0", fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                    {entry.summary}
                  </p>
                  <div style={{ marginTop: "0.35rem", fontSize: "0.75rem", color: "var(--text-muted)" }}>
                    Source: {entry.source}{" "}
                    {entry.verifiedAt ? `· Verified ${new Date(entry.verifiedAt).toLocaleString()}` : "· Timestamp unavailable"}
                  </div>
                </div>
                <StatusBadge tone={reputationTone(entry.reputation)}>
                  {entry.reputation.toUpperCase()}
                </StatusBadge>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
