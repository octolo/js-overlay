import { normalizePositions } from "./positioning.ts";
import type { TooltipPosition } from "../types.ts";

export type OverlayMode = "shared" | "instance";

export function resolveOverlayMode(
  target: HTMLElement,
  attribute: string
): OverlayMode {
  const mode = target.getAttribute(attribute);
  if (mode === null || mode === "shared") return "shared";
  if (mode === "instance") return "instance";
  throw new TypeError(`Invalid ${attribute} value`);
}

export function resolveOverlayMount(
  anchor: HTMLElement,
  explicit?: HTMLElement
): HTMLElement {
  if (explicit) return explicit;
  if (typeof anchor.closest === "function") {
    const layer = anchor.closest(".jso-dialog-layer");
    if (layer instanceof HTMLElement) return layer;
  }
  const body = anchor.ownerDocument?.body
    ?? (typeof document !== "undefined" ? document.body : null);
  if (!body) throw new TypeError("Overlay requires a document body");
  return body;
}

export function resolveOverlayPositions(
  target: HTMLElement,
  attribute: string,
  fallback: readonly TooltipPosition[]
): TooltipPosition[] {
  const value = target.getAttribute(attribute);
  if (value === null) return [...fallback];
  const positions = value.split(/[,\s]+/).filter(Boolean) as TooltipPosition[];
  return positions.length === 1
    ? normalizePositions(positions[0])
    : normalizePositions(positions);
}
