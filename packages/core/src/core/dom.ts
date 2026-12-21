import type {
  ContextMenuClassNames,
  MenuAction,
  MenuIcon,
  MenuItem
} from "../types.ts";

export const DEFAULT_CLASS_NAMES: ContextMenuClassNames = {
  root: "jso-context-menu",
  sub: "jso-sub-menu",
  hasSub: "jso-has-sub-menu",
  active: "jso-is-active",
  item: "jso-item",
  disabled: "jso-is-disabled",
  icon: "jso-icon",
  label: "jso-label",
  heading: "jso-heading",
  custom: "jso-custom",
  subIndicator: "jso-sub-indicator",
  separator: "jso-separator"
};

export function mergeClassNames(
  overrides?: Partial<ContextMenuClassNames>
): ContextMenuClassNames {
  if (!overrides) return { ...DEFAULT_CLASS_NAMES };
  return { ...DEFAULT_CLASS_NAMES, ...overrides };
}

export function resolveAction(item: MenuItem): MenuAction | undefined {
  if (
    item.type === "separator" ||
    item.type === "heading" ||
    item.type === "custom" ||
    item.type === "block"
  ) return undefined;
  return item.action ?? item.function;
}

/** Normalize `icon` string | { class, text } for rendering. */
export function resolveIcon(
  icon: string | MenuIcon | undefined,
  globalClass?: string
): { className: string; text: string } | null {
  if (icon == null || icon === "") return null;
  if (typeof icon === "string") {
    return { className: globalClass ?? "", text: icon };
  }
  const text = icon.text ?? "";
  const className = [globalClass, icon.class].filter(Boolean).join(" ");
  if (!text && !icon.class) return null;
  return { className, text };
}

export function iconPreview(icon: string | MenuIcon | undefined): string {
  if (icon == null || icon === "") return "";
  if (typeof icon === "string") return icon;
  return icon.text ?? "";
}

export function escapeText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
