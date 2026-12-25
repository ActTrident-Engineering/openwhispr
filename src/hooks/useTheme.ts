import { useEffect } from "react";
import { useSettingsStore } from "../stores/settingsStore";

// Mutter is dark only: black surfaces, white text, one orange accent. The
// stored `theme` setting is kept for compatibility but no longer changes the
// look, so a value saved by an older build can never switch the app to light.
export function useTheme() {
  const theme = useSettingsStore((settings) => settings.theme);
  const setTheme = useSettingsStore((settings) => settings.setTheme);

  useEffect(() => {
    document.documentElement.classList.add("dark");
    document.body.classList.add("dark");
  }, []);

  return { theme, setTheme };
}
