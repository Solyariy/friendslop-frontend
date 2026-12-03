import { useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { describeError } from "../../api/client";
import { linkApi, usersApi } from "../../api/endpoints";
import { USER_STATUSES, type GlobalLinksRefresh, type User, type UserStatus } from "../../api/types";
import { CARD, Chip, ErrorBox, Spinner, formatDate } from "../../components/ui";
import { useAction } from "../../hooks";
import { useTheme } from "../../theme/ThemeProvider";

const BACKEND_ORIGIN = (import.meta.env.VITE_BACKEND_ORIGIN as string | undefined) ?? "";

export function AdminHub() {
  const { T } = useTheme();
  const navigate = useNavigate();
  const [tab, setTab] = useState<UserStatus>("pending");
  const q = useQuery({ queryKey: ["users"], queryFn: () => usersApi.list() });
  const users = (q.data ?? []).filter((u) => u.status === tab);

  const act = useAction(({ user, action }: { user: User; action: "approve" | "reject" | "ban" | "unban" }) => usersApi.act(user.id, action), {
    invalidate: [["users"]],
    success: (_d, { user, action }) =>
      action === "reject" ? `Deleted ${user.username}.` : `${user.username} → ${action === "ban" ? "banned" : "active"}.`,
  });

  const [report, setReport] = useState<GlobalLinksRefresh | null>(null);
  const refresh = useAction(() => linkApi.refreshAll(), {
    invalidate: [["recipes"], ["exercises"]],
    success: "Global YouTube refresh done.",
    onSuccess: setReport,
  });

  return (
    <>
      <section className={`${CARD} p-4 space-y-3`}>
        <h2 className="text-base font-bold">{T("users_h")}</h2>
        <div className="grid grid-cols-3 gap-2">
          {USER_STATUSES.map((st) => (
            <Chip key={st} active={tab === st} className="py-2.5 rounded-xl text-xs capitalize" onClick={() => setTab(st)}>
              {st} ({(q.data ?? []).filter((u) => u.status === st).length})
            </Chip>
          ))}
        </div>
        {q.isLoading && <Spinner />}
        {q.isError && <ErrorBox message={describeError(q.error)} onRetry={() => q.refetch()} />}
        <div className="space-y-2.5">
          {users.map((u) => (
            <div key={u.id} className="p-3.5 rounded-xl bg-[var(--content)] border border-[var(--card-border)] space-y-2.5">
              <div>
                <div className="text-sm font-bold">{u.username}</div>
                <div className="text-xs text-[var(--muted-foreground)]">
                  {u.email} • joined {formatDate(u.date_joined)}
                </div>
              </div>
              <div className={`grid ${u.status === "pending" ? "grid-cols-2" : "grid-cols-1"} gap-2`}>
                {u.status === "pending" && (
                  <>
                    <button
                      disabled={act.isPending}
                      onClick={() => act.mutate({ user: u, action: "approve" })}
                      className="py-3 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold"
                    >
                      {T("approve")}
                    </button>
                    <button
                      disabled={act.isPending}
                      onClick={() => confirm(`Reject and delete ${u.username}'s sign-up?`) && act.mutate({ user: u, action: "reject" })}
                      className="py-3 rounded-xl border border-[var(--border)] text-[var(--error)] text-xs font-bold"
                    >
                      {T("reject")}
                    </button>
                  </>
                )}
                {u.status === "active" && (
                  <button
                    disabled={act.isPending}
                    onClick={() => confirm(`Ban ${u.username}? Their sessions end immediately.`) && act.mutate({ user: u, action: "ban" })}
                    className="py-3 rounded-xl border border-[var(--border)] text-[var(--error)] text-xs font-bold"
                  >
                    {T("ban")}
                  </button>
                )}
                {u.status === "banned" && (
                  <button
                    disabled={act.isPending}
                    onClick={() => act.mutate({ user: u, action: "unban" })}
                    className="py-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-xs font-bold"
                  >
                    {T("unban")}
                  </button>
                )}
              </div>
            </div>
          ))}
          {q.data && !users.length && <p className="slop-empty text-xs text-[var(--muted-foreground)] py-2 text-center">No {tab} users.</p>}
        </div>
      </section>

      <section className={`${CARD} p-4 space-y-3`}>
        <h2 className="text-base font-bold">{T("maint_h")}</h2>
        <button
          disabled={refresh.isPending}
          onClick={() => refresh.mutate(undefined)}
          className="w-full py-3.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-bold disabled:opacity-60"
        >
          {refresh.isPending ? "Asking YouTube…" : T("refresh_yt_all")}
        </button>
        <a
          href={`${BACKEND_ORIGIN}/api/docs/`}
          target="_blank"
          rel="noreferrer"
          className="block text-center w-full py-3.5 rounded-xl bg-[var(--content)] border border-[var(--border)] text-sm font-bold"
        >
          {T("swagger")}
        </a>
        <p className="text-xs text-[var(--muted-foreground)]">Swagger needs a Django admin session: log in at /admin/ first.</p>
        {report && (
          <div className="p-3 rounded-xl bg-[var(--content)] border border-[var(--card-border)] space-y-2 text-xs">
            <div className="font-bold text-[var(--success)]">
              {report.filled} link(s) filled • {report.not_found.length} removed from YouTube
            </div>
            {report.not_found.map((x, i) => (
              <button
                key={`${x.type}-${x.object_id}-${i}`}
                onClick={() => navigate(x.type === "recipe" ? `/recipes/${x.object_id}` : `/exercises/${x.object_id}`)}
                className="w-full p-2.5 rounded-lg bg-[var(--card)] border border-[var(--border)] flex items-center justify-between text-left gap-2"
              >
                <span className="truncate font-semibold">
                  {x.type.toUpperCase()} #{x.object_id}: {x.url}
                </span>
                <span className="text-[var(--link)] shrink-0">Fix →</span>
              </button>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
