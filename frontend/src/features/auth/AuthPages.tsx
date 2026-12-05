import { useState, type FormEvent, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { ServiceNotice } from "@/components/feedback/ServiceNotice";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ApiError } from "@/services/api/client";
import { useAuth } from "@/services/auth/AuthContext";
import { isDevPreviewAvailable } from "@/services/devMocks/previewData";

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--bg-page)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "2rem 1rem",
      }}
    >
      <div style={{ width: "100%", maxWidth: 440, marginInline: "auto" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "1.5rem",
          }}
        >
          <Link
            to="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              fontWeight: 600,
              fontSize: "0.9375rem",
            }}
          >
            <span
              style={{
                width: 28,
                height: 28,
                borderRadius: "var(--radius-sm)",
                background: "var(--btn-primary-bg)",
                color: "var(--btn-primary-fg)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ShieldCheck size={16} aria-hidden="true" />
            </span>
            <span>ScamShield Sentinel</span>
          </Link>
          <ThemeToggle />
        </div>

        <Card padding="lg">
          <h1 style={{ margin: 0, fontSize: "1.375rem", fontWeight: 600, letterSpacing: "-0.02em" }}>
            {title}
          </h1>
          <p style={{ margin: "0.375rem 0 1.25rem", fontSize: "0.875rem", color: "var(--text-muted)" }}>
            {subtitle}
          </p>
          {children}
        </Card>
      </div>
    </div>
  );
}

export function LoginPage() {
  const {
    isAuthenticated,
    isLoading,
    sessionExpired,
    clearSessionExpiredNotice,
    login,
    enterDevPreviewSession,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = (location.state as { from?: string } | null)?.from ?? "/app/overview";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [endpointMissing, setEndpointMissing] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    clearSessionExpiredNotice();

    if (!email.trim() || !email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    try {
      await login(email.trim(), password);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setEndpointMissing(err.isUnavailableEndpoint);
        setError(err.message);
      } else {
        setError("Unable to complete sign in.");
      }
    }
  };

  const handleDevPreview = () => {
    if (enterDevPreviewSession(email.trim() || "analyst@scamshield.local")) {
      navigate(redirectTarget, { replace: true });
    }
  };

  return (
    <AuthShell
      title="Sign in to Sentinel"
      subtitle="Access your fraud analysis workspace, incidents, and Family Guardian controls."
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {sessionExpired && (
          <ServiceNotice
            tone="warning"
            title="Session expired"
            detail="Your previous authentication token is no longer valid. Please sign in again."
          />
        )}

        {error && (
          <ServiceNotice
            tone={endpointMissing ? "warning" : "danger"}
            title={endpointMissing ? "Backend Authentication Unavailable" : "Sign in failed"}
            detail={error}
          />
        )}

        <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
          <div>
            <label htmlFor="login-email" className="field-label">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <label htmlFor="login-password" className="field-label">
                Password
              </label>
              <Link to="/forgot-password" style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <Button type="submit" loading={isLoading} style={{ width: "100%", marginTop: "0.25rem" }}>
            {isLoading ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        {isDevPreviewAvailable() && (
          <div
            style={{
              marginTop: "0.5rem",
              paddingTop: "1rem",
              borderTop: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: "0.5rem",
            }}
          >
            <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
              Development mode only (disabled in production builds): inspect workspace routes while backend auth endpoints are pending.
            </div>
            <Button variant="secondary" onClick={handleDevPreview} style={{ width: "100%" }}>
              Enter Developer Preview Session
            </Button>
          </div>
        )}

        <p style={{ margin: 0, fontSize: "0.8125rem", color: "var(--text-muted)", textAlign: "center" }}>
          Need an account?{" "}
          <Link to="/register" style={{ color: "var(--text-primary)", fontWeight: 500 }}>
            Register
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { isAuthenticated, isLoading, register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (isAuthenticated) {
    return <Navigate to="/app/overview" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError("Enter your name (at least 2 characters).");
      return;
    }
    if (!email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Use a password of at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    try {
      await register({ fullName: fullName.trim(), email: email.trim(), password });
      navigate("/app/overview", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    }
  };

  return (
    <AuthShell
      title="Create a Sentinel account"
      subtitle="Set up your personal workspace for fraud verification and incident tracking."
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {error && <ServiceNotice tone="danger" title="Registration notice" detail={error} />}

        <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
          <div>
            <label htmlFor="reg-name" className="field-label">
              Full name
            </label>
            <input
              id="reg-name"
              type="text"
              autoComplete="name"
              className="input"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="field-label">
              Email address
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="field-label">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <div className="field-hint">Minimum 8 characters.</div>
          </div>

          <div>
            <label htmlFor="reg-confirm" className="field-label">
              Confirm password
            </label>
            <input
              id="reg-confirm"
              type="password"
              autoComplete="new-password"
              className="input"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
          </div>

          <Button type="submit" loading={isLoading} style={{ width: "100%", marginTop: "0.25rem" }}>
            {isLoading ? "Creating account..." : "Create account"}
          </Button>
        </form>

        <p style={{ margin: 0, fontSize: "0.8125rem", color: "var(--text-muted)", textAlign: "center" }}>
          Already registered?{" "}
          <Link to="/login" style={{ color: "var(--text-primary)", fontWeight: 500 }}>
            Sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const { isLoading, requestPasswordReset } = useAuth();
  const [email, setEmail] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    if (!email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }

    try {
      const msg = await requestPasswordReset(email.trim());
      setStatusMessage(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to request password recovery.");
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter the email associated with your ScamShield Sentinel account."
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {statusMessage && (
          <ServiceNotice tone="neutral" title="Recovery request submitted" detail={statusMessage} />
        )}
        {error && <ServiceNotice tone="danger" title="Recovery unavailable" detail={error} />}

        <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
          <div>
            <label htmlFor="forgot-email" className="field-label">
              Email address
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <Button type="submit" loading={isLoading} style={{ width: "100%" }}>
            {isLoading ? "Sending instructions..." : "Send recovery instructions"}
          </Button>
        </form>

        <p style={{ margin: 0, fontSize: "0.8125rem", color: "var(--text-muted)", textAlign: "center" }}>
          <Link to="/login" style={{ color: "var(--text-primary)", fontWeight: 500 }}>
            Back to sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
