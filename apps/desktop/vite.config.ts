import { fileURLToPath, URL } from "node:url";

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command }) => ({
  // Electron loads the built renderer from file://, so production assets must be relative.
  base: command === "build" ? "./" : "/",
  plugins: [react()],
  resolve: {
    alias: {
      "@yabil/contracts": fileURLToPath(
        new URL("../../packages/contracts/src/index.ts", import.meta.url)
      ),
      "@yabil/ui": fileURLToPath(new URL("../../packages/ui/src/index.tsx", import.meta.url))
    }
  }
}));
