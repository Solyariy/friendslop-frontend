import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, describeError } from "../../api/client";
import { importsApi, ingredientsApi, recipesApi } from "../../api/endpoints";
import { COOKING_METHODS, type CookingMethod, type Ingredient, type RecipeDetail, type RecipeImport } from "../../api/types";
import { IngredientPicker, useIngredientSearch } from "../../components/IngredientSearch";
import {
  BTN_PRIMARY,
  Chip,
  ComingSoon,
  ComingSoonTag,
  FieldErrors,
  INPUT,
  LABEL,
  Pill,
  Sheet,
  SheetClose,
  SheetHeader,
  Spinner,
  formatDateTime,
} from "../../components/ui";
import { useAction, useAdminNames } from "../../hooks";
import { useTheme } from "../../theme/ThemeProvider";

export const MAX_IMAGE = 5 * 1024 * 1024;
export function checkImage(f: File): string | null {
  if (/\.(heic|heif)$/i.test(f.name)) return "HEIC photos aren't supported. Please upload a JPEG or PNG.";
  if (f.size > MAX_IMAGE) return "Image must be 5 MB or smaller.";
  return null;
}

// ---------------- filter sheet ----------------
export interface RecipeFilterState {
  search: string;
  method: CookingMethod | "";
  ingredient: Ingredient | null;
  ordering: string;
}

export function RecipeFilterSheet({
  open,
  onClose,
  value,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  value: RecipeFilterState;
  onChange: (v: RecipeFilterState) => void;
}) {
  const { T } = useTheme();
  const admins = useAdminNames();
  const set = (patch: Partial<RecipeFilterState>) => onChange({ ...value, ...patch });
  const sorts = [
    { id: "", label: "Newest" },
    { id: "-combined_rating", label: "Top Rated" },
    ...admins.map((a) => ({ id: `-rating:${a}`, label: `${a}'s Top` })),
  ];
  return (
    <Sheet open={open} onClose={onClose}>
      <SheetHeader
        title={T("recipe_filter_title")}
        action={
          <button
            onClick={() => {
              onChange({ search: value.search, method: "", ingredient: null, ordering: "" });
              onClose();
            }}
            className="text-xs text-[var(--link)] font-semibold"
          >
            Reset
          </button>
        }
      />
      <div className="space-y-2">
        <div className={LABEL}>Sort By</div>
        <div className="grid grid-cols-3 gap-2">
          {sorts.map((s) => (
            <Chip key={s.id} active={value.ordering === s.id} className="py-3 px-2 rounded-xl text-xs" onClick={() => set({ ordering: s.id })}>
              {s.label}
            </Chip>
          ))}
        </div>
        <ComingSoon className="grid grid-cols-2 gap-2">
          <Chip active={false} className="py-3 px-2 rounded-xl text-xs">
            {T("high_protein")}
          </Chip>
          <Chip active={false} className="py-3 px-2 rounded-xl text-xs">
            {T("low_cal")}
          </Chip>
        </ComingSoon>
      </div>
      <div className="space-y-2">
        <div className={LABEL}>Cooking Method</div>
        <div className="grid grid-cols-3 gap-2">
          {(["", ...COOKING_METHODS] as const).map((m) => (
            <Chip key={m} active={value.method === m} onClick={() => set({ method: m })}>
              {m || "All"}
            </Chip>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <div className={LABEL}>Ingredient</div>
        <IngredientPicker
          selected={value.ingredient ? [value.ingredient] : []}
          onToggle={(i) => set({ ingredient: value.ingredient?.id === i.id ? null : i })}
        />
      </div>
      <button onClick={onClose} className={BTN_PRIMARY}>
        Show Recipes
      </button>
    </Sheet>
  );
}

// ---------------- create / edit ----------------
export function RecipeFormSheet({
  open,
  onClose,
  recipe,
  prefill = [],
}: {
  open: boolean;
  onClose: () => void;
  recipe?: RecipeDetail;
  prefill?: Ingredient[];
}) {
  const { T, toast } = useTheme();
  const navigate = useNavigate();
  const editing = Boolean(recipe);
  const [title, setTitle] = useState(recipe?.title ?? "");
  const [method, setMethod] = useState<CookingMethod>(recipe?.cooking_method ?? "BAKED");
  const [ings, setIngs] = useState<Ingredient[]>(recipe?.ingredients ?? prefill);
  const [instructions, setInstructions] = useState(recipe?.instructions ?? "");
  const [cover, setCover] = useState<File | null | undefined>(undefined);
  const [links, setLinks] = useState("");

  const save = useAction(
    () => {
      const base = {
        title: title.trim(),
        cooking_method: method,
        ingredients: ings.map((i) => i.id),
        instructions: instructions.trim(),
        cover_image: cover,
      };
      if (recipe) return recipesApi.update(recipe.id, base);
      const urls = links.split(/\s*\n\s*/).map((u) => u.trim()).filter(Boolean);
      return recipesApi.create({ ...base, links: urls.length ? urls : undefined, cover_image: cover ?? undefined });
    },
    {
      invalidate: [["recipes"]],
      success: editing ? "Recipe updated." : "Recipe created!",
      onSuccess: (r) => {
        onClose();
        if (!editing) navigate(`/recipes/${r.id}`);
      },
    },
  );
  const e = save.errors;

  return (
    <Sheet open={open} onClose={onClose}>
      <SheetHeader title={editing ? T("edit_recipe_h3") : T("new_recipe_h3")} action={<SheetClose onClick={onClose} label="Cancel" />} />
      <div className="space-y-3">
        <div>
          <input value={title} onChange={(ev) => setTitle(ev.target.value)} maxLength={200} placeholder={T("ph_recipe_title")} className={INPUT} aria-label="Title" />
          <FieldErrors errors={e.title} />
        </div>
        <div>
          <div className="text-xs font-semibold text-[var(--muted-foreground)] mb-1.5 flex items-center gap-2">
            {T("nutrition")} <ComingSoonTag />
          </div>
          <ComingSoon className="grid grid-cols-3 gap-2">
            {["kcal", "Prot (g)", "Fat (g)"].map((p) => (
              <input key={p} disabled placeholder={p} className="w-full px-3 py-2.5 rounded-xl bg-[var(--content)] border border-[var(--border)] text-sm" />
            ))}
          </ComingSoon>
        </div>
        <div>
          <div className="text-xs font-semibold text-[var(--muted-foreground)] mb-1.5">Cooking Method</div>
          <div className="grid grid-cols-4 gap-1.5">
            {COOKING_METHODS.map((m) => (
              <Chip key={m} active={method === m} className="py-2.5 rounded-xl text-xs" onClick={() => setMethod(m)}>
                {m}
              </Chip>
            ))}
          </div>
          <FieldErrors errors={e.cooking_method} />
        </div>
        <div>
          <div className="text-xs font-semibold text-[var(--muted-foreground)] mb-1.5">{T("tap_ings")}</div>
          <IngredientPicker
            selected={ings}
            onToggle={(i) => setIngs((cur) => (cur.some((x) => x.id === i.id) ? cur.filter((x) => x.id !== i.id) : [...cur, i]))}
          />
          <FieldErrors errors={e.ingredients} />
        </div>
        <div>
          <textarea
            rows={5}
            value={instructions}
            onChange={(ev) => setInstructions(ev.target.value)}
            placeholder={T("ph_instructions")}
            className="w-full p-3 rounded-xl bg-[var(--content)] border border-[var(--border)] text-sm"
            aria-label="Instructions"
          />
          <FieldErrors errors={e.instructions} />
        </div>
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[var(--muted-foreground)]">Cover image (JPEG / PNG, max 5 MB)</div>
          {recipe?.cover_image && cover === undefined && (
            <div className="flex items-center gap-2">
              <img src={recipe.cover_image} alt="" className="w-16 h-12 object-cover rounded-lg border border-[var(--border)]" />
              <button type="button" onClick={() => setCover(null)} className="px-3 py-2 rounded-lg border border-[var(--border)] text-xs text-[var(--error)] font-semibold">
                Remove cover
              </button>
            </div>
          )}
          {cover === null && <div className="text-xs text-[var(--warning)]">Cover will be removed. Pick a file to replace it instead.</div>}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              if (!f) return;
              const err = checkImage(f);
              if (err) {
                toast(err, "error");
                ev.target.value = "";
                return;
              }
              setCover(f);
            }}
            className="w-full text-xs file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-[var(--content)] file:text-[var(--foreground)] file:font-bold"
          />
          <FieldErrors errors={e.cover_image} />
        </div>
        {!editing && (
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[var(--muted-foreground)]">Links (optional, one per line)</div>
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
        <FieldErrors errors={e.non_field_errors} />
        <button
          disabled={save.isPending || !title.trim() || !instructions.trim() || !ings.length}
          onClick={() => save.mutate(undefined)}
          className="w-full py-4 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-sm font-bold disabled:opacity-50"
        >
          {save.isPending ? "Saving…" : editing ? T("save_recipe") : T("create_recipe")}
        </button>
      </div>
    </Sheet>
  );
}

// ---------------- ingredients ----------------
export function IngredientsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { T } = useTheme();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const { data, isFetching } = useIngredientSearch(search);
  const add = useAction((n: string) => ingredientsApi.create(n), {
    success: (i) => `Added "${i.name}".`,
    onSuccess: (i) => {
      setName("");
      setSearch(i.name);
      qc.invalidateQueries({ queryKey: ["ingredients"] });
    },
  });
  const del = useAction((id: number) => ingredientsApi.remove(id), {
    success: "Ingredient deleted.",
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ingredients"] }),
  });
  const results = search.trim().length >= 2 ? (data ?? []) : [];
  return (
    <Sheet open={open} onClose={onClose}>
      <SheetHeader title={T("ings_h3")} action={<SheetClose onClick={onClose} label="Done" />} />
      <form
        className="flex gap-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (name.trim()) add.mutate(name);
        }}
      >
        <input value={name} onChange={(ev) => setName(ev.target.value)} maxLength={100} placeholder={T("ph_add_ing")} className="flex-1 px-3 py-3 rounded-xl bg-[var(--content)] border border-[var(--border)] text-sm" />
        <button disabled={!name.trim() || add.isPending} className="px-4 py-3 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold disabled:opacity-50">
          Add
        </button>
      </form>
      <FieldErrors errors={add.errors.name} />
      <input type="search" value={search} onChange={(ev) => setSearch(ev.target.value)} placeholder="Find an ingredient (2+ letters)…" className={INPUT} />
      <div className="space-y-2 max-h-64 overflow-y-auto">
        {results.map((i) => (
          <div key={i.id} className="p-3 rounded-xl bg-[var(--content)] border border-[var(--card-border)] flex items-center justify-between text-xs">
            <div className="font-bold text-sm">{i.name}</div>
            <button
              disabled={del.isPending}
              onClick={() => del.mutate(i.id)}
              className="px-3 py-2 rounded-lg border border-[var(--border)] text-[var(--error)] font-semibold"
            >
              Delete
            </button>
          </div>
        ))}
        {search.trim().length >= 2 && !results.length && !isFetching && <p className="text-xs text-[var(--muted-foreground)]">Nothing found.</p>}
        {search.trim().length < 2 && <p className="text-xs text-[var(--muted-foreground)]">Type 2+ letters to look up ingredients. New names are saved lowercase and trimmed.</p>}
      </div>
    </Sheet>
  );
}

// ---------------- Instagram imports ----------------
function statusTone(s: RecipeImport["status"]) {
  return s === "SUCCESS" ? "success" : s === "FAILED" ? "error" : "warning";
}

function ImportRow({ imp, onOpenRecipe }: { imp: RecipeImport; onOpenRecipe: (id: number) => void }) {
  const qc = useQueryClient();
  const { toast } = useTheme();
  // Poll while pending (no push from the backend).
  const { data } = useQuery({
    queryKey: ["imports", imp.id],
    queryFn: () => importsApi.get(imp.id),
    initialData: imp,
    refetchInterval: (q) => (q.state.data?.status === "PENDING" ? 7000 : false),
  });
  const cur = data ?? imp;
  const prev = useState(cur.status)[0];
  useEffect(() => {
    if (prev === "PENDING" && cur.status !== "PENDING") {
      qc.invalidateQueries({ queryKey: ["imports", "list"] });
      qc.invalidateQueries({ queryKey: ["recipes"] });
      toast(cur.status === "SUCCESS" ? "Recipe imported!" : "Import failed.", cur.status === "SUCCESS" ? "success" : "error");
    }
  }, [cur.status, prev, qc, toast]);
  const refresh = useAction(() => importsApi.refresh(imp.id), {
    onSuccess: (d) => qc.setQueryData(["imports", imp.id], d),
  });
  const ageMin = (Date.now() - new Date(cur.created_at).getTime()) / 60000;
  return (
    <div className="p-3.5 rounded-xl bg-[var(--content)] border border-[var(--card-border)] space-y-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <a href={cur.url} target="_blank" rel="noreferrer" className="truncate text-[var(--link)] font-semibold">
          {cur.url.replace(/^https?:\/\/(www\.)?/, "")}
        </a>
        <Pill tone={statusTone(cur.status)}>{cur.status === "PENDING" ? "⏳ PENDING" : cur.status}</Pill>
      </div>
      <div className="text-[var(--muted-foreground)]">
        {cur.author} • {formatDateTime(cur.created_at)}
      </div>
      {cur.error && <div className="text-[var(--error)]">{cur.error}</div>}
      {cur.unmatched_ingredients.length > 0 && (
        <div>
          <div className="text-[var(--warning)] font-semibold">Not matched (only in instructions):</div>
          <div className="flex flex-wrap gap-1 pt-1">
            {cur.unmatched_ingredients.map((n) => (
              <span key={n} className="px-2 py-0.5 rounded bg-[var(--card)] border border-[var(--border)]">
                {n}
              </span>
            ))}
          </div>
        </div>
      )}
      <div className="flex gap-2">
        {cur.recipe && (
          <button onClick={() => onOpenRecipe(cur.recipe!)} className="flex-1 py-2.5 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] font-bold">
            Open Recipe →
          </button>
        )}
        {cur.status === "PENDING" && ageMin > 2 && (
          <button
            disabled={refresh.isPending}
            onClick={() => refresh.mutate(undefined)}
            className="flex-1 py-2.5 rounded-lg bg-[var(--card)] border border-[var(--border)] font-bold disabled:opacity-50"
          >
            {refresh.isPending ? "Checking…" : "Check now"}
          </button>
        )}
      </div>
    </div>
  );
}

export function ImportsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { T, toast } = useTheme();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [url, setUrl] = useState("");
  const list = useQuery({ queryKey: ["imports", "list"], queryFn: importsApi.list, enabled: open });
  const openRecipe = (id: number) => {
    onClose();
    navigate(`/recipes/${id}`);
  };
  const create = useAction((u: string) => importsApi.create(u), {
    success: "Import started. This takes ~30 s to a few minutes.",
    onSuccess: () => {
      setUrl("");
      qc.invalidateQueries({ queryKey: ["imports", "list"] });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        const b = err.body as { detail?: string; recipe_id?: number; import_id?: number };
        toast(b.detail ?? describeError(err), "warning");
        if (b.recipe_id) openRecipe(b.recipe_id);
        return true;
      }
    },
  });
  return (
    <Sheet open={open} onClose={onClose}>
      <SheetHeader title={T("imports_h3")} action={<SheetClose onClick={onClose} />} />
      <p className="text-xs text-[var(--muted-foreground)]">Paste an Instagram reel link. The parser turns it into a recipe automatically; edit it afterwards.</p>
      <form
        className="space-y-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (url.trim()) create.mutate(url.trim());
        }}
      >
        <input type="url" value={url} onChange={(ev) => setUrl(ev.target.value)} placeholder="https://www.instagram.com/reel/…" className={INPUT} />
        <FieldErrors errors={create.errors.url} />
        <button disabled={!url.trim() || create.isPending} className={BTN_PRIMARY}>
          {create.isPending ? "Sending to the parser…" : "Import Recipe"}
        </button>
      </form>
      <div className="space-y-2 pt-2 border-t border-[var(--card-border)]">
        <div className={LABEL}>Recent imports</div>
        {list.isLoading && <Spinner />}
        {list.data?.length === 0 && <p className="text-xs text-[var(--muted-foreground)]">No imports yet.</p>}
        {list.data?.map((imp) => <ImportRow key={imp.id} imp={imp} onOpenRecipe={openRecipe} />)}
      </div>
    </Sheet>
  );
}
