import { build, context } from "esbuild";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const repo = resolve(root, "..");
const dist = resolve(root, "dist");
const watch = process.argv.includes("--watch");

const define = {
  API_URL: JSON.stringify(process.env.API_URL ?? "http://127.0.0.1:5000"),
  SUPPORT_URL: JSON.stringify(process.env.SUPPORT_URL ?? "http://127.0.0.1:8080/donate.html"),
};

const entries = {
  background: "src/background/main.ts",
  content: "src/content/blur.ts",
  popup: "src/ui/popup.ts",
  options: "src/ui/options.ts",
  onboarding: "src/ui/onboarding.ts",
  blocked: "src/ui/blocked.ts",
};

function copyStatic() {
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist, { recursive: true });
  cpSync(resolve(root, "public"), dist, { recursive: true });
  for (const file of ["tokens.css", "ui.css", "week-grid.css", "fonts.css"]) {
    cpSync(resolve(repo, "shared", file), resolve(dist, file));
  }
  cpSync(resolve(repo, "shared", "fonts"), resolve(dist, "fonts"), { recursive: true });
}

const options = {
  absWorkingDir: root,
  entryPoints: entries,
  bundle: true,
  format: "iife",
  target: "chrome120",
  outdir: dist,
  sourcemap: true,
  define,
  logLevel: "info",
};

if (watch) {
  const ctx = await context(options);
  copyStatic();
  await ctx.watch();
} else {
  copyStatic();
  await build(options);
}
