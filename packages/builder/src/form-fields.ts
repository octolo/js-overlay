import { parseHexColor } from "./palette.ts";
import type { RGB } from "./palette.ts";
import type { SerializableContent } from "@octolo/js-overlay";

export function externalContentFields(data: FormData): { content?: SerializableContent } {
  const format = data.get("contentFormat");
  const text = String(data.get("externalContent") ?? "");
  if (format === "text") return { content: text };
  if (format === "html") return { content: { html: text } };
  return {};
}

export const styleColorNames = [
  "background", "borderColor", "color", "hoverBackground", "hoverColor"
] as const;

export function isStyleColor(name: string): name is typeof styleColorNames[number] {
  return styleColorNames.some((key) => key === name);
}

export function validateColorInput(input: HTMLInputElement, hexOnly = false): boolean {
  const value = input.value.trim();
  const valid = !value || (hexOnly
    ? parseHexColor(value) !== undefined
    : CSS.supports("color", value));
  const message = hexOnly
    ? "Enter a hex color such as #2979ff." : "Enter a valid CSS color.";
  input.setCustomValidity(valid ? "" : message);
  if (!valid) input.reportValidity();
  return valid;
}

export function pixelColor(pixel: Uint8ClampedArray): RGB {
  const [red, green, blue] = pixel;
  if (red === undefined || green === undefined || blue === undefined) {
    throw new Error("Unable to read palette background");
  }
  return [red, green, blue];
}

export function validateRequiredInputs(inputs: HTMLInputElement[]): boolean {
  for (const input of inputs) {
    const valid = Boolean(input.value.trim());
    input.setCustomValidity(valid ? "" : "This field is required.");
    if (valid) continue;
    input.reportValidity();
    return false;
  }
  return true;
}
