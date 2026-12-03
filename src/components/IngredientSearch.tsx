import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ingredientsApi } from "../api/endpoints";
import type { Ingredient } from "../api/types";
import { useDebounced } from "../hooks";
import { INPUT } from "./ui";

/** Debounced ingredient type-ahead (API answers from the 2nd character, max 20 results). */
export function useIngredientSearch(text: string) {
  const q = useDebounced(text.trim(), 250);
  return useQuery({
    queryKey: ["ingredients", "search", q],
    queryFn: ({ signal }) => ingredientsApi.search(q, signal),
    enabled: q.length >= 2,
    placeholderData: (prev) => prev,
  });
}

/**
 * Type-ahead + tap-to-toggle chips. `selected` chips stay visible above the results.
 */
export function IngredientPicker({
  selected,
  onToggle,
  placeholder = "Type 2+ letters to find ingredients…",
  footer,
}: {
  selected: Ingredient[];
  onToggle: (ing: Ingredient) => void;
  placeholder?: string;
  footer?: (query: string) => React.ReactNode;
}) {
  const [text, setText] = useState("");
  const { data, isFetching } = useIngredientSearch(text);
  const selectedIds = new Set(selected.map((i) => i.id));
  const results = text.trim().length >= 2 ? (data ?? []) : [];
  return (
    <div className="space-y-2">
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((i, idx) => (
            <button
              key={i.id}
              type="button"
              onClick={() => onToggle(i)}
              className="px-3 py-1.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-bold inline-flex items-center gap-1.5"
              title="Tap to remove"
            >
              <span>
                {idx + 1}. {i.name}
              </span>
              <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
      )}
      <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} className={INPUT} aria-label="Search ingredients" />
      {text.trim().length >= 2 && (
        <div className="flex flex-wrap gap-2 max-h-[30vh] overflow-y-auto content-start">
          {results.map((i) => {
            const on = selectedIds.has(i.id);
            return (
              <button
                key={i.id}
                type="button"
                onClick={() => onToggle(i)}
                className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${on ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-transparent" : "bg-[var(--content)] border-[var(--border)]"}`}
              >
                {on ? <span aria-hidden="true">✓</span> : <span aria-hidden="true" className="text-[var(--muted-foreground)]">+</span>}
                <span>{i.name}</span>
              </button>
            );
          })}
          {!results.length && !isFetching && <p className="text-xs text-[var(--muted-foreground)] py-1">No ingredients match “{text.trim()}”.</p>}
          {footer?.(text.trim())}
        </div>
      )}
    </div>
  );
}
