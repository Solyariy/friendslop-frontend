import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useTheme } from "../theme/ThemeProvider";
import { ERROR_PAIRS, sectionOfPath } from "../theme/themes";

const KEYS = Object.keys(ERROR_PAIRS);
let lastPair: string | null = null;
function pickPair() {
  let p: string;
  do p = KEYS[Math.floor(Math.random() * KEYS.length)];
  while (KEYS.length > 1 && p === lastPair);
  lastPair = p;
  return p;
}

const BACK: Record<string, { to: string; label: string }> = {
  recipes: { to: "/recipes", label: "Kitchen" },
  games: { to: "/games", label: "Games" },
  workout: { to: "/workout", label: "Trials" },
};

/** 404 / 403 page with a random pig pair, in the `err` theme. */
export function ErrorPage({ code }: { code: 403 | 404 }) {
  const { setErrorMode } = useTheme();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [pairKey] = useState(pickPair);
  const P = ERROR_PAIRS[pairKey];
  const sec = sectionOfPath(pathname);
  const back = BACK[sec] ?? BACK.recipes;

  useEffect(() => {
    setErrorMode(true);
    return () => setErrorMode(false);
  }, [setErrorMode]);

  const h = { height: `calc(clamp(84px,26vw,104px) * ${P.scale})` };
  return (
    <div className="pt-2">
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 text-center space-y-3">
        <div className="err-pigs">
          <img src={P.a} alt={P.altA} style={h} />
          <img src={P.b} alt={P.altB} style={h} />
        </div>
        <div className="err-code">{code}</div>
        <h1 className="text-lg font-bold">{code === 403 ? "No entry" : "Page not found"}</h1>
        <p className="text-sm text-[var(--muted-foreground)]">{P[code] || P[404]}</p>
        <button onClick={() => navigate(back.to)} className="w-full py-3.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-bold">
          ← Back to {back.label}
        </button>
      </div>
    </div>
  );
}
