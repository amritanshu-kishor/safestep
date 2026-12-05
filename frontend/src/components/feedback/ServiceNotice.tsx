import { AlertTriangle, Info, ServerOff } from "lucide-react";

export interface ServiceNoticeProps {
  tone: "warning" | "danger" | "neutral";
  title: string;
  detail: string;
  action?: React.ReactNode;
}

/**
 * Honest operational banner for backend unavailability, validation limits, or dev-only mode.
 */
export function ServiceNotice({ tone, title, detail, action }: ServiceNoticeProps) {
  const palette =
    tone === "danger"
      ? {
          bg: "var(--state-danger-bg)",
          border: "var(--state-danger-border)",
          fg: "var(--state-danger-fg)",
          Icon: ServerOff,
        }
      : tone === "warning"
        ? {
            bg: "var(--state-warn-bg)",
            border: "var(--state-warn-border)",
            fg: "var(--state-warn-fg)",
            Icon: AlertTriangle,
          }
        : {
            bg: "var(--state-unknown-bg)",
            border: "var(--state-unknown-border)",
            fg: "var(--state-unknown-fg)",
            Icon: Info,
          };

  const Icon = palette.Icon;

  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      style={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: "1rem",
        flexWrap: "wrap",
        padding: "0.875rem 1rem",
        borderRadius: "var(--radius-md)",
        background: palette.bg,
        border: `1px solid ${palette.border}`,
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem", flex: "1 1 280px" }}>
        <Icon size={18} style={{ color: palette.fg, marginTop: 2, flexShrink: 0 }} aria-hidden="true" />
        <div>
          <div style={{ fontSize: "0.875rem", fontWeight: 600, color: palette.fg }}>{title}</div>
          <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>
            {detail}
          </div>
        </div>
      </div>
      {action && <div style={{ flexShrink: 0 }}>{action}</div>}
    </div>
  );
}
