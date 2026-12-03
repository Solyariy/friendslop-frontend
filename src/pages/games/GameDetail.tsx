import { useEffect } from "react";
import { useNavigate, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, describeError } from "../../api/client";
import { gamesApi } from "../../api/endpoints";
import { GAME_CATEGORIES, PLAY_STATUSES, type GameCategory, type GameDetail, type PlayStatus } from "../../api/types";
import { useAuth } from "../../auth/AuthProvider";
import { ReviewsCard } from "../../components/DetailBlocks";
import { ErrorPage } from "../../components/ErrorPage";
import { CARD, Chip, Cover, ErrorBox, Spinner, label } from "../../components/ui";
import { learnAdmins, useAction, useAdminNames } from "../../hooks";
import { useTheme } from "../../theme/ThemeProvider";
import { RawgAttribution } from "./GameList";

export function GameDetailPage() {
  const id = Number(useParams().id);
  const q = useQuery({ queryKey: ["games", "detail", id], queryFn: () => gamesApi.get(id), enabled: Number.isInteger(id) });
  useEffect(() => learnAdmins(q.data), [q.data]);
  if (!Number.isInteger(id) || (q.error instanceof ApiError && q.error.status === 404)) return <ErrorPage code={404} />;
  if (q.isLoading) return <Spinner />;
  if (q.isError || !q.data) return <ErrorBox message={describeError(q.error)} onRetry={() => q.refetch()} />;
  return <GameView g={q.data} />;
}

function GameView({ g }: { g: GameDetail }) {
  const { me, isAdmin } = useAuth();
  const { T, toast } = useTheme();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const learned = useAdminNames();
  const admins = Object.keys(g.statuses).length ? Object.keys(g.statuses) : learned;
  const myStatus = me ? g.statuses[me.username] : null;
  const inv = [["games"]];

  const setCats = useAction((cats: GameCategory[]) => gamesApi.update(g.id, cats), {
    invalidate: inv,
    onSuccess: (d) => qc.setQueryData(["games", "detail", g.id], d),
  });
  const setStatus = useAction((st: PlayStatus | null) => (st ? gamesApi.setStatus(g.id, st) : gamesApi.clearStatus(g.id)), {
    invalidate: inv,
    success: (_d, st) => (st ? `Marked ${st}.` : "Status cleared."),
  });
  const refresh = useAction(() => gamesApi.refresh(g.id), {
    invalidate: inv,
    onSuccess: (r) => {
      qc.setQueryData(["games", "detail", g.id], r.game);
      toast(r.not_found ? "RAWG no longer has this game. Left unchanged." : "Synced from RAWG.", r.not_found ? "warning" : "success");
    },
  });
  const remove = useAction(() => gamesApi.remove(g.id), {
    invalidate: [["games", "list"], ["games", "genres"]],
    success: "Game removed.",
    onSuccess: () => navigate("/games"),
  });

  const toggleCat = (cat: GameCategory) => {
    const on = g.categories.includes(cat);
    if (on && g.categories.length === 1) return toast("Keep at least one category.", "error");
    setCats.mutate(on ? g.categories.filter((c) => c !== cat) : [...g.categories, cat]);
  };

  return (
    <>
      <div className={`${CARD} overflow-hidden`}>
        <Cover src={g.cover_url} label={g.name} seed={g.id} className="w-full h-44" subtitle={`${g.release_date || "TBA"} • RAWG ★ ${g.rawg_rating ?? "N/A"}`} />
        <div className="p-4 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <h1 className="text-xl font-bold min-w-0">{g.name}</h1>
            <a href="https://rawg.io/" target="_blank" rel="noreferrer" className="text-xs text-[var(--link)] underline shrink-0">
              Data from RAWG
            </a>
          </div>
          {g.genres.length > 0 && (
            <div className="flex flex-wrap gap-1.5 text-xs">
              {g.genres.map((gn) => (
                <span key={gn.id} className="px-2.5 py-1 rounded-lg bg-[var(--content)] border border-[var(--border)]">
                  {gn.name}
                </span>
              ))}
            </div>
          )}
          {g.description && <p className="text-sm leading-relaxed whitespace-pre-line">{g.description}</p>}
          {isAdmin && (
            <div className="grid grid-cols-2 gap-2">
              <button
                disabled={refresh.isPending}
                onClick={() => refresh.mutate(undefined)}
                className="py-3 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs font-bold disabled:opacity-50"
              >
                {refresh.isPending ? "Syncing…" : "↻ Refresh from RAWG"}
              </button>
              <button
                disabled={remove.isPending}
                onClick={() => confirm(`Remove "${g.name}"? Statuses and reviews go too.`) && remove.mutate(undefined)}
                className="py-3 rounded-xl border border-[var(--border)] text-[var(--error)] text-xs font-bold"
              >
                Remove Game
              </button>
            </div>
          )}
        </div>
      </div>

      <section className={`${CARD} p-4 space-y-2.5`}>
        <div className="text-sm font-bold">{T("play_cats")}</div>
        <div className="grid grid-cols-3 gap-2">
          {GAME_CATEGORIES.map((cat) => {
            const on = g.categories.includes(cat);
            return isAdmin ? (
              <Chip key={cat} active={on} disabled={setCats.isPending} onClick={() => toggleCat(cat)} className={`py-3 rounded-xl text-xs ${on ? "" : "text-[var(--muted-foreground)]"}`}>
                {label(cat)}
              </Chip>
            ) : (
              <div
                key={cat}
                className={`py-3 rounded-xl border text-center text-xs font-bold ${on ? "bg-[var(--primary)]/15 text-[var(--primary)] border-transparent" : "bg-[var(--content)] border-[var(--border)] opacity-40"}`}
              >
                {label(cat)}
              </div>
            );
          })}
        </div>
      </section>

      <section className={`${CARD} p-4 space-y-3`}>
        <div className="text-sm font-bold">{T("play_status")}</div>
        {isAdmin && (
          <>
            <div className="text-xs text-[var(--muted-foreground)]">
              {T("tap_status")} ({me?.username}):
            </div>
            <div className="grid grid-cols-2 gap-2">
              {PLAY_STATUSES.map((st) => (
                <Chip key={st} active={myStatus === st} disabled={setStatus.isPending} className="py-3.5 rounded-xl text-xs" onClick={() => setStatus.mutate(st)}>
                  {st}
                </Chip>
              ))}
            </div>
            {myStatus && (
              <button
                disabled={setStatus.isPending}
                onClick={() => setStatus.mutate(null)}
                className="w-full py-2.5 rounded-xl border border-[var(--border)] text-xs text-[var(--error)] font-semibold"
              >
                {T("clear_status")}
              </button>
            )}
          </>
        )}
        <div className="grid grid-cols-2 gap-2 pt-1">
          {admins.map((adm) => (
            <div key={adm} className="p-3 rounded-xl bg-[var(--content)] border border-[var(--card-border)] flex items-center justify-between text-xs gap-1">
              <span className="text-[var(--muted-foreground)] truncate">{adm}</span>
              <span className="font-bold">{g.statuses[adm] || "—"}</span>
            </div>
          ))}
        </div>
      </section>

      <ReviewsCard target="games" item={g} invalidate={inv} />
      <RawgAttribution />
    </>
  );
}
