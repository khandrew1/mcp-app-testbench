import { defineConfig } from "vite";
import path from "node:path";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

const INPUT = process.env.INPUT;
if (!INPUT) {
  throw new Error("INPUT environment variable is not set");
}

const isDevelopment = process.env.NODE_ENV === "development";
const projectRoot = process.cwd();
const inputPath = path.resolve(projectRoot, INPUT);
const inputDir = path.dirname(inputPath);

export default defineConfig({
  root: inputDir,
  plugins: [react(), viteSingleFile()],
  build: {
    sourcemap: isDevelopment ? "inline" : undefined,
    cssMinify: !isDevelopment,
    minify: !isDevelopment,

    rollupOptions: {
      input: inputPath,
    },
    outDir: path.resolve(projectRoot, "dist"),
    emptyOutDir: false,
  },
});
