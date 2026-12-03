import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { describeError } from "../../api/client";
import { exercisesApi, plansApi } from "../../api/endpoints";
import type { Plan } from "../../api/types";
import { useAuth } from "../../auth/AuthProvider";
import { RatingsBlock } from "../../components/DetailBlocks";
import { Chip, Empty, ErrorBox, Spinner, formatDate } from "../../components/ui";
import { learnAdmins, useAction, useDebounced } from "../../hooks";
import { useTheme } from "../../theme/ThemeProvider";
import { ExerciseFilterSheet, ExerciseFormSheet, type ExerciseFilterState } from "./ExerciseSheets";

let savedEx: ExerciseFilterState = { search: "", muscle: "", load: "", intensity: null, ordering: "" };
let savedPlansView: "latest" | "history" | "favourite" = "latest";
let savedArchived = false;

export function FavButton({ plan, size = "lg" }: { plan: Plan; size?: "lg" | "wide" }) {
  const { T } = useTheme();
  const fav = useAction((on: boolean) => (on ? plansApi.favourite(plan.id) : plansApi.unfavourite(plan.id)), {
    invalidate: [["plans"]],
    success: (_d, on) => (on ? "Saved to favourites." : "Removed from favourites."),
  });
  const on = plan.is_favourite;
  const cls = on ? "bg-[var(--warning)]/15 border-[var(--warning)] text-[var(--warning)]" : "bg-[var(--content)] border-[var(--border)]";
  if (size === "wide")
    return (
      <button disabled={fav.isPending} onClick={() => fav.mutate(!on)} className={`py-3 rounded-xl border text-xs font-bold ${cls}`}>
        {on ? `★ ${T("fav_detail.0")}` : `☆ ${T("fav_detail.1")}`}
      </button>
    );
  return (
    <button
      disabled={fav.isPending}
      onClick={(e) => {
        e.stopPropagation();
        fav.mutate(!on);
      }}
      aria-label={on ? "Remove from favourites" : "Add to favourites"}
      aria-pressed={on}
      className={`w-12 h-12 rounded-xl border flex items-center justify-center text-lg shrink-0 ${cls}`}
    >
      {on ? "★" : "☆"}
    </button>
  );
}

function PlansTab() {
  const { isAdmin } = useAuth();
  const { T } = useTheme();
  const navigate = useNavigate();
  const [view, setView] = useState(savedPlansView);
  useEffect(() => {
    savedPlansView = view;
  }, [view]);
  const q = useQuery({ queryKey: ["plans", "list", view], queryFn: () => plansApi.list(view), placeholderData: keepPreviousData });
  // names of source plans (for "from …"), from whatever we have loaded
  const history = useQuery({ queryKey: ["plans", "list", "history"], queryFn: () => plansApi.list("history"), enabled: Boolean(q.data?.some((p) => p.source_plan)) });
  const byId = new Map((history.data ?? q.data ?? []).map((p) => [p.id, p]));

  return (
    <>
      {isAdmin && (
        <button onClick={() => navigate("/plans/new")} className="w-full py-3.5 rounded-2xl bg-[var(--secondary)] text-[var(--secondary-foreground)] text-sm font-bold">
          {T("new_plan")}
        </button>
      )}
      <div className={`grid ${isAdmin ? "grid-cols-3" : "grid-cols-2"} gap-2`}>
        <Chip active={view === "latest"} variant="card" className="py-2.5 rounded-xl text-xs" onClick={() => setView("latest")}>
          {T("latest")}
        </Chip>
        <Chip active={view === "history"} variant="card" className="py-2.5 rounded-xl text-xs" onClick={() => setView("history")}>
          {T("history")}
        </Chip>
        {isAdmin && (
          <Chip active={view === "favourite"} variant="card" className="py-2.5 rounded-xl text-xs" onClick={() => setView("favourite")}>
            {T("favs")}
          </Chip>
        )}
      </div>
      <div className="space-y-3">
        {q.isLoading && <Spinner />}
        {q.isError && <ErrorBox message={describeError(q.error)} onRetry={() => q.refetch()} />}
        {q.data?.map((p) => {
          const src = p.source_plan ? byId.get(p.source_plan) : null;
          return (
            <div key={p.id} className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 flex items-center justify-between gap-3">
              <div onClick={() => navigate(`/plans/${p.id}`)} className="min-w-0 flex-1 space-y-1 cursor-pointer">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-base font-bold">{p.name}</span>
                  <span className="px-2 py-0.5 rounded bg-[var(--content)] border border-[var(--border)] text-xs font-mono">{p.mode}</span>
                </div>
                <div className="text-xs text-[var(--muted-foreground)]">
                  {p.exercises.length} exercises • {formatDate(p.created_at)}
                  {p.source_plan ? ` • from ${src?.name ?? `#${p.source_plan}`}` : ""}
                </div>
              </div>
              {isAdmin && <FavButton plan={p} />}
            </div>
          );
        })}
        {q.data && !q.data.length && <Empty>{view === "favourite" ? "No favourite plans yet." : "No plans yet."}</Empty>}
      </div>
    </>
  );
}

function ExercisesTab() {
  const { isAdmin } = useAuth();
  const { T } = useTheme();
  const navigate = useNavigate();
  const [f, setF] = useState(savedEx);
  const [archived, setArchived] = useState(savedArchived && isAdmin);
  const [sheet, setSheet] = useState<null | "filter" | "new">(null);
  useEffect(() => {
    savedEx = f;
    savedArchived = archived;
  }, [f, archived]);
  const search = useDebounced(f.search.trim(), 300);
  const params = { search, muscle: f.muscle, load: f.load, intensity: f.intensity, ordering: f.ordering, archived };
  const q = useQuery({ queryKey: ["exercises", "list", params], queryFn: ({ signal }) => exercisesApi.list(params, signal), placeholderData: keepPreviousData });
  useEffect(() => learnAdmins(q.data), [q.data]);
  const count = (f.muscle ? 1 : 0) + (f.load ? 1 : 0) + (f.intensity ? 1 : 0) + (f.ordering ? 1 : 0);

  return (
    <>
      {isAdmin && (
        <button onClick={() => setSheet("new")} className="w-full py-3.5 rounded-2xl bg-[var(--secondary)] text-[var(--secondary-foreground)] text-sm font-bold">
          {T("new_exercise")}
        </button>
      )}
      <div className="flex gap-2">
        <input
          type="search"
          value={f.search}
          onChange={(e) => setF({ ...f, search: e.target.value })}
          placeholder={T("ph_search_ex")}
          aria-label="Search exercises"
          className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm"
        />
        <button onClick={() => setSheet("filter")} className="px-4 py-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-xs font-bold shrink-0">
          Filter{count ? ` (${count})` : ""}
        </button>
      </div>
      {isAdmin && (
        <button
          onClick={() => setArchived(!archived)}
          className={`w-full py-2.5 rounded-xl border text-xs font-bold ${archived ? "bg-[var(--warning)]/20 border-[var(--warning)]" : "bg-[var(--card)] border-[var(--border)]"}`}
        >
          {archived ? T("archived_toggle.0") : T("archived_toggle.1")}
        </button>
      )}
      <div className="space-y-3">
        {q.isLoading && <Spinner />}
        {q.isError && <ErrorBox message={describeError(q.error)} onRetry={() => q.refetch()} />}
        {q.data?.map((e) => (
          <article
            key={e.id}
            onClick={() => navigate(`/exercises/${e.id}`)}
            className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 space-y-2.5 cursor-pointer active:scale-[0.99] transition"
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-base font-bold">{e.name}</h2>
              {e.archived_at && <span className="px-2 py-0.5 rounded-lg bg-[var(--warning)]/20 text-[var(--warning)] text-xs font-bold">Archived</span>}
            </div>
            <ExerciseTags e={e} />
            <RatingsBlock item={e} />
          </article>
        ))}
        {q.data && !q.data.length && <Empty>No exercises match those filters.</Empty>}
      </div>
      <ExerciseFilterSheet open={sheet === "filter"} onClose={() => setSheet(null)} value={f} onChange={setF} />
      {sheet === "new" && <ExerciseFormSheet open onClose={() => setSheet(null)} />}
    </>
  );
}

export function ExerciseTags({ e }: { e: { muscle_categories: string[]; load_category: string; intensity: number } }) {
  return (
    <div className="flex flex-wrap gap-1.5 text-xs">
      {e.muscle_categories.map((m) => (
        <span key={m} className="px-2.5 py-1 rounded-lg bg-[var(--content)] border border-[var(--border)]">
          {m}
        </span>
      ))}
      <span className="px-2.5 py-1 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] font-bold">{e.load_category}</span>
      <span className="px-2.5 py-1 rounded-lg bg-[var(--content)] border border-[var(--border)]">Intensity {e.intensity}/5</span>
    </div>
  );
}

export function Workout() {
  const { T } = useTheme();
  const [params, setParams] = useSearchParams();
  const isPlans = params.get("tab") !== "exercises";
  const setTab = (tab: "plans" | "exercises") => setParams({ tab }, { replace: true });
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Chip active={isPlans} variant="card" className="py-3.5 rounded-2xl text-sm" onClick={() => setTab("plans")}>
          {T("plans_tab")}
        </Chip>
        <Chip active={!isPlans} variant="card" className="py-3.5 rounded-2xl text-sm" onClick={() => setTab("exercises")}>
          {T("ex_tab")}
        </Chip>
      </div>
      {isPlans ? <PlansTab /> : <ExercisesTab />}
    </>
  );
}
