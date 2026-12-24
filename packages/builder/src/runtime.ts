import { renderForm } from "@octolo/js-dynamic-form";
import { sanitizeHref } from "@octolo/js-overlay";
import type {
  ColorScheme,
  ElementAppearance,
  MenuItem,
  MenuSize,
  PublicMenuItem
} from "@octolo/js-overlay";
import { appearanceFlagsConfig } from "./markup.ts";
import { formSelect } from "./query.ts";
import type {
  EditableItem,
  OverlayBuilderOptions
} from "./types.ts";

export type EditableLeaf = Exclude<
  EditableItem, { type: "heading" | "separator" | "block" }
>;

export function normalizeScheme(value: unknown): ColorScheme {
  return value === "light" || value === "dark" ? value : "auto";
}

export function normalizeSize(value: unknown): MenuSize {
  return value === "small" || value === "large" ? value : "normal";
}

export function normalizeTheme(value: unknown): string {
  return typeof value === "string" && value.length > 0 ? value : "default";
}

export function safeHref(value: unknown): string {
  return sanitizeHref(String(value ?? "")) ?? "";
}

export function childList(item: EditableItem, content = false): EditableItem[] | null {
  if (item.type === "block") {
    if (!item.items) item.items = [];
    return item.items;
  }
  if (item.type === undefined) {
    if (content) {
      if (!item.items) item.items = [];
      return item.items;
    }
    if (!item.subMenu) item.subMenu = [];
    return item.subMenu;
  }
  return null;
}

export function runtimeItems(
  items: EditableItem[],
  onAction: (label: string, checked?: boolean) => void
): MenuItem[] {
  return items.map((item) => {
    if (item.type === "heading") return { type: "heading", label: item.label };
    if (item.type === "separator") return { type: "separator" };
    if (item.type === "block") {
      return {
        type: "block",
        ...(item.lines !== undefined ? { lines: item.lines } : {}),
        ...(item.items.length > 0 ? { items: runtimeItems(item.items, onAction) } : {})
      };
    }
    return runtimeLeaf(item, items, onAction);
  });
}

export function runtimeLeafFields(
  item: EditableLeaf,
  onAction: (label: string, checked?: boolean) => void
) {
  return {
    label: item.label,
    ...(item.icon ? { icon: item.icon } : {}),
    ...(item.disabled ? { disabled: true } : {}),
    ...(item.shortcut ? { shortcut: item.shortcut } : {}),
    ...(item.detail ? { detail: item.detail } : {}),
    ...(item.danger ? { danger: true } : {}),
    ...(item.badge ? { badge: { ...item.badge } } : {}),
    ...(item.icons ? {
      icons: item.icons.map((icon) => icon.name === undefined ? icon : ({
        ...icon,
        action: () => onAction(`${item.label} → ${icon.label}`)
      }))
    } : {}),
    ...(item.inlineActions ? {
      inlineActions: item.inlineActions.map((inlineAction) => ({
        ...inlineAction,
        action: () => onAction(`${item.label} → ${inlineAction.label}`)
      }))
    } : {})
  };
}

export function runtimeLeaf(
  item: EditableLeaf,
  items: EditableItem[],
  onAction: (label: string, checked?: boolean) => void
): MenuItem {
  const base = runtimeLeafFields(item, onAction);
  if (item.type === "checkbox") {
    return {
      ...base,
      type: "checkbox",
      checked: item.checked,
      action: (_data?: unknown, _file?: File, checked?: boolean) => {
        item.checked = checked ?? false;
        onAction(item.label, item.checked);
      }
    };
  }
  if (item.type === "radio") {
    return {
      ...base,
      type: "radio",
      checked: item.checked,
      radioGroup: item.radioGroup,
      action: (_data?: unknown, _file?: File, checked?: boolean) => {
        for (const sibling of items) {
          if (
            sibling.type === "radio" &&
            sibling.radioGroup === item.radioGroup
          ) {
            sibling.checked = sibling === item && checked === true;
          }
        }
        onAction(item.label, item.checked);
      }
    };
  }
  if (item.type === undefined && item.subMenu && item.subMenu.length > 0) {
    return {
      ...base,
      subMenu: runtimeItems(item.subMenu, onAction)
    };
  }
  return {
    ...base,
    ...(item.input ? { input: true } : {}),
    ...(item.href ? { href: item.href } : {}),
    ...(item.target ? { target: item.target } : {}),
    action: (_data?: unknown, file?: File) => {
      onAction(file ? `${item.label} → ${file.name}` : item.label);
    }
  };
}

export function validateContentItems(
  items: PublicMenuItem[],
  mode: OverlayBuilderOptions["contentMode"]
): void {
  if (!mode) return;
  if (mode === "row" && items.length !== 1) {
    throw new TypeError("Row content requires exactly one row");
  }
  for (const item of items) {
    validateContentItem(item, mode);
  }
}

export function validateContentItem(
  item: PublicMenuItem,
  mode: "row" | "block"
): void {
  if (item.type === "block" && mode === "block") {
    validateContentItems(item.items ?? [], "block");
    return;
  }
  if (item.type === undefined) {
    if (item.subMenu || item.href || item.input || item.disabled || item.danger) {
      throw new TypeError("Content rows cannot contain menu-only behavior");
    }
    validateContentItems(item.items ?? [], "block");
    return;
  }
  if (mode === "block" && ["heading", "separator"].includes(item.type)) return;
  throw new TypeError("Unsupported content item");
}

export function configureContentMode(
  root: HTMLElement,
  form: HTMLFormElement,
  mode: OverlayBuilderOptions["contentMode"]
): void {
  if (!mode) return;
  root.dataset.contentMode = mode;
  for (const option of formSelect(form, "itemType").options) {
    const allowed = ["action", "heading", "separator", "block"].includes(option.value);
    option.hidden = !allowed;
    option.disabled = !allowed;
  }
}

export function cloneRootAppearance(
  appearance: ElementAppearance | undefined
): ElementAppearance {
  return {
    ...appearance,
    ...(appearance?.style ? { style: { ...appearance.style } } : {})
  };
}

export function mountAppearanceFlagsForm(form: HTMLFormElement): HTMLFormElement | null {
  const host = form.querySelector<HTMLElement>("[data-appearance-flags]");
  if (!host) return null;
  const scratch = document.createElement("div");
  const flagsForm = renderForm(scratch, appearanceFlagsConfig());
  host.replaceChildren(flagsForm);
  return flagsForm;
}
