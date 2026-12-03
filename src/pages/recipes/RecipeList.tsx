import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { describeError } from "../../api/client";
import { recipesApi } from "../../api/endpoints";
import type { CookingMethod } from "../../api/types";
import { useAuth } from "../../auth/AuthProvider";
import { Chip, ComingSoon, Empty, ErrorBox, Spinner, StarSvg } from "../../components/ui";
import { learnAdmins, useDebounced } from "../../hooks";
import { useTheme } from "../../theme/ThemeProvider";
import { ImportsSheet, IngredientsSheet, RecipeFilterSheet, RecipeFormSheet, type RecipeFilterState } from "./RecipeSheets";

// Survives navigating to a recipe and back.
let savedFilters: RecipeFilterState = { search: "", method: "", ingredient: null, ordering: "" };

const QUICK_METHODS: { id: CookingMethod | ""; label: string }[] = [
  { id: "", label: "All" },
  { id: "BOILED", label: "Boiled" },
  { id: "FRIED", label: "Fried" },
  { id: "BAKED", label: "Baked" },
  { id: "GRILLED", label: "Grilled" },
];

export function RecipeList() {
  const { isAdmin } = useAuth();
  const { T } = useTheme();
  const navigate = useNavigate();
  const [f, setF] = useState<RecipeFilterState>(savedFilters);
  const [sheet, setSheet] = useState<null | "filter" | "new" | "ingredients" | "imports">(null);
  useEffect(() => {
    savedFilters = f;
  }, [f]);

  const search = useDebounced(f.search.trim(), 300);
  const params = { search, cooking_method: f.method, ingredient: f.ingredient?.id ?? null, ordering: f.ordering };
  const q = useQuery({
    queryKey: ["recipes", "list", params],
    queryFn: ({ signal }) => recipesApi.list(params, signal),
    placeholderData: keepPreviousData,
  });
  useEffect(() => learnAdmins(q.data), [q.data]);

  const activeFilterCount = (f.method ? 1 : 0) + (f.ingredient ? 1 : 0) + (f.ordering ? 1 : 0);
  const close = () => setSheet(null);

  return (
    <>
      {isAdmin && (
        <div className="grid grid-cols-2 gap-2.5">
          <button onClick={() => setSheet("new")} className="p-3.5 rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] text-left active:scale-[0.99] transition">
            <div className="text-sm font-bold">{T("new_recipe")}</div>
            <div className="text-xs opacity-85">{T("new_recipe_sub")}</div>
          </button>
          <button onClick={() => setSheet("ingredients")} className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] text-left active:scale-[0.99] transition">
            <div className="text-sm font-bold">{T("ingredients_btn")}</div>
            <div className="text-xs text-[var(--muted-foreground)]">Add / remove</div>
          </button>
          <button
            onClick={() => setSheet("imports")}
            className="col-span-2 p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] text-left flex items-center justify-between active:scale-[0.99] transition"
          >
            <div>
              <div className="text-sm font-bold">{T("imports_btn")}</div>
              <div className="text-xs text-[var(--muted-foreground)]">{T("imports_sub")}</div>
            </div>
            <span className="text-xs font-bold text-[var(--link)]">Open →</span>
          </button>
        </div>
      )}

      <div className="flex gap-2">
        <input
          type="search"
          value={f.search}
          onChange={(e) => setF({ ...f, search: e.target.value })}
          placeholder={T("ph_search_recipes")}
          aria-label="Search recipes"
          className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm"
        />
        <button onClick={() => setSheet("filter")} className="px-4 py-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-xs font-bold shrink-0">
          Filter{activeFilterCount ? ` (${activeFilterCount})` : ""}
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        <ComingSoon className="shrink-0">
          <Chip active={false} variant="card" className="px-3.5 py-2.5 rounded-xl text-xs shrink-0">
            {T("favs")}
          </Chip>
        </ComingSoon>
        {QUICK_METHODS.map((m) => (
          <Chip key={m.id} active={f.method === m.id} variant="card" className="px-4 py-2.5 rounded-xl text-xs shrink-0" onClick={() => setF({ ...f, method: m.id })}>
            {m.label}
          </Chip>
        ))}
      </div>

      {f.ingredient && (
        <div className="flex items-center gap-2 text-xs">
          <span className="text-[var(--muted-foreground)]">With</span>
          <button onClick={() => setF({ ...f, ingredient: null })} className="px-3 py-1.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] font-bold">
            {f.ingredient.name} ×
          </button>
        </div>
      )}

      <div className="space-y-2.5">
        {q.isLoading && <Spinner />}
        {q.isError && <ErrorBox message={describeError(q.error)} onRetry={() => q.refetch()} />}
        {q.data?.map((r) => (
          <article
            key={r.id}
            onClick={() => navigate(`/recipes/${r.id}`)}
            className="bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden grid grid-cols-2 items-stretch active:scale-[0.99] transition cursor-pointer"
          >
            <div className={`relative min-h-[96px] bg-[var(--content)] flex items-end ${r.cover_image ? "" : "border-r border-dashed border-[var(--border)]"}`}>
              {r.cover_image && <img src={r.cover_image} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />}
              <div
                className={`relative w-full px-2.5 py-1.5 ${r.cover_image ? "bg-[var(--card)]/85 backdrop-blur-sm border-t border-[var(--card-border)]" : "m-auto text-center"}`}
              >
                <div className="text-xs font-bold leading-tight truncate">{r.title}</div>
              </div>
            </div>
            <div className="p-2 flex flex-col justify-between gap-1.5">
              <ComingSoon className="grid grid-cols-3 gap-1 text-center text-xs">
                {["kcal", "Prot", "Fat"].map((k) => (
                  <div key={k} className="py-1 px-1 rounded-lg bg-[var(--content)] border border-[var(--card-border)]">
                    <div className="font-bold leading-tight">—</div>
                    <div className="text-[var(--muted-foreground)] leading-tight">{k}</div>
                  </div>
                ))}
              </ComingSoon>
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-bold truncate">{r.cooking_method}</span>
                <span className="text-xs font-bold whitespace-nowrap" title="Combined rating">
                  ★ {r.combined_rating ?? "—"}
                </span>
                <ComingSoon className="shrink-0">
                  <span className="p-1 -m-0.5 rounded-lg inline-block" aria-label="Favourite (coming soon)">
                    <StarSvg filled={false} />
                  </span>
                </ComingSoon>
              </div>
            </div>
          </article>
        ))}
        {q.data && !q.data.length && <Empty>{T("no_recipes")}</Empty>}
      </div>

      <RecipeFilterSheet open={sheet === "filter"} onClose={close} value={f} onChange={setF} />
      {sheet === "new" && <RecipeFormSheet open onClose={close} />}
      {sheet === "ingredients" && <IngredientsSheet open onClose={close} />}
      {sheet === "imports" && <ImportsSheet open onClose={close} />}
    </>
  );
}

