import {
  createClassicDocument,
  defaultDemoCodeSources,
  ensureFrameworkPreview,
  initializePresetPage as mountPresetPage,
  initializeSourceSwitch as bindSourceSwitch,
  isRecord,
  validatePresetRecords
} from "@octolo/js-builder";

function frameworkPreviewApi(framework) {
  return framework === "react"
    ? globalThis.JSOverlayReactPreview
    : globalThis.JSOverlayVuePreview;
}

async function ensureOverlayPreview(framework) {
  await ensureFrameworkPreview({
    framework,
    previewApi: frameworkPreviewApi,
    bundleUrl: (name) => new URL(
      `../browser/js-overlay-${name}-preview.js`,
      document.baseURI
    ).href
  });
}

const componentCatalog = [
  ["menu", "Menu", "Context menus and anchored dropdowns."],
  ["tooltip", "Tooltip", "Text or a content row with optional icon actions."],
  ["tooltip-discovery", "Tooltip discovery", "Delegated tooltips for dynamic targets."],
  ["toast", "Toast", "Status notifications with levels and timed progress."],
  ["snackbar", "Snackbar", "Notifications with a contextual action."],
  ["popover", "Popover", "Interactive panels anchored to a trigger."],
  ["hover-card", "Hover card", "Delayed previews with keyboard support."],
  ["dialog", "Dialog", "Modal compositions with headers, content and actions."],
  ["alert-dialog", "Alert dialog", "Confirmation prompts with safe dismissal."],
  ["drawer", "Drawer", "Panels attached to a viewport edge."],
  ["lightbox", "Lightbox", "Media previews with editable captions and actions."],
  ["spotlight", "Spotlight", "Highlight one control and dim or grey the rest of the page."],
  ["diverse", "Diverse", "Composed tools built from overlay components."]
].map(([id, title, description]) => ({ id, title, description, category: "Component" }));

const overlayCatalog = componentCatalog.filter((component) => component.id !== "diverse");

export function validatePresets(value) {
  return validatePresetRecords(value, (preset) =>
    isRecord(preset.config) &&
    componentCatalog.some((component) => component.id === preset.config.kind) &&
    (preset.config.kind !== "diverse" || typeof preset.config.example === "string")
  );
}

function expandConfig(value) {
  if (Array.isArray(value)) return value.map(expandConfig);
  if (!isRecord(value)) return value;
  if (value.$generator === "numbered-menu") {
    if (!Number.isSafeInteger(value.count) || value.count < 1) {
      throw new TypeError("Invalid generated menu count");
    }
    const start = Number.isSafeInteger(value.start) ? value.start : 1;
    const width = Number.isSafeInteger(value.width) ? value.width : 0;
    return Array.from({ length: value.count }, (_, index) => ({
      label: `${value.prefix}${String(start + index).padStart(width, "0")}`,
      ...(value.icon === undefined ? {} : { icon: value.icon })
    }));
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, expandConfig(child)])
  );
}

function classicDocument(script, title) {
  return createClassicDocument({
    title,
    stylesheets: ["./node_modules/@octolo/js-overlay/src/style.css"],
    scripts: ["./node_modules/@octolo/js-overlay/browser/js-overlay.js"],
    inlineScript: script
  });
}

function frameworkComponentMount(framework) {
  if (framework === "react") {
    return [
      "function Example() {",
      "  const host = useRef(null);",
      "  useEffect(() => mountExample(host.current), []);",
      '  return h("div", { ref: host });',
      "}",
      'const root = createRoot(document.querySelector("#app"));',
      "root.render(h(Example));",
      "export const unmount = () => root.unmount();"
    ];
  }
  if (framework === "vue") {
    return [
      "const app = createApp({",
      "  setup() {",
      "    const host = ref(null);",
      "    let dispose;",
      "    onMounted(() => { dispose = mountExample(host.value); });",
      "    onBeforeUnmount(() => dispose?.());",
      '    return () => h("div", { ref: host });',
      "  }",
      "});",
      'app.mount("#app");',
      "export const unmount = () => app.unmount();"
    ];
  }
  return [
    'const host = document.createElement("div");',
    "document.body.append(host);",
    "const dispose = mountExample(host);",
    "export function unmount() {",
    "  dispose();",
    "  host.remove();",
    "}"
  ];
}

function createFrameworkComponentCode(framework, title, label, example) {
  const mount = [
    "function mountExample(host) {",
    ...(example.trigger === false ? [] : [
      '  const trigger = document.createElement("button");',
      '  trigger.type = "button";',
      `  trigger.textContent = ${JSON.stringify(label)};`,
      "  host.append(trigger);"
    ]),
    ...example.setup.split("\n").map((line) => `  ${line}`),
    "  return () => {",
    ...example.cleanup.map((line) => `    ${line}`),
    "    host.replaceChildren();",
    "  };",
    "}"
  ];
  if (framework === "vanilla-classic") {
    return classicDocument([
      ...mount,
      'const dispose = mountExample(document.querySelector("#app"));'
    ].join("\n"), title);
  }
  const imports = [
    'import * as JSOverlay from "@octolo/js-overlay";',
    'import "@octolo/js-overlay/style.css";'
  ];
  if (framework === "react") {
    imports.unshift(
      'import { createElement as h, useEffect, useRef } from "react";',
      'import { createRoot } from "react-dom/client";'
    );
  } else if (framework === "vue") {
    imports.unshift(
      'import { createApp, h, ref, onMounted, onBeforeUnmount } from "vue";'
    );
  }
  return [...imports, "", ...mount, "", ...frameworkComponentMount(framework)]
    .join("\n");
}

function renderedComponentHTML(snapshots) {
  const elements = Array.from(
    document.querySelectorAll("[data-jso-theme]")
  ).filter((element) =>
    !element.closest(".demo-header, .demo-settings, .jsob-action-menu, [data-demo-control], .jdf-form, [data-editor]") &&
    !element.querySelector(".jdf-select-api-panel, [data-editor]") &&
    !element.parentElement?.closest("[data-jso-theme]")
  );
  const roots = new Set(elements.map((element) =>
    element.closest(".jso-dialog-layer, .jso-toast-region") ?? element
  ));
  return Array.from(roots, (element) => {
    if (!element.hidden || element.hasChildNodes()) {
      snapshots.set(element, element.outerHTML);
    }
    return snapshots.get(element) ?? element.outerHTML;
  }).join("\n\n");
}

function initializeSourceSwitch(panel) {
  const html = panel.querySelector("#demo-html");
  const htmlPanel = panel.querySelector("#demo-html-panel");
  if (!(html instanceof HTMLElement) || !(htmlPanel instanceof HTMLElement)) {
    throw new TypeError("Missing code source panels");
  }
  const snapshots = new WeakMap();
  bindSourceSwitch(panel, defaultDemoCodeSources, (visibleId) => {
    const markup = renderedComponentHTML(snapshots);
    if (visibleId !== "html" || htmlPanel.hidden) return;
    const source = [
      "<!-- Last rendered DOM: open or interact with the preview to update it. -->",
      markup
    ].filter(Boolean).join("\n\n");
    if (html.textContent !== source) html.textContent = source;
  });
}

export function initializePresetPage(demoShell, presets) {
  const presetsByComponent = new Map(componentCatalog.map((component) => [
    component.id,
    presets.filter((preset) => preset.config.kind === component.id)
  ]));
  let presetTree;

  mountPresetPage({
    demoShell,
    presets,
    productName: "js-overlay",
    defaultPresetId: "complete",
    kindOf: (preset) => preset.config.kind,
    components: componentCatalog.filter((component) =>
      presets.some((preset) => preset.config.kind === component.id)
    ),
    presetsFor: (kind) => presetsByComponent.get(kind),
    presetId: (preset) => preset.id,
    presetTitle: (preset) => preset.title,
    findPreset: (id) => presets.find((preset) => preset.id === id),
    resolvePresetId: (id) => id === "overlays" ? "dialog" : id,
    initialCode: (preset) => JSON.stringify(preset.config, null, 2),
    bindSourceSwitch: initializeSourceSwitch,
    clearWorkspace() {
      presetTree?.destroy();
      presetTree = undefined;
    },
    async renderPreset(preset, reset, hosts, refreshFramework) {
      let example;
      refreshFramework(() => {
        if (!example) return;
        hosts.code.textContent = createFrameworkComponentCode(
          currentFramework, preset.title, "", example
        );
        presetTree?.setFramework(currentFramework);
      });
      const editor = hosts.builderRoot.querySelector(".demo-mixed-editor");
      const writeExample = (next) => {
        example = next;
        hosts.code.textContent = createFrameworkComponentCode(
          currentFramework, preset.title, "", example
        );
        presetTree?.setFramework(currentFramework);
      };
      presetTree = preset.config.kind === "diverse"
        ? globalThis.JSOverlayDiverseExamples.renderDiverseExample({
          editor,
          playground: hosts.rendererRoot,
          demoShell,
          preset,
          writeCode: writeExample
        })
        : globalThis.JSOverlayComponentTree.renderComponentTree({
          editor,
          playground: hosts.rendererRoot,
          demoShell,
          presets,
          catalog: overlayCatalog,
          expandConfig,
          initialPreset: preset,
          reset,
          getFramework: () => currentFramework,
          writeCode: writeExample
        });
    },
    onFrameworkChange(framework, refresh) {
      currentFramework = framework;
      return ensureOverlayPreview(framework).then(refresh);
    }
  });
}

let currentFramework = "vanilla";
