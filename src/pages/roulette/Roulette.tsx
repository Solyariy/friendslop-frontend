import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "../../api/client";
import { exercisesApi, gamesApi, ingredientsApi } from "../../api/endpoints";
import {
  GAME_CATEGORIES,
  LOAD_CATEGORIES,
  MUSCLE_CATEGORIES,
  PLAY_STATUSES,
  type ExerciseListItem,
  type GameCategory,
  type GameDetail,
  type Ingredient,
  type LoadCategory,
  type MuscleCategory,
  type PlayStatus,
} from "../../api/types";
import { IngredientPicker } from "../../components/IngredientSearch";
import { CARD, Chip, FieldErrors, LABEL, Sheet, Stepper, label } from "../../components/ui";
import { useAction } from "../../hooks";
import { useTheme } from "../../theme/ThemeProvider";
import { pick } from "../../theme/themes";
import { RecipeFormSheet } from "../recipes/RecipeSheets";
import type { PlanDraft } from "../workout/PlanEditor";

type Tab = "food" | "games" | "training";

// Roulette state survives leaving the tab (prototype keeps it in global state).
const mem: {
  tab: Tab;
  food: { mode: "smart" | "naive"; size: number; include: Ingredient[]; out: Ingredient[] | null };
  game: { scope: "mine" | "both"; status: PlayStatus; category: GameCategory | ""; genre: number | ""; out: GameDetail | null | "empty" };
  train: { count: number; muscle: MuscleCategory[]; load: LoadCategory[]; min: number | null; max: number | null; out: ExerciseListItem[] | null };
} = {
  tab: "food",
  food: { mode: "smart", size: 5, include: [], out: null },
  game: { scope: "mine", status: "PLANNED", category: "", genre: "", out: null },
  train: { count: 5, muscle: [], load: [], min: null, max: null, out: null },
};

function usePop() {
  const ref = useRef<HTMLDivElement>(null);
  return [
    ref,
    () => {
      const el = ref.current;
      if (!el) return;
      el.classList.remove("slop-pop");
      void el.offsetWidth;
      el.classList.add("slop-pop");
    },
  ] as const;
}

function useQuip(key: "food" | "game" | "training") {
  const { theme, toast } = useTheme();
  return () => {
    const quips = theme.slop.spinQuips?.[key];
    if (quips?.length && Math.random() < 0.65) toast(pick(quips), "info", true);
  };
}

function toggle<T>(arr: T[], v: T): T[] {
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
}

function FoodRoulette() {
  const { T } = useTheme();
  const [s, setS] = useState(mem.food);
  const update = (p: Partial<typeof s>) => setS((cur) => (mem.food = { ...cur, ...p }));
  const [incOpen, setIncOpen] = useState(false);
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [popRef, pop] = usePop();
  const quip = useQuip("food");
  const minSize = Math.max(2, s.include.length);
  const spin = useAction(() => ingredientsApi.random({ mode: s.mode, size: s.size, include: s.include.map((i) => i.id) }), {
    onSuccess: (r) => {
      update({ out: r.ingredients });
      setTimeout(pop);
      if (r.ingredients.length) quip();
    },
  });
  const toggleInclude = (i: Ingredient) => {
    const include = s.include.some((x) => x.id === i.id) ? s.include.filter((x) => x.id !== i.id) : s.include.length >= 20 ? s.include : [...s.include, i];
    update({ include, size: Math.max(s.size, include.length, 2) });
  };

  return (
    <div className={`${CARD} p-4 space-y-4`}>
      <div className="grid grid-cols-2 gap-2">
        {(["smart", "naive"] as const).map((m) => (
          <button
            key={m}
            onClick={() => update({ mode: m })}
            aria-pressed={s.mode === m}
            className={`p-3.5 rounded-xl border text-left ${s.mode === m ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-transparent" : "bg-[var(--content)] border-[var(--border)]"}`}
          >
            <div className="text-sm font-bold">{m.toUpperCase()}</div>
            <div className="text-xs opacity-80">{T(m === "smart" ? "smart_sub" : "naive_sub")}</div>
          </button>
        ))}
      </div>

      <div className="p-3 rounded-xl bg-[var(--content)] border border-[var(--card-border)] flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold">{T("ing_count")}</div>
          {s.include.length > 2 && <div className="text-xs text-[var(--muted-foreground)]">Min {s.include.length} (Must include)</div>}
        </div>
        <Stepper value={s.size} min={minSize} max={20} onChange={(size) => update({ size })} />
      </div>

      {s.include.length ? (
        <div className="p-3.5 rounded-xl bg-[var(--content)] border border-[var(--border)] space-y-2.5">
          <button onClick={() => setIncOpen(true)} className="w-full flex items-center justify-between text-left text-sm min-h-[28px]">
            <span className="text-[var(--muted-foreground)]">Must include ({s.include.length}):</span>
            <span className="text-xs font-bold text-[var(--link)]">+ Add / Edit</span>
          </button>
          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--card-border)]">
            {s.include.map((i) => (
              <button
                key={i.id}
                onClick={() => toggleInclude(i)}
                className="px-3 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold inline-flex items-center gap-1.5"
                title="Tap to remove"
              >
                <span>{i.name}</span>
                <span aria-hidden="true" className="opacity-85">
                  ×
                </span>
              </button>
            ))}
            {s.include.length > 1 && (
              <button onClick={() => update({ include: [] })} className="px-3 py-2 rounded-xl bg-[var(--card)] border border-[var(--border)] text-xs font-semibold text-[var(--muted-foreground)]">
                Clear all
              </button>
            )}
          </div>
        </div>
      ) : (
        <button onClick={() => setIncOpen(true)} className="w-full p-3.5 rounded-xl bg-[var(--content)] border border-[var(--border)] flex items-center justify-between text-sm">
          <span className="text-[var(--muted-foreground)]">Must include:</span>
          <span className="font-bold">Any (Tap to pick)</span>
        </button>
      )}

      <button
        disabled={spin.isPending}
        onClick={() => spin.mutate(undefined)}
        className="w-full py-4 rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] text-base font-bold active:scale-[0.99] transition disabled:opacity-60"
      >
        {spin.isPending ? "Spinning…" : T("spin_food")}
      </button>
      <FieldErrors errors={[...(spin.errors.include ?? []), ...(spin.errors.size ?? []), ...(spin.errors.mode ?? [])]} />

      <div ref={popRef}>
        {s.out && (
          <div className="pt-3 border-t border-[var(--card-border)] space-y-3">
            <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
              <span>
                {s.out.length} ingredient{s.out.length === 1 ? "" : "s"}
                {s.out.length < s.size ? ` of ${s.size} (no more SMART pairs fit)` : ""}
              </span>
              <span>{s.mode.toUpperCase()}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {s.out.map((i) => {
                const included = s.include.some((x) => x.id === i.id);
                return (
                  <button
                    key={i.id}
                    type="button"
                    onClick={() => toggleInclude(i)}
                    title={included ? "Tap to remove from Must include" : "Tap to add to Must include"}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 active:scale-[0.97] transition ${included ? "bg-[var(--secondary)] border-[var(--primary)] text-[var(--secondary-foreground)]" : "bg-[var(--content)] border-[var(--border)]"}`}
                  >
                    {included ? <span aria-hidden="true">✓</span> : <span aria-hidden="true" className="text-[var(--muted-foreground)]">+</span>}
                    <span>{i.name}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[var(--muted-foreground)]">Tap any result ingredient to add or remove it from Must include.</p>
            {s.out.length > 0 && (
              <button onClick={() => setRecipeOpen(true)} className="w-full py-3.5 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] text-sm font-bold">
                {T("to_recipe")}
              </button>
            )}
          </div>
        )}
      </div>

      <Sheet open={incOpen} onClose={() => setIncOpen(false)}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-bold">Must Include Ingredients</h3>
            <p className="text-xs text-[var(--muted-foreground)]">
              {s.include.length ? `${s.include.length} selected (counts toward ${s.size} total)` : "Tap one or more ingredients (up to 20)"}
            </p>
          </div>
          <button onClick={() => update({ include: [] })} className="px-3 py-1.5 rounded-lg bg-[var(--content)] text-xs text-[var(--link)] font-semibold shrink-0">
            Clear
          </button>
        </div>
        <IngredientPicker selected={s.include} onToggle={toggleInclude} placeholder="Filter ingredients (2+ letters)…" />
        <button onClick={() => setIncOpen(false)} className="w-full py-3.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-bold">
          {s.include.length ? `Done (${s.include.length} selected)` : "Done (Any ingredient)"}
        </button>
      </Sheet>
      {recipeOpen && s.out && <RecipeFormSheet open onClose={() => setRecipeOpen(false)} prefill={s.out} />}
    </div>
  );
}

function GameRoulette() {
  const { T } = useTheme();
  const navigate = useNavigate();
  const [s, setS] = useState(mem.game);
  const update = (p: Partial<typeof s>) => setS((cur) => (mem.game = { ...cur, ...p }));
  const genres = useQuery({ queryKey: ["games", "genres"], queryFn: gamesApi.genres });
  const [popRef, pop] = usePop();
  const quip = useQuip("game");
  const spin = useAction(() => gamesApi.random({ status: s.status, status_scope: s.scope, genre: s.genre, category: s.category }), {
    onSuccess: (g) => {
      update({ out: g });
      setTimeout(pop);
      quip();
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 404) {
        update({ out: "empty" });
        setTimeout(pop);
        return true;
      }
    },
  });
  return (
    <div className={`${CARD} p-4 space-y-4`}>
      <div className="grid grid-cols-2 gap-2">
        <Chip active={s.scope === "mine"} onClick={() => update({ scope: "mine" })}>
          {T("my_status")}
        </Chip>
        <Chip active={s.scope === "both"} onClick={() => update({ scope: "both" })}>
          {T("both_admins")}
        </Chip>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {PLAY_STATUSES.map((st) => (
          <Chip key={st} active={s.status === st} onClick={() => update({ status: st })}>
            {st}
          </Chip>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {(["", ...GAME_CATEGORIES] as const).map((c) => (
          <Chip key={c} active={s.category === c} className="py-2.5 rounded-xl text-xs" onClick={() => update({ category: c })}>
            {c ? label(c) : "ANY"}
          </Chip>
        ))}
      </div>
      {genres.data && genres.data.length > 0 && (
        <div className="space-y-1.5">
          <div className={LABEL}>Genre</div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            <Chip active={s.genre === ""} className="px-3 py-2 rounded-xl text-xs shrink-0" onClick={() => update({ genre: "" })}>
              ANY
            </Chip>
            {genres.data.map((g) => (
              <Chip key={g.id} active={s.genre === g.id} className="px-3 py-2 rounded-xl text-xs shrink-0" onClick={() => update({ genre: g.id })}>
                {g.name}
              </Chip>
            ))}
          </div>
        </div>
      )}
      <button disabled={spin.isPending} onClick={() => spin.mutate(undefined)} className="w-full py-4 rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] text-base font-bold disabled:opacity-60">
        {spin.isPending ? "Spinning…" : T("spin_game")}
      </button>
      <div ref={popRef}>
        {s.out === "empty" && <p className="slop-empty text-xs text-[var(--warning)] text-center">No games match those filters (404).</p>}
        {s.out && s.out !== "empty" && (
          <button
            onClick={() => navigate(`/games/${(s.out as GameDetail).id}`)}
            className="w-full p-4 rounded-2xl bg-[var(--content)] border border-[var(--primary)] text-left flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="text-base font-bold">{s.out.name}</div>
              <div className="text-xs text-[var(--muted-foreground)]">{s.out.categories.map(label).join(", ")}</div>
            </div>
            <span className="text-sm font-bold text-[var(--link)] shrink-0">Open →</span>
          </button>
        )}
      </div>
    </div>
  );
}

function TrainingRoulette() {
  const { T } = useTheme();
  const navigate = useNavigate();
  const [s, setS] = useState(mem.train);
  const update = (p: Partial<typeof s>) => setS((cur) => (mem.train = { ...cur, ...p }));
  const [popRef, pop] = usePop();
  const quip = useQuip("training");
  const spin = useAction(() => exercisesApi.random({ count: s.count, muscle: s.muscle, load: s.load, intensity_min: s.min, intensity_max: s.max }), {
    onSuccess: (r) => {
      update({ out: r.exercises });
      setTimeout(pop);
      if (r.exercises.length) quip();
    },
  });
  const toPlan = () => {
    const draft: PlanDraft = { name: "Random Slop Workout", mode: "RANDOM", source_plan: null, exercises: s.out ?? [] };
    navigate("/plans/new", { state: { draft } });
  };
  return (
    <div className={`${CARD} p-4 space-y-4`}>
      <div className="p-3 rounded-xl bg-[var(--content)] border border-[var(--card-border)] flex items-center justify-between">
        <span className="text-sm font-semibold">{T("ex_count")}</span>
        <Stepper value={s.count} min={1} max={20} onChange={(count) => update({ count })} />
      </div>
      <div className="space-y-1.5">
        <div className={LABEL}>Muscles (any of)</div>
        <div className="grid grid-cols-3 gap-1.5">
          <Chip active={!s.muscle.length} className="py-2.5 rounded-xl text-xs" onClick={() => update({ muscle: [] })}>
            ANY MUSCLE
          </Chip>
          {MUSCLE_CATEGORIES.map((m) => (
            <Chip key={m} active={s.muscle.includes(m)} className="py-2.5 rounded-xl text-xs" onClick={() => update({ muscle: toggle(s.muscle, m) })}>
              {m}
            </Chip>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <div className={LABEL}>Load (any of)</div>
        <div className="grid grid-cols-3 gap-1.5">
          <Chip active={!s.load.length} className="py-2.5 rounded-xl text-xs" onClick={() => update({ load: [] })}>
            ANY LOAD
          </Chip>
          {LOAD_CATEGORIES.map((l) => (
            <Chip key={l} active={s.load.includes(l)} className="py-2.5 rounded-xl text-xs" onClick={() => update({ load: toggle(s.load, l) })}>
              {l}
            </Chip>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <div className={LABEL}>Intensity range</div>
        {(["min", "max"] as const).map((k) => (
          <div key={k} className="grid grid-cols-6 gap-1.5 items-center">
            <span className="text-xs text-[var(--muted-foreground)] uppercase">{k}</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <Chip
                key={n}
                active={s[k] === n}
                className="py-2 rounded-xl text-xs"
                disabled={k === "max" ? s.min !== null && n < s.min : s.max !== null && n > s.max}
                onClick={() => update({ [k]: s[k] === n ? null : n })}
              >
                {n}
              </Chip>
            ))}
          </div>
        ))}
      </div>
      <button disabled={spin.isPending} onClick={() => spin.mutate(undefined)} className="w-full py-4 rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] text-base font-bold disabled:opacity-60">
        {spin.isPending ? "Spinning…" : T("spin_train")}
      </button>
      <FieldErrors errors={Object.values(spin.errors).flat()} />
      <div ref={popRef}>
        {s.out && (
          <div className="pt-3 border-t border-[var(--card-border)] space-y-2.5">
            {s.out.map((ex, i) => (
              <button
                key={ex.id}
                onClick={() => navigate(`/exercises/${ex.id}`)}
                className="w-full p-3 rounded-xl bg-[var(--content)] border border-[var(--card-border)] text-xs flex justify-between gap-2 text-left"
              >
                <span className="font-bold">
                  {i + 1}. {ex.name}
                </span>
                <span className="text-[var(--muted-foreground)] shrink-0">{ex.load_category}</span>
              </button>
            ))}
            {s.out.length ? (
              <button onClick={toPlan} className="w-full py-3.5 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] text-sm font-bold">
                {T("to_plan")}
              </button>
            ) : (
              <p className="slop-empty text-xs text-[var(--warning)] text-center">No active exercises match those filters.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function Roulette() {
  const { TT } = useTheme();
  const [tab, setTab] = useState<Tab>(mem.tab);
  const choose = (t: Tab) => {
    mem.tab = t;
    setTab(t);
  };
  const tabs: { id: Tab; icon: string; label: string }[] = [
    { id: "food", icon: TT("recipes", "tab.Food.icon"), label: TT("recipes", "tab.Food.label") },
    { id: "games", icon: TT("games", "tab.Games.icon"), label: TT("games", "tab.Games.label") },
    { id: "training", icon: TT("workout", "tab.Workout.icon"), label: TT("workout", "tab.Workout.label") },
  ];
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {tabs.map((x) => (
          <button
            key={x.id}
            onClick={() => choose(x.id)}
            aria-pressed={tab === x.id}
            className={`py-3.5 rounded-2xl border flex flex-col items-center gap-1 ${tab === x.id ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-transparent" : "bg-[var(--card)] border-[var(--border)]"}`}
          >
            <span className="text-lg">{x.icon}</span>
            <span className="text-xs font-bold">{x.label}</span>
          </button>
        ))}
      </div>
      {tab === "food" && <FoodRoulette />}
      {tab === "games" && <GameRoulette />}
      {tab === "training" && <TrainingRoulette />}
    </>
  );
}
