import data from "./themeData.json";

export interface SlopConfig {
  loggedOutPill?: string;
  taglines: string[];
  marquee?: string[];
  toastPrefix?: Partial<Record<ToastType, string>>;
  toastSuffix?: string[];
  suffixChance?: number;
  lowercase?: boolean;
  msg?: Record<string, string>;
  spinQuips?: Partial<Record<"food" | "game" | "training", string[]>>;
}

export interface SpriteSet {
  spriteA?: string;
  spriteB?: string;
  spriteAAlt?: string;
  spriteBAlt?: string;
}

export interface Theme extends SpriteSet {
  label: string;
  docTitle: string;
  copy: Record<string, string>;
  slop: SlopConfig;
  banner?: string;
  bannerAlt?: string;
  knightA?: string;
  knightB?: string;
  knightAAlt?: string;
  knightBAlt?: string;
  spriteSets?: Partial<Record<"plans" | "exercises", SpriteSet>>;
}

export interface ErrorPair {
  a: string;
  b: string;
  altA: string;
  altB: string;
  scale: number;
  403?: string;
  404?: string;
}

export type ToastType = "info" | "success" | "warning" | "error";
export type ThemeKey = "geo" | "synergy" | "tavern" | "vapor" | "goblin" | "pixel" | "err";
export type Section = "recipes" | "games" | "workout" | "roulette" | "admin";

export const DEFAULT_COPY = data.DEFAULT_COPY as Record<string, string>;
export const THEMES = data.THEMES as unknown as Record<ThemeKey, Theme>;
export const ERROR_PAIRS = data.ERROR_PAIRS as unknown as Record<string, ErrorPair>;
export const AUTH_PIGS = data.AUTH_PIGS as unknown as { a: string; b: string; altA: string; altB: string };

export const THEME_KEYS: ThemeKey[] = (Object.keys(THEMES) as ThemeKey[]).filter((k) => k !== "err");
export const SECTIONS: Section[] = ["recipes", "games", "workout", "roulette", "admin"];
export const SECTION_DEFAULT: Record<Section, ThemeKey> = {
  recipes: "pixel",
  games: "vapor",
  workout: "tavern",
  roulette: "geo",
  admin: "synergy",
};

/** Copy that the real app needs on top of the prototype's dictionary (prototype-only keys are unused). */
const EXTRA_COPY: Record<string, string> = {
  imports_btn: "📸 Import Reel",
  imports_sub: "Instagram → recipe",
  imports_h3: "Import from Instagram",
  edit_recipe_h3: "Edit Recipe",
  save_recipe: "Save Changes",
  new_exercise: "+ New Exercise",
  new_exercise_h3: "New Exercise",
  edit_exercise_h3: "Edit Exercise",
  coming_soon: "Coming soon",
  logout: "Log Out",
  account_h: "Account",
};

export function lookup(themeKey: ThemeKey, key: string): string {
  const c = THEMES[themeKey].copy;
  if (key in c) return c[key];
  if (key in DEFAULT_COPY) return DEFAULT_COPY[key];
  return EXTRA_COPY[key] ?? key;
}

const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
export { pick };

const fillRand = (s: string) =>
  String(s).replace(/\{rand:(\d+)-(\d+)\}/g, (_, a, b) => String(Math.floor(+a + Math.random() * (+b - +a + 1))));

// Fill {rand:a-b} placeholders once per page load, like the prototype.
for (const t of Object.values(THEMES)) {
  t.slop.taglines = (t.slop.taglines || []).map(fillRand);
  t.slop.marquee = (t.slop.marquee || []).map(fillRand);
}

/** Rewrites a toast message in the theme's voice (message map, prefix, random suffix, lowercase). */
export function themedToastText(themeKey: ThemeKey, msg: string, type: ToastType, raw = false, rand = Math.random): string {
  const cfg = THEMES[themeKey].slop;
  let text = msg;
  if (!raw) {
    if (cfg.msg && cfg.msg[text]) text = cfg.msg[text];
    const pre = cfg.toastPrefix?.[type];
    if (pre) text = pre + text;
    if ((type === "success" || type === "info") && cfg.toastSuffix?.length && rand() < (cfg.suffixChance ?? 0.5)) {
      text += " " + cfg.toastSuffix[Math.floor(rand() * cfg.toastSuffix.length)];
    }
  }
  if (cfg.lowercase) text = text.toLowerCase();
  return text;
}

export function sectionOfPath(pathname: string): Section | "auth" {
  if (pathname.startsWith("/login") || pathname.startsWith("/register")) return "auth";
  if (pathname.startsWith("/games")) return "games";
  if (pathname.startsWith("/workout") || pathname.startsWith("/exercises") || pathname.startsWith("/plans")) return "workout";
  if (pathname.startsWith("/roulette")) return "roulette";
  if (pathname.startsWith("/admin")) return "admin";
  return "recipes";
}
