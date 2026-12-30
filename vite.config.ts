import { defineConfig } from "vite";

// GitHub Pages serve em /<repo>/; Vercel e dev/preview local servem na raiz (/).
const repoName = process.env.GITHUB_REPOSITORY?.split("/")[1];
const base = repoName ? `/${repoName}/` : "/";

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
