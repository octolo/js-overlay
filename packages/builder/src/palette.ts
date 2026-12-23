import {
  contrastingColor,
  createSurfacePalette,
  mixColor,
  readHexColor
} from "@octolo/js-builder";
import type { RGB } from "@octolo/js-builder";
import type { MenuItemStyle } from "@octolo/js-overlay";

export type { RGB };
export {
  contrastRatio,
  contrastingColor,
  mixColor,
  toHex
} from "@octolo/js-builder";

export function parseHexColor(value: string): RGB | undefined {
  return readHexColor(value);
}

export function createPaletteItemStyle(
  style: MenuItemStyle,
  primaryValue: string,
  secondaryValue: string,
  resolveBackground: (background: string, overlay?: string) => RGB,
  colorScheme: "light" | "dark" = "light"
): MenuItemStyle {
  const values = createSurfacePalette(
    { ...style },
    primaryValue,
    secondaryValue,
    resolveBackground,
    colorScheme
  ) as MenuItemStyle;
  const backgroundValue = values.background;
  if (!backgroundValue) return values;
  const background = resolveBackground(backgroundValue);
  const primary = primaryValue ? parseHexColor(primaryValue) : undefined;
  const secondary = secondaryValue ? parseHexColor(secondaryValue) : undefined;
  const base = primary ?? secondary;
  if (!base) return values;
  const text = secondary ?? base;
  const surface = secondary ? mixColor(base, secondary, 0.7) : base;
  values.badgeBackground ??= contrastingColor(surface, background, 3);
  values.badgeColor ??= contrastingColor(text, background);
  return values;
}
