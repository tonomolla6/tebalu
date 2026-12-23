import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

// File names stay fixed because the Worker writes the HTML that loads them.
export default defineConfig({
  root: "web",
  plugins: [svelte()],
  build: {
    outDir: "../dist/static", emptyOutDir: true, modulePreload: false,
    rollupOptions: { input: { panel: "web/panel/main.js", landing: "web/landing/main.js", guides: "web/guides/main.js" }, output: { entryFileNames: "assets/[name].js", chunkFileNames: "assets/[name].js", assetFileNames: "assets/[name][extname]" } },
  },
});
