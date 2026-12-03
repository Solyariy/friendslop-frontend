import { useState } from "react";
import { useAuth } from "../auth/AuthProvider";
import { linkApi, reviewApi } from "../api/endpoints";
import type { Link, LinkTarget, Rated, Review, ReviewTarget } from "../api/types";
import { useAction, useAdminNames } from "../hooks";
import { useTheme } from "../theme/ThemeProvider";
import { BTN_OUTLINE, BTN_PRIMARY, BTN_SECONDARY, CARD, FieldErrors, Sheet, SheetClose, SheetHeader } from "./ui";

/** Per-admin rating tiles (+ combined), from the API's `ratings` map. */
export function RatingsBlock({ item, includeCombined = true }: { item: Rated; includeCombined?: boolean }) {
  const { T } = useTheme();
  const learned = useAdminNames();
  const admins = Object.keys(item.ratings).length ? Object.keys(item.ratings) : learned;
  const cols = admins.length + (includeCombined ? 1 : 0);
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(cols, 3)}, minmax(0, 1fr))` }}>
      {admins.map((adm) => (
        <div key={adm} className="rounded-xl bg-[var(--content)] border border-[var(--card-border)] px-3 py-2 flex items-center justify-between gap-1">
          <span className="text-xs text-[var(--muted-foreground)] truncate">{adm}</span>
          <span className="text-sm font-bold">{item.ratings[adm] ?? "—"}</span>
        </div>
      ))}
      {includeCombined && (
        <div className="rounded-xl bg-[var(--secondary)] text-[var(--secondary-foreground)] px-3 py-2 flex items-center justify-between">
          <span className="text-xs">{T("avg")}</span>
          <span className="text-sm font-bold">{item.combined_rating ?? "—"}</span>
        </div>
      )}
    </div>
  );
}

function ReviewSheet({
  open,
  onClose,
  target,
  id,
  existing,
  invalidate,
}: {
  open: boolean;
  onClose: () => void;
  target: ReviewTarget;
  id: number;
  existing?: Review;
  invalidate: unknown[][];
}) {
  const { T } = useTheme();
  const [rating, setRating] = useState(existing?.rating ?? 8);
  const [text, setText] = useState(existing?.text ?? "");
  const save = useAction(
    () => (existing ? reviewApi.update(target, id, { rating, text }) : reviewApi.create(target, id, { rating, text })),
    { invalidate, success: existing ? "Review updated." : "Review saved.", onSuccess: onClose },
  );
  const del = useAction(() => reviewApi.remove(target, id), { invalidate, success: "Review deleted.", onSuccess: onClose });

  return (
    <Sheet open={open} onClose={onClose}>
      <SheetHeader title={existing ? T("review_sheet.0") : T("review_sheet.1")} action={<SheetClose onClick={onClose} />} />
      <div className="space-y-2">
        <div className="text-xs font-semibold text-[var(--muted-foreground)]">{T("tap_score")}</div>
        <div className="grid grid-cols-6 gap-2">
          {Array.from({ length: 11 }, (_, n) => (
            <button
              key={n}
              type="button"
              aria-pressed={rating === n}
              onClick={() => setRating(n)}
              className={`py-3 rounded-xl font-bold text-sm ${rating === n ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "bg-[var(--content)] border border-[var(--border)]"}`}
            >
              {n}
            </button>
          ))}
        </div>
        <FieldErrors errors={save.errors.rating} />
      </div>
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[var(--muted-foreground)]" htmlFor="rev-text">
          Optional Note (up to 2,000 chars)
        </label>
        <textarea
          id="rev-text"
          rows={3}
          maxLength={2000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={T("ph_verdict")}
          className="w-full p-3 rounded-xl bg-[var(--content)] border border-[var(--border)] text-sm"
        />
        <FieldErrors errors={save.errors.text} />
      </div>
      <div className={`grid ${existing ? "grid-cols-2" : "grid-cols-1"} gap-2`}>
        {existing && (
          <button
            disabled={del.isPending}
            onClick={() => del.mutate(undefined)}
            className="py-3.5 rounded-xl border border-[var(--border)] text-[var(--error)] text-sm font-bold"
          >
            Delete
          </button>
        )}
        <button disabled={save.isPending} onClick={() => save.mutate(undefined)} className={BTN_PRIMARY}>
          {existing ? T("save_review.0") : T("save_review.1")}
        </button>
      </div>
    </Sheet>
  );
}

export function ReviewsCard({
  target,
  item,
  locked = false,
  invalidate,
}: {
  target: ReviewTarget;
  item: Rated & { id: number; reviews: Review[] };
  locked?: boolean;
  invalidate: unknown[][];
}) {
  const { me, isAdmin } = useAuth();
  const { T } = useTheme();
  const [open, setOpen] = useState(false);
  const mine = item.reviews.find((r) => r.author === me?.username);
  const adminCount = Object.keys(item.ratings).length;
  return (
    <section className={`${CARD} p-4 space-y-3`}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold">{T("reviews_h")}</h3>
        <span className="text-xs text-[var(--muted-foreground)]">
          {item.reviews.length}/{adminCount} {T("rated")}
        </span>
      </div>
      <RatingsBlock item={item} />
      <div className="space-y-2">
        {item.reviews.map((r) => (
          <div key={r.id} className="p-3 rounded-xl bg-[var(--content)] border border-[var(--card-border)] space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold">{r.author}</span>
              <span className="font-bold text-[var(--primary)]">{r.rating}/10</span>
            </div>
            {r.text ? (
              <p className="text-sm whitespace-pre-wrap">{r.text}</p>
            ) : (
              <p className="text-xs italic text-[var(--muted-foreground)]">{T("rating_only")}</p>
            )}
          </div>
        ))}
      </div>
      {isAdmin && (
        <button disabled={locked} onClick={() => setOpen(true)} className={BTN_SECONDARY}>
          {locked ? T("review_btn.0") : mine ? T("review_btn.1") : T("review_btn.2")}
        </button>
      )}
      {open && <ReviewSheet open onClose={() => setOpen(false)} target={target} id={item.id} existing={mine} invalidate={invalidate} />}
    </section>
  );
}

function isYoutube(url: string) {
  return /(^|\.)youtube\.com|youtu\.be/i.test(url);
}

function AddLinksSheet({ open, onClose, target, id, invalidate }: { open: boolean; onClose: () => void; target: LinkTarget; id: number; invalidate: unknown[][] }) {
  const { T } = useTheme();
  const [raw, setRaw] = useState("");
  const urls = raw
    .split(/\s*\n\s*/)
    .map((u) => u.trim())
    .filter(Boolean);
  const add = useAction(() => linkApi.add(target, id, urls), { invalidate, success: "Links saved.", onSuccess: onClose });
  return (
    <Sheet open={open} onClose={onClose}>
      <SheetHeader title={T("links_sheet")} action={<SheetClose onClick={onClose} label="Cancel" />} />
      <p className="text-xs text-[var(--muted-foreground)]">Paste one URL per line. YouTube titles, durations & thumbnails are fetched automatically.</p>
      <textarea
        rows={4}
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        placeholder="https://www.youtube.com/watch?v=..."
        className="w-full p-3 rounded-xl bg-[var(--content)] border border-[var(--border)] text-sm"
      />
      <FieldErrors errors={add.errors.links} />
      <button disabled={!urls.length || add.isPending} onClick={() => add.mutate(undefined)} className={BTN_PRIMARY}>
        {add.isPending ? "Fetching from YouTube…" : T("save_links")}
      </button>
    </Sheet>
  );
}

export function LinksCard({
  target,
  item,
  locked = false,
  invalidate,
}: {
  target: LinkTarget;
  item: { id: number; links: Link[] };
  locked?: boolean;
  invalidate: unknown[][];
}) {
  const { isAdmin } = useAuth();
  const { T, toast } = useTheme();
  const [open, setOpen] = useState(false);
  const refresh = useAction(() => linkApi.refresh(target, item.id), {
    invalidate,
    onSuccess: (r) => {
      if (r.not_found.length) toast(`${r.not_found.length} video(s) still not found on YouTube.`, "warning");
      else toast("YouTube metadata refreshed.", "success");
    },
  });
  const remove = useAction((linkId: number) => linkApi.remove(target, item.id, linkId), { invalidate, success: "Link detached." });
  const notFound = new Set(refresh.data?.not_found ?? []);

  return (
    <section className={`${CARD} p-4 space-y-3`}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold">
          {T("links")} ({item.links.length})
        </h3>
        {isAdmin && item.links.length > 0 && (
          <button
            disabled={refresh.isPending}
            onClick={() => refresh.mutate(undefined)}
            className="px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs font-semibold disabled:opacity-50"
          >
            {refresh.isPending ? "…" : T("refresh_yt")}
          </button>
        )}
      </div>
      <div className="space-y-2.5">
        {item.links.length ? (
          item.links.map((l) => {
            const yt = isYoutube(l.url);
            const missing = yt && !l.title;
            return (
              <div key={l.id} className="rounded-xl bg-[var(--content)] border border-[var(--card-border)] p-3 space-y-2">
                <a href={l.url} target="_blank" rel="noreferrer" className="flex items-center gap-3">
                  {yt ? (
                    l.thumbnail_url ? (
                      <img src={l.thumbnail_url} alt="" className="w-20 h-12 rounded-lg object-cover shrink-0 border border-[var(--border)]" loading="lazy" />
                    ) : (
                      <div
                        className={`w-20 h-12 rounded-lg bg-[var(--card)] border border-[var(--border)] flex items-center justify-center shrink-0 text-sm font-bold ${missing ? "text-[var(--error)]" : "text-[var(--primary)]"}`}
                      >
                        {missing ? "!" : "▶"}
                      </div>
                    )
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-[var(--card)] border border-[var(--border)] flex items-center justify-center shrink-0 text-sm">🔗</div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate">{l.title || (yt ? T("link_unavail.0") : T("link_unavail.1"))}</div>
                    <div className="text-xs text-[var(--link)] truncate">
                      {l.duration ? `${l.duration} • ` : ""}
                      {l.url}
                    </div>
                    {notFound.has(l.id) && <div className="text-xs text-[var(--error)]">Removed from YouTube</div>}
                  </div>
                </a>
                {isAdmin && !locked && (
                  <button
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(l.id)}
                    className="w-full py-2 rounded-lg border border-[var(--border)] text-xs text-[var(--error)] font-medium"
                  >
                    {T("remove_link")}
                  </button>
                )}
              </div>
            );
          })
        ) : (
          <p className="text-xs text-[var(--muted-foreground)]">{T("no_links")}</p>
        )}
      </div>
      {isAdmin && (
        <button disabled={locked} onClick={() => setOpen(true)} className={BTN_OUTLINE}>
          {locked ? T("add_links.0") : T("add_links.1")}
        </button>
      )}
      {open && <AddLinksSheet open onClose={() => setOpen(false)} target={target} id={item.id} invalidate={invalidate} />}
    </section>
  );
}
