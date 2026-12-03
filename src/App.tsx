import type { ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { useAuth } from "./auth/AuthProvider";
import { ErrorPage } from "./components/ErrorPage";
import { Shell } from "./components/Shell";
import { Spinner } from "./components/ui";
import { AuthPage } from "./pages/auth/AuthPage";
import { RecipeList } from "./pages/recipes/RecipeList";
import { RecipeDetailPage } from "./pages/recipes/RecipeDetail";
import { GameList } from "./pages/games/GameList";
import { GameDetailPage } from "./pages/games/GameDetail";
import { Workout } from "./pages/workout/Workout";
import { ExerciseDetailPage } from "./pages/workout/ExerciseDetail";
import { PlanDetailPage } from "./pages/workout/PlanDetail";
import { PlanEditor } from "./pages/workout/PlanEditor";
import { Roulette } from "./pages/roulette/Roulette";
import { AdminHub } from "./pages/admin/AdminHub";

function RequireAuth({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { me, loading, isAdmin } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!me) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (admin && !isAdmin) return <ErrorPage code={403} />;
  return <>{children}</>;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { me, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (me) return <Navigate to={(location.state as { from?: string } | null)?.from ?? "/recipes"} replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Navigate to="/recipes" replace />} />
        <Route path="/login" element={<GuestOnly><AuthPage mode="login" /></GuestOnly>} />
        <Route path="/register" element={<GuestOnly><AuthPage mode="register" /></GuestOnly>} />
        <Route path="/recipes" element={<RequireAuth><RecipeList /></RequireAuth>} />
        <Route path="/recipes/:id" element={<RequireAuth><RecipeDetailPage /></RequireAuth>} />
        <Route path="/games" element={<RequireAuth><GameList /></RequireAuth>} />
        <Route path="/games/:id" element={<RequireAuth><GameDetailPage /></RequireAuth>} />
        <Route path="/workout" element={<RequireAuth><Workout /></RequireAuth>} />
        <Route path="/exercises/:id" element={<RequireAuth><ExerciseDetailPage /></RequireAuth>} />
        <Route path="/plans/new" element={<RequireAuth admin><PlanEditor /></RequireAuth>} />
        <Route path="/plans/:id" element={<RequireAuth><PlanDetailPage /></RequireAuth>} />
        <Route path="/roulette" element={<RequireAuth admin><Roulette /></RequireAuth>} />
        <Route path="/admin" element={<RequireAuth admin><AdminHub /></RequireAuth>} />
        <Route path="*" element={<RequireAuth><ErrorPage code={404} /></RequireAuth>} />
      </Routes>
    </Shell>
  );
}
