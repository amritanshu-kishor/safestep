import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import {
  FileText,
  Globe,
  Layers,
  MessageSquare,
  Mic,
  QrCode,
  Upload,
} from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router";
import { ServiceNotice } from "@/components/feedback/ServiceNotice";
import { SentinelMascot } from "@/components/mascot/SentinelMascot";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { AnalysisResultView } from "@/features/analysis/AnalysisResultView";
import {
  analyzeAudio,
  analyzeDocument,
  analyzeMultimodal,
  analyzePayment,
  analyzeText,
  analyzeUrl,
} from "@/services/api/analysis";
import { ApiError } from "@/services/api/client";
import type { AnalysisMode, AnalysisResult } from "@/services/api/types";
import { useTheme } from "@/services/theme/ThemeContext";
import { formatBytes, validateEvidenceFile } from "@/services/uploads/validation";

const MODES: Array<{ id: AnalysisMode; label: string; path: string; icon: typeof MessageSquare }> = [
  { id: "text", label: "Text & Messages", path: "/app/analyze/text", icon: MessageSquare },
  { id: "url", label: "URL & Links", path: "/app/analyze/url", icon: Globe },
  { id: "document", label: "Documents", path: "/app/analyze/document", icon: FileText },
  { id: "audio", label: "Audio & Voice", path: "/app/analyze/audio", icon: Mic },
  { id: "payment", label: "Payment", path: "/app/analyze/payment", icon: QrCode },
  { id: "multimodal", label: "Multimodal", path: "/app/analyze/multimodal", icon: Layers },
];

export function AnalyzeWorkspacePage({ mode }: { mode: AnalysisMode }) {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const abortRef = useRef<AbortController | null>(null);

  // Form states
  const [textInput, setTextInput] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioNotes, setAudioNotes] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docIssuer, setDocIssuer] = useState("");
  const [docPreviewUrl, setDocPreviewUrl] = useState<string | null>(null);
  const [docTextPreview, setDocTextPreview] = useState<string | null>(null);
  const [upiId, setUpiId] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentContext, setPaymentContext] = useState("");
  const [dragActive, setDragActive] = useState(false);

  // Submission states
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<{ message: string; unavailable: boolean } | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);

  useEffect(() => {
    setValidationError(null);
    setApiError(null);
    setResult(null);
    abortRef.current?.abort();
  }, [mode]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!docFile) {
      setDocPreviewUrl(null);
      setDocTextPreview(null);
      return;
    }
    if (docFile.type.startsWith("image/")) {
      const url = URL.createObjectURL(docFile);
      setDocPreviewUrl(url);
      setDocTextPreview(null);
      return () => URL.revokeObjectURL(url);
    }
    setDocPreviewUrl(null);
    if (docFile.type === "text/plain" || docFile.type === "application/json") {
      docFile
        .slice(0, 4000)
        .text()
        .then((txt) => setDocTextPreview(txt))
        .catch(() => setDocTextPreview(null));
    } else {
      setDocTextPreview(null);
    }
  }, [docFile]);

  const handleFilePicked = (file: File | undefined, kind: "audio" | "document") => {
    setValidationError(null);
    if (!file) return;
    const check = validateEvidenceFile(file, kind);
    if (!check.valid) {
      setValidationError(check.error ?? "Invalid file selected.");
      return;
    }
    if (kind === "audio") setAudioFile(file);
    else setDocFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, kind: "audio" | "document") => {
    e.preventDefault();
    setDragActive(false);
    handleFilePicked(e.dataTransfer.files?.[0], kind);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setApiError(null);
    setResult(null);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (mode === "text") {
        if (textInput.trim().length < 5) {
          setValidationError("Enter at least 5 characters of suspicious text to analyze.");
          return;
        }
        setSubmitting(true);
        const res = await analyzeText(textInput.trim(), controller.signal);
        setResult(res);
      } else if (mode === "url") {
        const candidate = urlInput.trim();
        if (!candidate) {
          setValidationError("Enter a URL or link to inspect.");
          return;
        }
        try {
          const parsed = new URL(candidate.includes("://") ? candidate : `https://${candidate}`);
          if (!parsed.hostname) throw new Error("Missing host");
        } catch {
          setValidationError("Enter a valid URL (for example, https://example.com/verify).");
          return;
        }
        setSubmitting(true);
        const res = await analyzeUrl(candidate, controller.signal);
        setResult(res);
      } else if (mode === "audio") {
        if (!audioFile) {
          setValidationError("Select a supported WAV or MP3 recording to analyze.");
          return;
        }
        setSubmitting(true);
        const res = await analyzeAudio(audioFile, audioNotes, controller.signal);
        setResult(res);
      } else if (mode === "document") {
        if (!docFile) {
          setValidationError("Select a PDF, image, or text document to inspect.");
          return;
        }
        setSubmitting(true);
        const res = await analyzeDocument(docFile, docIssuer, controller.signal);
        setResult(res);
      } else if (mode === "payment") {
        if (!upiId.trim()) {
          setValidationError("Enter a UPI ID or payment beneficiary identifier.");
          return;
        }
        if (!transactionId.trim()) {
          setValidationError("Enter a transaction or reference identifier.");
          return;
        }
        setSubmitting(true);
        const res = await analyzePayment(
          {
            upiId: upiId.trim(),
            transactionId: transactionId.trim(),
            amount: amount.trim() || undefined,
            context: paymentContext.trim() || undefined,
          },
          controller.signal
        );
        setResult(res);
      } else if (mode === "multimodal") {
        const hasAny =
          Boolean(textInput.trim()) ||
          Boolean(urlInput.trim()) ||
          Boolean(upiId.trim()) ||
          Boolean(audioFile) ||
          Boolean(docFile);
        if (!hasAny) {
          setValidationError("Provide at least two or more evidence items to run a combined investigation.");
          return;
        }
        setSubmitting(true);
        const res = await analyzeMultimodal(
          {
            text: textInput,
            url: urlInput,
            upiId,
            transactionId,
            audioFile,
            documentFile: docFile,
          },
          controller.signal
        );
        setResult(res);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (err instanceof ApiError) {
        setApiError({
          message: err.isUnavailableEndpoint
            ? `The backend endpoint for ${mode} analysis is not yet mounted (${err.status}). No fake assessment has been generated.`
            : err.message,
          unavailable: err.isUnavailableEndpoint,
        });
      } else {
        setApiError({
          message: err instanceof Error ? err.message : "Analysis request failed.",
          unavailable: false,
        });
      }
    } finally {
      if (!controller.signal.aborted) {
        setSubmitting(false);
      }
    }
  };

  return (
    <div className="container" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {/* Workspace Header */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "1rem",
        }}
      >
        <div>
          <span className="eyebrow">Analysis Workspace</span>
          <h1 style={{ margin: "0.25rem 0 0", fontSize: "1.5rem", fontWeight: 600, letterSpacing: "-0.02em" }}>
            Inspect suspicious evidence
          </h1>
        </div>
        {submitting && (
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <SentinelMascot
              state="processing"
              variant="compact"
              background={theme === "dark" ? "#08090B" : "#F7F8FA"}
              follow="off"
            />
            <Button variant="secondary" size="sm" onClick={() => abortRef.current?.abort()}>
              Cancel request
            </Button>
          </div>
        )}
      </div>

      {/* Mode Switcher */}
      <nav aria-label="Analysis modes" style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
        {MODES.map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <NavLink
              key={m.id}
              to={m.path}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.45rem",
                padding: "0.5rem 0.875rem",
                borderRadius: "var(--radius-sm)",
                border: `1px solid ${active ? "var(--btn-primary-bg)" : "var(--border-default)"}`,
                background: active ? "var(--btn-primary-bg)" : "var(--bg-surface)",
                color: active ? "var(--btn-primary-fg)" : "var(--text-secondary)",
                fontSize: "0.875rem",
                fontWeight: 500,
              }}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{m.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Submission Form */}
      <Card padding="lg">
        <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {(mode === "text" || mode === "multimodal") && (
            <div>
              <label htmlFor="analyze-text-input" className="field-label">
                Suspicious message, SMS, email, or call transcript
              </label>
              <textarea
                id="analyze-text-input"
                className="textarea"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Paste the exact message text received (e.g., urgent bank notice, courier claim, or authority demand)..."
              />
              <div className="field-hint">
                Supported inputs: SMS, WhatsApp/chat logs, email bodies, and manual call transcripts.
              </div>
            </div>
          )}

          {(mode === "url" || mode === "multimodal") && (
            <div>
              <label htmlFor="analyze-url-input" className="field-label">
                Suspicious URL or link
              </label>
              <input
                id="analyze-url-input"
                type="url"
                className="input mono"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example-verification.invalid/login"
              />
              <div className="field-hint">
                Links are inspected statically and remotely by the backend; Sentinel will never open or auto-navigate to the URL in your browser.
              </div>
            </div>
          )}

          {(mode === "audio" || mode === "multimodal") && (
            <div>
              <label className="field-label" htmlFor="audio-file-input">
                Audio recording (WAV or MP3, max 10 MB)
              </label>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => handleDrop(e, "audio")}
                style={{
                  border: `1.5px dashed ${dragActive ? "var(--ss-black)" : "var(--border-strong)"}`,
                  borderRadius: "var(--radius-md)",
                  padding: "1.25rem",
                  background: "var(--bg-surface-subdued)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.5rem",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
                  <Upload size={17} aria-hidden="true" />
                  <input
                    id="audio-file-input"
                    type="file"
                    accept="audio/wav,audio/mpeg,audio/mp3,.wav,.mp3"
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      handleFilePicked(e.target.files?.[0], "audio")
                    }
                  />
                </div>
                {audioFile && (
                  <div className="mono" style={{ fontSize: "0.8125rem", color: "var(--text-primary)" }}>
                    Selected: {audioFile.name} ({formatBytes(audioFile.size)} · {audioFile.type || "audio"})
                  </div>
                )}
              </div>
              {mode === "audio" && (
                <div style={{ marginTop: "0.75rem" }}>
                  <label htmlFor="audio-notes" className="field-label">
                    Caller claim / context (optional)
                  </label>
                  <input
                    id="audio-notes"
                    type="text"
                    className="input"
                    value={audioNotes}
                    onChange={(e) => setAudioNotes(e.target.value)}
                    placeholder="e.g., Claimed to be calling from bank fraud desk"
                  />
                </div>
              )}
              <div className="field-hint">
                Transcription analysis and acoustic spoofing indicators are separated; suspicion is never presented as definitive voice-cloning proof.
              </div>
            </div>
          )}

          {(mode === "document" || mode === "multimodal") && (
            <div>
              <label className="field-label" htmlFor="doc-file-input">
                Document or notice (PDF, PNG, JPEG, TXT, HTML, JSON — max 10 MB)
              </label>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => handleDrop(e, "document")}
                style={{
                  border: `1.5px dashed ${dragActive ? "var(--ss-black)" : "var(--border-strong)"}`,
                  borderRadius: "var(--radius-md)",
                  padding: "1.25rem",
                  background: "var(--bg-surface-subdued)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.5rem",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
                  <Upload size={17} aria-hidden="true" />
                  <input
                    id="doc-file-input"
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.txt,.html,.json,application/pdf,image/png,image/jpeg,text/plain"
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      handleFilePicked(e.target.files?.[0], "document")
                    }
                  />
                </div>
                {docFile && (
                  <div className="mono" style={{ fontSize: "0.8125rem" }}>
                    Selected: {docFile.name} ({formatBytes(docFile.size)})
                  </div>
                )}
                {docPreviewUrl && (
                  <img
                    src={docPreviewUrl}
                    alt="Selected document preview"
                    style={{ maxHeight: 180, width: "auto", borderRadius: "var(--radius-xs)", border: "1px solid var(--border-default)" }}
                  />
                )}
                {docTextPreview && (
                  <pre
                    className="mono"
                    style={{
                      margin: 0,
                      padding: "0.75rem",
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border-default)",
                      borderRadius: "var(--radius-xs)",
                      maxHeight: 140,
                      overflow: "auto",
                      fontSize: "0.75rem",
                    }}
                  >
                    {docTextPreview}
                  </pre>
                )}
              </div>
              {mode === "document" && (
                <div style={{ marginTop: "0.75rem" }}>
                  <label htmlFor="doc-issuer" className="field-label">
                    Claimed issuing organization (optional)
                  </label>
                  <input
                    id="doc-issuer"
                    type="text"
                    className="input"
                    value={docIssuer}
                    onChange={(e) => setDocIssuer(e.target.value)}
                    placeholder="e.g., Regional Cyber Cell, Bank Compliance Department"
                  />
                </div>
              )}
              <div className="field-hint">
                Document layout and text inspection remain distinct from independent verification with the claimed issuer.
              </div>
            </div>
          )}

          {(mode === "payment" || mode === "multimodal") && (
            <div className="grid-2">
              <div>
                <label htmlFor="payment-upi" className="field-label">
                  UPI ID or beneficiary handle
                </label>
                <input
                  id="payment-upi"
                  type="text"
                  className="input mono"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="beneficiary@provider"
                />
              </div>
              <div>
                <label htmlFor="payment-tx" className="field-label">
                  Transaction or request reference ID
                </label>
                <input
                  id="payment-tx"
                  type="text"
                  className="input mono"
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="TXN-984210"
                />
              </div>
              {mode === "payment" && (
                <>
                  <div>
                    <label htmlFor="payment-amount" className="field-label">
                      Requested amount (optional)
                    </label>
                    <input
                      id="payment-amount"
                      type="text"
                      className="input"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="e.g., 14500 INR"
                    />
                  </div>
                  <div>
                    <label htmlFor="payment-context" className="field-label">
                      Reason given by requester (optional)
                    </label>
                    <input
                      id="payment-context"
                      type="text"
                      className="input"
                      value={paymentContext}
                      onChange={(e) => setPaymentContext(e.target.value)}
                      placeholder="e.g., Urgent customs clearance fee"
                    />
                  </div>
                </>
              )}
              <div style={{ gridColumn: "1 / -1" }} className="field-hint">
                Security rule: Never enter UPI PINs, OTPs, CVV codes, or banking passwords here.
              </div>
            </div>
          )}

          {validationError && (
            <ServiceNotice tone="warning" title="Input check" detail={validationError} />
          )}

          {apiError && (
            <ServiceNotice
              tone={apiError.unavailable ? "neutral" : "danger"}
              title={apiError.unavailable ? "Analysis Module Pending Backend" : "Analysis Request Failed"}
              detail={apiError.message}
            />
          )}

          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.75rem" }}>
            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
              Results appear only after backend confirmation.
            </span>
            <Button type="submit" loading={submitting}>
              {submitting ? "Running analysis..." : `Run ${mode} analysis`}
            </Button>
          </div>
        </form>
      </Card>

      {/* Confirmed Backend Result */}
      {result && (
        <section aria-label="Analysis result">
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "0.5rem" }}>
            <Link
              to={`/app/analysis/${result.analysisId}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(`/app/analysis/${result.analysisId}`);
              }}
              style={{ fontSize: "0.8125rem", fontWeight: 500 }}
            >
              Open permanent result view ({result.analysisId})
            </Link>
          </div>
          <AnalysisResultView result={result} />
        </section>
      )}
    </div>
  );
}
