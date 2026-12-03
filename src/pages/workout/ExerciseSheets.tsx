import { useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { exercisesApi } from "../../api/endpoints";
import {
  LOAD_CATEGORIES,
  MUSCLE_CATEGORIES,
  type ExerciseDetail,
  type ExerciseListItem,
  type LoadCategory,
  type MuscleCategory,
} from "../../api/types";
import { BTN_PRIMARY, Chip, FieldErrors, INPUT, LABEL, Sheet, SheetClose, SheetHeader, Spinner } from "../../components/ui";
import { useAction, useAdminNames, useDebounced } from "../../hooks";
import { useTheme } from "../../theme/ThemeProvider";

export interface ExerciseFilterState {
  search: string;
  muscle: MuscleCategory | "";
  load: LoadCategory | "";
  intensity: number | null;
  ordering: string;
}

export function ExerciseFilterSheet({
  open,
  onClose,
  value,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  value: ExerciseFilterState;
  onChange: (v: ExerciseFilterState) => void;
}) {
  const admins = useAdminNames();
  const set = (p: Partial<ExerciseFilterState>) => onChange({ ...value, ...p });
  const sorts = [{ id: "", label: "Newest" }, { id: "-combined_rating", label: "Top Rated" }, ...admins.map((a) => ({ id: `-rating:${a}`, label: `${a}'s Top` }))];
  return (
    <Sheet open={open} onClose={onClose}>
      <SheetHeader
        knights
        title="Filter Exercises"
        action={
          <button
            onClick={() => {
              onChange({ search: value.search, muscle: "", load: "", intensity: null, ordering: "" });
              onClose();
            }}
            className="text-xs text-[var(--link)] font-semibold shrink-0"
          >
            Reset
          </button>
        }
      />
      <div className="space-y-2">
        <div className={LABEL}>Muscle Group</div>
        <div className="grid grid-cols-3 gap-2">
          {(["", ...MUSCLE_CATEGORIES] as const).map((m) => (
            <Chip key={m} active={value.muscle === m} onClick={() => set({ muscle: m })}>
              {m || "All"}
            </Chip>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <div className={LABEL}>Load</div>
        <div className="grid grid-cols-2 gap-2">
          {(["", ...LOAD_CATEGORIES] as const).map((l) => (
            <Chip key={l} active={value.load === l} onClick={() => set({ load: l })}>
              {l || "All Loads"}
            </Chip>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <div className={LABEL}>Intensity (1–5)</div>
        <div className="grid grid-cols-6 gap-2">
          <Chip active={!value.intensity} onClick={() => set({ intensity: null })}>
            All
          </Chip>
          {[1, 2, 3, 4, 5].map((n) => (
            <Chip key={n} active={value.intensity === n} onClick={() => set({ intensity: n })}>
              {n}
            </Chip>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <div className={LABEL}>Sort</div>
        <div className="grid grid-cols-2 gap-2">
          {sorts.map((s) => (
            <Chip key={s.id} active={value.ordering === s.id} onClick={() => set({ ordering: s.id })}>
              {s.label}
            </Chip>
          ))}
        </div>
      </div>
      <button onClick={onClose} className={BTN_PRIMARY}>
        Show Exercises
      </button>
    </Sheet>
  );
}

export function ExerciseFormSheet({ open, onClose, exercise }: { open: boolean; onClose: () => void; exercise?: ExerciseDetail }) {
  const { T } = useTheme();
  const navigate = useNavigate();
  const [name, setName] = useState(exercise?.name ?? "");
  const [description, setDescription] = useState(exercise?.description ?? "");
  const [muscles, setMuscles] = useState<MuscleCategory[]>(exercise?.muscle_categories ?? []);
  const [load, setLoad] = useState<LoadCategory>(exercise?.load_category ?? "BODYWEIGHT");
  const [intensity, setIntensity] = useState(exercise?.intensity ?? 3);
  const [links, setLinks] = useState("");
  const save = useAction(
    () => {
      const body = { name: name.trim(), description: description.trim(), muscle_categories: muscles, load_category: load, intensity };
      if (exercise) return exercisesApi.update(exercise.id, body);
      const urls = links.split(/\s*\n\s*/).map((u) => u.trim()).filter(Boolean);
      return exercisesApi.create({ ...body, links: urls.length ? urls : undefined });
    },
    {
      invalidate: [["exercises"]],
      success: exercise ? "Exercise updated." : "Exercise created!",
      onSuccess: (e) => {
        onClose();
        if (!exercise) navigate(`/exercises/${e.id}`);
      },
    },
  );
  const e = save.errors;
  return (
    <Sheet open={open} onClose={onClose}>
      <SheetHeader knights title={exercise ? T("edit_exercise_h3") : T("new_exercise_h3")} action={<SheetClose onClick={onClose} label="Cancel" />} />
      <div className="space-y-3">
        <div>
          <input value={name} onChange={(ev) => setName(ev.target.value)} maxLength={200} placeholder="Exercise name…" className={INPUT} aria-label="Name" />
          <FieldErrors errors={e.name} />
        </div>
        <div>
          <textarea
            rows={3}
            value={description}
            onChange={(ev) => setDescription(ev.target.value)}
            placeholder="How to do it…"
            aria-label="Description"
            className="w-full p-3 rounded-xl bg-[var(--content)] border border-[var(--border)] text-sm"
          />
          <FieldErrors errors={e.description} />
        </div>
        <div className="space-y-1.5">
          <div className={LABEL}>Muscle groups (1+)</div>
          <div className="grid grid-cols-3 gap-1.5">
            {MUSCLE_CATEGORIES.map((m) => (
              <Chip
                key={m}
                active={muscles.includes(m)}
                className="py-2.5 rounded-xl text-xs"
                onClick={() => setMuscles((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m]))}
              >
                {m}
              </Chip>
            ))}
          </div>
          <FieldErrors errors={e.muscle_categories} />
        </div>
        <div className="space-y-1.5">
          <div className={LABEL}>Load</div>
          <div className="grid grid-cols-2 gap-1.5">
            {LOAD_CATEGORIES.map((l) => (
              <Chip key={l} active={load === l} className="py-2.5 rounded-xl text-xs" onClick={() => setLoad(l)}>
                {l}
              </Chip>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <div className={LABEL}>Intensity</div>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <Chip key={n} active={intensity === n} className="py-2.5 rounded-xl text-xs" onClick={() => setIntensity(n)}>
                {n}
              </Chip>
            ))}
          </div>
          <FieldErrors errors={e.intensity} />
        </div>
        {!exercise && (
          <div className="space-y-1.5">
            <div className={LABEL}>Links (optional, one per line)</div>
            <textarea
              rows={2}
              value={links}
              onChange={(ev) => setLinks(ev.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full p-3 rounded-xl bg-[var(--content)] border border-[var(--border)] text-sm"
            />
            <FieldErrors errors={e.links} />
          </div>
        )}
        <button
          disabled={save.isPending || !name.trim() || !description.trim() || !muscles.length}
          onClick={() => save.mutate(undefined)}
          className="w-full py-4 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-bold disabled:opacity-50"
        >
          {save.isPending ? "Saving…" : exercise ? "Save Changes" : "Create Exercise"}
        </button>
      </div>
    </Sheet>
  );
}

/** Picker for the plan editor: active exercises only, server-side search. */
export function AddExerciseSheet({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (e: ExerciseListItem) => void }) {
  const { T } = useTheme();
  const [text, setText] = useState("");
  const search = useDebounced(text.trim(), 300);
  const q = useQuery({ queryKey: ["exercises", "list", { search }], queryFn: ({ signal }) => exercisesApi.list({ search }, signal), enabled: open });
  return (
    <Sheet open={open} onClose={onClose}>
      <SheetHeader knights title={T("add_ex_sheet")} action={<SheetClose onClick={onClose} label="Done" />} />
      <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={T("ph_search_ex")} className={INPUT} />
      <div className="space-y-2">
        {q.isLoading && <Spinner />}
        {q.data?.map((ex) => (
          <button
            key={ex.id}
            onClick={() => onAdd(ex)}
            className="w-full p-3.5 rounded-xl bg-[var(--content)] border border-[var(--border)] text-left flex items-center justify-between gap-2 active:scale-[0.99]"
          >
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">{ex.name}</div>
              <div className="text-xs text-[var(--muted-foreground)]">
                {ex.muscle_categories.join(", ")} • {ex.load_category}
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold shrink-0">+ Add</span>
          </button>
        ))}
        {q.data && !q.data.length && <p className="text-xs text-[var(--muted-foreground)]">No active exercises match.</p>}
      </div>
    </Sheet>
  );
}
