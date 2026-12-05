import type {
  ActivityEvent,
  AnalysisResult,
  AuthSession,
  GuardianAlertRecord,
  GuardianContact,
  IncidentSummary,
  ThreatIntelligenceEntry,
} from "@/services/api/types";

const DEV_MOCK_STORAGE_KEY = "ss_dev_preview_enabled";

/**
 * Production builds can never enable development preview fixtures.
 */
export function isDevPreviewAvailable(): boolean {
  return Boolean(import.meta.env.DEV);
}

export function isDevPreviewEnabled(): boolean {
  if (!import.meta.env.DEV) return false;
  if (import.meta.env.VITE_ENABLE_DEV_MOCKS === "true") return true;
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(DEV_MOCK_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setDevPreviewEnabled(enabled: boolean): void {
  if (!import.meta.env.DEV || typeof window === "undefined") return;
  try {
    if (enabled) {
      window.sessionStorage.setItem(DEV_MOCK_STORAGE_KEY, "true");
    } else {
      window.sessionStorage.removeItem(DEV_MOCK_STORAGE_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
}

export function createDevPreviewSession(email = "analyst@scamshield.local"): AuthSession | null {
  if (!import.meta.env.DEV) return null;
  return {
    accessToken: "dev-preview-token-non-production",
    expiresAt: null,
    isDevPreview: true,
    user: {
      id: "dev-preview-user",
      email,
      fullName: "Development Preview Session",
      isActive: true,
      isDevPreview: true,
    },
  };
}

export function getDevPreviewIncidents(): IncidentSummary[] {
  if (!isDevPreviewEnabled()) return [];
  return [
    {
      id: "dev-1",
      incidentId: "inc-dev-0412",
      inputType: "text",
      threatSeverity: "HIGH",
      scamCategory: "Authority Impersonation (Dev Preview)",
      status: "investigating",
      createdAt: "2026-12-05T05:40:00Z",
      isDevPreview: true,
    },
    {
      id: "dev-2",
      incidentId: "inc-dev-0388",
      inputType: "url",
      threatSeverity: "MEDIUM",
      scamCategory: "Lookalike Banking Domain (Dev Preview)",
      status: "open",
      createdAt: "2026-12-04T18:15:00Z",
      isDevPreview: true,
    },
  ];
}

export function getDevPreviewAnalysis(id: string): AnalysisResult | null {
  if (!isDevPreviewEnabled()) return null;
  if (!id.startsWith("inc-dev-")) return null;
  return {
    analysisId: id,
    incidentId: id,
    inputType: "text",
    threatSeverity: "HIGH",
    detectionConfidence: 0.84,
    verificationStatus: "SUSPICIOUS",
    evidenceCompleteness: "PARTIAL",
    scamCategory: "Authority Impersonation (Dev Preview)",
    threatSummary:
      "DEVELOPMENT PREVIEW FIXTURE — Not a live backend threat assessment. Demonstrates how urgency coercion and isolated transfer demands are presented.",
    redFlagsDetected: [
      "Simulated urgency framing claiming imminent account freeze within 2 hours",
      "Request to move conversation off official channels",
    ],
    evidenceReferences: ["dev-fixture://message-body#L1-L4"],
    immediateActions: [
      "Do not transfer funds or share OTPs",
      "Verify independently using the official helpline on your card or statement",
    ],
    recommendedNextAction: "Contact official institution directly via verified number.",
    contributingModules: [
      { id: "text", label: "Text & Coercion NLP", status: "RUN" },
      { id: "url", label: "URL & Domain Inspection", status: "NOT_RUN" },
      { id: "voice", label: "Voice & Audio Analysis", status: "NOT_RUN" },
      { id: "document", label: "Document Forensics", status: "NOT_RUN" },
      { id: "payment", label: "Payment & Beneficiary Check", status: "NOT_RUN" },
    ],
    familyRelayPayload: "Dev preview relay draft: possible authority impersonation attempt flagged.",
    evidencePreservation: "Dev preview snapshot only",
    uncertaintyNotes: [
      "This record is a development-only UI fixture and does not represent a real backend verification.",
    ],
    createdAt: "2026-12-05T05:40:00Z",
    isBackendStub: false,
    isDevPreview: true,
  };
}

export function getDevPreviewIntelligence(): ThreatIntelligenceEntry[] {
  if (!isDevPreviewEnabled()) return [];
  return [
    {
      id: "intel-dev-1",
      indicator: "kyc-verify-support-example.invalid",
      indicatorType: "domain",
      reputation: "suspicious",
      source: "Dev Preview Fixture (RFC 2606 .invalid domain)",
      verifiedAt: "2026-12-05T05:30:00Z",
      summary: "Development-only sample showing lookalike KYC verification domain attribution.",
      isDevPreview: true,
    },
  ];
}

export function getDevPreviewContacts(): GuardianContact[] {
  if (!isDevPreviewEnabled()) return [];
  return [
    {
      id: "contact-dev-1",
      name: "Meera Nair (Dev Preview)",
      relationship: "Parent — Authorized Guardian",
      channel: "Verified email & SMS relay",
      consentStatus: "authorized",
      alertPreference: "high_and_critical",
      lastNotifiedAt: null,
      isDevPreview: true,
    },
  ];
}

export function getDevPreviewGuardianAlerts(): GuardianAlertRecord[] {
  if (!isDevPreviewEnabled()) return [];
  return [];
}

export function getDevPreviewActivity(): ActivityEvent[] {
  if (!isDevPreviewEnabled()) return [];
  return [
    {
      id: "act-dev-1",
      kind: "analysis",
      title: "Dev preview fixture loaded",
      detail: "Development-only preview mode active; live backend requests still run first.",
      status: "DEV_PREVIEW",
      timestamp: "2026-12-05T05:45:00Z",
      isDevPreview: true,
    },
  ];
}
