import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { plansApi } from "../../api/endpoints";
import type { MuscleCategory, LoadCategory, PlanMode } from "../../api/types";
import { CARD, FieldErrors, KnightTitle } from "../../components/ui";
import { useAction } from "../../hooks";
import { useTheme } from "../../theme/ThemeProvider";
import { AddExerciseSheet } from "./ExerciseSheets";

export interface DraftExercise {
  id: number;
  name: string;
  muscle_categories: MuscleCategory[];
  load_category: LoadCategory;
  is_archived?: boolean;
  archived_at?: string | null;
}

export interface PlanDraft {
  name: string;
  mode: PlanMode;
  source_plan: number | null;
  exercises: DraftExercise[];
}

/**
 * Builds a new plan or a new version of one (plans are immutable).
 * Starts from router state: a source plan copy (Clone & Edit) or a randomizer result.
 */
export function PlanEditor() {
  const { T, toast } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const initial = (location.state as { draft?: PlanDraft } | null)?.draft ?? { name: "", mode: "MANUAL" as PlanMode, source_plan: null, exercises: [] };
  const [d, setD] = useState<PlanDraft>(initial);
  const [adding, setAdding] = useState(false);
  const isArchived = (e: DraftExercise) => Boolean(e.is_archived || e.archived_at);

  const save = useAction(
    () =>
      plansApi.create({
        name: d.name.trim(),
        mode: d.mode,
        exercises: d.exercises.map((e) => e.id),
        source_plan: d.source_plan,
      }),
    {
      invalidate: [["plans"]],
      success: "Plan version saved!",
      onSuccess: (p) => {
        if (d.source_plan) toast("Favourites aren't copied: star the new version if you want it.", "info", true);
        navigate(`/plans/${p.id}`, { replace: true });
      },
    },
  );

  const move = (idx: number, delta: number) => {
    const t = idx + delta;
    if (t < 0 || t >= d.exercises.length) return;
    const arr = [...d.exercises];
    [arr[idx], arr[t]] = [arr[t], arr[idx]];
    setD({ ...d, exercises: arr });
  };

  return (
    <>
      <div className={`${CARD} p-4 space-y-3`}>
        <div className="flex items-center justify-between gap-2">
          <KnightTitle as="h1" className="text-lg font-bold">
            {d.source_plan ? T("plan_editor_h.0") : T("plan_editor_h.1")}
          </KnightTitle>
          <span className="px-2.5 py-1 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-mono shrink-0">{d.mode}</span>
        </div>
        {d.source_plan && <p className="text-xs text-[var(--muted-foreground)]">Immutable copy of plan #{d.source_plan}. Original stays intact.</p>}
        <input
          type="text"
          maxLength={200}
          value={d.name}
          onChange={(e) => setD({ ...d, name: e.target.value })}
          placeholder={T("ph_plan")}
          aria-label="Plan name"
          className="w-full px-4 py-3 rounded-xl bg-[var(--content)] border border-[var(--border)] text-sm"
        />
        <FieldErrors errors={save.errors.name} />
        <FieldErrors errors={save.errors.mode} />
        <FieldErrors errors={save.errors.source_plan} />
      </div>

      <div className="space-y-2">
        {d.exercises.map((ex, idx) => (
          <div key={`${ex.id}-${idx}`} className="p-3 rounded-2xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold truncate">
                {idx + 1}. {ex.name}
              </div>
              {isArchived(ex) && <div className="text-xs text-[var(--error)]">Archived (blocks save)</div>}
            </div>
            <div className="flex gap-1.5 shrink-0">
              <button onClick={() => move(idx, -1)} disabled={idx === 0} aria-label="Move up" className="w-10 h-10 rounded-xl bg-[var(--content)] border border-[var(--border)] text-sm font-bold disabled:opacity-40">
                ↑
              </button>
              <button
                onClick={() => move(idx, 1)}
                disabled={idx === d.exercises.length - 1}
                aria-label="Move down"
                className="w-10 h-10 rounded-xl bg-[var(--content)] border border-[var(--border)] text-sm font-bold disabled:opacity-40"
              >
                ↓
              </button>
              <button
                onClick={() => setD({ ...d, exercises: d.exercises.filter((_, i) => i !== idx) })}
                aria-label="Remove"
                className="w-10 h-10 rounded-xl bg-[var(--content)] border border-[var(--border)] text-sm font-bold text-[var(--error)]"
              >
                ✕
              </button>
            </div>
          </div>
        ))}
        <FieldErrors errors={save.errors.exercises} />
      </div>

      <button onClick={() => setAdding(true)} className="w-full py-3.5 rounded-2xl border border-[var(--border)] bg-[var(--card)] text-sm font-bold">
        {T("add_ex")}
      </button>
      <button
        disabled={save.isPending || !d.name.trim() || !d.exercises.length || d.exercises.some(isArchived)}
        onClick={() => save.mutate(undefined)}
        className="w-full py-4 rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-bold disabled:opacity-50"
      >
        {save.isPending ? "Saving…" : T("save_plan")}
      </button>

      <AddExerciseSheet
        open={adding}
        onClose={() => setAdding(false)}
        onAdd={(ex) => {
          // A hand edit of a fresh randomizer result: keep RANDOM (API checks mode only on copies).
          setD((cur) => ({ ...cur, exercises: [...cur.exercises, ex] }));
          toast(`Added ${ex.name}`, "info", true);
        }}
      />
    </>
  );
}
