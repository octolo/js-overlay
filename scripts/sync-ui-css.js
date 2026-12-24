import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { prefixCss, readPrefixedCss, spliceMarkedCss } from "@octolo/js-ui/prefix-css.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const uiRoot = resolve(root, "node_modules/@octolo/js-ui");
const builderRoot = resolve(root, "node_modules/@octolo/js-builder");

function glassTokens(css, prefix) {
  const prefixed = prefixCss(css, prefix);
  const block = prefixed.match(/\{([\s\S]*?)\}/);
  if (!block) throw new Error("Missing js-ui glass tokens");
  return block[1].replace(/^\n+|\n+$/g, "");
}

const basePath = resolve(root, "packages/core/src/base.css");
const glassPath = resolve(root, "packages/core/src/themes/glass.css");
const demoPath = resolve(root, "packages/builder/presets/demo-shell.css");

let base = await readFile(basePath, "utf8");
base = spliceMarkedCss(base, "js-ui:layout", await readPrefixedCss("src/layout.css", "jso"));
await writeFile(basePath, base);

let glass = await readFile(glassPath, "utf8");
glass = spliceMarkedCss(
  glass,
  "js-ui:glass-tokens",
  glassTokens(await readFile(resolve(uiRoot, "src/themes/glass.css"), "utf8"), "jso")
);
await writeFile(glassPath, glass);

let demo = await readFile(demoPath, "utf8");
demo = spliceMarkedCss(
  demo,
  "js-builder:demo-tokens",
  await readFile(resolve(builderRoot, "src/demo-shell.css"), "utf8")
);
await writeFile(demoPath, demo);
