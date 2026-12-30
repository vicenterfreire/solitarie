import { defineConfig } from "vite";

// No GitHub Pages o site é servido em /<nome-do-repo>/.
// Em dev/preview local continuamos servindo na raiz.
const repoName = process.env.GITHUB_REPOSITORY?.split("/")[1] ?? "solitarie";
const base = process.env.NODE_ENV === "production" ? `/${repoName}/` : "/";

export default defineConfig({
  base,
  build: {
    // Phaser 3 minificado tem ~1.2 MB (~340 KB gzip), é esperado.
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks: {
          phaser: ["phaser"],
        },
      },
    },
  },
});
