import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { guidePages } from "./guides.ts";

export default defineConfig({
  root: "src",
  plugins: [svelte(), guidePages()],
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    rollupOptions: { input: ["src/index.html", "src/guide.html"] },
  },
});
