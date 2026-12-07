import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Anything the interface asks for under /api is passed on to the Python server.
// `npm run build:demo` builds the self-contained demo (see "Demo mode" in the README):
// relative paths so it works from any folder on a website, and its own output folder.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: mode === "demo" ? "./" : "/",
  build: { outDir: mode === "demo" ? "dist-demo" : "dist" },
  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:8001",
    },
  },
}));
