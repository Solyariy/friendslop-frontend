import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, describeError } from "../../api/client";
import { exercisesApi } from "../../api/endpoints";
import type { ExerciseDetail } from "../../api/types";
import { useAuth } from "../../auth/AuthProvider";
import { LinksCard, ReviewsCard } from "../../components/DetailBlocks";
import { ErrorPage } from "../../components/ErrorPage";
import { CARD, ErrorBox, Spinner, formatDate } from "../../components/ui";
import { learnAdmins, useAction } from "../../hooks";
import { useTheme } from "../../theme/ThemeProvider";
import { ExerciseFormSheet } from "./ExerciseSheets";
import { ExerciseTags } from "./Workout";

export function ExerciseDetailPage() {
  const id = Number(useParams().id);
  const q = useQuery({ queryKey: ["exercises", "detail", id], queryFn: () => exercisesApi.get(id), enabled: Number.isInteger(id) });
  useEffect(() => learnAdmins(q.data), [q.data]);
  if (!Number.isInteger(id) || (q.error instanceof ApiError && q.error.status === 404)) return <ErrorPage code={404} />;
  if (q.isLoading) return <Spinner />;
  if (q.isError || !q.data) return <ErrorBox message={describeError(q.error)} onRetry={() => q.refetch()} />;
  return <ExerciseView e={q.data} />;
}

function ExerciseView({ e }: { e: ExerciseDetail }) {
  const { isAdmin } = useAuth();
  const { T } = useTheme();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const archived = Boolean(e.archived_at);
  const inv = [["exercises"], ["plans"]];
  const toggle = useAction(() => (archived ? exercisesApi.restore(e.id) : exercisesApi.archive(e.id)), {
    invalidate: inv,
    success: archived ? "Exercise restored." : "Exercise archived.",
    onSuccess: (d) => qc.setQueryData(["exercises", "detail", e.id], d),
  });

  return (
    <>
      {archived && (
        <div className="p-3.5 rounded-2xl bg-[var(--warning)]/15 border border-[var(--warning)] text-xs font-medium">
          Archived ({formatDate(e.archived_at)}): Read-only. Hidden from the list & randomizer; still shown in plans. YouTube refresh still works.
        </div>
      )}
      <div className={`${CARD} p-4 space-y-3`}>
        <h1 className="text-xl font-bold">{e.name}</h1>
        <ExerciseTags e={e} />
        <p className="text-sm leading-relaxed whitespace-pre-line">{e.description}</p>
        {isAdmin && (
          <div className="grid grid-cols-2 gap-2">
            <button
              disabled={archived}
              onClick={() => setEditing(true)}
              className="py-3 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold disabled:opacity-40"
            >
              ✎ Edit
            </button>
            <button
              disabled={toggle.isPending}
              onClick={() => toggle.mutate(undefined)}
              className="py-3 rounded-xl border border-[var(--border)] bg-[var(--content)] text-xs font-bold"
            >
              {archived ? T("archive_btn.0") : T("archive_btn.1")}
            </button>
          </div>
        )}
      </div>
      <LinksCard target="exercises" item={e} locked={archived} invalidate={inv} />
      <ReviewsCard target="exercises" item={e} locked={archived} invalidate={inv} />
      {editing && <ExerciseFormSheet open onClose={() => setEditing(false)} exercise={e} />}
    </>
  );
}
