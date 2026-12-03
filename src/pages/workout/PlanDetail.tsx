import { useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { ApiError, describeError } from "../../api/client";
import { plansApi } from "../../api/endpoints";
import type { Plan } from "../../api/types";
import { useAuth } from "../../auth/AuthProvider";
import { ErrorPage } from "../../components/ErrorPage";
import { CARD, ErrorBox, Spinner, formatDateTime } from "../../components/ui";
import { useTheme } from "../../theme/ThemeProvider";
import type { PlanDraft } from "./PlanEditor";
import { FavButton } from "./Workout";

export function PlanDetailPage() {
  const id = Number(useParams().id);
  const q = useQuery({ queryKey: ["plans", "detail", id], queryFn: () => plansApi.get(id), enabled: Number.isInteger(id) });
  if (!Number.isInteger(id) || (q.error instanceof ApiError && q.error.status === 404)) return <ErrorPage code={404} />;
  if (q.isLoading) return <Spinner />;
  if (q.isError || !q.data) return <ErrorBox message={describeError(q.error)} onRetry={() => q.refetch()} />;
  return <PlanView p={q.data} />;
}

function PlanView({ p }: { p: Plan }) {
  const { isAdmin } = useAuth();
  const { T, toast } = useTheme();
  const navigate = useNavigate();
  const src = useQuery({ queryKey: ["plans", "detail", p.source_plan], queryFn: () => plansApi.get(p.source_plan!), enabled: Boolean(p.source_plan) });
  const hasArchived = p.exercises.some((e) => e.is_archived);

  const clone = () => {
    if (hasArchived) return toast("This exercise is archived. Restore it first.", "warning");
    const draft: PlanDraft = {
      name: `${p.name} vNext`,
      mode: p.mode === "MANUAL" ? "MANUAL" : "RANDOM_EDIT",
      source_plan: p.id,
      exercises: p.exercises,
    };
    navigate("/plans/new", { state: { draft } });
  };

  return (
    <>
      <div className={`${CARD} p-4 space-y-3`}>
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-xl font-bold">{p.name}</h1>
          <span className="px-2.5 py-1 rounded-lg bg-[var(--content)] border border-[var(--border)] text-xs font-mono shrink-0">{p.mode}</span>
        </div>
        <p className="text-xs text-[var(--muted-foreground)]">
          Created {formatDateTime(p.created_at)} by {p.user || "unknown"}
          {p.source_plan && (
            <>
              {" "}
              • Copied from{" "}
              <button onClick={() => navigate(`/plans/${p.source_plan}`)} className="text-[var(--link)] underline">
                {src.data?.name ?? `#${p.source_plan}`}
              </button>
            </>
          )}
        </p>
        {hasArchived && isAdmin && (
          <p className="text-xs text-[var(--warning)]">Has archived exercises: restore them before making a new version.</p>
        )}
        {isAdmin && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <FavButton plan={p} size="wide" />
            <button onClick={clone} className="py-3 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold">
              {T("clone")}
            </button>
          </div>
        )}
      </div>
      <div className="space-y-2.5">
        {p.exercises.map((ex, idx) => (
          <div
            key={`${ex.id}-${idx}`}
            onClick={() => navigate(`/exercises/${ex.id}`)}
            className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[var(--content)] border border-[var(--border)] flex items-center justify-center text-xs font-bold shrink-0">{idx + 1}</span>
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">
                  {ex.name} {ex.is_archived && <span className="text-xs text-[var(--warning)]">(Archived)</span>}
                </div>
                <div className="text-xs text-[var(--muted-foreground)]">
                  {ex.muscle_categories.join(", ")} • {ex.load_category}
                </div>
              </div>
            </div>
            <span className="text-xs text-[var(--link)] font-semibold shrink-0">Open →</span>
          </div>
        ))}
      </div>
    </>
  );
}
