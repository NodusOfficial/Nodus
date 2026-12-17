import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  root: resolve(process.cwd(), "react-site"),
  base: "/",
  esbuild: {
    jsx: "automatic"
  },
  build: {
    outDir: resolve(process.cwd(), "react-dist"),
    emptyOutDir: true,
    assetsDir: "react",
    sourcemap: false,
    target: "es2022"
  }
});
