import { api, request, type Query } from "./client";
import type {
  Comment,
  CookingMethod,
  ExerciseDetail,
  ExerciseListItem,
  GameCategory,
  GameDetail,
  GameListItem,
  Genre,
  GlobalLinksRefresh,
  Ingredient,
  Link,
  LinkTarget,
  LinksRefreshResult,
  LoadCategory,
  Me,
  MuscleCategory,
  Plan,
  PlanMode,
  PlayStatus,
  RawgSearchResult,
  RecipeDetail,
  RecipeImage,
  RecipeImport,
  RecipeListItem,
  Review,
  ReviewTarget,
  Tokens,
  User,
  UserStatus,
} from "./types";

// ---- auth ----
export const authApi = {
  register: (body: { username: string; email: string; password: string; password2: string }) =>
    request<{ detail: string }>("/auth/register/", { method: "POST", json: body, auth: false }),
  login: (body: { username: string; password: string }) =>
    request<Tokens>("/auth/login/", { method: "POST", json: body, auth: false }),
  logout: (refresh: string) => request<object>("/auth/logout/", { method: "POST", json: { refresh }, auth: false }),
  me: () => api.get<Me>("/auth/me/"),
};

// ---- users (admin) ----
export const usersApi = {
  list: (status?: UserStatus) => api.get<User[]>("/users/", { status }),
  act: (id: number, action: "approve" | "reject" | "ban" | "unban") => api.post<User | null>(`/users/${id}/${action}/`),
};

// ---- shared: reviews & links ----
export const reviewApi = {
  create: (t: ReviewTarget, id: number, body: { rating: number; text: string }) => api.post<Review>(`/${t}/${id}/review/`, body),
  update: (t: ReviewTarget, id: number, body: { rating?: number; text?: string }) => api.patch<Review>(`/${t}/${id}/review/`, body),
  remove: (t: ReviewTarget, id: number) => api.del(`/${t}/${id}/review/`),
};

export const linkApi = {
  add: (t: LinkTarget, id: number, links: string[]) => api.post<Link[]>(`/${t}/${id}/links/`, { links }),
  refresh: (t: LinkTarget, id: number) => api.post<LinksRefreshResult>(`/${t}/${id}/links/refresh/`),
  remove: (t: LinkTarget, id: number, linkId: number) => api.del(`/${t}/${id}/links/${linkId}/`),
  refreshAll: () => api.post<GlobalLinksRefresh>("/links/refresh/"),
};

// ---- recipes ----
export interface RecipeFilters {
  search?: string;
  cooking_method?: CookingMethod | "";
  ingredient?: number | null;
  ordering?: string;
}

export interface RecipeInput {
  title?: string;
  instructions?: string;
  cooking_method?: CookingMethod;
  ingredients?: number[];
  links?: string[];
  /** File = new cover, null = remove cover, undefined = leave as is */
  cover_image?: File | null;
}

function recipeBody(input: RecipeInput): { json?: unknown; form?: FormData } {
  if (input.cover_image instanceof File) {
    const form = new FormData();
    for (const [k, v] of Object.entries(input)) {
      if (v === undefined) continue;
      if (Array.isArray(v)) v.forEach((x) => form.append(k, String(x)));
      else if (v instanceof File) form.append(k, v);
      else form.append(k, String(v));
    }
    return { form };
  }
  return { json: input };
}

export const recipesApi = {
  list: (f: RecipeFilters, signal?: AbortSignal) => api.get<RecipeListItem[]>("/recipes/", f as Query, signal),
  get: (id: number) => api.get<RecipeDetail>(`/recipes/${id}/`),
  create: (input: RecipeInput) => request<RecipeDetail>("/recipes/", { method: "POST", ...recipeBody(input) }),
  update: (id: number, input: RecipeInput) => request<RecipeDetail>(`/recipes/${id}/`, { method: "PATCH", ...recipeBody(input) }),
  remove: (id: number) => api.del(`/recipes/${id}/`),
  addImages: (id: number, files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append("images", f));
    return api.postForm<RecipeImage[]>(`/recipes/${id}/images/`, form);
  },
  removeImage: (id: number, imageId: number) => api.del(`/recipes/${id}/images/${imageId}/`),
  comments: (id: number) => api.get<Comment[]>(`/recipes/${id}/comments/`),
  addComment: (id: number, text: string) => api.post<Comment>(`/recipes/${id}/comments/`, { text }),
  removeComment: (id: number, commentId: number) => api.del(`/recipes/${id}/comments/${commentId}/`),
};

// ---- ingredients ----
export const ingredientsApi = {
  search: (search: string, signal?: AbortSignal) => api.get<Ingredient[]>("/ingredients/", { search }, signal),
  create: (name: string) => api.post<Ingredient>("/ingredients/", { name }),
  remove: (id: number) => api.del(`/ingredients/${id}/`),
  random: (q: { mode: "naive" | "smart"; size: number; include?: number[] }) =>
    api.get<{ ingredients: Ingredient[] }>("/ingredients/random/", {
      mode: q.mode,
      size: q.size,
      include: q.include?.length ? q.include.join(",") : undefined,
    }),
};

// ---- recipe imports ----
export const importsApi = {
  list: () => api.get<RecipeImport[]>("/recipe-imports/"),
  get: (id: number) => api.get<RecipeImport>(`/recipe-imports/${id}/`),
  create: (url: string) => api.post<RecipeImport>("/recipe-imports/", { url }),
  refresh: (id: number) => api.post<RecipeImport>(`/recipe-imports/${id}/refresh/`),
};

// ---- games ----
export interface GameFilters {
  search?: string;
  genre?: number | "";
  category?: GameCategory | "";
  status?: PlayStatus | "";
  admin?: string;
  ordering?: string;
}

export const gamesApi = {
  list: (f: GameFilters, signal?: AbortSignal) => api.get<GameListItem[]>("/games/", f as Query, signal),
  get: (id: number) => api.get<GameDetail>(`/games/${id}/`),
  genres: () => api.get<Genre[]>("/games/genres/"),
  search: (q: string) => api.get<RawgSearchResult[]>("/games/search/", { q }),
  create: (rawg_id: number, categories: GameCategory[]) => api.post<GameDetail>("/games/", { rawg_id, categories }),
  update: (id: number, categories: GameCategory[]) => api.patch<GameDetail>(`/games/${id}/`, { categories }),
  remove: (id: number) => api.del(`/games/${id}/`),
  setStatus: (id: number, status: PlayStatus) => api.put<{ status: PlayStatus }>(`/games/${id}/status/`, { status }),
  clearStatus: (id: number) => api.del(`/games/${id}/status/`),
  random: (q: { status: PlayStatus; status_scope: "mine" | "both"; genre?: number | ""; category?: GameCategory | "" }) =>
    api.get<GameDetail>("/games/random/", q as Query),
  refresh: (id: number) => api.post<{ game: GameDetail; not_found: boolean }>(`/games/${id}/refresh/`),
  refreshAll: () => api.post<{ updated: number; not_found: { id: number; name: string }[] }>("/games/refresh/"),
};

// ---- exercises ----
export interface ExerciseFilters {
  search?: string;
  muscle?: MuscleCategory | "";
  load?: LoadCategory | "";
  intensity?: number | null;
  archived?: boolean;
  ordering?: string;
}

export interface ExerciseInput {
  name?: string;
  description?: string;
  muscle_categories?: MuscleCategory[];
  load_category?: LoadCategory;
  intensity?: number;
  links?: string[];
}

export const exercisesApi = {
  list: (f: ExerciseFilters, signal?: AbortSignal) =>
    api.get<ExerciseListItem[]>("/exercises/", { ...f, archived: f.archived ? "true" : undefined } as Query, signal),
  get: (id: number) => api.get<ExerciseDetail>(`/exercises/${id}/`),
  create: (input: ExerciseInput) => api.post<ExerciseDetail>("/exercises/", input),
  update: (id: number, input: ExerciseInput) => api.patch<ExerciseDetail>(`/exercises/${id}/`, input),
  archive: (id: number) => api.post<ExerciseDetail>(`/exercises/${id}/archive/`),
  restore: (id: number) => api.post<ExerciseDetail>(`/exercises/${id}/restore/`),
  random: (q: { count: number; muscle: MuscleCategory[]; load: LoadCategory[]; intensity_min?: number | null; intensity_max?: number | null }) =>
    api.get<{ exercises: ExerciseListItem[] }>("/exercises/random/", {
      count: q.count,
      muscle: q.muscle.join(","),
      load: q.load.join(","),
      intensity_min: q.intensity_min,
      intensity_max: q.intensity_max,
    }),
};

// ---- plans ----
export const plansApi = {
  list: (view: "latest" | "history" | "favourite") =>
    api.get<Plan[]>("/plans/", view === "history" ? { history: "true" } : view === "favourite" ? { favourite: "true" } : undefined),
  get: (id: number) => api.get<Plan>(`/plans/${id}/`),
  create: (body: { name: string; mode: PlanMode; exercises: number[]; source_plan?: number | null }) => api.post<Plan>("/plans/", body),
  favourite: (id: number) => api.put<null>(`/plans/${id}/favourite/`),
  unfavourite: (id: number) => api.del(`/plans/${id}/favourite/`),
};
