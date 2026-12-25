import * as JSOverlay from "../../core/src/index.ts";
import * as JSOverlayBuilder from "../src/index.ts";
import { initializeDemoShell } from "./demo-shell.ts";
import * as JSOverlayReactPreview from "./framework-preview-react.tsx";
import * as JSOverlayVuePreview from "./framework-preview-vue.ts";
import { bootDemoPage } from "@octolo/js-builder";
import {
  initializePresetPage,
  validatePresets
} from "./page.js";

import "../../core/src/style.css";
import "../src/style.css";
import "./demo-shell.css";
import "./diverse.css";
import "@octolo/js-dynamic-form/style.css";

// Classic helpers (component-tree / preset-renderers) still read globals.
// Dev registers compiled-package previews from source; static loads IIFE bundles.
Object.assign(globalThis, {
  JSOverlay,
  JSOverlayBuilder,
  JSOverlayDemo: { initializeDemoShell },
  JSOverlayReactPreview,
  JSOverlayVuePreview
});

await import("./presets-data.js");
await import("./preset-renderers.js");
await import("./component-capabilities.js");
await import("./component-tree.js");
await import("./diverse-examples.js");

bootDemoPage({
  initializeDemoShell,
  catalog: (globalThis as { JSOverlayPresetCatalog?: unknown }).JSOverlayPresetCatalog,
  validatePresets,
  initializePresetPage
});
