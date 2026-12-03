import type { Tokens } from "./types";

export const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? "/api/v1";

const ACCESS_KEY = "fs.access";
const REFRESH_KEY = "fs.refresh";

export const tokenStore = {
  get access() {
    return localStorage.getItem(ACCESS_KEY);
  },
  get refresh() {
    return localStorage.getItem(REFRESH_KEY);
  },
  set(tokens: Partial<Tokens>) {
    if (tokens.access) localStorage.setItem(ACCESS_KEY, tokens.access);
    if (tokens.refresh) localStorage.setItem(REFRESH_KEY, tokens.refresh);
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

export class ApiError extends Error {
  status: number;
  body: unknown;
  retryAfter: number | null;
  constructor(status: number, body: unknown, retryAfter: number | null = null) {
    super(errorMessage(body) || `Request failed (${status})`);
    this.status = status;
    this.body = body;
    this.retryAfter = retryAfter;
  }
}

/** Called when the session can't be recovered (refresh failed). The auth provider sets it. */
let onSessionExpired: () => void = () => {};
export function setSessionExpiredHandler(fn: () => void) {
  onSessionExpired = fn;
}

export type Query = Record<string, string | number | boolean | null | undefined>;

export function buildUrl(path: string, query?: Query): string {
  let p = path.startsWith("/") ? path : `/${path}`;
  if (!p.endsWith("/")) p += "/"; // every path ends with "/"
  const params = new URLSearchParams();
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null || v === "") continue;
      params.set(k, String(v));
    }
  }
  const qs = params.toString();
  return `${API_BASE}${p}${qs ? `?${qs}` : ""}`;
}

// ---- single-flight refresh: parallel 401s share one refresh request ----
let refreshing: Promise<string | null> | null = null;

export function refreshAccessToken(): Promise<string | null> {
  if (!refreshing) {
    refreshing = (async () => {
      const refresh = tokenStore.refresh;
      if (!refresh) return null;
      try {
        const res = await fetch(buildUrl("/auth/refresh/"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh }),
        });
        if (!res.ok) return null;
        const data = (await res.json()) as Tokens;
        tokenStore.set(data); // refresh rotates: store the new one every time
        return data.access;
      } catch {
        return null;
      }
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  query?: Query;
  json?: unknown;
  form?: FormData;
  auth?: boolean;
  signal?: AbortSignal;
}

async function parseBody(res: Response): Promise<unknown> {
  if (res.status === 204) return null;
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { detail: text.slice(0, 300) };
  }
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = "GET", query, json, form, auth = true, signal } = opts;
  const url = buildUrl(path, query);

  const send = (access: string | null) => {
    const headers: Record<string, string> = { Accept: "application/json" };
    let body: BodyInit | undefined;
    if (form) body = form;
    else if (json !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(json);
    }
    if (auth && access) headers.Authorization = `Bearer ${access}`;
    return fetch(url, { method, headers, body, signal });
  };

  let res = await send(tokenStore.access);
  if (res.status === 401 && auth) {
    const fresh = await refreshAccessToken();
    if (fresh) res = await send(fresh);
    if (!fresh || res.status === 401) {
      tokenStore.clear();
      onSessionExpired();
    }
  }

  const body = await parseBody(res);
  if (!res.ok) {
    const ra = res.headers.get("Retry-After");
    throw new ApiError(res.status, body, ra ? Number(ra) : null);
  }
  return body as T;
}

export const api = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal) => request<T>(path, { query, signal }),
  post: <T>(path: string, json?: unknown) => request<T>(path, { method: "POST", json }),
  postForm: <T>(path: string, form: FormData) => request<T>(path, { method: "POST", form }),
  patch: <T>(path: string, json: unknown) => request<T>(path, { method: "PATCH", json }),
  patchForm: <T>(path: string, form: FormData) => request<T>(path, { method: "PATCH", form }),
  put: <T>(path: string, json?: unknown) => request<T>(path, { method: "PUT", json }),
  del: <T = null>(path: string) => request<T>(path, { method: "DELETE" }),
};

// ---- error helpers ----

/** Flattens a field's error value (list, string, or `{index: [..]}` map) into readable lines. */
export function flattenErrors(value: unknown, prefix = ""): string[] {
  if (value == null) return [];
  if (typeof value === "string") return [prefix + value];
  if (Array.isArray(value)) return value.flatMap((v) => flattenErrors(v, prefix));
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) =>
      flattenErrors(v, /^\d+$/.test(k) ? `${prefix}#${Number(k) + 1}: ` : prefix),
    );
  }
  return [prefix + String(value)];
}

/** Per-field error lines from a 400 body: `{field: [..]}`, `{field: "..."}`, `{links: {"1": [..]}}`. */
export function fieldErrors(body: unknown): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!body || typeof body !== "object" || Array.isArray(body)) return out;
  for (const [k, v] of Object.entries(body as Record<string, unknown>)) {
    if (k === "detail" || k === "code" || k === "messages") continue;
    out[k] = flattenErrors(v);
  }
  return out;
}

/** One human message for a whole error body. */
export function errorMessage(body: unknown): string {
  if (!body) return "";
  if (typeof body === "string") return body;
  if (Array.isArray(body)) return flattenErrors(body).join(" ");
  if (typeof body === "object") {
    const b = body as Record<string, unknown>;
    if (typeof b.detail === "string") return b.detail;
    const fe = fieldErrors(body);
    const parts = Object.entries(fe).map(([k, v]) => (k === "non_field_errors" ? v.join(" ") : `${k}: ${v.join(" ")}`));
    return parts.join(" • ");
  }
  return String(body);
}

export function describeError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 429 && err.retryAfter) return `${errorMessage(err.body) || "Too many requests."}`;
    return err.message;
  }
  if (err instanceof TypeError) return "Can't reach the server. Is the backend running?";
  return err instanceof Error ? err.message : String(err);
}
