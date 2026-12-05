import type { ReactNode } from "react";

export type SecurityTone = "safe" | "warning" | "danger" | "neutral";

export interface StatusBadgeProps {
  tone: SecurityTone;
  children: ReactNode;
  icon?: ReactNode;
}

/**
 * Semantic indicator reserved strictly for genuine security and operational states.
 */
export function StatusBadge({ tone, children, icon }: StatusBadgeProps) {
  return (
    <span className="status-chip" data-tone={tone}>
      {icon}
      <span>{children}</span>
    </span>
  );
}
