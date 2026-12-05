import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Clock } from "lucide-react";
import { Link, useParams } from "react-router";
import { ServiceNotice } from "@/components/feedback/ServiceNotice";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { AnalysisResultView } from "@/features/analysis/AnalysisResultView";
import { getIncidentDetail } from "@/services/api/incidents";
import type { AnalysisResult } from "@/services/api/types";

interface LocalNote {
  id: string;
  text: string;
  createdAt: string;
}

export function IncidentDetailPage() {
  const { incidentId = "" } = useParams();
  const [detail, setDetail] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [noteInput, setNoteInput] = useState("");
  const [notes, setNotes] = useState<LocalNote[]>([]);

  useEffect(() => {
    if (!incidentId) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    getIncidentDetail(incidentId, controller.signal)
      .then((res) => setDetail(res))
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Unable to load incident details.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [incidentId]);

  const handleAddNote = (e: FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    setNotes((prev) => [
      {
        id: String(Date.now()),
        text: noteInput.trim(),
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setNoteInput("");
  };

  return (
    <div className="container" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div>
        <Link to="/app/incidents" className="btn btn-ghost btn-sm" style={{ paddingLeft: 0 }}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back to Incidents</span>
        </Link>
      </div>

      {loading && (
        <Card padding="lg">
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Loading incident <span className="mono">{incidentId}</span>...
          </p>
        </Card>
      )}

      {error && !loading && (
        <ServiceNotice tone="danger" title="Incident could not be loaded" detail={error} />
      )}

      {detail && !loading && (
        <>
          <AnalysisResultView result={detail} />

          {/* Evidence Timeline & Case Notes */}
          <div className="grid-2" style={{ alignItems: "start" }}>
            <Card padding="md">
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.875rem" }}>
                <Clock size={17} aria-hidden="true" />
                <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 600 }}>Evidence Timeline</h3>
              </div>
              <ol style={{ margin: 0, paddingLeft: "1.25rem", display: "flex", flexDirection: "column", gap: "0.75rem", fontSize: "0.875rem" }}>
                <li>
                  <strong>Evidence submitted ({detail.inputType.toUpperCase()})</strong>
                  <div className="mono" style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                    {detail.createdAt ? new Date(detail.createdAt).toLocaleString() : "Timestamp not recorded"}
                  </div>
                </li>
                <li>
                  <strong>Assessment recorded: {detail.threatSeverity}</strong>
                  <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
                    {detail.threatSummary}
                  </div>
                </li>
                {notes.map((n) => (
                  <li key={n.id}>
                    <strong>Personal case note (session-local)</strong>
                    <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>{n.text}</div>
                    <div className="mono" style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                      {new Date(n.createdAt).toLocaleString()}
                    </div>
                  </li>
                ))}
              </ol>
            </Card>

            <Card padding="md">
              <h3 style={{ margin: "0 0 0.5rem", fontSize: "1rem", fontWeight: 600 }}>
                Incident Notes
              </h3>
              <p style={{ margin: "0 0 0.875rem", fontSize: "0.8125rem", color: "var(--text-muted)" }}>
                Record caller numbers, timestamps, or bank reference numbers for your report. Notes remain local to this session until backend note-persistence endpoints are connected.
              </p>
              <form onSubmit={handleAddNote} style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
                <textarea
                  className="textarea"
                  style={{ minHeight: "5rem" }}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add an observation or bank helpline confirmation..."
                  aria-label="Incident note"
                />
                <Button type="submit" variant="secondary" size="sm" style={{ alignSelf: "flex-start" }}>
                  Add timeline note
                </Button>
              </form>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
