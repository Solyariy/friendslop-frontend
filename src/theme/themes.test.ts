import { describe, expect, it } from "vitest";
import { THEMES, THEME_KEYS, lookup, sectionOfPath, themedToastText } from "./themes";

describe("theme copy", () => {
  it("falls back from theme copy to default copy to the key", () => {
    expect(lookup("geo", "signin")).toBe("Log On");
    expect(lookup("pixel", "nonexistent_key")).toBe("nonexistent_key");
  });
  it("has the six section themes plus err", () => {
    expect(THEME_KEYS).toHaveLength(6);
    expect(THEMES.err).toBeDefined();
  });
});

describe("themed toasts", () => {
  it("rewrites known messages and adds prefixes, never a suffix on errors", () => {
    const t = themedToastText("synergy", "Recipe created!", "error", false, () => 0);
    expect(t).toContain("Deliverable shipped!");
    expect(t).not.toMatch(/Per my last email\.$/);
  });
  it("lowercases in lowercase themes and skips rewrites when raw", () => {
    expect(themedToastText("goblin", "HELLO", "info", true)).toBe("hello");
  });
});

describe("sectionOfPath", () => {
  it("maps routes to sections", () => {
    expect(sectionOfPath("/login")).toBe("auth");
    expect(sectionOfPath("/plans/3")).toBe("workout");
    expect(sectionOfPath("/exercises/1")).toBe("workout");
    expect(sectionOfPath("/games/2")).toBe("games");
    expect(sectionOfPath("/recipes")).toBe("recipes");
  });
});
