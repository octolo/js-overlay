import { validateRadius } from "../../core/appearance.ts";
import { destroyContent } from "../../core/layout.ts";
import { resolveOverlayMount } from "../../core/overlay.ts";
import { registerOverlay } from "../../core/overlay-manager.ts";
import {
  normalizePositions,
  positionElement
} from "../../core/positioning.ts";
import {
  appendTooltipContent,
  createTooltipContent,
  createTooltipElement
} from "./tooltip-element.ts";
import type {
  Tooltip,
  ContentRow,
  TooltipOptions,
  TooltipPosition
} from "../../types.ts";

let nextId = 0;

function addIdToken(element: HTMLElement, attribute: string, id: string): void {
  const tokens = (element.getAttribute(attribute) ?? "").split(/\s+/).filter(Boolean);
  if (!tokens.includes(id)) element.setAttribute(attribute, [...tokens, id].join(" "));
}

function removeIdToken(element: HTMLElement, attribute: string, id: string): void {
  const remaining = (element.getAttribute(attribute) ?? "")
    .split(/\s+/)
    .filter((token) => token && token !== id);
  if (remaining.length) element.setAttribute(attribute, remaining.join(" "));
  else element.removeAttribute(attribute);
}

export function normalizeTooltipPositions(
  value: TooltipOptions["position"]
): TooltipPosition[] {
  return normalizePositions(value);
}

export function createTooltip(
  target: HTMLElement,
  text: string | ContentRow,
  options: TooltipOptions = {}
): Tooltip {
  const delay = options.delay ?? 500;
  const offset = options.offset ?? 8;
  const positions = normalizeTooltipPositions(options.position);
  if (!Number.isFinite(delay) || delay < 0) throw new TypeError("Tooltip delay must be a non-negative finite number");
  if (!Number.isFinite(offset) || offset < 0) throw new TypeError("Tooltip offset must be a non-negative finite number");
  validateRadius(options.radius);
  const doc = target.ownerDocument;
  const ownerWindow = doc.defaultView;
  if (!ownerWindow) throw new TypeError("Tooltip requires a document with a window");
  const view = ownerWindow;
  const element = createTooltipElement(doc, options);
  do {
    nextId += 1;
    element.id = `jso-tooltip-${nextId}`;
  } while (doc.getElementById(element.id));
  const content = createTooltipContent(doc, text);
  const interactive = content.querySelector(
    "button, a[href], input, select, textarea, [tabindex]"
  ) !== null;
  element.setAttribute("role", interactive ? "dialog" : "tooltip");
  element.dataset.jsoInteractive = String(interactive);
  if (interactive && typeof text !== "string") {
    element.style.pointerEvents = "auto";
    element.setAttribute("aria-label", text.label);
  }
  appendTooltipContent(element, content);
  resolveOverlayMount(target, options.mount).appendChild(element);
  const ariaAttribute = interactive ? "aria-controls" : "aria-describedby";
  addIdToken(target, ariaAttribute, element.id);

  let hovered = false;
  let focused = target.contains(doc.activeElement);
  let touchOpen = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let leaveTimer: ReturnType<typeof setTimeout> | undefined;
  let destroyed = false;
  let unregisterOverlay: (() => void) | undefined;

  function hide(): void {
    if (timer !== undefined) view.clearTimeout(timer);
    if (leaveTimer !== undefined) view.clearTimeout(leaveTimer);
    leaveTimer = undefined;
    timer = undefined;
    touchOpen = false;
    unregisterOverlay?.();
    unregisterOverlay = undefined;
    element.hidden = true;
    element.classList.remove("jso-is-active");
  }

  function position(): void {
    if (element.hidden) return;
    positionElement(
      element,
      target.getBoundingClientRect(),
      offset,
      positions,
      { widthProperty: "--jso-tooltip-available-width", arrow: true }
    );
  }

  function schedule(): void {
    if (timer !== undefined || !element.hidden) return;
    timer = view.setTimeout(() => {
      timer = undefined;
      if (destroyed || !target.isConnected || (!hovered && !focused && !touchOpen)) return;
      resolveOverlayMount(target, options.mount).appendChild(element);
      element.hidden = false;
      element.classList.add("jso-is-active");
      position();
      unregisterOverlay?.();
      unregisterOverlay = registerOverlay(
        doc,
        hide,
        interactive || touchOpen
          ? { outside: [target, element], dismissOutside: hide }
          : undefined
      );
    }, delay);
  }

  function onEnter(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    if (leaveTimer !== undefined) view.clearTimeout(leaveTimer);
    leaveTimer = undefined;
    hovered = true;
    schedule();
  }

  function onLeave(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    hovered = false;
    if (focused || touchOpen) return;
    if (interactive) leaveTimer = view.setTimeout(hide, 150);
    else hide();
  }

  function onTouchStart(event: PointerEvent): void {
    if (event.pointerType !== "touch") return;
    touchOpen = true;
    hovered = true;
    schedule();
  }

  function onFocus(): void {
    if (leaveTimer !== undefined) view.clearTimeout(leaveTimer);
    leaveTimer = undefined;
    focused = true;
    schedule();
  }

  function onBlur(event: FocusEvent): void {
    const related = event.relatedTarget;
    if (related instanceof Node &&
      (target.contains(related) || element.contains(related))) return;
    focused = false;
    if (!hovered) hide();
  }

  target.addEventListener("pointerenter", onEnter);
  target.addEventListener("pointerleave", onLeave);
  target.addEventListener("pointerdown", onTouchStart);
  target.addEventListener("focusin", onFocus);
  target.addEventListener("focusout", onBlur);
  if (interactive) {
    element.addEventListener("pointerenter", onEnter);
    element.addEventListener("pointerleave", onLeave);
    element.addEventListener("focusin", onFocus);
    element.addEventListener("focusout", onBlur);
    element.addEventListener("jso:row-action", onAction);
  }
  view.addEventListener("resize", position);
  view.addEventListener("scroll", position, true);
  if (focused) schedule();

  function onAction(event: Event): void {
    const detail = (event as CustomEvent<{
      name: string;
      action: { closeOnActivate?: boolean };
    }>).detail;
    const EventClass = doc.defaultView?.CustomEvent ?? CustomEvent;
    target.dispatchEvent(new EventClass("jso:tooltip-action", {
      bubbles: true,
      detail: { name: detail.name, target }
    }));
    if (detail.action.closeOnActivate) hide();
  }

  return {
    element,
    setTheme(theme) {
      element.dataset.jsoTheme = theme;
      position();
    },
    setSize(size) {
      element.classList.remove("small", "large");
      if (size === "small" || size === "large") element.classList.add(size);
      position();
    },
    setColorScheme(scheme) {
      element.dataset.jsoColorScheme = scheme;
      position();
    },
    setRadius(radius) {
      validateRadius(radius);
      if (radius === undefined) element.style.removeProperty("border-radius");
      else element.style.setProperty("border-radius", radius);
      position();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      hide();
      target.removeEventListener("pointerenter", onEnter);
      target.removeEventListener("pointerleave", onLeave);
      target.removeEventListener("pointerdown", onTouchStart);
      target.removeEventListener("focusin", onFocus);
      target.removeEventListener("focusout", onBlur);
      view.removeEventListener("resize", position);
      view.removeEventListener("scroll", position, true);
      removeIdToken(target, ariaAttribute, element.id);
      element.remove();
      destroyContent(content);
    }
  };
}
