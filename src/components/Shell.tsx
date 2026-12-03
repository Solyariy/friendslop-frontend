import { Fragment, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { useTheme } from "../theme/ThemeProvider";
import { SECTIONS, THEMES, type Section } from "../theme/themes";
import { Sheet, SheetClose, SheetHeader } from "./ui";

function useBackTarget(): { to: string; label: string } | null {
  const { pathname } = useLocation();
  const { T } = useTheme();
  if (/^\/recipes\/\d+/.test(pathname)) return { to: "/recipes", label: T("back_recipes") };
  if (/^\/games\/\d+/.test(pathname)) return { to: "/games", label: T("back_games") };
  if (/^\/exercises\/\d+/.test(pathname)) return { to: "/workout?tab=exercises", label: T("back_ex") };
  if (pathname === "/plans/new") return { to: "/workout?tab=plans", label: T("back_cancel") };
  if (/^\/plans\/\d+/.test(pathname)) return { to: "/workout?tab=plans", label: T("back_plans") };
  return null;
}

function Header({ onAccount }: { onAccount: () => void }) {
  const { me, isAdmin } = useAuth();
  const { T, theme, section, tagline, rerollTagline } = useTheme();
  const back = useBackTarget();
  const [params] = useSearchParams();

  let left: ReactNode;
  if (!me) {
    left = <span className="text-base font-bold">{T("logged_out_header")}</span>;
  } else if (back) {
    left = (
      <Link to={back.to} className="px-3 py-1.5 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs font-bold">
        ← {back.label}
      </Link>
    );
  } else {
    const titles: Record<string, string> = {
      recipes: T("titles.0"),
      games: T("titles.1"),
      workout: T("titles.2"),
      roulette: T("titles.3"),
      admin: T("titles.4"),
    };
    const setKey = section === "workout" ? (params.get("tab") === "exercises" ? "exercises" : "plans") : null;
    const sprites = (setKey && theme.spriteSets?.[setKey]) || theme;
    left = (
      <div className="flex items-center gap-1 min-w-0">
        {sprites.spriteA && <img className="slop-sprite" src={sprites.spriteA} alt={sprites.spriteAAlt ?? ""} />}
        <div className="slop-titlewrap" onClick={rerollTagline} title="tap for a new tagline">
          <span className="slop-title">{titles[section] ?? "Friend Slop"}</span>
          <span className="slop-tagline">{tagline}</span>
        </div>
        {sprites.spriteB && <img className="slop-sprite" src={sprites.spriteB} alt={sprites.spriteBAlt ?? ""} />}
      </div>
    );
  }

  return (
    <header
      id="mobile-header"
      className="sticky top-0 z-30 bg-[var(--card)]/95 backdrop-blur border-b border-[var(--border)] px-4 py-3 flex items-center justify-between gap-2"
    >
      <div id="header-left" className="flex items-center gap-2.5 min-w-0">
        {left}
      </div>
      <button
        onClick={onAccount}
        disabled={!me}
        className="px-3 py-2 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-semibold flex items-center gap-1.5 shrink-0 active:scale-95 transition"
      >
        <span>{me ? `${me.username} • ${isAdmin ? T("pill_roles.0") : T("pill_roles.1")}` : theme.slop.loggedOutPill || "Logged Out"}</span>
        {me && <span className="text-[var(--muted-foreground)]">⇄</span>}
      </button>
    </header>
  );
}

function Marquee() {
  const { theme, themeKey } = useTheme();
  const items = theme.slop.marquee ?? [];
  if (!items.length) return null;
  const content = items.map((x, i) => (
    <Fragment key={i}>
      {/▲/.test(x) ? <b className="up">{x}</b> : /▼/.test(x) ? <b className="down">{x}</b> : x}
      {i < items.length - 1 ? "   ✦   " : ""}
    </Fragment>
  ));
  return (
    <div id="slop-marquee" className={`slop-marquee ${themeKey === "synergy" ? "up-down" : ""}`} aria-hidden="true">
      <div className="slop-marquee-track">
        <span className="whitespace-pre">{content}</span>
        <span className="whitespace-pre">{content}</span>
      </div>
    </div>
  );
}

function BottomNav() {
  const { isAdmin } = useAuth();
  const { section, TT, sectionThemes } = useTheme();
  const navigate = useNavigate();
  const tabs: { id: Section; to: string; icon: string; label: string }[] = [
    { id: "recipes", to: "/recipes", icon: TT("recipes", "tab.Recipes.icon"), label: TT("recipes", "tab.Recipes.label") },
    { id: "games", to: "/games", icon: TT("games", "tab.Games.icon"), label: TT("games", "tab.Games.label") },
    { id: "workout", to: "/workout", icon: TT("workout", "tab.Workout.icon"), label: TT("workout", "tab.Workout.label") },
  ];
  if (isAdmin) {
    tabs.push(
      { id: "roulette", to: "/roulette", icon: TT("roulette", "tab.Roulette.icon"), label: TT("roulette", "tab.Roulette.label") },
      { id: "admin", to: "/admin", icon: TT("admin", "tab.Admin.icon"), label: TT("admin", "tab.Admin.label") },
    );
  }
  return (
    <nav
      id="bottom-nav"
      className={`fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-30 bg-[var(--card)] border-t border-[var(--border)] px-2 py-2 grid ${tabs.length === 5 ? "grid-cols-5" : "grid-cols-3"} gap-1`}
    >
      {tabs.map((t) => {
        const active = section === t.id;
        return (
          <button
            key={t.id}
            onClick={() => navigate(t.to)}
            aria-current={active ? "page" : undefined}
            className={`py-2 rounded-xl flex flex-col items-center justify-center gap-0.5 transition ${active ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "text-[var(--muted-foreground)]"}`}
          >
            <span className="text-base leading-none">{t.icon}</span>
            <span className={`text-xs font-bold nav-f-${sectionThemes[t.id]}`}>{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

function AccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me, isAdmin, logout } = useAuth();
  const { T, sectionThemes, shuffleThemes } = useTheme();
  const navigate = useNavigate();
  if (!me) return null;
  return (
    <Sheet open={open} onClose={onClose}>
      <SheetHeader title={T("account_h")} action={<SheetClose onClick={onClose} label="Done" />} />
      <div className="p-3.5 rounded-xl border bg-[var(--content)] border-[var(--border)] flex items-center gap-3">
        <span className="text-xl">{isAdmin ? T("icon_admin") : T("icon_user")}</span>
        <div className="min-w-0">
          <div className="text-sm font-bold truncate">{me.username}</div>
          <div className="text-xs text-[var(--muted-foreground)] truncate">
            {me.email} • {isAdmin ? T("pill_roles.0") : T("pill_roles.1")}
          </div>
        </div>
      </div>
      <div className="pt-3 border-t border-[var(--card-border)] space-y-2">
        <div className="text-xs font-semibold text-[var(--muted-foreground)] uppercase">Section themes</div>
        <div className="px-3 py-1.5 rounded-xl bg-[var(--content)] border border-[var(--card-border)]">
          {SECTIONS.filter((s) => isAdmin || !["roulette", "admin"].includes(s)).map((s) => (
            <div key={s} className="flex items-center justify-between text-xs py-1">
              <span className="text-[var(--muted-foreground)] capitalize">{s}</span>
              <span className="font-bold">{THEMES[sectionThemes[s]].label}</span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => shuffleThemes(false)} className="py-3 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold">
            🎲 Shuffle Themes
          </button>
          <button onClick={() => shuffleThemes(true)} className="py-3 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs font-bold">
            ↺ Default Themes
          </button>
        </div>
      </div>
      <button
        onClick={async () => {
          onClose();
          await logout();
          navigate("/login");
        }}
        className="w-full py-3.5 rounded-xl border border-[var(--border)] text-[var(--error)] text-sm font-bold"
      >
        {T("logout")}
      </button>
    </Sheet>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { me } = useAuth();
  const { theme } = useTheme();
  const [account, setAccount] = useState(false);
  return (
    <div
      id="app-shell"
      className="max-w-[430px] mx-auto min-h-screen bg-[var(--background)] sm:border-x sm:border-[var(--border)] flex flex-col relative"
    >
      {theme.banner && (
        <div id="slop-banner" className="slop-banner">
          <img src={theme.banner} alt={theme.bannerAlt ?? ""} />
        </div>
      )}
      <Header onAccount={() => setAccount(true)} />
      <Marquee />
      <main id="app-main" className="flex-1 px-4 pt-4 pb-28 space-y-4">
        {children}
      </main>
      {me && <BottomNav />}
      <AccountSheet open={account} onClose={() => setAccount(false)} />
    </div>
  );
}
