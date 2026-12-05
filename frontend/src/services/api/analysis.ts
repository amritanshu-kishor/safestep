import { apiRequest, ApiError } from "./client";
import { normalizeAnalysisResponse } from "./schemas";
import type { AnalysisResult, HealthResponse } from "./types";
import { getDevPreviewAnalysis } from "@/services/devMocks/previewData";

export async function checkBackendHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiRequest<HealthResponse>("/health", { signal, skipAuth: true });
}

export async function analyzeText(text: string, signal?: AbortSignal): Promise<AnalysisResult> {
  const data = await apiRequest<unknown>("/api/v1/analyze/text", {
    method: "POST",
    body: { text },
    signal,
  });
  return normalizeAnalysisResponse(data);
}

export async function analyzeUrl(url: string, signal?: AbortSignal): Promise<AnalysisResult> {
  const data = await apiRequest<unknown>("/api/v1/analyze/url", {
    method: "POST",
    body: { url },
    signal,
  });
  return normalizeAnalysisResponse(data);
}

export async function analyzeAudio(
  file: File,
  notes?: string,
  signal?: AbortSignal
): Promise<AnalysisResult> {
  const form = new FormData();
  form.append("file", file);
  if (notes?.trim()) {
    form.append("context", notes.trim());
  }
  const data = await apiRequest<unknown>("/api/v1/analyze/audio", {
    method: "POST",
    body: form,
    signal,
  });
  return normalizeAnalysisResponse(data);
}

export async function analyzeDocument(
  file: File,
  issuerClaim?: string,
  signal?: AbortSignal
): Promise<AnalysisResult> {
  const form = new FormData();
  form.append("file", file);
  if (issuerClaim?.trim()) {
    form.append("claimed_issuer", issuerClaim.trim());
  }
  const data = await apiRequest<unknown>("/api/v1/analyze/document", {
    method: "POST",
    body: form,
    signal,
  });
  return normalizeAnalysisResponse(data);
}

export interface PaymentAnalysisInput {
  upiId: string;
  transactionId: string;
  amount?: string;
  context?: string;
}

export async function analyzePayment(
  input: PaymentAnalysisInput,
  signal?: AbortSignal
): Promise<AnalysisResult> {
  const data = await apiRequest<unknown>("/api/v1/analyze/payment", {
    method: "POST",
    body: {
      upi_id: input.upiId,
      transaction_id: input.transactionId,
      ...(input.amount ? { amount: input.amount } : {}),
      ...(input.context ? { context: input.context } : {}),
    },
    signal,
  });
  return normalizeAnalysisResponse(data);
}

export interface MultimodalAnalysisInput {
  text?: string;
  url?: string;
  upiId?: string;
  transactionId?: string;
  audioFile?: File | null;
  documentFile?: File | null;
}

export async function analyzeMultimodal(
  input: MultimodalAnalysisInput,
  signal?: AbortSignal
): Promise<AnalysisResult> {
  const form = new FormData();
  if (input.text?.trim()) form.append("text", input.text.trim());
  if (input.url?.trim()) form.append("url", input.url.trim());
  if (input.upiId?.trim()) form.append("upi_id", input.upiId.trim());
  if (input.transactionId?.trim()) form.append("transaction_id", input.transactionId.trim());
  if (input.audioFile) form.append("audio_file", input.audioFile);
  if (input.documentFile) form.append("document_file", input.documentFile);

  const data = await apiRequest<unknown>("/api/v1/analyze/multimodal", {
    method: "POST",
    body: form,
    signal,
  });
  return normalizeAnalysisResponse(data);
}

export async function getAnalysisById(
  analysisId: string,
  signal?: AbortSignal
): Promise<AnalysisResult> {
  const devFixture = getDevPreviewAnalysis(analysisId);
  if (devFixture) return devFixture;

  try {
    const data = await apiRequest<unknown>(`/api/v1/analysis/${encodeURIComponent(analysisId)}`, {
      signal,
    });
    return normalizeAnalysisResponse(data);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 405)) {
      const incidentData = await apiRequest<unknown>(
        `/api/v1/incidents/${encodeURIComponent(analysisId)}`,
        { signal }
      );
      return normalizeAnalysisResponse(incidentData);
    }
    throw error;
  }
}
