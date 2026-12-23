export {
  formInput,
  formSelect,
  formText,
  query,
  queryInput,
  querySelect
} from "@octolo/js-builder";

export function formLabel(form: HTMLFormElement): HTMLInputElement | HTMLTextAreaElement {
  const input = form.elements.namedItem("label");
  if (!(input instanceof HTMLInputElement ||
    input instanceof HTMLTextAreaElement)) {
    throw new TypeError("Missing label input");
  }
  return input;
}

export function requireSelect(element: HTMLElement, message: string): HTMLSelectElement {
  if (!(element instanceof HTMLSelectElement)) throw new TypeError(message);
  return element;
}

export function requireInput(element: HTMLElement, message: string): HTMLInputElement {
  if (!(element instanceof HTMLInputElement)) throw new TypeError(message);
  return element;
}
