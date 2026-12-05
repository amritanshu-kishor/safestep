import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { routerConfig } from "@/app/routes/router";
import { AuthProvider } from "@/services/auth/AuthContext";
import { ThemeProvider } from "@/services/theme/ThemeContext";
import { AnalysisResultView } from "@/features/analysis/AnalysisResultView";
import { GuardianPage } from "@/features/guardian/GuardianPage";
import type { AnalysisResult } from "@/services/api/types";

function renderAtRoute(initialPath: string) {
  const router = createMemoryRouter(routerConfig, { initialEntries: [initialPath] });
  return render(
    <ThemeProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </ThemeProvider>
  );
}

describe("Routing & Authentication Protection", () => {
  afterEach(() => {
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("redirects unauthenticated users from /app/overview to /login", async () => {
    renderAtRoute("/app/overview");
    expect(await screen.findByRole("heading", { name: /sign in to sentinel/i })).toBeInTheDocument();
  });

  it("validates login inputs before making an API request", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    renderAtRoute("/login");

    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: "bad-email" } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: "short" } });
    fireEvent.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("renders public landing page hero with positioning statement", () => {
    renderAtRoute("/");
    expect(
      screen.getByRole("heading", { level: 1, name: /see the threat\. verify the source\. take control\./i })
    ).toBeInTheDocument();
  });
});

describe("Analysis Submission & Result Rendering", () => {
  afterEach(() => {
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("submits text analysis to backend API and renders separated assessment dimensions", async () => {
    window.sessionStorage.setItem(
      "ss_auth_session_v1",
      JSON.stringify({
        accessToken: "dev-preview-token-non-production",
        expiresAt: null,
        isDevPreview: true,
        user: { id: "1", email: "tester@scamshield.local", isActive: true, isDevPreview: true },
      })
    );

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          incident_id: "inc-9910",
          input_type: "text",
          threat_level: "HIGH",
          detection_confidence: 0.91,
          scam_category: "Authority Impersonation",
          verification_status: "SUSPICIOUS",
          threat_summary: "Urgent threat of digital arrest combined with isolated payment demand.",
          red_flags_detected: ["Coercive isolation demand", "Unverified police warrant claim"],
          evidence_references: ["msg://line-1"],
          immediate_actions: ["Hang up immediately", "Do not transfer money"],
          recommended_next_action: "Verify independently via official helpline.",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );

    renderAtRoute("/app/analyze/text");

    const textarea = await screen.findByLabelText(/suspicious message, sms, email, or call transcript/i);
    fireEvent.change(textarea, {
      target: { value: "Police department notice: pay fine within 1 hour to avoid arrest." },
    });
    fireEvent.click(screen.getByRole("button", { name: /run text analysis/i }));

    expect(await screen.findByText(/authority impersonation/i)).toBeInTheDocument();
    expect(screen.getByText("HIGH")).toBeInTheDocument();
    expect(screen.getByText("91% calibrated")).toBeInTheDocument();
    expect(screen.getByText(/suspicious \/ unconfirmed/i)).toBeInTheDocument();
    expect(screen.getByText(/coercive isolation demand/i)).toBeInTheDocument();
    expect(screen.getByText(/hang up immediately/i)).toBeInTheDocument();
  });

  it("clearly distinguishes uncalibrated confidence and stub responses in AnalysisResultView", () => {
    const stubResult: AnalysisResult = {
      analysisId: "inc-0001",
      incidentId: "inc-0001",
      inputType: "text",
      threatSeverity: "UNVERIFIED",
      detectionConfidence: null,
      verificationStatus: "UNVERIFIED",
      evidenceCompleteness: "UNKNOWN",
      scamCategory: null,
      threatSummary: "Text analysis not yet implemented",
      redFlagsDetected: [],
      evidenceReferences: [],
      immediateActions: ["Review message carefully"],
      recommendedNextAction: "Manual review recommended",
      contributingModules: [{ id: "text", label: "Text & Coercion NLP", status: "NOT_RUN" }],
      familyRelayPayload: null,
      evidencePreservation: null,
      uncertaintyNotes: ["No calibrated detection confidence score was returned."],
      createdAt: null,
      isBackendStub: true,
    };

    const router = createMemoryRouter([
      {
        path: "*",
        element: (
          <ThemeProvider>
            <AnalysisResultView result={stubResult} />
          </ThemeProvider>
        ),
      },
    ]);
    render(<RouterProvider router={router} />);

    expect(screen.getByText(/partial backend analysis engine/i)).toBeInTheDocument();
    expect(screen.getByText(/not calibrated \/ unavailable/i)).toBeInTheDocument();
    expect(screen.getByText("UNVERIFIED")).toBeInTheDocument();
  });
});

describe("Family Guardian Consent & Privacy Boundary", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("displays explicit consent boundary and disables alert dispatch without authorized contacts", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ detail: "Not Found" }), {
        status: 404,
        headers: { "content-type": "application/json" },
      })
    );

    const router = createMemoryRouter([{ path: "*", element: <GuardianPage /> }]);
    render(<RouterProvider router={router} />);

    await waitFor(() => {
      expect(screen.getByText(/never monitors phone calls, sms inboxes/i)).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /dispatch authorized alert/i })).toBeDisabled();
  });
});
