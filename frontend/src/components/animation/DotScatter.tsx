import {
  createElement,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";

export interface DotScatterProps {
  /** Heading text revealed via dot-matrix scatter assembly. */
  text: string;
  /** Semantic HTML tag — reserved for hero and major section headings. */
  as?: "h1" | "h2" | "h3" | "span" | "div";
  /** Initial scatter radius intensity. */
  intensity?: "strong" | "subtle";
  className?: string;
  style?: CSSProperties;
}

interface Dot {
  originX: number;
  originY: number;
  scatterX: number;
  scatterY: number;
  radius: number;
  delay: number;
  r: number;
  g: number;
  b: number;
  alpha: number;
}

function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

/**
 * Dot-matrix scatter text reveal component (replaces TextVaporize).
 * Samples the heading into crisp circular dots, assembles once upon entering
 * the viewport, stops rendering once settled, preserves real accessible HTML
 * text without layout shift, and respects `prefers-reduced-motion`.
 */
export function DotScatter({
  text,
  as = "h2",
  intensity = "subtle",
  className = "",
  style,
}: DotScatterProps) {
  const reducedMotion = useReducedMotion();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [inView, setInView] = useState(false);
  const [settled, setSettled] = useState(reducedMotion);
  const hasTriggeredRef = useRef(false);

  useEffect(() => {
    if (reducedMotion) {
      setSettled(true);
      return;
    }
    const el = wrapperRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      setSettled(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        setInView(visible);
        if (visible) {
          hasTriggeredRef.current = true;
        }
      },
      { rootMargin: "40px", threshold: 0.1 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reducedMotion]);

  useEffect(() => {
    if (reducedMotion || settled || !inView) return;

    const wrapper = wrapperRef.current;
    const textEl = textRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !textEl || !canvas) {
      setSettled(true);
      return;
    }

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      ctx = null;
    }
    if (!ctx) {
      setSettled(true);
      return;
    }

    const rect = wrapper.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) {
      setSettled(true);
      return;
    }

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const computed = window.getComputedStyle(textEl);
    const fontSize = parseFloat(computed.fontSize) || 32;
    const fontWeight = computed.fontWeight || "600";
    const fontFamily = computed.fontFamily || "sans-serif";
    const textAlign = (computed.textAlign as CanvasTextAlign) || "left";
    const resolvedColor = computed.color || "#FFFFFF";

    const scatterRadius = intensity === "strong" ? 44 : 22;
    const bleed = Math.ceil(scatterRadius + fontSize * 0.45);
    const cssW = Math.ceil(rect.width + bleed * 2);
    const cssH = Math.ceil(rect.height + bleed * 2);

    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.style.left = `${-bleed}px`;
    canvas.style.top = `${-bleed}px`;
    canvas.width = Math.max(1, Math.floor(cssW * dpr));
    canvas.height = Math.max(1, Math.floor(cssH * dpr));

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = resolvedColor;
    ctx.font = `${fontWeight} ${fontSize * dpr}px ${fontFamily}`;
    ctx.textBaseline = "middle";
    ctx.textAlign =
      textAlign === "center" || textAlign === "right" ? textAlign : "left";

    const inset = bleed * dpr;
    const boxW = rect.width * dpr;
    const textY = canvas.height / 2;
    const textX =
      ctx.textAlign === "center"
        ? inset + boxW / 2
        : ctx.textAlign === "right"
          ? inset + boxW
          : inset;

    ctx.fillText(text, textX, textY, boxW);
    const metrics = ctx.measureText(text);
    const textW = Math.min(boxW, metrics.width);
    const textLeft =
      ctx.textAlign === "center"
        ? textX - textW / 2
        : ctx.textAlign === "right"
          ? textX - textW
          : textX;

    const ascent = metrics.actualBoundingBoxAscent || fontSize * dpr * 0.85;
    const descent = metrics.actualBoundingBoxDescent || fontSize * dpr * 0.25;
    const pad = 4;
    const x0 = Math.max(0, Math.floor(textLeft - pad));
    const y0 = Math.max(0, Math.floor(textY - ascent - pad));
    const x1 = Math.min(canvas.width, Math.ceil(textLeft + textW + pad));
    const y1 = Math.min(canvas.height, Math.ceil(textY + descent + pad));
    const sampleW = Math.max(1, x1 - x0);
    const sampleH = Math.max(1, y1 - y0);

    let imgData: Uint8ClampedArray;
    try {
      imgData = ctx.getImageData(x0, y0, sampleW, sampleH).data;
    } catch {
      setSettled(true);
      return;
    }

    const isMobile = window.innerWidth < 680;
    const gridStep = Math.max(2, Math.round(dpr * (isMobile ? 3.2 : 2.5)));
    const dots: Dot[] = [];
    const maxDots = isMobile ? 2200 : 4200;

    for (let y = 0; y < sampleH; y += gridStep) {
      for (let x = 0; x < sampleW; x += gridStep) {
        const idx = (y * sampleW + x) * 4;
        const alpha = imgData[idx + 3];
        if (alpha > 40) {
          const originX = x0 + x;
          const originY = y0 + y;
          const frac = Math.max(0, Math.min(1, (originX - textLeft) / Math.max(1, textW)));
          const angle = Math.random() * Math.PI * 2;
          const dist = (0.3 + Math.random() * 0.7) * scatterRadius * dpr;
          dots.push({
            originX,
            originY,
            scatterX: originX + Math.cos(angle) * dist,
            scatterY: originY + Math.sin(angle) * dist * 0.65,
            radius: Math.max(1, gridStep * 0.48),
            delay: frac * 0.35,
            r: imgData[idx],
            g: imgData[idx + 1],
            b: imgData[idx + 2],
            alpha: alpha / 255,
          });
          if (dots.length >= maxDots) break;
        }
      }
      if (dots.length >= maxDots) break;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (dots.length === 0) {
      setSettled(true);
      return;
    }

    const duration = intensity === "strong" ? 0.9 : 0.68;
    let frameId = 0;
    let elapsed = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      elapsed += dt;
      const p = Math.min(1, elapsed / duration);

      ctx!.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = 0; i < dots.length; i++) {
        const dot = dots[i];
        const local = Math.max(0, Math.min(1, (p - dot.delay) / (1 - dot.delay)));
        const eased = easeOutExpo(local);
        const cx = dot.scatterX + (dot.originX - dot.scatterX) * eased;
        const cy = dot.scatterY + (dot.originY - dot.scatterY) * eased;
        const a = dot.alpha * Math.min(1, local * 1.6);
        if (a <= 0.02) continue;
        ctx!.fillStyle = `rgba(${dot.r}, ${dot.g}, ${dot.b}, ${a.toFixed(3)})`;
        ctx!.beginPath();
        ctx!.arc(cx, cy, dot.radius * (0.75 + 0.25 * eased), 0, Math.PI * 2);
        ctx!.fill();
      }

      if (p >= 1) {
        ctx!.clearRect(0, 0, canvas.width, canvas.height);
        setSettled(true);
        return;
      }
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => {
      if (frameId) cancelAnimationFrame(frameId);
    };
  }, [inView, settled, reducedMotion, text, intensity]);

  const textStyle = useMemo<CSSProperties>(
    () => ({
      ...style,
      opacity: settled || reducedMotion || !hasTriggeredRef.current ? 1 : 0,
      transition: reducedMotion ? "none" : "opacity 160ms ease",
    }),
    [style, settled, reducedMotion]
  );

  return (
    <div
      ref={wrapperRef}
      data-dot-scatter-settled={settled ? "true" : "false"}
      style={{ position: "relative", overflow: "visible" }}
    >
      {createElement(
        as,
        {
          ref: textRef,
          className,
          style: textStyle,
        },
        text
      )}
      {!settled && !reducedMotion && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          style={{
            position: "absolute",
            pointerEvents: "none",
          }}
        />
      )}
    </div>
  );
}
