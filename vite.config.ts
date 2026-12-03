/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // The backend has no CORS: the dev server proxies /api and /media to it so the app stays same-origin.
  const backend = env.BACKEND_URL || "http://localhost:8000";
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      proxy: {
        "/api": { target: backend, changeOrigin: true },
        "/media": { target: backend, changeOrigin: true },
        // Django admin (note the slash: the SPA owns "/admin") + its static files,
        // so the Swagger link (session auth) works same-origin
        "^/admin/.*": { target: backend, changeOrigin: true },
        "/static": { target: backend, changeOrigin: true },
      },
    },
    preview: {
      proxy: {
        "/api": { target: backend, changeOrigin: true },
        "/media": { target: backend, changeOrigin: true },
      },
    },
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
    },
  };
});
