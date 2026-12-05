export type AnalysisMode =
  | "text"
  | "audio"
  | "document"
  | "url"
  | "payment"
  | "multimodal";

export type ThreatSeverity =
  | "SAFE"
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "CRITICAL"
  | "UNVERIFIED"
  | "INSUFFICIENT_INFO"
  | "FAILED";

export type VerificationState =
  | "INDEPENDENTLY_CONFIRMED_LEGITIMATE"
  | "CONFIRMED_FRAUD"
  | "SUSPICIOUS"
  | "UNVERIFIED"
  | "UNAVAILABLE";

export type EvidenceCompleteness = "COMPLETE" | "PARTIAL" | "MINIMAL" | "UNKNOWN";

export type ModuleRunState = "RUN" | "NOT_RUN" | "FAILED" | "UNAVAILABLE";

export interface ContributingModule {
  id: "voice" | "document" | "url" | "payment" | "text";
  label: string;
  status: ModuleRunState;
}

export interface AnalysisResult {
  analysisId: string;
  incidentId: string;
  inputType: AnalysisMode;
  threatSeverity: ThreatSeverity;
  detectionConfidence: number | null;
  verificationStatus: VerificationState;
  evidenceCompleteness: EvidenceCompleteness;
  scamCategory: string | null;
  threatSummary: string;
  redFlagsDetected: string[];
  evidenceReferences: string[];
  immediateActions: string[];
  recommendedNextAction: string | null;
  contributingModules: ContributingModule[];
  familyRelayPayload: string | null;
  evidencePreservation: string | null;
  uncertaintyNotes: string[];
  createdAt: string | null;
  isBackendStub: boolean;
  isDevPreview?: boolean;
}

export interface IncidentSummary {
  id: string;
  incidentId: string;
  inputType: AnalysisMode | string;
  threatSeverity: ThreatSeverity;
  scamCategory: string | null;
  status: "open" | "investigating" | "reported" | "resolved";
  createdAt: string | null;
  isDevPreview?: boolean;
}

export interface IncidentReport {
  incidentId: string;
  reportType: string;
  generatedAt: string | null;
  content: string;
  isDevPreview?: boolean;
}

export interface ThreatIntelligenceEntry {
  id: string;
  indicator: string;
  indicatorType: "domain" | "url" | "upi" | "pattern";
  reputation: "malicious" | "suspicious" | "clean" | "inconclusive";
  source: string;
  verifiedAt: string | null;
  summary: string;
  isDevPreview?: boolean;
}

export interface GuardianContact {
  id: string;
  name: string;
  relationship: string;
  channel: string;
  consentStatus: "authorized" | "pending" | "revoked";
  alertPreference: "critical_only" | "high_and_critical" | "all_suspicious";
  lastNotifiedAt: string | null;
  isDevPreview?: boolean;
}

export interface GuardianAlertRecord {
  id: string;
  contactId: string;
  contactName: string;
  incidentId: string | null;
  severity: ThreatSeverity;
  status: "sent" | "queued" | "failed";
  createdAt: string;
  summary: string;
  isDevPreview?: boolean;
}

export interface ActivityEvent {
  id: string;
  kind: "analysis" | "incident" | "guardian" | "security";
  title: string;
  detail: string;
  status: string;
  timestamp: string;
  resourcePath?: string;
  isDevPreview?: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName?: string;
  isActive: boolean;
  createdAt?: string;
  isDevPreview?: boolean;
}

export interface AuthSession {
  accessToken: string;
  user: UserProfile;
  expiresAt: string | null;
  isDevPreview?: boolean;
}

export interface UserSettings {
  notifyCriticalAlerts: boolean;
  notifyIncidentUpdates: boolean;
  guardianAutoRelay: boolean;
  retainEvidenceMetadata: boolean;
  sessionTimeoutMinutes: number;
}

export interface HealthResponse {
  status: string;
  environment?: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
