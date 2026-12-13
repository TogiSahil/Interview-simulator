import { useEffect, useMemo, useState } from "react";

export const getTheme = () => document.documentElement.getAttribute("data-theme") || "dark";

export function setTheme(t) {
  document.documentElement.setAttribute("data-theme", t);
  try { localStorage.setItem("theme", t); } catch { /* private mode */ }
  window.dispatchEvent(new Event("theme-change"));
}

export function useTheme() {
  const [t, setT] = useState(getTheme());
  useEffect(() => {
    const h = () => setT(getTheme());
    window.addEventListener("theme-change", h);
    return () => window.removeEventListener("theme-change", h);
  }, []);
  return t;
}

/** Reads the active palette so SVG charts and the code editor match the theme. */
export function useColors() {
  const t = useTheme();
  return useMemo(() => {
    const cs = getComputedStyle(document.documentElement);
    const g = (n) => cs.getPropertyValue(n).trim();
    return { theme: t, brand: g("--brand"), accent: g("--accent"), text: g("--text"), muted: g("--muted"), grid: g("--grid"),
             series: [1, 2, 3, 4, 5, 6].map((i) => g("--c" + i)) };
  }, [t]);
}

export function ThemeToggle() {
  const t = useTheme();
  return (
    <button className="ghost theme-toggle" title="Switch light / dark theme" onClick={() => setTheme(t === "dark" ? "light" : "dark")}>
      {t === "dark" ? "☀ Light" : "☾ Dark"}
    </button>
  );
}

export function defineMonacoThemes(monaco) {
  monaco.editor.defineTheme("sim-dark", {
    base: "vs-dark", inherit: true, rules: [],
    colors: { "editor.background": "#0E1C21", "editor.foreground": "#F2F4F5", "editor.lineHighlightBackground": "#18241C",
              "editorLineNumber.foreground": "#838F94", "editorLineNumber.activeForeground": "#E5A91A", "editor.selectionBackground": "#4B5E6899",
              "editorCursor.foreground": "#E5A91A", "editorGutter.background": "#0E1C21", "editorWidget.background": "#18241C" },
  });
  monaco.editor.defineTheme("sim-light", {
    base: "vs", inherit: true, rules: [],
    colors: { "editor.background": "#F4F9FC", "editor.foreground": "#0E3C52", "editor.lineHighlightBackground": "#C9DFEA88",
              "editorLineNumber.foreground": "#2F7B9E", "editorLineNumber.activeForeground": "#8F1D48", "editor.selectionBackground": "#C8437644",
              "editorCursor.foreground": "#8F1D48", "editorGutter.background": "#F4F9FC" },
  });
}
