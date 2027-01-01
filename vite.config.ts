/// <reference types="vitest/config" />
import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

function githubPagesSpaPlugin(): Plugin {
  let outDir = "dist";

  return {
    name: "github-pages-spa-fallback",
    apply: "build",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const indexPath = path.resolve(outDir, "index.html");
      const notFoundPath = path.resolve(outDir, "404.html");
      const noJekyllPath = path.resolve(outDir, ".nojekyll");

      if (fs.existsSync(indexPath)) {
        fs.copyFileSync(indexPath, notFoundPath);
      }
      fs.writeFileSync(noJekyllPath, "");
    },
  };
}

export default defineConfig(({ command }) => ({
  base:
    process.env.VITE_BASE_PATH ?? (command === "build" ? "/Game/" : "/"),
  plugins: [react(), githubPagesSpaPlugin()],
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
    include: ["src/**/*.test.{ts,tsx}"],
    css: false,
  },
}));
