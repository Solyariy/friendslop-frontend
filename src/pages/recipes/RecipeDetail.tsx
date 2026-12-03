import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { ApiError, describeError } from "../../api/client";
import { recipesApi } from "../../api/endpoints";
import { useAuth } from "../../auth/AuthProvider";
import { LinksCard, ReviewsCard } from "../../components/DetailBlocks";
import { ErrorPage } from "../../components/ErrorPage";
import { CARD, ComingSoon, ComingSoonTag, Cover, ErrorBox, FieldErrors, Spinner, StarSvg, formatDateTime } from "../../components/ui";
import { learnAdmins, useAction } from "../../hooks";
import { useTheme } from "../../theme/ThemeProvider";
import { RecipeFormSheet, checkImage } from "./RecipeSheets";

export function RecipeDetailPage() {
  const id = Number(useParams().id);
  const q = useQuery({ queryKey: ["recipes", "detail", id], queryFn: () => recipesApi.get(id), enabled: Number.isInteger(id) });
  useEffect(() => learnAdmins(q.data), [q.data]);
  if (!Number.isInteger(id) || (q.error instanceof ApiError && q.error.status === 404)) return <ErrorPage code={404} />;
  if (q.isLoading) return <Spinner />;
  if (q.isError || !q.data) return <ErrorBox message={describeError(q.error)} onRetry={() => q.refetch()} />;
  return <RecipeDetailView id={id} />;
}

function RecipeDetailView({ id }: { id: number }) {
  const { isAdmin } = useAuth();
  const { T, toast } = useTheme();
  const navigate = useNavigate();
  const { data: r } = useQuery({ queryKey: ["recipes", "detail", id], queryFn: () => recipesApi.get(id) });
  const [editing, setEditing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const inv = [["recipes"]];

  const upload = useAction((files: File[]) => recipesApi.addImages(id, files), { invalidate: inv, success: "Photo uploaded." });
  const delImage = useAction((imageId: number) => recipesApi.removeImage(id, imageId), { invalidate: inv, success: "Photo deleted." });
  const remove = useAction(() => recipesApi.remove(id), {
    invalidate: [["recipes", "list"]],
    success: "Recipe deleted.",
    onSuccess: () => navigate("/recipes"),
  });

  if (!r) return null;

  return (
    <>
      <div className={`${CARD} overflow-hidden`}>
        <Cover src={r.cover_image} label={r.title} subtitle={r.cooking_method} seed={r.id} className="w-full h-44" />
        <div className="p-4 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-xl font-bold break-words min-w-0">{r.title}</h1>
            <ComingSoon className="shrink-0">
              <span className="px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 bg-[var(--content)] border-[var(--border)]">
                <StarSvg filled={false} />
                <span>{T("fav_detail.1")}</span>
              </span>
            </ComingSoon>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[var(--muted-foreground)] uppercase flex items-center gap-2">
              {T("nutrition")} <ComingSoonTag />
            </div>
            <ComingSoon className="grid grid-cols-3 gap-2 text-center">
              {["kcal", "Protein", "Fat"].map((k) => (
                <div key={k} className="py-2.5 px-2 rounded-xl bg-[var(--content)] border border-[var(--card-border)]">
                  <div className="text-base font-bold">—</div>
                  <div className="text-xs text-[var(--muted-foreground)]">{k}</div>
                </div>
              ))}
            </ComingSoon>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[var(--muted-foreground)] uppercase">{T("h_ings")}</div>
            <div className="flex flex-wrap gap-1.5">
              {r.ingredients.map((i) => (
                <span key={i.id} className="px-3 py-1.5 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs font-medium">
                  {i.name}
                </span>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[var(--muted-foreground)] uppercase">{T("h_inst")}</div>
            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed p-3 rounded-xl bg-[var(--content)] border border-[var(--card-border)]">{r.instructions}</pre>
          </div>

          {isAdmin && (
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setEditing(true)} className="py-3 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold">
                ✎ Edit Recipe
              </button>
              <button
                disabled={remove.isPending}
                onClick={() => {
                  if (confirm(`Delete "${r.title}"? Its images, links, reviews and comments go too. This can't be undone.`)) remove.mutate(undefined);
                }}
                className="py-3 rounded-xl border border-[var(--border)] text-[var(--error)] text-xs font-bold"
              >
                Delete Recipe
              </button>
            </div>
          )}
        </div>
      </div>

      <ReviewsCard target="recipes" item={r} invalidate={inv} />

      <section className={`${CARD} p-4 space-y-3`}>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">
            {T("gallery")} ({r.images.length})
          </h3>
          {isAdmin && (
            <>
              <button
                disabled={upload.isPending}
                onClick={() => fileRef.current?.click()}
                className="px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)] text-xs font-bold disabled:opacity-50"
              >
                {upload.isPending ? "Uploading…" : T("add_photo")}
              </button>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const files = [...(e.target.files ?? [])];
                  e.target.value = "";
                  const bad = files.map((f) => [f.name, checkImage(f)] as const).find(([, err]) => err);
                  if (bad) return toast(`${bad[0]}: ${bad[1]}`, "error");
                  if (files.length) upload.mutate(files);
                }}
              />
            </>
          )}
        </div>
        <FieldErrors errors={upload.errors.images} />
        {r.images.length ? (
          <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x">
            {r.images.map((img) => (
              <div key={img.id} className="w-48 shrink-0 snap-start rounded-xl border border-[var(--border)] overflow-hidden bg-[var(--content)]">
                <a href={img.image} target="_blank" rel="noreferrer">
                  <img src={img.image} alt="" loading="lazy" className="w-full h-36 object-cover block" />
                </a>
                {isAdmin && (
                  <button
                    disabled={delImage.isPending}
                    onClick={() => delImage.mutate(img.id)}
                    className="w-full py-2 text-xs text-[var(--error)] font-semibold border-t border-[var(--border)]"
                  >
                    {T("del_photo")}
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--muted-foreground)]">{T("no_photos")}</p>
        )}
      </section>

      <LinksCard target="recipes" item={r} invalidate={inv} />

      <Comments recipeId={id} count={r.comment_count} />

      {editing && <RecipeFormSheet open onClose={() => setEditing(false)} recipe={r} />}
    </>
  );
}

function Comments({ recipeId, count }: { recipeId: number; count: number }) {
  const { me, isAdmin } = useAuth();
  const { T } = useTheme();
  const [text, setText] = useState("");
  const q = useQuery({ queryKey: ["recipes", "comments", recipeId], queryFn: () => recipesApi.comments(recipeId) });
  const inv = [["recipes", "comments", recipeId], ["recipes", "detail", recipeId]];
  const post = useAction((t: string) => recipesApi.addComment(recipeId, t), {
    invalidate: inv,
    success: "Comment posted.",
    onSuccess: () => setText(""),
  });
  const del = useAction((cid: number) => recipesApi.removeComment(recipeId, cid), { invalidate: inv, success: "Comment deleted." });
  const comments = q.data ?? [];
  return (
    <section className={`${CARD} p-4 space-y-3`}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold">
          {T("comments")} ({q.data ? comments.length : count})
        </h3>
        <span className="text-xs text-[var(--muted-foreground)]">{T("comments_sub")}</span>
      </div>
      {!isAdmin && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) post.mutate(text.trim());
          }}
        >
          <textarea
            rows={2}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={T("ph_comment")}
            aria-label="Comment"
            className="w-full p-3 rounded-xl bg-[var(--content)] border border-[var(--border)] text-sm"
          />
          <FieldErrors errors={post.errors.text} />
          <button disabled={!text.trim() || post.isPending} className="w-full py-3.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-bold disabled:opacity-50">
            {T("post_comment")}
          </button>
        </form>
      )}
      <div className="space-y-2">
        {q.isLoading && <Spinner />}
        {comments.map((c) => (
          <div key={c.id} className="p-3 rounded-xl bg-[var(--content)] border border-[var(--card-border)] space-y-1.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold truncate">{c.author}</span>
                <span className="text-[var(--muted-foreground)] shrink-0">{formatDateTime(c.created_at)}</span>
              </div>
              {(isAdmin || c.author === me?.username) && (
                <button disabled={del.isPending} onClick={() => del.mutate(c.id)} className="text-[var(--error)] font-semibold px-2 py-1">
                  Delete
                </button>
              )}
            </div>
            <p className="text-sm whitespace-pre-wrap break-words">{c.text}</p>
          </div>
        ))}
        {q.data && !comments.length && <p className="text-xs text-[var(--muted-foreground)]">{T("no_comments")}</p>}
      </div>
    </section>
  );
}
