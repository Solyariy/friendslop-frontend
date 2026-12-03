import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import {
  SECTION_DEFAULT,
  SECTIONS,
  THEME_KEYS,
  THEMES,
  lookup,
  pick,
  sectionOfPath,
  themedToastText,
  type Section,
  type Theme,
  type ThemeKey,
  type ToastType,
} from "./themes";

interface ToastItem {
  id: number;
  text: string;
  type: ToastType;
}

interface ThemeCtx {
  section: Section | "auth";
  themeKey: ThemeKey;
  theme: Theme;
  sectionThemes: Record<Section, ThemeKey>;
  T: (key: string) => string;
  TT: (section: Section, key: string) => string;
  toast: (msg: string, type?: ToastType, raw?: boolean) => void;
  shuffleThemes: (reset: boolean) => void;
  /** Error pages force the `err` theme while mounted. */
  setErrorMode: (on: boolean) => void;
  tagline: string;
  rerollTagline: () => void;
}

const Ctx = createContext<ThemeCtx | null>(null);
const STORE_KEY = "fs.sectionThemes";

function loadSectionThemes(): Record<Section, ThemeKey> {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<Section, ThemeKey>;
      if (SECTIONS.every((s) => THEME_KEYS.includes(parsed[s]))) return parsed;
    }
  } catch {
    /* ignore */
  }
  return { ...SECTION_DEFAULT };
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [sectionThemes, setSectionThemes] = useState(loadSectionThemes);
  const [authTheme, setAuthTheme] = useState<ThemeKey>(() => pick(THEME_KEYS));
  const [errorMode, setErrorMode] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastId = useRef(0);

  const section = sectionOfPath(pathname);
  const themeKey: ThemeKey = errorMode ? "err" : section === "auth" ? authTheme : sectionThemes[section];
  const theme = THEMES[themeKey];

  // A new random login look after each logout (entering auth from elsewhere).
  const lastSection = useRef(section);
  useEffect(() => {
    if (section === "auth" && lastSection.current !== "auth") setAuthTheme(pick(THEME_KEYS));
    lastSection.current = section;
  }, [section]);

  // New tagline per route, like the prototype.
  const [tagline, setTagline] = useState(() => pick(theme.slop.taglines) ?? "");
  const rerollTagline = useCallback(() => setTagline(pick(THEMES[themeKey].slop.taglines) ?? ""), [themeKey]);
  useEffect(() => {
    rerollTagline();
  }, [pathname, rerollTagline]);

  useEffect(() => {
    const body = document.body;
    (Object.keys(THEMES) as ThemeKey[]).forEach((k) => body.classList.remove("t-" + k));
    body.classList.add("t-" + themeKey);
    document.title = theme.docTitle;
  }, [themeKey, theme]);

  useEffect(() => {
    localStorage.setItem(STORE_KEY, JSON.stringify(sectionThemes));
  }, [sectionThemes]);

  const themeKeyRef = useRef(themeKey);
  themeKeyRef.current = themeKey;

  const toast = useCallback((msg: string, type: ToastType = "info", raw = false) => {
    const text = themedToastText(themeKeyRef.current, String(msg), type, raw);
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, text, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  const shuffleThemes = useCallback(
    (reset: boolean) => {
      if (reset) setSectionThemes({ ...SECTION_DEFAULT });
      else {
        setSectionThemes((cur) => {
          let perm: ThemeKey[];
          do perm = [...THEME_KEYS].sort(() => Math.random() - 0.5);
          while (perm.every((t, i) => t === cur[SECTIONS[i]]));
          return Object.fromEntries(SECTIONS.map((s, i) => [s, perm[i]])) as Record<Section, ThemeKey>;
        });
      }
      toast(reset ? "Default themes restored." : "Themes reshuffled!", "success", true);
    },
    [toast],
  );

  const value = useMemo<ThemeCtx>(
    () => ({
      section,
      themeKey,
      theme,
      sectionThemes,
      T: (k) => lookup(themeKey, k),
      TT: (s, k) => lookup(sectionThemes[s], k),
      toast,
      shuffleThemes,
      setErrorMode,
      tagline,
      rerollTagline,
    }),
    [section, themeKey, theme, sectionThemes, toast, shuffleThemes, tagline, rerollTagline],
  );

  const borderMap: Record<ToastType, string> = {
    info: "border-l-[var(--primary)]",
    success: "border-l-[var(--success)]",
    warning: "border-l-[var(--warning)]",
    error: "border-l-[var(--error)]",
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      <div
        id="toast-container"
        className="fixed bottom-24 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[398px] z-50 space-y-2 pointer-events-none"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`slop-toast pointer-events-auto bg-[var(--card)] border-l-4 ${borderMap[t.type]} border border-[var(--border)] rounded-xl px-4 py-3 text-xs font-medium shadow-xl flex items-center justify-between gap-3`}
            role={t.type === "error" ? "alert" : "status"}
          >
            <span>{t.text}</span>
            <button
              onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}
              className="text-[var(--muted-foreground)] px-1 py-0.5"
              aria-label="Dismiss"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useTheme(): ThemeCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useTheme outside ThemeProvider");
  return c;
}
