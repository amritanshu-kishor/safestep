import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";

export interface DockNavItem {
  id: string;
  label: string;
  path: string;
  icon: ReactNode;
  badgeCount?: number;
}

export interface LiquidGlassDockProps {
  items: DockNavItem[];
  activePath: string;
  onNavigate: (path: string) => void;
  magnify?: number;
  spread?: number;
  lift?: number;
  ariaLabel?: string;
}

interface GlassTheme {
  bar: string;
  border: string;
  highlight: string;
  icon: string;
  iconActive: string;
  dot: string;
  labelBg: string;
  labelText: string;
  shadow: string;
}

const LIGHT_BACKDROP_THEME: GlassTheme = {
  bar: "rgba(255, 255, 255, 0.78)",
  border: "rgba(8, 9, 11, 0.12)",
  highlight: "rgba(255, 255, 255, 0.9)",
  icon: "#4A4E57",
  iconActive: "#08090B",
  dot: "#08090B",
  labelBg: "#08090B",
  labelText: "#FFFFFF",
  shadow: "0 12px 32px -10px rgba(8, 9, 11, 0.18), 0 1px 2px rgba(8, 9, 11, 0.06)",
};

const DARK_BACKDROP_THEME: GlassTheme = {
  bar: "rgba(22, 24, 29, 0.80)",
  border: "rgba(255, 255, 255, 0.14)",
  highlight: "rgba(255, 255, 255, 0.22)",
  icon: "rgba(255, 255, 255, 0.64)",
  iconActive: "#FFFFFF",
  dot: "#FFFFFF",
  labelBg: "#FFFFFF",
  labelText: "#08090B",
  shadow: "0 16px 36px -10px rgba(0, 0, 0, 0.58), 0 1px 2px rgba(0, 0, 0, 0.35)",
};

const ITEM_SIZE = 44;
const PAD = 6;
const GAP = 4;
const TIP_H = 28;
const TIP_GAP = 10;

function isDarkColor(rgb: string): boolean {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(rgb);
  if (!m) return false;
  const alpha = m[4] !== undefined ? parseFloat(m[4]) : 1;
  if (alpha < 0.15) return false;
  const r = Number(m[1]);
  const g = Number(m[2]);
  const b = Number(m[3]);
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance < 0.42;
}

/**
 * Adaptive Liquid Glass Dock adapted from Originkit Dock.
 * Preserves raised-cosine distance magnification, smooth neighbor scaling,
 * travelling label pill, touch drag selection, keyboard navigation, and
 * background-luminance-reactive edge refraction.
 */
export function LiquidGlassDock({
  items,
  activePath,
  onNavigate,
  magnify = 1.28,
  spread = 2,
  lift = 7,
  ariaLabel = "Primary application navigation",
}: LiquidGlassDockProps) {
  const reducedMotion = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  const [pointerRatio, setPointerRatio] = useState<number>(0.5);
  const [darkBackdrop, setDarkBackdrop] = useState(false);

  const barRef = useRef<HTMLElement | null>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const downRef = useRef(false);
  const choseRef = useRef(false);

  const activeIndex = Math.max(
    0,
    items.findIndex((item) =>
      item.path === "/app/overview"
        ? activePath === "/app" || activePath.startsWith("/app/overview")
        : activePath.startsWith(item.path)
    )
  );

  // Sample underlying surface luminance behind the dock so glass stays readable.
  const sampleBackdrop = useCallback(() => {
    if (typeof document === "undefined" || !barRef.current) return;
    const rect = barRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const cx = rect.left + rect.width / 2;
    const cy = Math.min(window.innerHeight - 4, rect.top + rect.height / 2);

    if (typeof document.elementsFromPoint === "function") {
      const stack = document.elementsFromPoint(cx, cy);
      for (const el of stack) {
        if (barRef.current.contains(el)) continue;
        if (el instanceof HTMLElement) {
          if (el.dataset.surface === "dark" || el.classList.contains("dark-surface")) {
            setDarkBackdrop(true);
            return;
          }
          if (el.dataset.surface === "light") {
            setDarkBackdrop(false);
            return;
          }
          const bg = getComputedStyle(el).backgroundColor;
          if (bg && bg !== "transparent" && bg !== "rgba(0, 0, 0, 0)") {
            setDarkBackdrop(isDarkColor(bg));
            return;
          }
        }
      }
    }
    setDarkBackdrop(false);
  }, []);

  useEffect(() => {
    sampleBackdrop();
    window.addEventListener("scroll", sampleBackdrop, { passive: true });
    window.addEventListener("resize", sampleBackdrop, { passive: true });
    return () => {
      window.removeEventListener("scroll", sampleBackdrop);
      window.removeEventListener("resize", sampleBackdrop);
    };
  }, [sampleBackdrop, activePath]);

  const nearestIndexAt = (clientX: number): number | null => {
    const els = barRef.current?.querySelectorAll<HTMLElement>(".ss-dock-item");
    if (!els?.length) return null;
    let best = 0;
    let bestGap = Infinity;
    els.forEach((el, i) => {
      const b = el.getBoundingClientRect();
      const d = Math.abs(clientX - (b.left + b.width / 2));
      if (d < bestGap) {
        bestGap = d;
        best = i;
      }
    });
    return best;
  };

  const updatePointerSheen = (clientX: number) => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setPointerRatio(ratio);
  };

  const trackPointer = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" && !downRef.current) return;
    updatePointerSheen(e.clientX);
    setHover(nearestIndexAt(e.clientX));
  };

  const near = (i: number) => {
    if (reducedMotion || hover === null) return 0;
    const d = Math.abs(i - hover);
    return d > spread ? 0 : (1 + Math.cos((Math.PI * d) / (spread + 1))) / 2;
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next: number | null = null;
    if (e.key === "ArrowRight") next = (index + 1) % items.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + items.length) % items.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;

    if (next !== null) {
      e.preventDefault();
      buttonRefs.current[next]?.focus();
      setHover(next);
    }
  };

  const theme = darkBackdrop ? DARK_BACKDROP_THEME : LIGHT_BACKDROP_THEME;
  const sheenPercent = Math.round(pointerRatio * 100);

  const navStyle: CSSProperties = {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap: GAP,
    padding: PAD,
    borderRadius: 14,
    background: `${theme.bar}`,
    backgroundImage:
      hover !== null && !reducedMotion
        ? `radial-gradient(120px circle at ${sheenPercent}% 0%, ${theme.highlight}, transparent 72%)`
        : undefined,
    border: `1px solid ${theme.border}`,
    boxShadow: `${theme.shadow}, inset 0 1px 0 ${theme.highlight}`,
    backdropFilter: "blur(14px) saturate(1.25)",
    WebkitBackdropFilter: "blur(14px) saturate(1.25)",
    touchAction: "pan-y",
    maxWidth: "calc(100vw - 1.5rem)",
    overflowX: "auto",
    scrollbarWidth: "none",
  };

  return (
    <div
      style={{
        position: "fixed",
        left: "50%",
        bottom: "max(1rem, env(safe-area-inset-bottom))",
        transform: "translateX(-50%)",
        zIndex: 40,
        pointerEvents: "auto",
        userSelect: "none",
        WebkitUserSelect: "none",
      }}
    >
      <nav
        ref={barRef}
        aria-label={ariaLabel}
        data-theme={darkBackdrop ? "dark" : "light"}
        onPointerDownCapture={(e) => {
          downRef.current = true;
          choseRef.current = false;
          updatePointerSheen(e.clientX);
          setHover(nearestIndexAt(e.clientX));
        }}
        onPointerMoveCapture={trackPointer}
        onPointerUpCapture={(e) => {
          if (downRef.current && e.pointerType !== "mouse") {
            const idx = nearestIndexAt(e.clientX);
            if (idx !== null && items[idx]) {
              choseRef.current = true;
              onNavigate(items[idx].path);
            }
          }
          downRef.current = false;
          if (e.pointerType !== "mouse") setHover(null);
        }}
        onPointerCancelCapture={() => {
          downRef.current = false;
          setHover(null);
        }}
        onPointerLeave={() => {
          if (!downRef.current) setHover(null);
        }}
        style={navStyle}
      >
        {items.map((item, i) => {
          const f = near(i);
          const grow = 1 + (magnify - 1) * f;
          const isActive = activeIndex === i;

          return (
            <button
              key={item.id}
              ref={(el) => {
                buttonRefs.current[i] = el;
              }}
              type="button"
              className="ss-dock-item"
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
              onClick={() => {
                if (choseRef.current) {
                  choseRef.current = false;
                  return;
                }
                onNavigate(item.path);
              }}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onKeyDown={(e) => handleKeyDown(e, i)}
              onPointerDown={(e) => e.stopPropagation()}
              style={{
                position: "relative",
                flex: "0 0 auto",
                width: ITEM_SIZE,
                height: ITEM_SIZE,
                padding: 0,
                border: 0,
                borderRadius: 10,
                background: isActive
                  ? darkBackdrop
                    ? "rgba(255, 255, 255, 0.1)"
                    : "rgba(8, 9, 11, 0.06)"
                  : "transparent",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                color: isActive || f > 0.45 ? theme.iconActive : theme.icon,
                transition: reducedMotion ? "none" : "color 150ms ease, background-color 150ms ease",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 20,
                  height: 20,
                  transform: reducedMotion
                    ? "none"
                    : `translateY(${(-lift * f).toFixed(2)}px) scale(${grow.toFixed(3)})`,
                  transformOrigin: "50% 100%",
                  transition: reducedMotion ? "none" : "transform 140ms cubic-bezier(.3,.7,.4,1)",
                }}
              >
                {item.icon}
              </span>
              {typeof item.badgeCount === "number" && item.badgeCount > 0 && (
                <span
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    top: 6,
                    right: 7,
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: "var(--state-danger-fg)",
                  }}
                />
              )}
              <span
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: "50%",
                  bottom: 4,
                  width: 4,
                  height: 4,
                  marginLeft: -2,
                  borderRadius: 2,
                  background: theme.dot,
                  opacity: isActive ? 1 : 0,
                  transform: `scale(${isActive ? 1 : 0.4})`,
                  transition: reducedMotion ? "none" : "opacity 180ms ease, transform 180ms ease",
                }}
              />
            </button>
          );
        })}

        <DockTravellingTip
          barRef={barRef}
          activeHover={hover}
          words={items.map((item) => item.label)}
          bg={theme.labelBg}
          fg={theme.labelText}
          reducedMotion={reducedMotion}
        />
      </nav>
    </div>
  );
}

function DockTravellingTip({
  barRef,
  activeHover,
  words,
  bg,
  fg,
  reducedMotion,
}: {
  barRef: React.RefObject<HTMLElement | null>;
  activeHover: number | null;
  words: string[];
  bg: string;
  fg: string;
  reducedMotion: boolean;
}) {
  const [lastIndex, setLastIndex] = useState(0);
  const [place, setPlace] = useState<{ x: number; w: number } | null>(null);
  const [ready, setReady] = useState(false);
  const wordRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (activeHover !== null) {
      setLastIndex(activeHover);
    }
  }, [activeHover]);

  const label = words[lastIndex] ?? "";

  useLayoutEffect(() => {
    const nav = barRef.current;
    const item = nav?.querySelectorAll<HTMLElement>(".ss-dock-item")[lastIndex];
    const text = wordRef.current;
    if (!nav || !item || !text) return;

    const measure = () => {
      const textWidth = Math.max(text.scrollWidth, label.length * 7);
      const w = Math.ceil(textWidth) + 22;
      const x = item.offsetLeft + item.offsetWidth / 2 - w / 2;
      setPlace({ x, w });
    };

    measure();
    const fonts = text.ownerDocument.fonts;
    fonts?.addEventListener?.("loadingdone", measure);
    return () => fonts?.removeEventListener?.("loadingdone", measure);
  }, [lastIndex, barRef, label]);

  useLayoutEffect(() => {
    if (!place || ready) return;
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [place, ready]);

  const visible = activeHover !== null && !!place;

  return (
    <span
      aria-hidden="true"
      data-testid="dock-travelling-label"
      style={{
        position: "absolute",
        left: 0,
        bottom: `calc(100% + ${TIP_GAP}px)`,
        height: TIP_H,
        width: place?.w,
        transform: place ? `translateX(${place.x}px)` : undefined,
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 6,
        background: bg,
        color: fg,
        fontFamily: "var(--font-sans)",
        fontWeight: 600,
        fontSize: "0.75rem",
        letterSpacing: "-0.005em",
        whiteSpace: "nowrap",
        opacity: visible ? 1 : 0,
        pointerEvents: "none",
        boxShadow: "var(--shadow-sm)",
        transition:
          ready && !reducedMotion
            ? "transform 200ms cubic-bezier(.3,.7,.3,1), width 200ms cubic-bezier(.3,.7,.3,1), opacity 140ms ease"
            : "opacity 120ms ease",
      }}
    >
      <span ref={wordRef}>{label}</span>
    </span>
  );
}
