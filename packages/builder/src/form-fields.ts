import { validateColorInput } from "@octolo/js-builder";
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

export { validateColorInput };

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
