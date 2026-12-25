import {
  destroyForm,
  readForm,
  renderForm
} from "@octolo/js-dynamic-form";
import "@octolo/js-dynamic-form/style.css";
import type {
  FormConfig,
  FormValues
} from "@octolo/js-dynamic-form";
import type { OverlayBuilderOptions } from "../src/types.ts";
import type {
  MenuItemStyle,
  MenuSize,
  MenuTheme
} from "@octolo/js-overlay";
import {
  appearanceColorPreset,
  appearancePresetRadiusPx,
  matchAppearanceColorPreset
} from "../src/appearance-presets.ts";
import type { AppearanceColorPreset } from "../src/appearance-presets.ts";
import { contrastColor } from "@octolo/js-ui";
import {
  createPaletteItemStyle,
  parseHexColor
} from "../src/palette.ts";
import {
  clearedDemoColorPresetValues,
  colorFormValues,
  createColorProbe,
  createDemoSettingsFormConfig,
  demoFrameworks,
  initializeDemoShell as mountDemoShell,
  isHexColor,
  isOneOf,
  isRecord,
  readOptionalPixels,
  readPreferenceChoice,
  readPreferenceColors,
  resolveProbeColors,
  rootFontSizePx,
  saveDemoPreferences,
  workspaceViews
} from "@octolo/js-builder";
import type {
  DemoFormAdapter,
  DemoScheme,
  DemoShellHandle,
  DemoView
} from "@octolo/js-builder";

type LegacyRadiusPreset = "default" | "soft" | "rounded";

interface DemoPreferences {
  demoScheme?: DemoScheme;
  menuTheme?: MenuTheme;
  menuSize?: MenuSize;
  menuRadius?: number;
  primaryColor?: string;
  secondaryColor?: string;
  itemStyle?: MenuItemStyle;
  view?: DemoView;
  /** Bumped when stored prefs need a one-shot reshape on load. */
  preferencesRevision?: number;
}

const preferencesKey = "jso-demo-preferences";
// r2: drop advanced color locks left by the old global palette push.
// r3: advanced surface colors left global UI; strip any leftover locks again.
// r4: radius / blur global fields are px (older prefs stored rem).
// r5: opacity and blur belong to the theme; drop them from saved itemStyle.
// r6: global itemStyle no longer stores surface colors; strip leftover locks.
const preferencesRevision = 6;
const surfaceColorKeys = [
  "background", "borderColor", "color", "hoverBackground", "hoverColor"
] as const;
const legacyRadiusValues: Record<LegacyRadiusPreset, number | undefined> = {
  default: undefined,
  soft: 0.5,
  rounded: 0.75
};
const frameworks = demoFrameworks("JSOverlay", "overlay");
const formAdapter: DemoFormAdapter = {
  renderForm: (host, config, options) =>
    renderForm(host, config as FormConfig, options),
  destroyForm,
  readForm
};

function stripAdvancedColorLocks(style: MenuItemStyle): MenuItemStyle {
  const next = { ...style };
  for (const key of surfaceColorKeys) delete next[key];
  return next;
}

function readPreferenceView(
  parsed: Record<string, unknown>,
  preferences: DemoPreferences
): void {
  if (parsed.view === undefined) return;
  if (!isOneOf(parsed.view, workspaceViews)) {
    throw new TypeError("Invalid workspace view preference");
  }
  preferences.view = parsed.view;
}

function migratePreferences(
  preferences: DemoPreferences,
  storedRevision: number
): boolean {
  if (storedRevision >= preferencesRevision) return false;
  if (preferences.itemStyle) {
    const style = stripAdvancedColorLocks(preferences.itemStyle);
    preferences.itemStyle = Object.keys(style).length ? style : undefined;
  }
  // r3 and earlier stored menuRadius in rem.
  if (storedRevision < 4 && preferences.menuRadius !== undefined) {
    preferences.menuRadius = preferences.menuRadius * rootFontSizePx;
  }
  return true;
}

function readPreferences(): { preferences: DemoPreferences; migrated: boolean } {
  const stored = localStorage.getItem(preferencesKey);
  if (stored === null) {
    return {
      preferences: { preferencesRevision },
      migrated: false
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(stored);
  } catch {
    return {
      preferences: { preferencesRevision },
      migrated: false
    };
  }
  if (!isRecord(parsed)) throw new TypeError("Invalid demo preferences");

  const preferences: DemoPreferences = {
    demoScheme: readPreferenceChoice(
      parsed.demoScheme, ["auto", "light", "dark"],
      "Invalid demo interface color mode"
    ),
    menuTheme: readPreferenceChoice(
      parsed.menuTheme,
      ["none", "default", "glass", "octolo", "octolo-primary", "octolo-secondary"],
      "Invalid menu theme preference"
    ),
    menuSize: readPreferenceChoice(
      parsed.menuSize, ["small", "normal", "large"],
      "Invalid menu size preference"
    ),
    menuRadius: readStoredRadius(parsed.menuRadius),
    ...readPreferenceColors(parsed)
  };
  if (parsed.itemStyle !== undefined) {
    const style = readStoredItemStyle(parsed.itemStyle);
    if (Object.keys(style).length) preferences.itemStyle = style;
  }
  readPreferenceView(parsed, preferences);
  const storedRevision = typeof parsed.preferencesRevision === "number"
    ? parsed.preferencesRevision
    : 0;
  const migrated = migratePreferences(preferences, storedRevision);
  migrateLegacyOctoloTheme(preferences);
  preferences.preferencesRevision = preferencesRevision;
  return { preferences, migrated };
}

function migrateLegacyOctoloTheme(preferences: DemoPreferences): void {
  if (
    preferences.menuTheme !== "octolo-primary" &&
    preferences.menuTheme !== "octolo-secondary"
  ) {
    return;
  }
  const preset = appearanceColorPreset(preferences.menuTheme);
  if (!preferences.primaryColor && preset) preferences.primaryColor = preset.primaryColor;
  if (!preferences.secondaryColor && preset) {
    preferences.secondaryColor = preset.secondaryColor;
  }
  preferences.menuTheme = "octolo";
}

function readStoredRadius(value: unknown): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return value;
  }
  if (isOneOf(value, ["default", "soft", "rounded"])) {
    return legacyRadiusValues[value];
  }
  throw new TypeError("Invalid menu radius preference");
}

function readStoredItemStyle(value: unknown): MenuItemStyle {
  if (!isRecord(value)) {
    throw new TypeError("Invalid menu item style preference");
  }
  const style: MenuItemStyle = {};
  readStoredBorderWidth(value, style);
  readStoredTextStyles(value, style);
  return style;
}

function readStoredBorderWidth(
  value: Record<string, unknown>,
  style: MenuItemStyle
): void {
  if (value.borderWidth !== undefined) {
    if (typeof value.borderWidth !== "number") {
      throw new TypeError("Invalid border width preference");
    }
    const borderWidth = readOptionalPixels(value.borderWidth, "Invalid menu border width setting");
    if (borderWidth !== undefined) style.borderWidth = borderWidth;
  }
}

function readStoredTextStyles(
  value: Record<string, unknown>,
  style: MenuItemStyle
): void {
  for (const key of ["bold", "italic", "underline"] as const) {
    if (value[key] === undefined) continue;
    if (typeof value[key] !== "boolean") {
      throw new TypeError(`Invalid ${key} menu style preference`);
    }
    if (value[key] === true) style[key] = true;
  }
}

function savePreferences(preferences: DemoPreferences): void {
  saveDemoPreferences(preferencesKey, preferences);
}

function isMenuSize(value: unknown): value is MenuSize {
  return isOneOf(value, ["small", "normal", "large"]);
}

function readRadius(value: unknown): number | undefined {
  return readOptionalPixels(value, "Invalid menu radius setting");
}

function radiusSetting(value: unknown): string | undefined {
  const radius = readRadius(value);
  return radius === undefined ? undefined : `${radius}px`;
}

function matchedAppearancePreset(
  preferences: DemoPreferences
): AppearanceColorPreset | undefined {
  const id = matchAppearanceColorPreset({
    theme: preferences.menuTheme ?? "default",
    radius: preferences.menuRadius === undefined
      ? undefined
      : `${preferences.menuRadius}px`,
    itemStyle: preferences.itemStyle,
    primaryColor: preferences.primaryColor ?? "",
    secondaryColor: preferences.secondaryColor ?? ""
  });
  return id ? appearanceColorPreset(id) : undefined;
}

function overlayColorScheme(preferences: DemoPreferences): DemoScheme {
  return matchedAppearancePreset(preferences)?.colorScheme ??
    preferences.demoScheme ?? "auto";
}

function getSettingsFormValues(
  preferences: DemoPreferences
): FormValues {
  const style = preferences.itemStyle ?? {};
  const values: FormValues = {
    theme: preferences.menuTheme ?? "default",
    colorScheme: overlayColorScheme(preferences),
    size: preferences.menuSize ?? "normal",
    radius: preferences.menuRadius ?? "",
    borderWidth: style.borderWidth ?? "",
    bold: style.bold ?? false,
    italic: style.italic ?? false,
    underline: style.underline ?? false,
    ...colorFormValues({
      primaryColor: preferences.primaryColor,
      secondaryColor: preferences.secondaryColor
    }),
    ...resolvedColorFormValues(preferences)
  };
  return {
    ...values,
    colorPreset: matchAppearanceColorPreset({
      theme: typeof values.theme === "string" ? values.theme : "default",
      radius: radiusSetting(values.radius),
      itemStyle: readItemStyleSettings(values),
      ...paletteMatchColors(values)
    })
  };
}

function paletteMatchColors(values: FormValues): {
  primaryColor: string;
  secondaryColor: string;
} {
  const color = (name: "primaryColor" | "secondaryColor"): string => {
    if (values[`${name}Enabled`] !== true) return "";
    const value = values[name];
    return typeof value === "string" ? value : "";
  };
  return {
    primaryColor: color("primaryColor"),
    secondaryColor: color("secondaryColor")
  };
}

function applyColorPresetValues(
  values: FormValues,
  preset: AppearanceColorPreset
): FormValues {
  const next = {
    ...values,
    theme: preset.theme,
    primaryColor: preset.primaryColor,
    primaryColorEnabled: true,
    secondaryColor: preset.secondaryColor,
    secondaryColorEnabled: true,
    bold: preset.itemStyle.bold === true,
    italic: preset.itemStyle.italic === true,
    underline: preset.itemStyle.underline === true,
    colorPreset: preset.id,
    colorScheme: preset.colorScheme ?? values.colorScheme
  };
  const radiusPx = appearancePresetRadiusPx(preset.radius);
  next.radius = radiusPx === undefined ? "" : Math.round(radiusPx);
  return next;
}

function resolvedColorFormValues(
  preferences: DemoPreferences
): FormValues {
  return resolveProbeColors(
    createColorProbe("jso-context-menu", {
      jsoTheme: preferences.menuTheme ?? "default",
      jsoColorScheme: overlayColorScheme(preferences)
    }),
    {
      primaryColor: preferences.primaryColor ?? "var(--demo-accent)",
      secondaryColor: preferences.secondaryColor ?? "var(--demo-text)"
    }
  );
}

function readItemStyleSettings(values: FormValues): MenuItemStyle {
  const itemStyle: MenuItemStyle = {};
  const borderWidth = readOptionalPixels(values.borderWidth, "Invalid menu border width setting");
  if (borderWidth !== undefined) itemStyle.borderWidth = borderWidth;
  for (const key of ["bold", "italic", "underline"] as const) {
    if (values[key] === true) itemStyle[key] = true;
  }
  return itemStyle;
}

function readPaletteColor(values: FormValues, key: string): string {
  const color = values[key];
  if (!isHexColor(color)) throw new TypeError(`Invalid ${key} palette color`);
  return color;
}

function resolveSettingsStyle(values: FormValues): MenuItemStyle {
  const primaryColor = values.primaryColorEnabled === true
    ? readPaletteColor(values, "primaryColor") : "";
  const secondaryColor = values.secondaryColorEnabled === true
    ? readPaletteColor(values, "secondaryColor") : "";
  const explicitStyle = readItemStyleSettings(values);
  const resolvedStyle = createPaletteItemStyle(
    explicitStyle,
    primaryColor,
    secondaryColor,
    (background, overlay) => {
      const color = parseHexColor(overlay ?? background);
      if (!color) throw new TypeError("Invalid palette background color");
      return color;
    },
    values.colorScheme === "dark" || (values.colorScheme === "auto" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
      ? "dark" : "light"
  );
  if (resolvedStyle.background && !resolvedStyle.color) {
    resolvedStyle.color = contrastColor(resolvedStyle.background);
  }
  if (resolvedStyle.hoverBackground && !resolvedStyle.hoverColor) {
    resolvedStyle.hoverColor = contrastColor(resolvedStyle.hoverBackground);
  }
  return resolvedStyle;
}

function settingsToOptions(values: FormValues): Partial<OverlayBuilderOptions> {
  const theme = values.theme;
  const size = values.size;
  const radius = readRadius(values.radius);
  if (!isOneOf(theme, ["none", "default", "glass", "octolo", "octolo-primary", "octolo-secondary"])) {
    throw new TypeError("Invalid menu theme setting");
  }
  if (!isMenuSize(size)) throw new TypeError("Invalid menu size setting");
  const resolvedStyle = resolveSettingsStyle(values);
  const colorScheme = values.colorScheme;
  return {
    theme,
    size,
    ...(isOneOf(colorScheme, ["auto", "light", "dark"]) ? { colorScheme } : {}),
    ...(radius === undefined ? {} : { radius: `${radius}px` }),
    ...(Object.keys(resolvedStyle).length
      ? { itemStyle: resolvedStyle }
      : {})
  };
}

function updatePreferenceSettings(
  preferences: DemoPreferences,
  values: FormValues
): void {
  const options = settingsToOptions(values);
  if (!isMenuSize(options.size)) {
    throw new TypeError("Invalid global menu size");
  }
  const theme = values.theme;
  if (!isOneOf(theme, ["none", "default", "glass", "octolo", "octolo-primary", "octolo-secondary"])) {
    throw new TypeError("Invalid global menu theme");
  }
  preferences.menuTheme = theme;
  preferences.menuSize = options.size;
  preferences.menuRadius = readRadius(values.radius);
  preferences.primaryColor = values.primaryColorEnabled === true
    ? readPaletteColor(values, "primaryColor") : undefined;
  preferences.secondaryColor = values.secondaryColorEnabled === true
    ? readPaletteColor(values, "secondaryColor") : undefined;
  const style = readItemStyleSettings(values);
  preferences.itemStyle = Object.keys(style).length > 0 ? style : undefined;
}

export function initializeDemoShell(): DemoShellHandle<Partial<OverlayBuilderOptions>> {
  const loaded = readPreferences();
  const preferences = loaded.preferences;
  if (loaded.migrated) savePreferences(preferences);
  return mountDemoShell({
    adapter: formAdapter,
    chrome: {
      bodyClass: "jso-demo",
      brandMark: "J",
      brandName: "js-overlay",
      brandLabel: "js-overlay presets",
      drawerIntro: "Shared defaults. Component settings take priority."
    },
    storagePrefix: "jso-demo",
    schemeEvent: "jso-demo:schemechange",
    defaultsEvent: "jso-demo:defaultschange",
    preferences,
    savePreferences: () => savePreferences(preferences),
    getSettingsFormValues: () => getSettingsFormValues(preferences),
    createSettingsConfig: (values) => createDemoSettingsFormConfig(values) as FormConfig,
    applyColorPreset: (values, selected) => {
      const preset = selected ? appearanceColorPreset(selected) : undefined;
      return preset
        ? applyColorPresetValues({ ...values, colorPreset: selected } as FormValues, preset)
        : clearedDemoColorPresetValues(values);
    },
    rematchColorPreset: (values) => {
      values.colorPreset = matchAppearanceColorPreset({
        theme: typeof values.theme === "string" ? values.theme : "default",
        radius: radiusSetting(values.radius),
        itemStyle: readItemStyleSettings(values as FormValues),
        ...paletteMatchColors(values as FormValues)
      });
    },
    clearPresetOnThemeChange: true,
    applySettingsChange: (values) => {
      updatePreferenceSettings(preferences, values as FormValues);
      savePreferences(preferences);
      document.dispatchEvent(new CustomEvent("jso-demo:defaultschange", {
        detail: {
          colorScheme: preferences.demoScheme ?? "auto",
          ...settingsToOptions(getSettingsFormValues(preferences)),
          formValues: getSettingsFormValues(preferences)
        }
      }));
      return getSettingsFormValues(preferences);
    },
    getBuilderOptions: () => settingsToOptions(getSettingsFormValues(preferences)),
    defaultsDetail: (formValues) => ({
      colorScheme: preferences.demoScheme ?? "auto",
      ...settingsToOptions(formValues as FormValues),
      formValues
    }),
    frameworks
  });
}
