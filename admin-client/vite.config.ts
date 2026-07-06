import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Built output is committed to git and served as static files by the
// Express server (server/index.js), the same way the marketing site's
// pre-built dist is already committed — no build step needed on the host.
export default defineConfig({
  plugins: [react()],
  base: "/admin/board/",
  build: {
    outDir: "../server/admin-board",
    emptyOutDir: true,
  },
});
