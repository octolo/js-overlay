import { escapeHtml, iconPreview, resolveIcon } from "@octolo/js-ui";
import type {
  ContextMenuClassNames,
  MenuAction,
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

export { iconPreview, resolveIcon };

export function escapeText(value: string): string {
  return escapeHtml(value);
}
