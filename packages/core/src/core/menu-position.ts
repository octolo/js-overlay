import type { TooltipPosition } from "../types.ts";
import { positionElement, rectAtPoint } from "./positioning.ts";

export function positionRoot(
  menu: HTMLElement,
  event: MouseEvent,
  anchor?: HTMLElement,
  offset = 0,
  positions?: readonly TooltipPosition[]
): void {
  if (anchor) {
    const fallback = positions ?? [
      "bottom-left",
      "bottom-right",
      "top-left",
      "top-right"
    ];
    positionElement(menu, anchor.getBoundingClientRect(), offset, fallback, {
      constrainHeight: true
    });
    return;
  }
  const fallback = positions ?? [
    "bottom-right",
    "top-right",
    "bottom-left",
    "top-left"
  ];
  if (
    event.clientX === 0 &&
    event.clientY === 0 &&
    event.target instanceof HTMLElement
  ) {
    const targetRect = event.target.getBoundingClientRect();
    positionElement(menu, rectAtPoint(targetRect.left, targetRect.bottom), 0, fallback);
  } else {
    positionElement(
      menu,
      rectAtPoint(event.clientX, Math.max(0, event.clientY - 5)),
      0,
      fallback
    );
  }
}

export function isRtlElement(element: HTMLElement): boolean {
  const view = element.ownerDocument?.defaultView;
  if (!view || typeof view.getComputedStyle !== "function") return false;
  try {
    return view.getComputedStyle(element).direction === "rtl";
  } catch {
    return false;
  }
}

function isFixedContainingStyle(style: CSSStyleDeclaration): boolean {
  const filter = style.filter;
  const backdrop = style.backdropFilter ||
    (style as CSSStyleDeclaration & { webkitBackdropFilter?: string })
      .webkitBackdropFilter;
  const contain = style.contain ?? "";
  const willChange = style.willChange ?? "";
  if (style.transform && style.transform !== "none") return true;
  if (style.perspective && style.perspective !== "none") return true;
  if (filter && filter !== "none") return true;
  if (backdrop && backdrop !== "none") return true;
  if (contain.includes("paint") || contain.includes("layout")) return true;
  return willChange.includes("transform") ||
    willChange.includes("filter") ||
    willChange.includes("backdrop-filter");
}

/** Ancestor that becomes the containing block for position:fixed descendants. */
export function fixedContainingBlock(element: HTMLElement): HTMLElement | null {
  const view = element.ownerDocument?.defaultView;
  if (!view || typeof view.getComputedStyle !== "function") return null;
  let node = element.parentElement;
  while (node && node !== element.ownerDocument.documentElement) {
    let style: CSSStyleDeclaration;
    try {
      style = view.getComputedStyle(node);
    } catch {
      return null;
    }
    if (isFixedContainingStyle(style)) return node;
    node = node.parentElement;
  }
  return null;
}

/**
 * positionElement writes viewport coordinates for position:fixed. When an
 * ancestor filter/backdrop-filter creates a containing block, convert to local.
 */
export function adjustFixedToContainingBlock(element: HTMLElement): void {
  const block = fixedContainingBlock(element);
  if (!block) return;
  const origin = block.getBoundingClientRect();
  const left = Number.parseFloat(element.style.left);
  const top = Number.parseFloat(element.style.top);
  if (Number.isFinite(left)) element.style.left = `${left - origin.left}px`;
  if (Number.isFinite(top)) element.style.top = `${top - origin.top}px`;
}

export function correctSubPosition(subMenu: HTMLElement): void {
  const parent = subMenu.parentElement;
  if (!parent) return;
  const rtl = isRtlElement(subMenu);
  const positions = rtl
    ? ["left-top", "right-top"] as const
    : ["right-top", "left-top"] as const;
  positionElement(subMenu, parent.getBoundingClientRect(), 0, positions, {
    constrainHeight: true
  });
  subMenu.style.right = "auto";
  adjustFixedToContainingBlock(subMenu);
}

export function positionSubMenu(subMenu: HTMLElement): void {
  subMenu.style.left = "0px";
  subMenu.style.right = "auto";
  subMenu.style.top = "0px";
  correctSubPosition(subMenu);
}
