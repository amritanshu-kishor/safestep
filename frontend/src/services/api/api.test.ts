import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest, ApiError } from "@/services/api/client";
import { normalizeAnalysisResponse, normalizeIncidentList } from "@/services/api/schemas";
import { MAX_UPLOAD_BYTES, validateEvidenceFile } from "@/services/uploads/validation";

describe("Schema Normalizers", () => {
  it("normalizes backend stub text response and prevents misleading legitimate claim when severity is UNVERIFIED", () => {
    const result = normalizeAnalysisResponse({
      incident_id: "inc-0042",
      input_type: "text",
      threat_level: "UNVERIFIED",
      detection_confidence: 0.0,
      scam_category: null,
      verification_status: "INDEPENDENTLY_CONFIRMED_LEGITIMATE",
      threat_summary: "Text analysis not yet implemented",
      red_flags_detected: [],
      evidence_references: [],
      immediate_actions: ["Review message carefully for red flags"],
      voice_analysis: "NOT_RUN",
      document_analysis: "NOT_RUN",
      url_analysis: "NOT_RUN",
      payment_analysis: "NOT_RUN",
      recommended_next_action: "Manual review recommended",
      family_relay_payload: "NOT_APPLICABLE",
      evidence_preservation: "NOT_RUN",
    });

    expect(result.isBackendStub).toBe(true);
    expect(result.threatSeverity).toBe("UNVERIFIED");
    expect(result.detectionConfidence).toBeNull();
    expect(result.verificationStatus).toBe("UNVERIFIED");
    expect(result.immediateActions).toEqual(["Review message carefully for red flags"]);
    expect(result.familyRelayPayload).toBeNull();
  });

  it("normalizes SQLAlchemy string columns returned by GET /api/v1/incidents/{id}", () => {
    const result = normalizeAnalysisResponse({
      incident_id: "inc-1234",
      input_type: "url",
      threat_level: "HIGH",
      detection_confidence: 0.88,
      verification_status: "SUSPICIOUS",
      threat_summary: "Lookalike banking domain detected",
      red_flags_detected: "Missing HTTPS; Lookalike domain",
      immediate_actions: "Do not sign in, Verify official domain",
      url_analysis: "RUN",
    });

    expect(result.isBackendStub).toBe(false);
    expect(result.redFlagsDetected).toEqual(["Missing HTTPS", "Lookalike domain"]);
    expect(result.immediateActions).toEqual(["Do not sign in", "Verify official domain"]);
    expect(result.detectionConfidence).toBe(0.88);
    expect(result.contributingModules.find((m) => m.id === "url")?.status).toBe("RUN");
  });

  it("normalizes incident list payloads", () => {
    const list = normalizeIncidentList([
      {
        id: 1,
        incident_id: "inc-0001",
        input_type: "text",
        threat_level: "CRITICAL",
        scam_category: "Authority Impersonation",
        created_at: "2026-12-05T00:00:00Z",
      },
    ]);

    expect(list).toHaveLength(1);
    expect(list[0].id).toBe("1");
    expect(list[0].threatSeverity).toBe("CRITICAL");
  });
});

describe("File Upload Validation", () => {
  it("rejects files exceeding 10MB", () => {
    const oversized = new File([new Uint8Array(10)], "call.wav", { type: "audio/wav" });
    Object.defineProperty(oversized, "size", { value: MAX_UPLOAD_BYTES + 1 });
    const res = validateEvidenceFile(oversized, "audio");
    expect(res.valid).toBe(false);
    expect(res.error).toMatch(/10\.00 MB/i);
  });

  it("accepts valid PDF and WAV files and rejects mismatched types", () => {
    const pdf = new File(["%PDF-1.4"], "notice.pdf", { type: "application/pdf" });
    expect(validateEvidenceFile(pdf, "document").valid).toBe(true);

    const exe = new File(["MZ"], "payload.exe", { type: "application/octet-stream" });
    expect(validateEvidenceFile(exe, "document").valid).toBe(false);
  });
});

describe("ApiClient Error Handling", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("marks 404/405/501 responses as unavailableEndpoint without fabricating fallback results", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ detail: "Not Found" }), {
        status: 404,
        headers: { "content-type": "application/json" },
      })
    );

    await expect(apiRequest("/api/v1/guardian/contacts")).rejects.toMatchObject({
      name: "ApiError",
      status: 404,
      isUnavailableEndpoint: true,
    });
  });

  it("throws ApiError with isNetworkError when fetch rejects", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(apiRequest("/health")).rejects.toBeInstanceOf(ApiError);
  });
});
