import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ApiError, describeError } from "../../api/client";
import { gamesApi } from "../../api/endpoints";
import { GAME_CATEGORIES, PLAY_STATUSES, type GameCategory, type PlayStatus, type RawgSearchResult } from "../../api/types";
import { useAuth } from "../../auth/AuthProvider";
import { RatingsBlock } from "../../components/DetailBlocks";
import { BTN_PRIMARY, Chip, Cover, Empty, ErrorBox, INPUT, LABEL, Sheet, SheetClose, SheetHeader, Spinner, label } from "../../components/ui";
import { learnAdmins, useAction, useAdminNames, useDebounced } from "../../hooks";
import { useTheme } from "../../theme/ThemeProvider";

interface GameFilterState {
  search: string;
  preset: "all" | "playing" | "coop" | "planned" | "custom";
  genre: number | "";
  category: GameCategory | "";
  status: PlayStatus | "";
  admin: string;
  ordering: string;
}
let saved: GameFilterState = { search: "", preset: "all", genre: "", category: "", status: "", admin: "", ordering: "" };

export function RawgAttribution() {
  return (
    <div className="text-center py-2 text-xs text-[var(--muted-foreground)]">
      Game data provided by{" "}
      <a href="https://rawg.io/" target="_blank" rel="noreferrer" className="text-[var(--link)] underline font-semibold">
        RAWG.io
      </a>
    </div>
  );
}

function GameFilterSheet({ open, onClose, value, onChange }: { open: boolean; onClose: () => void; value: GameFilterState; onChange: (v: GameFilterState) => void }) {
  const admins = useAdminNames();
  const genres = useQuery({ queryKey: ["games", "genres"], queryFn: gamesApi.genres, enabled: open });
  const set = (p: Partial<GameFilterState>) => onChange({ ...value, preset: "custom", ...p });
  const sorts = [
    { id: "", label: "Newest" },
    { id: "-rawg_rating", label: "RAWG Rating" },
    { id: "-combined_rating", label: "Top Rated" },
    ...admins.map((a) => ({ id: `-rating:${a}`, label: `${a}'s Top` })),
  ];
  return (
    <Sheet open={open} onClose={onClose}>
      <SheetHeader
        title="Filter & Sort Games"
        action={
          <button
            onClick={() => {
              onChange({ ...saved, search: value.search, preset: "all", genre: "", category: "", status: "", admin: "", ordering: "" });
              onClose();
            }}
            className="text-xs text-[var(--link)] font-semibold"
          >
            Reset
          </button>
        }
      />
      <div className="space-y-2">
        <div className={LABEL}>Category</div>
        <div className="grid grid-cols-2 gap-2">
          {(["", ...GAME_CATEGORIES] as const).map((c) => (
            <Chip key={c} active={value.category === c} onClick={() => set({ category: c })}>
              {c || "All Categories"}
            </Chip>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <div className={LABEL}>Status</div>
        <div className="grid grid-cols-3 gap-2">
          {(["", ...PLAY_STATUSES] as const).map((s) => (
            <Chip key={s} active={value.status === s} onClick={() => set({ status: s })}>
              {s || "Any"}
            </Chip>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <div className={LABEL}>Whose Status?</div>
        <div className="grid grid-cols-3 gap-2">
          {["", ...admins].map((a) => (
            <Chip key={a} active={value.admin === a} onClick={() => set({ admin: a })}>
              {a || "Either Admin"}
            </Chip>
          ))}
        </div>
        {value.admin && !value.status && <p className="text-xs text-[var(--muted-foreground)]">Games {value.admin} has any status on.</p>}
      </div>
      <div className="space-y-2">
        <div className={LABEL}>Genre</div>
        <div className="flex flex-wrap gap-2">
          <Chip active={!value.genre} className="px-3 py-2 rounded-xl text-xs" onClick={() => onChange({ ...value, genre: "" })}>
            All Genres
          </Chip>
          {genres.data?.map((g) => (
            <Chip key={g.id} active={value.genre === g.id} className="px-3 py-2 rounded-xl text-xs" onClick={() => onChange({ ...value, genre: g.id })}>
              {g.name}
            </Chip>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <div className={LABEL}>Sort</div>
        <div className="grid grid-cols-2 gap-2">
          {sorts.map((s) => (
            <Chip key={s.id} active={value.ordering === s.id} onClick={() => onChange({ ...value, ordering: s.id })}>
              {s.label}
            </Chip>
          ))}
        </div>
      </div>
      <button onClick={onClose} className={BTN_PRIMARY}>
        Show Games
      </button>
    </Sheet>
  );
}

function RawgSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { T } = useTheme();
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [picking, setPicking] = useState<RawgSearchResult | null>(null);
  const [cats, setCats] = useState<GameCategory[]>(["SOLO"]);
  const q = useDebounced(text.trim(), 500);
  const search = useQuery({ queryKey: ["games", "rawg", q], queryFn: () => gamesApi.search(q), enabled: open && q.length >= 2, staleTime: 5 * 60_000, retry: false });
  const goTo = (id: number) => {
    onClose();
    navigate(`/games/${id}`);
  };
  const add = useAction((r: RawgSearchResult) => gamesApi.create(r.rawg_id, cats), {
    invalidate: [["games"]],
    success: (g) => `Added ${g.name}!`,
    onSuccess: (g) => goTo(g.id),
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        const gid = (err.body as { game_id?: number }).game_id;
        if (gid) goTo(gid);
      }
    },
  });

  return (
    <Sheet open={open} onClose={onClose}>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold">{T("rawg_sheet")}</h3>
          <a href="https://rawg.io/" target="_blank" rel="noreferrer" className="text-xs text-[var(--link)] underline">
            Powered by RAWG.io
          </a>
        </div>
        <SheetClose onClick={onClose} />
      </div>
      <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search RAWG (2+ letters)…" className={INPUT} autoFocus />
      {search.isFetching && <Spinner label="Asking RAWG…" />}
      {search.isError && <ErrorBox message={describeError(search.error)} onRetry={() => search.refetch()} />}
      <div className="space-y-2.5">
        {search.data?.map((rg) => (
          <div key={rg.rawg_id} className="p-3.5 rounded-2xl bg-[var(--content)] border border-[var(--card-border)] space-y-2.5">
            <div className="flex items-start gap-3">
              {rg.cover_url ? <img src={rg.cover_url} alt="" className="w-16 h-12 object-cover rounded-lg shrink-0" loading="lazy" /> : null}
              <div className="min-w-0">
                <div className="text-sm font-bold">{rg.name}</div>
                <div className="text-xs text-[var(--muted-foreground)]">
                  {rg.release_date ?? "TBA"}
                  {rg.rawg_rating != null ? ` • RAWG ★ ${rg.rawg_rating}` : ""}
                  {rg.genres.length ? ` • ${rg.genres.join(", ")}` : ""}
                </div>
              </div>
            </div>
            {rg.game_id ? (
              <button onClick={() => goTo(rg.game_id!)} className="w-full py-3 rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-bold">
                {T("already")}
              </button>
            ) : picking?.rawg_id === rg.rawg_id ? (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1.5">
                  {GAME_CATEGORIES.map((c) => (
                    <Chip
                      key={c}
                      active={cats.includes(c)}
                      className="py-2.5 rounded-xl text-xs"
                      onClick={() => setCats((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]))}
                    >
                      {label(c)}
                    </Chip>
                  ))}
                </div>
                <button
                  disabled={!cats.length || add.isPending}
                  onClick={() => add.mutate(rg)}
                  className="w-full py-3 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold disabled:opacity-50"
                >
                  {add.isPending ? "Adding…" : `+ Add as ${cats.map(label).join(", ") || "…"}`}
                </button>
              </div>
            ) : (
              <button onClick={() => setPicking(rg)} className="w-full py-3 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold">
                + Add to Backlog
              </button>
            )}
          </div>
        ))}
        {search.data && !search.data.length && <p className="text-xs text-[var(--muted-foreground)]">RAWG found nothing.</p>}
      </div>
    </Sheet>
  );
}

export function GameList() {
  const { isAdmin } = useAuth();
  const { T, toast } = useTheme();
  const navigate = useNavigate();
  const learned = useAdminNames();
  const [f, setF] = useState<GameFilterState>(saved);
  const [sheet, setSheet] = useState<null | "filter" | "rawg">(null);
  useEffect(() => {
    saved = f;
  }, [f]);
  const search = useDebounced(f.search.trim(), 300);
  const params = { search, genre: f.genre, category: f.category, status: f.status, admin: f.admin, ordering: f.ordering };
  const q = useQuery({ queryKey: ["games", "list", params], queryFn: ({ signal }) => gamesApi.list(params, signal), placeholderData: keepPreviousData });
  useEffect(() => learnAdmins(q.data), [q.data]);

  const [report, setReport] = useState<{ updated: number; not_found: { id: number; name: string }[] } | null>(null);
  const refreshAll = useAction(() => gamesApi.refreshAll(), {
    invalidate: [["games"]],
    onSuccess: (r) => {
      setReport(r);
      toast(`Refreshed ${r.updated} game(s) from RAWG.`, "success");
    },
  });

  const applyPreset = (preset: GameFilterState["preset"]) => {
    const status: PlayStatus | "" = preset === "playing" ? "PLAYING" : preset === "planned" ? "PLANNED" : "";
    const category: GameCategory | "" = preset === "coop" ? "COOP" : "";
    setF({ ...f, preset, status, category, admin: "" });
  };

  return (
    <>
      {isAdmin && (
        <div className="grid grid-cols-2 gap-2.5">
          <button onClick={() => setSheet("rawg")} className="p-3.5 rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] text-left active:scale-[0.99] transition">
            <div className="text-sm font-bold">{T("add_game")}</div>
            <div className="text-xs opacity-85">{T("add_game_sub")}</div>
          </button>
          <button
            disabled={refreshAll.isPending}
            onClick={() => refreshAll.mutate(undefined)}
            className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] text-left active:scale-[0.99] transition disabled:opacity-60"
          >
            <div className="text-sm font-bold">{refreshAll.isPending ? "Syncing…" : T("refresh_all")}</div>
            <div className="text-xs text-[var(--muted-foreground)]">{refreshAll.isPending ? "One RAWG call per game" : T("refresh_all_sub")}</div>
          </button>
        </div>
      )}
      {refreshAll.isPending && <Spinner label="Refreshing every game from RAWG… this can take a while." />}
      {report && report.not_found.length > 0 && (
        <div className="p-3 rounded-xl bg-[var(--warning)]/15 border border-[var(--warning)] text-xs space-y-1">
          <div className="font-bold">RAWG no longer has {report.not_found.length} game(s) (left unchanged):</div>
          {report.not_found.map((g) => (
            <button key={g.id} onClick={() => navigate(`/games/${g.id}`)} className="block text-[var(--link)] underline">
              {g.name}
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <input
          type="search"
          value={f.search}
          onChange={(e) => setF({ ...f, search: e.target.value })}
          placeholder={T("ph_search_games")}
          aria-label="Search games"
          className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm"
        />
        <button onClick={() => setSheet("filter")} className="px-4 py-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-xs font-bold shrink-0">
          {T("more_filters")}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {(
          [
            { id: "all", label: T("p_all") },
            { id: "playing", label: T("p_playing") },
            { id: "coop", label: T("p_coop") },
            { id: "planned", label: T("p_planned") },
          ] as const
        ).map((p) => (
          <Chip key={p.id} active={f.preset === p.id} variant="card" className="py-3 px-3 rounded-xl text-xs" onClick={() => applyPreset(p.id)}>
            {p.label}
          </Chip>
        ))}
      </div>

      <div className="space-y-3">
        {q.isLoading && <Spinner />}
        {q.isError && <ErrorBox message={describeError(q.error)} onRetry={() => q.refetch()} />}
        {q.data?.map((g) => {
          const admins = Object.keys(g.statuses).length ? Object.keys(g.statuses) : learned;
          return (
            <article
              key={g.id}
              onClick={() => navigate(`/games/${g.id}`)}
              className="bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden active:scale-[0.99] transition cursor-pointer"
            >
              <Cover
                src={g.cover_url}
                label={g.name}
                seed={g.id}
                subtitle={`${g.release_date || "TBA"}${g.rawg_rating ? ` • RAWG ★ ${g.rawg_rating}` : ""}`}
              />
              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-bold min-w-0">{g.name}</h2>
                  <div className="flex gap-1 shrink-0 flex-wrap justify-end">
                    {g.categories.map((c) => (
                      <span key={c} className="px-2 py-0.5 rounded-lg bg-[var(--primary)]/15 text-[var(--primary)] text-xs font-bold">
                        {label(c)}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {admins.map((adm) => (
                    <div key={adm} className="px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--card-border)] flex items-center justify-between text-xs gap-1">
                      <span className="text-[var(--muted-foreground)] truncate">{adm}</span>
                      <span className="font-bold">{g.statuses[adm] || "—"}</span>
                    </div>
                  ))}
                </div>
                <RatingsBlock item={g} includeCombined={false} />
              </div>
            </article>
          );
        })}
        {q.data && !q.data.length && <Empty>No games match those filters.</Empty>}
      </div>

      <RawgAttribution />

      <GameFilterSheet open={sheet === "filter"} onClose={() => setSheet(null)} value={f} onChange={setF} />
      {sheet === "rawg" && <RawgSheet open onClose={() => setSheet(null)} />}
    </>
  );
}
