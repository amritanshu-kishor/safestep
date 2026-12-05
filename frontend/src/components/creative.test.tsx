import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DotScatter } from "@/components/animation/DotScatter";
import { SmokyText } from "@/components/animation/SmokyText";
import { SentinelMascot } from "@/components/mascot/SentinelMascot";
import { LiquidGlassDock, type DockNavItem } from "@/components/navigation/LiquidGlassDock";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { ThemeProvider } from "@/services/theme/ThemeContext";

function mockReducedMotion(matches: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes("prefers-reduced-motion") ? matches : false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

describe("SentinelMascot", () => {
  it("renders accessible status label and fallback capsule when WebGL is unavailable", () => {
    mockReducedMotion(false);
    render(<SentinelMascot state="critical" variant="compact" />);
    const mascot = screen.getByRole("img", {
      name: /critical threat indicators require review/i,
    });
    expect(mascot).toHaveAttribute("data-sentinel-state", "critical");
    expect(screen.getByTestId("sentinel-fallback")).toBeInTheDocument();
  });

  it("updates accessible state label across safe, warning, and processing states", () => {
    const { rerender } = render(<SentinelMascot state="processing" />);
    expect(screen.getByRole("img", { name: /analyzing submitted evidence/i })).toBeInTheDocument();

    rerender(<SentinelMascot state="safe" />);
    expect(screen.getByRole("img", { name: /no active threat indicators/i })).toBeInTheDocument();

    rerender(<SentinelMascot state="warning" />);
    expect(screen.getByRole("img", { name: /caution advised/i })).toBeInTheDocument();
  });
});

describe("LiquidGlassDock", () => {
  const items: DockNavItem[] = [
    { id: "overview", label: "Overview", path: "/app/overview", icon: <span>O</span> },
    { id: "analyze", label: "Analyze", path: "/app/analyze", icon: <span>A</span> },
    { id: "incidents", label: "Incidents", path: "/app/incidents", icon: <span>I</span> },
  ];

  it("marks active route with aria-current='page' and supports keyboard arrow navigation", () => {
    mockReducedMotion(false);
    const onNavigate = vi.fn();
    render(
      <LiquidGlassDock items={items} activePath="/app/analyze" onNavigate={onNavigate} />
    );

    const overviewBtn = screen.getByRole("button", { name: "Overview" });
    const analyzeBtn = screen.getByRole("button", { name: "Analyze" });
    const incidentsBtn = screen.getByRole("button", { name: "Incidents" });

    expect(analyzeBtn).toHaveAttribute("aria-current", "page");
    expect(overviewBtn).not.toHaveAttribute("aria-current");

    analyzeBtn.focus();
    fireEvent.keyDown(analyzeBtn, { key: "ArrowRight" });
    expect(document.activeElement).toBe(incidentsBtn);

    fireEvent.keyDown(incidentsBtn, { key: "Home" });
    expect(document.activeElement).toBe(overviewBtn);

    fireEvent.click(overviewBtn);
    expect(onNavigate).toHaveBeenCalledWith("/app/overview");
  });

  it("disables glyph magnification transform when prefers-reduced-motion is active", () => {
    mockReducedMotion(true);
    const onNavigate = vi.fn();
    render(<LiquidGlassDock items={items} activePath="/app/overview" onNavigate={onNavigate} />);

    const analyzeBtn = screen.getByRole("button", { name: "Analyze" });
    fireEvent.focus(analyzeBtn);
    const glyphWrapper = analyzeBtn.querySelector("span");
    expect(glyphWrapper?.style.transform).toBe("none");
  });
});

describe("DotScatter", () => {
  it("preserves accessible real DOM heading text and settles immediately under reduced motion", () => {
    mockReducedMotion(true);
    const { container } = render(
      <DotScatter text="See the threat. Verify the source." as="h1" intensity="strong" />
    );
    const heading = screen.getByRole("heading", {
      level: 1,
      name: "See the threat. Verify the source.",
    });
    expect(heading).toBeVisible();
    expect(container.querySelector("[data-dot-scatter-settled='true']")).toBeInTheDocument();
  });
});

describe("SmokyText", () => {
  it("renders accessible heading text and skips animation under prefers-reduced-motion", () => {
    mockReducedMotion(true);
    const { container } = render(
      <SmokyText text="Verify before you respond." as="h2" color="#FFFFFF" />
    );
    const heading = screen.getByRole("heading", {
      level: 2,
      name: "Verify before you respond.",
    });
    expect(heading).toBeInTheDocument();
    expect(container.querySelector("[data-smoky-phase='visible']")).toBeInTheDocument();
  });
});

describe("VenomButton ThemeToggle", () => {
  it("defaults to dark theme (Light toggle label) and switches to light theme (Dark toggle label)", () => {
    window.localStorage.clear();
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );

    expect(document.documentElement.dataset.theme).toBe("dark");
    const toLightBtn = screen.getByRole("button", { name: /switch to light theme/i });
    expect(toLightBtn).toHaveTextContent("Light");

    fireEvent.click(toLightBtn);

    expect(document.documentElement.dataset.theme).toBe("light");
    const toDarkBtn = screen.getByRole("button", { name: /switch to dark theme/i });
    expect(toDarkBtn).toHaveTextContent("Dark");
  });
});
