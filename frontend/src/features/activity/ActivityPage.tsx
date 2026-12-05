import { useEffect, useState } from "react";
import { History } from "lucide-react";
import { Link } from "react-router";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ServiceNotice } from "@/components/feedback/ServiceNotice";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fetchActivityHistory } from "@/services/api/modules";
import type { ActivityEvent } from "@/services/api/types";

const PAGE_SIZE = 10;

export function ActivityPage() {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetchActivityHistory(controller.signal)
      .then((res) => {
        setEvents(res.data);
        setNotice(res.notice ?? null);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Unable to load activity log.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const visible = events.slice(0, visibleCount);

  return (
    <div className="container" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div>
        <span className="eyebrow">Audit Log</span>
        <h1 style={{ margin: "0.25rem 0 0", fontSize: "1.5rem", fontWeight: 600 }}>
          Activity & History
        </h1>
      </div>

      {notice && <ServiceNotice tone="neutral" title="Activity Source" detail={notice} />}
      {error && <ServiceNotice tone="danger" title="Activity load failed" detail={error} />}

      {!loading && events.length === 0 ? (
        <EmptyState
          icon={<History size={20} />}
          title="No activity recorded yet"
          description="Submitted analyses, incident updates, and security actions will appear chronologically here."
        />
      ) : (
        <Card padding="md">
          <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
            {visible.map((ev) => (
              <div
                key={ev.id}
                className="surface-subdued"
                style={{
                  padding: "0.75rem 0.875rem",
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "0.75rem",
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: "0.9375rem" }}>
                    {ev.resourcePath ? <Link to={ev.resourcePath}>{ev.title}</Link> : ev.title}
                  </div>
                  <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
                    {ev.detail}
                  </div>
                  <div className="mono" style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                    {new Date(ev.timestamp).toLocaleString()}
                  </div>
                </div>
                <StatusBadge tone="neutral">{ev.status}</StatusBadge>
              </div>
            ))}
          </div>

          {visibleCount < events.length && (
            <div style={{ marginTop: "1rem", textAlign: "center" }}>
              <Button variant="secondary" size="sm" onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}>
                Load more activity ({events.length - visibleCount} remaining)
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
