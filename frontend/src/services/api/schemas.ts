import { z } from "zod";
import type {
  AnalysisMode,
  AnalysisResult,
  ContributingModule,
  EvidenceCompleteness,
  IncidentReport,
  IncidentSummary,
  ModuleRunState,
  ThreatSeverity,
  VerificationState,
} from "./types";

const RawAnalysisSchema = z.object({
  incident_id: z.string(),
  input_type: z.string().default("text"),
  threat_level: z.string().nullable().optional(),
  detection_confidence: z.number().nullable().optional(),
  scam_category: z.string().nullable().optional(),
  verification_status: z.string().nullable().optional(),
  threat_summary: z.string().nullable().optional(),
  red_flags_detected: z.union([z.array(z.string()), z.string(), z.null()]).optional(),
  evidence_references: z.union([z.array(z.string()), z.string(), z.null()]).optional(),
  immediate_actions: z.union([z.array(z.string()), z.string(), z.null()]).optional(),
  voice_analysis: z.string().nullable().optional(),
  document_analysis: z.string().nullable().optional(),
  url_analysis: z.string().nullable().optional(),
  payment_analysis: z.string().nullable().optional(),
  recommended_next_action: z.string().nullable().optional(),
  family_relay_payload: z.string().nullable().optional(),
  evidence_preservation: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
});

const RawIncidentSummarySchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  incident_id: z.string(),
  input_type: z.string(),
  threat_level: z.string().nullable().optional(),
  scam_category: z.string().nullable().optional(),
  status: z.string().optional(),
  created_at: z.string().nullable().optional(),
});

const RawReportSchema = z.object({
  incident_id: z.string(),
  report_type: z.string().default("threat_assessment"),
  generated_at: z.string().nullable().optional(),
  content: z.string(),
});

function splitListField(value: string[] | string | null | undefined): string[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map((item) => item.trim()).filter(Boolean);
  }
  const trimmed = value.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((x) => String(x).trim()).filter(Boolean);
      }
    } catch {
      // Fall back to delimiter split
    }
  }
  const delimiter = trimmed.includes(";") ? ";" : ",";
  return trimmed
    .split(delimiter)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function normalizeSeverity(raw: string | null | undefined): ThreatSeverity {
  const upper = (raw ?? "UNVERIFIED").toUpperCase().trim();
  if (
    upper === "SAFE" ||
    upper === "LOW" ||
    upper === "MEDIUM" ||
    upper === "HIGH" ||
    upper === "CRITICAL" ||
    upper === "UNVERIFIED" ||
    upper === "INSUFFICIENT_INFO" ||
    upper === "FAILED"
  ) {
    return upper;
  }
  return "UNVERIFIED";
}

function normalizeModuleState(raw: string | null | undefined): ModuleRunState {
  const upper = (raw ?? "NOT_RUN").toUpperCase().trim();
  if (upper === "RUN" || upper === "COMPLETED") return "RUN";
  if (upper === "FAILED") return "FAILED";
  if (upper === "UNAVAILABLE") return "UNAVAILABLE";
  return "NOT_RUN";
}

function normalizeVerification(
  raw: string | null | undefined,
  severity: ThreatSeverity,
  isStub: boolean
): VerificationState {
  if (isStub && severity === "UNVERIFIED") {
    return "UNVERIFIED";
  }
  const upper = (raw ?? "UNVERIFIED").toUpperCase().trim();
  if (
    upper === "INDEPENDENTLY_CONFIRMED_LEGITIMATE" ||
    upper === "CONFIRMED_FRAUD" ||
    upper === "SUSPICIOUS" ||
    upper === "UNVERIFIED" ||
    upper === "UNAVAILABLE"
  ) {
    return upper;
  }
  return "UNVERIFIED";
}

function deriveCompleteness(modules: ContributingModule[], evidenceCount: number): EvidenceCompleteness {
  const ranCount = modules.filter((m) => m.status === "RUN").length;
  if (ranCount >= 2 && evidenceCount > 0) return "COMPLETE";
  if (ranCount >= 1) return "PARTIAL";
  if (evidenceCount > 0) return "MINIMAL";
  return "UNKNOWN";
}

export function normalizeAnalysisResponse(payload: unknown): AnalysisResult {
  const raw = RawAnalysisSchema.parse(payload);
  const summary = raw.threat_summary?.trim() || "No summary returned by analysis service.";
  const isBackendStub = /not yet (fully )?implemented/i.test(summary);
  const severity = normalizeSeverity(raw.threat_level);
  const redFlags = splitListField(raw.red_flags_detected);
  const evidenceRefs = splitListField(raw.evidence_references);
  const immediateActions = splitListField(raw.immediate_actions);

  const contributingModules: ContributingModule[] = [
    {
      id: "text",
      label: "Text & Coercion NLP",
      status: raw.input_type === "text" && !isBackendStub ? "RUN" : "NOT_RUN",
    },
    { id: "url", label: "URL & Domain Inspection", status: normalizeModuleState(raw.url_analysis) },
    { id: "voice", label: "Voice & Audio Analysis", status: normalizeModuleState(raw.voice_analysis) },
    { id: "document", label: "Document Forensics", status: normalizeModuleState(raw.document_analysis) },
    { id: "payment", label: "Payment & Beneficiary Check", status: normalizeModuleState(raw.payment_analysis) },
  ];

  const verificationStatus = normalizeVerification(raw.verification_status, severity, isBackendStub);
  const uncertaintyNotes: string[] = [];

  if (isBackendStub) {
    uncertaintyNotes.push(
      "The backend returned a stub assessment because this intelligence engine is still under active backend development."
    );
  }
  if (severity === "UNVERIFIED" && raw.verification_status === "INDEPENDENTLY_CONFIRMED_LEGITIMATE") {
    uncertaintyNotes.push(
      "Threat severity is unverified; external issuer verification has not independently cleared this item."
    );
  }
  if (raw.detection_confidence === 0 || raw.detection_confidence === null || raw.detection_confidence === undefined) {
    uncertaintyNotes.push("No calibrated detection confidence score was returned for this submission.");
  }

  return {
    analysisId: raw.incident_id,
    incidentId: raw.incident_id,
    inputType: (raw.input_type as AnalysisMode) || "text",
    threatSeverity: severity,
    detectionConfidence:
      typeof raw.detection_confidence === "number" && raw.detection_confidence > 0
        ? raw.detection_confidence
        : null,
    verificationStatus,
    evidenceCompleteness: deriveCompleteness(contributingModules, evidenceRefs.length),
    scamCategory: raw.scam_category ?? null,
    threatSummary: summary,
    redFlagsDetected: redFlags,
    evidenceReferences: evidenceRefs,
    immediateActions,
    recommendedNextAction: raw.recommended_next_action ?? null,
    contributingModules,
    familyRelayPayload:
      raw.family_relay_payload && raw.family_relay_payload !== "NOT_APPLICABLE"
        ? raw.family_relay_payload
        : null,
    evidencePreservation:
      raw.evidence_preservation && raw.evidence_preservation !== "NOT_RUN"
        ? raw.evidence_preservation
        : null,
    uncertaintyNotes,
    createdAt: raw.created_at ?? null,
    isBackendStub,
  };
}

export function normalizeIncidentList(payload: unknown): IncidentSummary[] {
  const list = z.array(RawIncidentSummarySchema).parse(payload);
  return list.map((item) => ({
    id: item.id,
    incidentId: item.incident_id,
    inputType: item.input_type,
    threatSeverity: normalizeSeverity(item.threat_level),
    scamCategory: item.scam_category ?? null,
    status:
      item.status === "investigating" || item.status === "reported" || item.status === "resolved"
        ? item.status
        : "open",
    createdAt: item.created_at ?? null,
  }));
}

export function normalizeIncidentReport(payload: unknown): IncidentReport {
  const raw = RawReportSchema.parse(payload);
  return {
    incidentId: raw.incident_id,
    reportType: raw.report_type,
    generatedAt: raw.generated_at ?? null,
    content: raw.content,
  };
}
