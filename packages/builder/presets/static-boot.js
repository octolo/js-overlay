import { bootDemoPage } from "@octolo/js-builder";
import {
  initializePresetPage,
  validatePresets
} from "./page.js";

bootDemoPage({
  missingDemoMessage:
    "Missing demo shell bundle. Run `npm run build` before opening index.html via file://.",
  getDemo: () => globalThis.JSOverlayDemo,
  catalog: globalThis.JSOverlayPresetCatalog,
  validatePresets,
  initializePresetPage
});
