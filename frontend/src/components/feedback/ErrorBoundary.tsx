import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Isolates unexpected rendering errors so security controls remain recoverable.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || "Unexpected application error." };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error("ScamShield ErrorBoundary caught:", error, info);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="container-narrow" style={{ paddingBlock: "3rem" }}>
          <div className="surface-card" role="alert" style={{ padding: "1.5rem" }}>
            <p className="eyebrow" style={{ color: "var(--state-danger-fg)", margin: 0 }}>
              Interface Recovery
            </p>
            <h2 style={{ margin: "0.5rem 0 0.375rem", fontSize: "1.25rem" }}>
              {this.props.fallbackTitle ?? "Something interrupted this view"}
            </h2>
            <p style={{ margin: "0 0 1rem", color: "var(--text-secondary)", fontSize: "0.9375rem" }}>
              {this.state.message}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => this.setState({ hasError: false, message: "" })}
            >
              Reload view
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
