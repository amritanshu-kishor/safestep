import type { ReactNode } from "react";

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

/**
 * Honest empty state for sections awaiting user submissions or backend data.
 */
export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div
      className="surface-subdued"
      style={{
        padding: "2rem 1.5rem",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "0.75rem",
      }}
    >
      {icon && (
        <div
          aria-hidden="true"
          style={{
            width: 40,
            height: 40,
            borderRadius: "var(--radius-sm)",
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "var(--text-secondary)",
          }}
        >
          {icon}
        </div>
      )}
      <div style={{ maxWidth: 460 }}>
        <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 600 }}>{title}</h3>
        <p style={{ margin: "0.375rem 0 0", fontSize: "0.875rem", color: "var(--text-muted)" }}>
          {description}
        </p>
      </div>
      {action && <div style={{ marginTop: "0.25rem" }}>{action}</div>}
    </div>
  );
}
