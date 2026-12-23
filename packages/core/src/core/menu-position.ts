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
}

export function positionSubMenu(subMenu: HTMLElement): void {
  subMenu.style.left = "0px";
  subMenu.style.right = "auto";
  subMenu.style.top = "0px";
  correctSubPosition(subMenu);
}
