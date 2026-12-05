import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useParams } from "react-router";
import { ServiceNotice } from "@/components/feedback/ServiceNotice";
import { Card } from "@/components/ui/Card";
import { AnalysisResultView } from "@/features/analysis/AnalysisResultView";
import { getAnalysisById } from "@/services/api/analysis";
import type { AnalysisResult } from "@/services/api/types";

/**
 * Dedicated route view for `/app/analysis/:analysisId`.
 */
export function AnalysisDetailPage() {
  const { analysisId = "" } = useParams();
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!analysisId) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    getAnalysisById(analysisId, controller.signal)
      .then((data) => setResult(data))
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Unable to load analysis record.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [analysisId]);

  return (
    <div className="container" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div>
        <Link to="/app/analyze/text" className="btn btn-ghost btn-sm" style={{ paddingLeft: 0 }}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back to Analyze workspace</span>
        </Link>
      </div>

      {loading && (
        <Card padding="lg">
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Loading assessment <span className="mono">{analysisId}</span>...
          </p>
        </Card>
      )}

      {error && !loading && (
        <ServiceNotice tone="danger" title="Analysis record unavailable" detail={error} />
      )}

      {result && !loading && <AnalysisResultView result={result} />}
    </div>
  );
}
