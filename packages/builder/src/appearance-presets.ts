import {
  appearanceColorPresets as sharedAppearanceColorPresets,
  appearancePresetRadiusPx,
  appearancePresetRadiusRem
} from "@octolo/js-builder";
import type { MenuItemStyle, MenuTheme, OverlayColorScheme } from "@octolo/js-overlay";

export { appearancePresetRadiusPx, appearancePresetRadiusRem };

/** Appearance bundle: theme + optional radius and itemStyle. */
export interface AppearanceColorPreset {
  id: string;
  title: string;
  description: string;
  theme: MenuTheme;
  colorScheme?: OverlayColorScheme;
  radius?: string;
  /** Menu surface. Shown in the Primary color control. */
  primaryColor: string;
  /** Menu text. Shown in the Secondary color control. */
  secondaryColor: string;
  itemStyle: MenuItemStyle;
}

const itemStyles: Record<string, MenuItemStyle> = {
  frosted: {
    background: "#ffffff",
    borderColor: "#ffffff",
    color: "#1c1917",
    hoverBackground: "#1c1917",
    hoverColor: "#1c1917"
  },
  midnight: {
    background: "#201d1a",
    borderColor: "#ffffff",
    color: "#f6f3ee",
    hoverBackground: "#ffffff",
    hoverColor: "#f6f3ee"
  },
  ocean: {
    background: "#dbeafe",
    borderColor: "#93c5fd",
    color: "#0c4a6e",
    hoverBackground: "#0284c7",
    hoverColor: "#0c4a6e"
  },
  rose: {
    background: "#ffe4e6",
    borderColor: "#fecdd3",
    color: "#9f1239",
    hoverBackground: "#e11d48",
    hoverColor: "#9f1239"
  },
  ink: {
    bold: true,
    background: "#0f172a",
    color: "#f8fafc",
    borderColor: "#1e293b",
    hoverBackground: "#334155",
    hoverColor: "#f8fafc"
  },
  citrus: {
    bold: true,
    background: "#fff0dd",
    color: "#8a3600",
    hoverBackground: "#ffe3c2",
    hoverColor: "#8a3600",
    borderColor: "#f0c49a"
  },
  octolo: {
    background: "#69dfa4",
    color: "#273583",
    borderColor: "#3d8f78",
    hoverBackground: "#273583",
    hoverColor: "#ffffff"
  },
  "octolo-primary": {
    background: "#f3fcf8",
    color: "#145233",
    borderColor: "#b7e6cf",
    hoverBackground: "#69dfa4",
    hoverColor: "#143528"
  },
  "octolo-secondary": {
    background: "#f5f6fb",
    color: "#273583",
    borderColor: "#c4cae3",
    hoverBackground: "#273583",
    hoverColor: "#ffffff"
  }
};

/**
 * Reusable color looks built on theme, radius, scheme and primary/secondary.
 * Pair frosted presets with `theme: "glass"` so the theme's blur and alphas apply.
 */
export const appearanceColorPresets: AppearanceColorPreset[] = sharedAppearanceColorPresets.map((preset) => {
  const itemStyle = itemStyles[preset.id];
  if (!itemStyle) throw new TypeError(`Missing overlay item style for preset ${preset.id}`);
  const mapped: AppearanceColorPreset = {
    id: preset.id,
    title: preset.title,
    description: preset.description,
    theme: preset.theme,
    primaryColor: preset.primaryColor,
    secondaryColor: preset.secondaryColor,
    itemStyle
  };
  if (preset.colorScheme) mapped.colorScheme = preset.colorScheme;
  if (preset.radius) mapped.radius = preset.radius;
  return mapped;
});

export function appearanceColorPreset(
  id: string
): AppearanceColorPreset | undefined {
  return appearanceColorPresets.find((preset) => preset.id === id);
}

const styleMatchKeys = [
  "background", "borderColor", "color", "hoverBackground", "hoverColor",
  "bold", "italic", "underline"
] as const;

function sameColor(actual: string | undefined, expected: string): boolean {
  return actual?.toLowerCase() === expected.toLowerCase();
}

function presetRadiusMatches(
  radiusPx: number | undefined,
  presetRadius: string | undefined
): boolean {
  const presetRadiusPx = appearancePresetRadiusPx(presetRadius);
  if (presetRadiusPx === undefined) return radiusPx === undefined;
  return radiusPx !== undefined && Math.abs(radiusPx - presetRadiusPx) < 0.001;
}

function presetPaletteMatches(
  options: {
    primaryColor?: string | undefined;
    secondaryColor?: string | undefined;
  },
  preset: AppearanceColorPreset
): boolean {
  return sameColor(options.primaryColor, preset.primaryColor) &&
    sameColor(options.secondaryColor, preset.secondaryColor);
}

function presetStyleMatches(
  style: MenuItemStyle,
  preset: AppearanceColorPreset,
  keys: readonly (typeof styleMatchKeys)[number][]
): boolean {
  return keys.every((key) => {
    const expected = preset.itemStyle[key];
    const actual = style[key];
    if (expected === undefined) return actual === undefined || actual === false;
    return actual === expected;
  });
}

/** Return the preset id that matches the current theme, radius and colors. */
export function matchAppearanceColorPreset(options: {
  theme?: string | undefined;
  radius?: string | number | undefined;
  itemStyle?: MenuItemStyle | undefined;
  primaryColor?: string | undefined;
  secondaryColor?: string | undefined;
}): string {
  const radiusPx = appearancePresetRadiusPx(options.radius);
  const style = options.itemStyle ?? {};
  const matchPalette = options.primaryColor !== undefined ||
    options.secondaryColor !== undefined;
  const keys = matchPalette
    ? (["bold", "italic", "underline"] as const)
    : styleMatchKeys;
  const theme = options.theme === "octolo-primary" || options.theme === "octolo-secondary"
    ? "octolo"
    : options.theme ?? "default";
  for (const preset of appearanceColorPresets) {
    if (preset.theme !== theme) continue;
    if (!presetRadiusMatches(radiusPx, preset.radius)) continue;
    if (matchPalette && !presetPaletteMatches(options, preset)) continue;
    if (presetStyleMatches(style, preset, keys)) return preset.id;
  }
  return "";
}
