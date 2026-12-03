import { useEffect, useState, useSyncExternalStore } from "react";
import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { ApiError, describeError, fieldErrors } from "./api/client";
import { useTheme } from "./theme/ThemeProvider";

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

// ---- admin usernames: no endpoint lists them, so learn them from ratings / statuses keys ----
const ADMIN_KEY = "fs.admins";
let admins: string[] = (() => {
  try {
    return JSON.parse(localStorage.getItem(ADMIN_KEY) || "[]") as string[];
  } catch {
    return [];
  }
})();
const listeners = new Set<() => void>();

export function learnAdmins(items: { ratings?: Record<string, unknown> }[] | { ratings?: Record<string, unknown> } | undefined) {
  if (!items) return;
  const first = Array.isArray(items) ? items[0] : items;
  if (!first?.ratings) return;
  const names = Object.keys(first.ratings); // ordered by admin id
  if (names.join("|") === admins.join("|")) return;
  admins = names;
  localStorage.setItem(ADMIN_KEY, JSON.stringify(names));
  listeners.forEach((l) => l());
}

export function useAdminNames(): string[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => admins,
  );
}

/**
 * Mutation with the app's error handling: field errors go back to the form,
 * everything else (409 / 503 / 429 detail texts) is toasted as-is.
 */
export function useAction<TVars, TData>(
  fn: (vars: TVars) => Promise<TData>,
  opts: {
    invalidate?: QueryKey[];
    success?: string | ((data: TData, vars: TVars) => string | undefined);
    onSuccess?: (data: TData, vars: TVars) => void;
    onError?: (err: unknown) => boolean | void; // return true when handled
  } = {},
) {
  const qc = useQueryClient();
  const { toast } = useTheme();
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const m = useMutation({
    mutationFn: fn,
    onMutate: () => setErrors({}),
    onSuccess: (data, vars) => {
      opts.invalidate?.forEach((k) => qc.invalidateQueries({ queryKey: k }));
      const msg = typeof opts.success === "function" ? opts.success(data, vars) : opts.success;
      if (msg) toast(msg, "success");
      opts.onSuccess?.(data, vars);
    },
    onError: (err) => {
      if (opts.onError?.(err)) return;
      if (err instanceof ApiError && err.status === 400) {
        const fe = fieldErrors(err.body);
        setErrors(fe);
        const general = [...(fe.non_field_errors ?? []), ...(typeof (err.body as { detail?: unknown })?.detail === "string" ? [(err.body as { detail: string }).detail] : [])];
        toast(general.length ? general.join(" ") : describeError(err), "error");
        return;
      }
      toast(describeError(err), err instanceof ApiError && err.status === 409 ? "warning" : "error");
    },
  });
  return { ...m, errors, setErrors };
}
