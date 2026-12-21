import { validateRadius } from "../../core/appearance.ts";
import { destroyContent } from "../../core/layout.ts";
import { registerOverlay } from "../../core/overlay-manager.ts";
import {
  normalizePositions,
  positionElement
} from "../../core/positioning.ts";
import {
  appendTooltipContent,
  createTooltipContent,
  createTooltipElement
} from "../tooltip/tooltip-element.ts";
import type {
  ContentRow,
  OverlayColorScheme,
  OverlaySize,
  OverlayTheme,
  Spotlight,
  SpotlightBackdrop,
  SpotlightOptions,
  TooltipPosition
} from "../../types.ts";

const maxDuration = 2_147_483_647;
const defaultDuration = 4000;
const defaultHighlightPadding = 8;
const defaultOffset = 8;
const defaultPositions: TooltipPosition[] = ["bottom", "top"];
const activeSpotlights = new WeakMap<Document, () => void>();

let nextId = 0;

interface Hole {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface InertSnapshot {
  element: HTMLElement;
  inert: boolean;
}

interface SpotlightView {
  layer: HTMLElement;
  shades: {
    top: HTMLElement;
    right: HTMLElement;
    bottom: HTMLElement;
    left: HTMLElement;
  };
  ring: HTMLElement;
  bubble: HTMLElement | undefined;
  bubbleContent: HTMLElement | undefined;
}

function isContentRow(value: unknown): value is ContentRow {
  return typeof value === "object" && value !== null &&
    "label" in value && typeof (value as ContentRow).label === "string";
}

function resolveSpotlightArgs(
  messageOrOptions: string | ContentRow | SpotlightOptions | undefined,
  maybeOptions: SpotlightOptions | undefined
): { message: string | ContentRow | undefined; options: SpotlightOptions } {
  if (typeof messageOrOptions === "string" || isContentRow(messageOrOptions)) {
    return {
      message: messageOrOptions,
      options: maybeOptions ?? {}
    };
  }
  const options = messageOrOptions ?? maybeOptions ?? {};
  return { message: options.message, options };
}

function validateNonNegative(value: number, message: string): void {
  if (!Number.isFinite(value) || value < 0) throw new TypeError(message);
}

function validateMessage(message: string | ContentRow | undefined): void {
  if (message === undefined) return;
  const label = typeof message === "string" ? message : message.label;
  const composed = typeof message === "object" &&
    (message.content !== undefined || Boolean(message.items?.length));
  if (typeof label !== "string" || (!label.trim() && !composed)) {
    throw new TypeError("Spotlight message must be a non-empty string");
  }
}

function validateSpotlight(options: SpotlightOptions, message: string | ContentRow | undefined) {
  const duration = options.duration ?? defaultDuration;
  const highlightPadding = options.highlightPadding ?? defaultHighlightPadding;
  const offset = options.offset ?? defaultOffset;
  const backdrop = options.backdrop ?? "darken";
  if (!Number.isFinite(duration) || duration < 0 || duration > maxDuration) {
    throw new TypeError("Spotlight duration must be between 0 and 2147483647");
  }
  validateNonNegative(
    highlightPadding,
    "Spotlight highlight padding must be a non-negative finite number"
  );
  validateNonNegative(offset, "Spotlight offset must be a non-negative finite number");
  if (backdrop !== "darken" && backdrop !== "gray") {
    throw new TypeError("Spotlight backdrop must be darken or gray");
  }
  validateMessage(message);
  validateRadius(options.radius);
  return {
    duration,
    highlightPadding,
    offset,
    backdrop,
    positions: normalizePositions(options.position, defaultPositions)
  };
}

function createShade(doc: Document, backdrop: SpotlightBackdrop): HTMLElement {
  const shade = doc.createElement("div");
  shade.className = "jso-spotlight-shade";
  shade.dataset.jsoBackdrop = backdrop;
  return shade;
}

function placeBox(
  element: HTMLElement,
  left: number,
  top: number,
  width: number,
  height: number
): void {
  element.style.left = `${left}px`;
  element.style.top = `${top}px`;
  element.style.width = `${Math.max(0, width)}px`;
  element.style.height = `${Math.max(0, height)}px`;
}

function holeFromTarget(
  target: HTMLElement,
  padding: number,
  view: Window
): Hole {
  const rect = target.getBoundingClientRect();
  const left = Math.max(0, rect.left - padding);
  const top = Math.max(0, rect.top - padding);
  const right = Math.min(view.innerWidth, rect.right + padding);
  const bottom = Math.min(view.innerHeight, rect.bottom + padding);
  return {
    left,
    top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top)
  };
}

function applyLayerAppearance(
  layer: HTMLElement,
  options: SpotlightOptions
): void {
  layer.dataset.jsoTheme = options.theme ?? "default";
  layer.dataset.jsoColorScheme = options.colorScheme ?? "auto";
}

function createView(
  doc: Document,
  options: SpotlightOptions,
  backdrop: SpotlightBackdrop,
  message: string | ContentRow | undefined
): SpotlightView {
  const layer = doc.createElement("div");
  layer.className = "jso-spotlight-layer";
  layer.hidden = true;
  applyLayerAppearance(layer, options);

  const shades = {
    top: createShade(doc, backdrop),
    right: createShade(doc, backdrop),
    bottom: createShade(doc, backdrop),
    left: createShade(doc, backdrop)
  };
  const ring = doc.createElement("div");
  ring.className = "jso-spotlight-ring";
  ring.setAttribute("aria-hidden", "true");
  layer.append(shades.top, shades.right, shades.bottom, shades.left, ring);

  let bubble: HTMLElement | undefined;
  let bubbleContent: HTMLElement | undefined;
  if (message !== undefined) {
    bubble = createTooltipElement(doc, {
      ...options,
      size: options.size ?? "small"
    });
    do {
      nextId += 1;
      bubble.id = `jso-spotlight-${nextId}`;
    } while (doc.getElementById(bubble.id));
    bubble.classList.add("jso-spotlight-bubble");
    bubble.setAttribute("role", "status");
    bubble.setAttribute("aria-live", "polite");
    bubble.setAttribute("aria-atomic", "true");
    bubble.dataset.jsoInteractive = "false";
    bubbleContent = createTooltipContent(doc, message);
    appendTooltipContent(bubble, bubbleContent);
    layer.append(bubble);
  }

  return { layer, shades, ring, bubble, bubbleContent };
}

function layoutHole(view: SpotlightView, hole: Hole, viewport: Window): void {
  const right = hole.left + hole.width;
  const bottom = hole.top + hole.height;
  placeBox(view.shades.top, 0, 0, viewport.innerWidth, hole.top);
  placeBox(
    view.shades.left, 0, hole.top, hole.left, hole.height
  );
  placeBox(
    view.shades.right,
    right,
    hole.top,
    viewport.innerWidth - right,
    hole.height
  );
  placeBox(
    view.shades.bottom,
    0,
    bottom,
    viewport.innerWidth,
    viewport.innerHeight - bottom
  );
  placeBox(view.ring, hole.left, hole.top, hole.width, hole.height);
}

function canFocus(target: HTMLElement): boolean {
  if (target.tabIndex >= 0) return true;
  return target.matches(
    "a[href], button, input, select, textarea, summary, [contenteditable='true']"
  );
}

function focusSpotlight(
  target: HTMLElement,
  bubble: HTMLElement | undefined,
  layer: HTMLElement,
  active: Element | null
): void {
  if (target.contains(active)) return;
  if (canFocus(target)) {
    target.focus({ preventScroll: true });
    return;
  }
  const fallback = bubble ?? layer;
  fallback.tabIndex = -1;
  fallback.focus({ preventScroll: true });
}

function isolateTarget(
  doc: Document,
  target: HTMLElement,
  layer: HTMLElement
): InertSnapshot[] {
  const snapshots: InertSnapshot[] = [];

  function visit(parent: HTMLElement): void {
    for (const child of parent.children) {
      if (!(child instanceof HTMLElement)) continue;
      if (child === layer || child === target || target.contains(child)) continue;
      if (child.contains(target) || child.contains(layer)) {
        visit(child);
        continue;
      }
      snapshots.push({ element: child, inert: child.inert });
      child.inert = true;
    }
  }

  visit(doc.body);
  return snapshots;
}

function restoreInert(snapshots: InertSnapshot[]): void {
  for (const snapshot of snapshots) {
    snapshot.element.inert = snapshot.inert;
  }
}

export function createSpotlight(
  target: HTMLElement,
  messageOrOptions?: string | ContentRow | SpotlightOptions,
  maybeOptions?: SpotlightOptions
): Spotlight {
  const doc = target.ownerDocument;
  const view = doc.defaultView;
  if (!view || !doc.body) {
    throw new TypeError("Spotlight requires a document with a window and body");
  }
  if (!target.isConnected) {
    throw new TypeError("Spotlight target must be connected");
  }
  const browserWindow = view;
  const { message, options } = resolveSpotlightArgs(messageOrOptions, maybeOptions);
  const {
    duration, highlightPadding, offset, backdrop, positions
  } = validateSpotlight(options, message);

  const spotlightView = createView(doc, options, backdrop, message);
  doc.body.append(spotlightView.layer);

  let open = false;
  let destroyed = false;
  let remaining = duration;
  let timer: number | undefined;
  let timerStartedAt = 0;
  let targetClickTimer: number | undefined;
  let suppressTargetClick = false;
  let paused = false;
  let bubbleHovered = false;
  let unregisterOverlay: (() => void) | undefined;
  let restoreFocus: HTMLElement | undefined;
  let describedByAdded = false;
  let inertSnapshots: InertSnapshot[] = [];
  let resizeObserver: ResizeObserver | undefined;
  let mutationObserver: MutationObserver | undefined;

  function ensureAlive(): void {
    if (destroyed) throw new Error("Spotlight has been destroyed");
  }

  function addDescription(): void {
    if (!spotlightView.bubble || describedByAdded) return;
    const tokens = (target.getAttribute("aria-describedby") ?? "")
      .split(/\s+/).filter(Boolean);
    if (!tokens.includes(spotlightView.bubble.id)) {
      target.setAttribute(
        "aria-describedby",
        [...tokens, spotlightView.bubble.id].join(" ")
      );
    }
    describedByAdded = true;
  }

  function removeDescription(): void {
    if (!spotlightView.bubble || !describedByAdded) return;
    const remainingIds = (target.getAttribute("aria-describedby") ?? "")
      .split(/\s+/)
      .filter((id) => id && id !== spotlightView.bubble?.id);
    if (remainingIds.length) target.setAttribute("aria-describedby", remainingIds.join(" "));
    else target.removeAttribute("aria-describedby");
    describedByAdded = false;
  }

  function clearTimer(): void {
    if (timer !== undefined) browserWindow.clearTimeout(timer);
    timer = undefined;
  }

  function bubbleHoldsFocus(): boolean {
    return Boolean(spotlightView.bubble?.contains(doc.activeElement));
  }

  function shouldPauseTimer(): boolean {
    return bubbleHovered || bubbleHoldsFocus();
  }

  function schedule(): void {
    if (!open || duration === 0 || paused || timer !== undefined) return;
    timerStartedAt = browserWindow.performance.now();
    timer = browserWindow.setTimeout(() => {
      timer = undefined;
      remaining = 0;
      close();
    }, remaining);
  }

  function pauseTimer(): void {
    if (!open || duration === 0 || paused) return;
    paused = true;
    if (timer === undefined) return;
    clearTimer();
    remaining = Math.max(
      0,
      remaining - (browserWindow.performance.now() - timerStartedAt)
    );
  }

  function resumeTimer(): void {
    if (!paused) return;
    paused = false;
    schedule();
  }

  function syncTimerPause(): void {
    if (shouldPauseTimer()) pauseTimer();
    else resumeTimer();
  }

  function reposition(): void {
    if (!open) return;
    if (!target.isConnected) {
      close();
      return;
    }
    const hole = holeFromTarget(target, highlightPadding, browserWindow);
    layoutHole(spotlightView, hole, browserWindow);
    const radius = browserWindow.getComputedStyle(target).borderRadius;
    if (radius && radius !== "0px") {
      spotlightView.ring.style.borderRadius = radius;
    } else {
      spotlightView.ring.style.removeProperty("border-radius");
    }
    if (!spotlightView.bubble) return;
    spotlightView.bubble.hidden = false;
    spotlightView.bubble.classList.add("jso-is-active");
    positionElement(
      spotlightView.bubble,
      {
        top: hole.top,
        left: hole.left,
        right: hole.left + hole.width,
        bottom: hole.top + hole.height,
        width: hole.width,
        height: hole.height
      },
      offset,
      positions,
      { widthProperty: "--jso-tooltip-available-width", arrow: true }
    );
  }

  function onViewportChange(): void {
    if (!target.isConnected) {
      close();
      return;
    }
    reposition();
  }

  function onTargetClick(): void {
    if (suppressTargetClick) return;
    if (options.closeOnTargetClick !== false) close();
  }

  function onShadePointerDown(event: PointerEvent): void {
    if (options.closeOnBackdrop === false) return;
    event.preventDefault();
    close();
  }

  function onBubbleEnter(): void {
    bubbleHovered = true;
    syncTimerPause();
  }

  function onBubbleLeave(): void {
    bubbleHovered = false;
    syncTimerPause();
  }

  function onBubbleFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget;
    if (next instanceof Node && spotlightView.bubble?.contains(next)) return;
    syncTimerPause();
  }

  function observeTarget(): void {
    resizeObserver = new browserWindow.ResizeObserver(() => {
      reposition();
    });
    resizeObserver.observe(target);
    mutationObserver = new browserWindow.MutationObserver(() => {
      if (!target.isConnected) close();
      else reposition();
    });
    mutationObserver.observe(doc.body, { childList: true, subtree: true });
  }

  function unobserveTarget(): void {
    resizeObserver?.disconnect();
    mutationObserver?.disconnect();
    resizeObserver = undefined;
    mutationObserver = undefined;
  }

  function show(): void {
    const previous = activeSpotlights.get(doc);
    if (previous) previous();

    const active = doc.activeElement;
    restoreFocus = active instanceof browserWindow.HTMLElement && active !== doc.body
      ? active
      : undefined;

    target.scrollIntoView({ block: "nearest", inline: "nearest" });
    open = true;
    remaining = duration;
    paused = false;
    bubbleHovered = false;
    spotlightView.layer.hidden = false;
    addDescription();
    if (spotlightView.bubble) {
      spotlightView.bubble.hidden = false;
      spotlightView.bubble.classList.add("jso-is-active");
    }
    inertSnapshots = isolateTarget(doc, target, spotlightView.layer);
    unregisterOverlay = registerOverlay(doc, () => {
      if (options.closeOnEscape !== false) close();
    });
    browserWindow.addEventListener("resize", onViewportChange);
    browserWindow.addEventListener("scroll", onViewportChange, true);
    // Capture-phase openers still deliver this click to the target.
    suppressTargetClick = true;
    target.addEventListener("click", onTargetClick);
    targetClickTimer = browserWindow.setTimeout(() => {
      targetClickTimer = undefined;
      suppressTargetClick = false;
    }, 0);
    for (const shade of Object.values(spotlightView.shades)) {
      shade.addEventListener("pointerdown", onShadePointerDown);
    }
    spotlightView.bubble?.addEventListener("pointerenter", onBubbleEnter);
    spotlightView.bubble?.addEventListener("pointerleave", onBubbleLeave);
    spotlightView.bubble?.addEventListener("focusin", syncTimerPause);
    spotlightView.bubble?.addEventListener("focusout", onBubbleFocusOut);
    observeTarget();
    activeSpotlights.set(doc, close);
    reposition();
    focusSpotlight(
      target,
      spotlightView.bubble,
      spotlightView.layer,
      doc.activeElement
    );
    schedule();
    options.onOpenChange?.(true);
  }

  function hide(): void {
    open = false;
    clearTimer();
    paused = false;
    bubbleHovered = false;
    remaining = duration;
    spotlightView.layer.hidden = true;
    if (spotlightView.bubble) {
      spotlightView.bubble.hidden = true;
      spotlightView.bubble.classList.remove("jso-is-active");
    }
    unregisterOverlay?.();
    unregisterOverlay = undefined;
    browserWindow.removeEventListener("resize", onViewportChange);
    browserWindow.removeEventListener("scroll", onViewportChange, true);
    if (targetClickTimer !== undefined) {
      browserWindow.clearTimeout(targetClickTimer);
      targetClickTimer = undefined;
    }
    suppressTargetClick = false;
    target.removeEventListener("click", onTargetClick);
    for (const shade of Object.values(spotlightView.shades)) {
      shade.removeEventListener("pointerdown", onShadePointerDown);
    }
    spotlightView.bubble?.removeEventListener("pointerenter", onBubbleEnter);
    spotlightView.bubble?.removeEventListener("pointerleave", onBubbleLeave);
    spotlightView.bubble?.removeEventListener("focusin", syncTimerPause);
    spotlightView.bubble?.removeEventListener("focusout", onBubbleFocusOut);
    unobserveTarget();
    restoreInert(inertSnapshots);
    inertSnapshots = [];
    removeDescription();
    if (activeSpotlights.get(doc) === close) activeSpotlights.delete(doc);
    if (
      restoreFocus?.isConnected &&
      restoreFocus !== target &&
      !target.contains(doc.activeElement)
    ) {
      restoreFocus.focus({ preventScroll: true });
    }
    restoreFocus = undefined;
    options.onOpenChange?.(false);
  }

  function close(): void {
    if (!open) return;
    hide();
  }

  const api: Spotlight = {
    element: spotlightView.layer,
    target,
    open() {
      ensureAlive();
      if (open) return;
      if (!doc.body.isConnected || !target.isConnected) {
        throw new Error("Spotlight target must be connected before opening");
      }
      show();
    },
    close,
    isOpen: () => open,
    setTheme(theme: OverlayTheme) {
      ensureAlive();
      spotlightView.layer.dataset.jsoTheme = theme;
      if (spotlightView.bubble) spotlightView.bubble.dataset.jsoTheme = theme;
      if (open) reposition();
    },
    setSize(size: OverlaySize) {
      ensureAlive();
      if (!spotlightView.bubble) return;
      spotlightView.bubble.classList.remove("small", "normal", "large");
      if (size === "small" || size === "large") {
        spotlightView.bubble.classList.add(size);
      }
      if (open) reposition();
    },
    setColorScheme(scheme: OverlayColorScheme) {
      ensureAlive();
      spotlightView.layer.dataset.jsoColorScheme = scheme;
      if (spotlightView.bubble) {
        spotlightView.bubble.dataset.jsoColorScheme = scheme;
      }
      if (open) reposition();
    },
    setRadius(radius?: string) {
      ensureAlive();
      validateRadius(radius);
      if (!spotlightView.bubble) return;
      if (radius === undefined) {
        spotlightView.bubble.style.removeProperty("border-radius");
      } else {
        spotlightView.bubble.style.setProperty("border-radius", radius);
      }
      if (open) reposition();
    },
    destroy() {
      if (destroyed) return;
      close();
      destroyed = true;
      spotlightView.layer.remove();
      if (spotlightView.bubbleContent) destroyContent(spotlightView.bubbleContent);
    }
  };

  api.open();
  return api;
}
