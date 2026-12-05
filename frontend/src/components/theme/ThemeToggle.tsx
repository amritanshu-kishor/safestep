import { useTheme } from "@/services/theme/ThemeContext";
import { VenomButton } from "./VenomButton";

/**
 * Top-header Dark/Light theme switcher powered by VenomButton.
 * In Dark mode it renders as a glossy white symbiote pill labeled "Light";
 * in Light mode it renders as a glossy black symbiote pill labeled "Dark".
 */
export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <VenomButton
      label={isDark ? "Light" : "Dark"}
      gooColor={isDark ? "#EAECEF" : "#08090B"}
      textColor={isDark ? "#08090B" : "#FFFFFF"}
      background="transparent"
      size={34}
      strands={5}
      reach={64}
      cursor="native"
      autoplay={false}
      stageWidth={112}
      stageHeight={48}
      onClick={toggleTheme}
      ariaPressed={isDark}
      ariaLabel={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to white & light-grey theme" : "Switch to dark & dark-grey theme"}
      advanced={{
        shine: isDark ? "#FFFFFF" : "#EDF0F7",
        rim: isDark ? 90 : 110,
        glint: isDark ? 85 : 105,
        shadow: isDark ? 0 : 18,
      }}
    />
  );
}
