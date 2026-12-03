// Wire shapes from api.md. Keep in sync with the backend contract.

export const COOKING_METHODS = ["BAKED", "FRIED", "BOILED", "STEWED", "GRILLED", "STEAMED", "RAW", "OTHER"] as const;
export const GAME_CATEGORIES = ["SOLO", "COOP", "MULTIPLAYER"] as const;
export const PLAY_STATUSES = ["PLANNED", "PLAYING", "COMPLETED", "DROPPED"] as const;
export const MUSCLE_CATEGORIES = ["CHEST", "BACK", "SHOULDERS", "ARMS", "CORE", "LEGS"] as const;
export const LOAD_CATEGORIES = ["BODYWEIGHT", "LIGHT", "MEDIUM", "HEAVY"] as const;
export const PLAN_MODES = ["RANDOM", "RANDOM_EDIT", "MANUAL"] as const;
export const IMPORT_STATUSES = ["PENDING", "SUCCESS", "FAILED"] as const;
export const USER_STATUSES = ["pending", "active", "banned"] as const;

export type CookingMethod = (typeof COOKING_METHODS)[number];
export type GameCategory = (typeof GAME_CATEGORIES)[number];
export type PlayStatus = (typeof PLAY_STATUSES)[number];
export type MuscleCategory = (typeof MUSCLE_CATEGORIES)[number];
export type LoadCategory = (typeof LOAD_CATEGORIES)[number];
export type PlanMode = (typeof PLAN_MODES)[number];
export type ImportStatus = (typeof IMPORT_STATUSES)[number];
export type UserStatus = (typeof USER_STATUSES)[number];

export interface Tokens {
  access: string;
  refresh: string;
}

export interface Me {
  id: number;
  username: string;
  email: string;
  is_admin: boolean;
}

export interface Rated {
  ratings: Record<string, number | null>;
  combined_rating: number | null;
}

export interface Review {
  id: number;
  author: string;
  rating: number;
  text: string;
}

export interface Link {
  id: number;
  url: string;
  title: string;
  duration: string | null;
  thumbnail_url: string;
}

export interface LinksRefreshResult {
  links: Link[];
  not_found: number[];
}

export interface User {
  id: number;
  username: string;
  email: string;
  status: UserStatus;
  date_joined: string;
}

export interface Ingredient {
  id: number;
  name: string;
}

export interface RecipeListItem extends Rated {
  id: number;
  title: string;
  cooking_method: CookingMethod;
  cover_image: string | null;
}

export interface RecipeImage {
  id: number;
  image: string;
}

export interface RecipeDetail extends RecipeListItem {
  instructions: string;
  ingredients: Ingredient[];
  images: RecipeImage[];
  links: Link[];
  reviews: Review[];
  comment_count: number;
}

export interface Comment {
  id: number;
  author: string;
  text: string;
  created_at: string;
}

export interface RecipeImport {
  id: number;
  url: string;
  status: ImportStatus;
  error: string;
  unmatched_ingredients: string[];
  recipe: number | null;
  author: string;
  created_at: string;
}

export interface Genre {
  id: number;
  name: string;
}

export interface GameListItem extends Rated {
  id: number;
  name: string;
  cover_url: string;
  release_date: string | null;
  rawg_rating: number | null;
  categories: GameCategory[];
  genres: Genre[];
  statuses: Record<string, PlayStatus | null>;
}

export interface GameDetail extends GameListItem {
  description: string;
  reviews: Review[];
}

export interface RawgSearchResult {
  rawg_id: number;
  game_id: number | null;
  name: string;
  cover_url: string;
  release_date: string | null;
  rawg_rating: number | null;
  genres: string[];
}

export interface ExerciseListItem extends Rated {
  id: number;
  name: string;
  muscle_categories: MuscleCategory[];
  load_category: LoadCategory;
  intensity: number;
  archived_at: string | null;
}

export interface ExerciseDetail extends ExerciseListItem {
  description: string;
  links: Link[];
  reviews: Review[];
}

export interface PlanExercise {
  id: number;
  name: string;
  muscle_categories: MuscleCategory[];
  load_category: LoadCategory;
  intensity: number;
  is_archived: boolean;
}

export interface Plan {
  id: number;
  name: string;
  user: string | null;
  source_plan: number | null;
  mode: PlanMode;
  created_at: string;
  is_favourite: boolean;
  exercises: PlanExercise[];
}

export interface GlobalLinksRefresh {
  filled: number;
  not_found: { url: string; type: "recipe" | "exercise"; object_id: number }[];
}

export type ReviewTarget = "recipes" | "games" | "exercises";
export type LinkTarget = "recipes" | "exercises";
