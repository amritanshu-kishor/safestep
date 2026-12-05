import type { HTMLAttributes, ReactNode } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "subdued" | "elevated" | "dark";
  padding?: "sm" | "md" | "lg";
  children: ReactNode;
}

const PADDING_MAP = {
  sm: "1rem",
  md: "1.25rem",
  lg: "1.75rem",
} as const;

/**
 * Container surface with disciplined padding and border hierarchy.
 */
export function Card({
  variant = "default",
  padding = "md",
  className = "",
  style,
  children,
  ...rest
}: CardProps) {
  const surfaceClass =
    variant === "elevated" || variant === "dark"
      ? "surface-elevated"
      : variant === "subdued"
        ? "surface-subdued"
        : "surface-card";

  return (
    <div
      className={`${surfaceClass} ${className}`.trim()}
      style={{ padding: PADDING_MAP[padding], ...style }}
      {...rest}
    >
      {children}
    </div>
  );
}
