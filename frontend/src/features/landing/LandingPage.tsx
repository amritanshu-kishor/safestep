import {
  ArrowRight,
  CheckCircle2,
  FileWarning,
  Globe,
  Lock,
  MessageSquareWarning,
  Mic,
  QrCode,
  Shield,
  ShieldAlert,
  Users,
} from "lucide-react";
import { Link } from "react-router";
import { DotScatter } from "@/components/animation/DotScatter";
import { SmokyText } from "@/components/animation/SmokyText";
import MarbleSprite from "@/components/mascot/SentinelMascot";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAuth } from "@/services/auth/AuthContext";
import { useTheme } from "@/services/theme/ThemeContext";

const THREAT_CATEGORIES = [
  {
    icon: ShieldAlert,
    title: "Digital Arrest & Authority Impersonation",
    description:
      "Detects coercion scripts impersonating police, courts, tax authorities, or regulators demanding immediate compliance or isolation.",
  },
  {
    icon: Mic,
    title: "Voice & Emergency Spoofing",
    description:
      "Separates transcription analysis from acoustic indicators and explicitly avoids claiming voice-cloning proof without corroboration.",
  },
  {
    icon: FileWarning,
    title: "Forged Warrants & Notices",
    description:
      "Inspects PDFs and images for structural inconsistencies while keeping content inspection distinct from official issuer verification.",
  },
  {
    icon: Globe,
    title: "Lookalike & Phishing Domains",
    description:
      "Evaluates suspicious links safely in isolation without automatic navigation, surfacing domain age and reputation checks.",
  },
  {
    icon: QrCode,
    title: "Payment & Beneficiary Fraud",
    description:
      "Reviews suspicious payment requests, UPI identifiers, and beneficiary mismatches without ever asking for PINs or OTPs.",
  },
  {
    icon: Users,
    title: "Multi-Channel Escalation",
    description:
      "Correlates messages, voice recordings, documents, links, and payment demands inside one unified investigation.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Submit suspicious evidence safely",
    detail: "Paste a message, check a URL, or upload an audio file or PDF without opening unsafe links.",
  },
  {
    step: "02",
    title: "Inspect across specialized engines",
    detail: "Each evidence modality runs through dedicated extraction and rule/intelligence checks.",
  },
  {
    step: "03",
    title: "Read separated, honest conclusions",
    detail: "Severity, confidence, verification status, and evidence gaps are always reported independently.",
  },
  {
    step: "04",
    title: "Respond and notify trusted family",
    detail: "Follow clear next actions, preserve evidence, and alert authorized contacts when needed.",
  },
];

/**
 * Public-facing ScamShield Sentinel landing page supporting full Dark & Light themes,
 * top VenomButton theme switcher, MarbleSprite hero, and DotScatter typography reveals.
 */
export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const { theme } = useTheme();
  const primaryDestination = isAuthenticated ? "/app/overview" : "/register";
  const heroBg = theme === "dark" ? "#08090B" : "#F7F8FA";
  const headingInk = theme === "dark" ? "#FFFFFF" : "#08090B";

  return (
    <div style={{ background: "var(--bg-page)", color: "var(--text-primary)" }}>
      {/* Public Navigation with Top Venom Theme Switcher */}
      <header
        style={{
          background: "var(--bg-header)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          borderBottom: "1px solid var(--border-subtle)",
          position: "sticky",
          top: 0,
          zIndex: 30,
        }}
      >
        <div
          className="container"
          style={{
            height: 64,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
          }}
        >
          <Link
            to="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.625rem",
              fontWeight: 600,
              fontSize: "0.9375rem",
              color: "var(--text-primary)",
            }}
          >
            <Shield size={18} aria-hidden="true" />
            <span>ScamShield Sentinel</span>
          </Link>

          <nav
            aria-label="Public navigation"
            style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
          >
            <a href="#how-it-works" className="btn btn-ghost btn-sm">
              How it works
            </a>
            <a href="#privacy" className="btn btn-ghost btn-sm">
              Privacy
            </a>
            <ThemeToggle />
            <Link
              to={isAuthenticated ? "/app/overview" : "/login"}
              className="btn btn-secondary btn-sm"
            >
              {isAuthenticated ? "Open Workspace" : "Sign in"}
            </Link>
            <Link to={primaryDestination} className="btn btn-primary btn-sm">
              Get started
            </Link>
          </nav>
        </div>
      </header>

      {/* 1. Hero Section */}
      <section
        style={{
          background: "var(--bg-page)",
          color: "var(--text-primary)",
          paddingBlock: "clamp(3.5rem, 7vw, 6rem)",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <div
          className="container"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
            alignItems: "center",
            gap: "2.5rem",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            <span className="eyebrow">Personal Cyber-Fraud Defense</span>
            <SmokyText
              as="h1"
              text="See the threat. Verify the source. Take control."
              color={headingInk}
              appearTrigger="default"
              animationMode="multiLine"
              intensity={8}
              appearTransition={{ type: "tween", ease: "easeOut", duration: 1.35, delay: 0 }}
              className="display-title"
              style={{
                fontSize: "clamp(2.25rem, 4.5vw, 3.625rem)",
              }}
            />
            <p
              style={{
                margin: 0,
                fontSize: "1.0625rem",
                lineHeight: 1.6,
                color: "var(--text-secondary)",
                maxWidth: 540,
              }}
            >
              ScamShield Sentinel helps individuals and families examine suspicious messages, calls,
              documents, links, and payment requests with calm, explainable evidence before acting.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "0.25rem" }}>
              <Link to={primaryDestination} className="btn btn-primary btn-lg">
                <span>{isAuthenticated ? "Go to Dashboard" : "Get started"}</span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <a href="#how-it-works" className="btn btn-secondary btn-lg">
                Explore the platform
              </a>
            </div>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "1.25rem",
                marginTop: "0.5rem",
                fontSize: "0.8125rem",
                color: "var(--text-muted)",
              }}
            >
              <span>Security without noise</span>
              <span>Clarity under pressure</span>
              <span>Consent-first family alerts</span>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "center" }}>
            <div style={{ width: "100%", maxWidth: 380, aspectRatio: "1 / 1" }}>
              <MarbleSprite
                face="eyes"
                background={heroBg}
                scale={92}
                spriteColor="#1400F6"
                frost={5}
                follow="page"
                reach={10}
                lean={10}
                blink={10}
                float={15}
                variant="hero"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Product Introduction */}
      <section
        style={{
          paddingBlock: "4rem",
          borderBottom: "1px solid var(--border-subtle)",
          background: "var(--bg-surface)",
        }}
      >
        <div className="container" style={{ maxWidth: 880 }}>
          <span className="eyebrow">Why Sentinel Exists</span>
          <SmokyText
            as="h2"
            text="Built for calm decisions when a scammer tries to rush you."
            color={headingInk}
            appearTrigger="scroll"
            animationMode="multiLine"
            intensity={7}
            className="section-heading"
            style={{ marginTop: "0.5rem" }}
          />
          <p
            style={{
              marginTop: "1rem",
              fontSize: "1.0625rem",
              color: "var(--text-secondary)",
              lineHeight: 1.65,
            }}
          >
            Modern digital fraud rarely relies on a single trick. Attackers combine urgent messages,
            spoofed phone calls, forged PDF notices, lookalike links, and payment requests to isolate
            their target. ScamShield Sentinel brings every piece of evidence into one clear workspace
            and distinguishes confirmed facts from uncertainty.
          </p>
        </div>
      </section>

      {/* 3. Threat Categories */}
      <section style={{ paddingBlock: "4rem", background: "var(--bg-page)" }}>
        <div className="container">
          <div style={{ maxWidth: 640, marginBottom: "2rem" }}>
            <span className="eyebrow">Threat Coverage</span>
            <DotScatter
              as="h2"
              text="Recognizing modern fraud patterns across channels."
              intensity="subtle"
              className="section-heading"
              style={{ marginTop: "0.5rem" }}
            />
          </div>

          <div className="grid-3">
            {THREAT_CATEGORIES.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} padding="md">
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: "var(--radius-sm)",
                      background: "var(--bg-surface-subdued)",
                      border: "1px solid var(--border-subtle)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      marginBottom: "0.875rem",
                    }}
                  >
                    <Icon size={17} aria-hidden="true" />
                  </div>
                  <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 600 }}>{item.title}</h3>
                  <p
                    style={{
                      margin: "0.5rem 0 0",
                      fontSize: "0.875rem",
                      color: "var(--text-secondary)",
                      lineHeight: 1.55,
                    }}
                  >
                    {item.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. How ScamShield Works */}
      <section
        id="how-it-works"
        style={{
          paddingBlock: "4rem",
          background: "var(--bg-surface)",
          borderTop: "1px solid var(--border-subtle)",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <div className="container">
          <div style={{ maxWidth: 640, marginBottom: "2rem" }}>
            <span className="eyebrow">How It Works</span>
            <SmokyText
              as="h2"
              text="Four disciplined steps from suspicion to action."
              color={headingInk}
              appearTrigger="scroll"
              animationMode="multiLine"
              intensity={7}
              className="section-heading"
              style={{ marginTop: "0.5rem" }}
            />
          </div>

          <div className="grid-4">
            {WORKFLOW_STEPS.map((item) => (
              <Card key={item.step} variant="subdued" padding="md">
                <div className="mono" style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>
                  {item.step}
                </div>
                <h3 style={{ margin: "0.5rem 0 0.375rem", fontSize: "0.9375rem", fontWeight: 600 }}>
                  {item.title}
                </h3>
                <p
                  style={{
                    margin: 0,
                    fontSize: "0.875rem",
                    color: "var(--text-secondary)",
                    lineHeight: 1.55,
                  }}
                >
                  {item.detail}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Multimodal Detection Capabilities */}
      <section style={{ paddingBlock: "4rem", background: "var(--bg-page)" }}>
        <div className="container">
          <div style={{ maxWidth: 660, marginBottom: "2rem" }}>
            <span className="eyebrow">Multimodal Workspace</span>
            <DotScatter
              as="h2"
              text="Six specialized inspection modes, one incident record."
              intensity="subtle"
              className="section-heading"
              style={{ marginTop: "0.5rem" }}
            />
          </div>

          <div className="grid-3">
            {[
              { name: "Text & Messages", desc: "SMS, email, and chat coercion analysis." },
              { name: "Voice & Audio", desc: "Transcription separated from acoustic spoof checks." },
              { name: "Documents", desc: "PDF and image forensics distinct from issuer verification." },
              { name: "URLs & Domains", desc: "Safe remote inspection with zero auto-redirects." },
              { name: "Payment Requests", desc: "Beneficiary & handle checks without credential capture." },
              { name: "Multimodal Case", desc: "Link related evidence into a single investigation." },
            ].map((mode) => (
              <Card key={mode.name} padding="md">
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: 600 }}>
                  <MessageSquareWarning size={16} aria-hidden="true" />
                  <span>{mode.name}</span>
                </div>
                <p style={{ margin: "0.5rem 0 0", fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                  {mode.desc}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Explainable Threat Assessment */}
      <section
        style={{
          paddingBlock: "4rem",
          background: "var(--bg-surface)",
          borderTop: "1px solid var(--border-subtle)",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <div className="container">
          <div className="grid-2" style={{ alignItems: "center", gap: "2rem" }}>
            <div>
              <span className="eyebrow">Explainable Output</span>
              <SmokyText
                as="h2"
                text="We never collapse uncertainty into a single score."
                color={headingInk}
                appearTrigger="scroll"
                animationMode="multiLine"
                intensity={7}
                className="section-heading"
                style={{ marginTop: "0.5rem" }}
              />
              <p style={{ marginTop: "1rem", color: "var(--text-secondary)", lineHeight: 1.6 }}>
                Every assessment keeps threat severity, model confidence, independent source
                verification, evidence completeness, and recommended steps separate so you always
                know what is confirmed and what still needs verification.
              </p>
            </div>

            <Card variant="subdued" padding="lg">
              <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>Threat Severity</span>
                  <StatusBadge tone="danger">HIGH RISK</StatusBadge>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>Verification Status</span>
                  <StatusBadge tone="warning">UNVERIFIED ISSUER</StatusBadge>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>Evidence Completeness</span>
                  <StatusBadge tone="neutral">PARTIAL (1 OF 5 MODULES)</StatusBadge>
                </div>
                <div
                  style={{
                    borderTop: "1px solid var(--border-default)",
                    paddingTop: "0.75rem",
                    fontSize: "0.8125rem",
                    color: "var(--text-secondary)",
                  }}
                >
                  Example structure only. Live assessments are generated solely from backend analysis responses.
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* 7. Family Guardian */}
      <section style={{ paddingBlock: "4rem", background: "var(--bg-page)" }}>
        <div className="container">
          <div className="grid-2" style={{ alignItems: "center", gap: "2rem" }}>
            <Card padding="lg">
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: 600 }}>
                <Users size={18} aria-hidden="true" />
                <span>Authorized Family Relay</span>
              </div>
              <ul
                style={{
                  margin: "1rem 0 0",
                  paddingLeft: "1.2rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.5rem",
                  color: "var(--text-secondary)",
                  fontSize: "0.9375rem",
                }}
              >
                <li>Explicit opt-in consent per trusted contact and relationship.</li>
                <li>Granular alert thresholds (critical-only or high-risk escalations).</li>
                <li>No silent background call wiretapping or private message scraping.</li>
              </ul>
            </Card>
            <div>
              <span className="eyebrow">Family Guardian</span>
              <SmokyText
                as="h2"
                text="Protect loved ones without invading their privacy."
                color={headingInk}
                appearTrigger="scroll"
                animationMode="multiLine"
                intensity={7}
                className="section-heading"
                style={{ marginTop: "0.5rem" }}
              />
              <p style={{ marginTop: "1rem", color: "var(--text-secondary)", lineHeight: 1.6 }}>
                When someone encounters high-pressure coercion, Family Guardian prepares a concise
                relay alert for pre-authorized contacts so a trusted family member can step in calmly.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Privacy and Security */}
      <section
        id="privacy"
        style={{
          paddingBlock: "4rem",
          background: "var(--bg-surface)",
          borderTop: "1px solid var(--border-subtle)",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <div className="container">
          <div style={{ maxWidth: 720 }}>
            <span className="eyebrow">Privacy & Security Commitments</span>
            <SmokyText
              as="h2"
              text="Restrained data collection. Transparent limitations."
              color={headingInk}
              appearTrigger="scroll"
              animationMode="multiLine"
              intensity={7}
              className="section-heading"
              style={{ marginTop: "0.5rem" }}
            />
            <div className="grid-2" style={{ marginTop: "1.5rem" }}>
              <div style={{ display: "flex", gap: "0.75rem" }}>
                <Lock size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <div>
                  <div style={{ fontWeight: 600, fontSize: "0.9375rem" }}>Never asks for PINs or OTPs</div>
                  <p style={{ margin: "0.25rem 0 0", fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                    Payment checks inspect public identifiers and coercion cues without banking passwords.
                  </p>
                </div>
              </div>
              <div style={{ display: "flex", gap: "0.75rem" }}>
                <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <div>
                  <div style={{ fontWeight: 600, fontSize: "0.9375rem" }}>Honest verification boundaries</div>
                  <p style={{ margin: "0.25rem 0 0", fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                    When external intelligence or issuer checks are unavailable, Sentinel states so explicitly.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Call to Action */}
      <section
        style={{
          paddingBlock: "4.5rem",
          background: "var(--bg-page)",
          textAlign: "center",
        }}
      >
        <div className="container" style={{ maxWidth: 660 }}>
          <SmokyText
            as="h2"
            text="Verify before you respond."
            color={headingInk}
            appearTrigger="scroll"
            animationMode="singleLine"
            intensity={8}
            className="section-heading"
            style={{ textAlign: "center" }}
          />
          <p style={{ marginTop: "0.875rem", color: "var(--text-muted)" }}>
            Open the ScamShield Sentinel workspace to inspect suspicious messages, URLs, documents,
            and incidents.
          </p>
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: "0.75rem",
              marginTop: "1.5rem",
              flexWrap: "wrap",
            }}
          >
            <Link to={primaryDestination} className="btn btn-primary btn-lg">
              {isAuthenticated ? "Open Dashboard" : "Create Account"}
            </Link>
            <Link to="/login" className="btn btn-secondary btn-lg">
              Sign in
            </Link>
          </div>
        </div>
      </section>

      {/* 10. Footer */}
      <footer
        style={{
          background: "var(--bg-surface)",
          color: "var(--text-muted)",
          borderTop: "1px solid var(--border-subtle)",
          paddingBlock: "2rem",
          fontSize: "0.8125rem",
        }}
      >
        <div
          className="container"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "1rem",
          }}
        >
          <div>
            <strong style={{ color: "var(--text-primary)" }}>ScamShield Sentinel</strong> — Personal
            Cyber-Fraud Defense Platform
          </div>
          <div style={{ display: "flex", gap: "1.25rem" }}>
            <Link to="/login">Sign in</Link>
            <Link to="/register">Register</Link>
            <Link to="/forgot-password">Password recovery</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
