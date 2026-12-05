import { apiRequest } from "./client";
import {
  normalizeAnalysisResponse,
  normalizeIncidentList,
  normalizeIncidentReport,
} from "./schemas";
import type { AnalysisResult, IncidentReport, IncidentSummary } from "./types";
import {
  getDevPreviewAnalysis,
  getDevPreviewIncidents,
  isDevPreviewEnabled,
} from "@/services/devMocks/previewData";

export interface IncidentsLoadResult {
  items: IncidentSummary[];
  usingDevPreview: boolean;
}

export async function listIncidents(signal?: AbortSignal): Promise<IncidentsLoadResult> {
  try {
    const data = await apiRequest<unknown>("/api/v1/incidents/", { signal });
    const items = normalizeIncidentList(data);
    return { items, usingDevPreview: false };
  } catch (error) {
    if (isDevPreviewEnabled()) {
      return { items: getDevPreviewIncidents(), usingDevPreview: true };
    }
    throw error;
  }
}

export async function getIncidentDetail(
  incidentId: string,
  signal?: AbortSignal
): Promise<AnalysisResult> {
  const devFixture = getDevPreviewAnalysis(incidentId);
  if (devFixture) return devFixture;

  const data = await apiRequest<unknown>(`/api/v1/incidents/${encodeURIComponent(incidentId)}`, {
    signal,
  });
  return normalizeAnalysisResponse(data);
}

export async function generateIncidentReport(
  incidentId: string,
  signal?: AbortSignal
): Promise<IncidentReport> {
  if (incidentId.startsWith("inc-dev-") && isDevPreviewEnabled()) {
    return {
      incidentId,
      reportType: "threat_assessment (dev preview)",
      generatedAt: new Date().toISOString(),
      content:
        "DEVELOPMENT PREVIEW REPORT — Not an official filing. When connected to the live reporting endpoint, this action compiles evidence hashes and official cybercrime portal fields.",
      isDevPreview: true,
    };
  }
  const data = await apiRequest<unknown>(
    `/api/v1/incidents/${encodeURIComponent(incidentId)}/report`,
    { method: "POST", signal }
  );
  return normalizeIncidentReport(data);
}
