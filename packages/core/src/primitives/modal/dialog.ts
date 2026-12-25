import { applyItemStyle, applyOverlaySpacing, setItemStyle, validateRadius } from "../../core/appearance.ts";
import { registerModal } from "../../core/modal-manager.ts";
import { registerOverlay } from "../../core/overlay-manager.ts";
import type {
  Dialog,
  DialogOptions,
  MenuItemStyle,
  OverlayColorScheme,
  OverlaySize,
  OverlayTheme
} from "../../types.ts";

let nextId = 0;

const focusableSelector = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "object",
  "embed",
  "audio[controls]",
  "video[controls]",
  "summary",
  "[contenteditable='true']",
  "[tabindex]:not([tabindex='-1'])"
].join(",");

export function createDialog(
  content: HTMLElement,
  options: DialogOptions
): Dialog {
  const doc = content.ownerDocument;
  const view = doc.defaultView;
  const mount = doc.body;

  if (!view || !mount) {
    throw new TypeError("Dialog requires a document with a window and body");
  }
  const browserWindow = view;
  if (typeof options.label !== "string" || !options.label.trim()) {
    throw new TypeError("Dialog label must be a non-empty string");
  }
  validateRadius(options.radius);
  if (options.modal !== undefined && typeof options.modal !== "boolean") {
    throw new TypeError("Dialog modal must be a boolean");
  }
  const modal = options.modal !== false;

  const layer = doc.createElement("div");
  layer.className = "jso-dialog-layer";
  layer.hidden = true;

  const element = doc.createElement("div");
  do {
    nextId += 1;
    element.id = `jso-dialog-${nextId}`;
  } while (doc.getElementById(element.id));
  element.className = `jso-context-menu jso-dialog ${options.size ?? "normal"}`;
  element.dataset.jsoTheme = options.theme ?? "default";
  element.dataset.jsoColorScheme = options.colorScheme ?? "auto";
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-modal", String(modal));
  element.setAttribute("aria-label", options.label);
  element.tabIndex = -1;
  if (options.itemStyle) applyItemStyle(element, options.itemStyle);
  applyOverlaySpacing(element, options);
  if (options.radius !== undefined) {
    element.style.setProperty("border-radius", options.radius);
  }

  const placeholder = doc.createComment("jso-dialog-content");
  content.parentNode?.insertBefore(placeholder, content);
  element.append(content);
  layer.append(element);
  mount.append(layer);

  let open = false;
  let destroyed = false;
  let unregisterOverlay: (() => void) | undefined;
  let modalRegistration: ReturnType<typeof registerModal> | undefined;
  let restoreFocus: HTMLElement | undefined;

  function ensureAlive(): void {
    if (destroyed) throw new Error("Dialog has been destroyed");
  }

  function ownedSurfaces(): HTMLElement[] {
    const surfaces: HTMLElement[] = [element];
    for (const child of layer.children) {
      if (
        child instanceof browserWindow.HTMLElement &&
        child !== element &&
        child.classList.contains("jso-context-menu")
      ) {
        surfaces.push(child);
      }
    }
    return surfaces;
  }

  function ownsNode(target: EventTarget | null): boolean {
    return target instanceof browserWindow.Node &&
      ownedSurfaces().some((surface) => surface.contains(target));
  }

  function getFocusableElements(): HTMLElement[] {
    return ownedSurfaces().flatMap((surface) =>
      [...surface.querySelectorAll<HTMLElement>(focusableSelector)].filter(
        (candidate) =>
          candidate.tabIndex >= 0 &&
          !candidate.closest("[hidden], [inert], [aria-hidden='true']") &&
          browserWindow.getComputedStyle(candidate).visibility !== "hidden" &&
          candidate.getClientRects().length > 0
      )
    );
  }

  function focusInitial(): void {
    const focusable = getFocusableElements();
    const target = focusable.find((candidate) => candidate.hasAttribute("autofocus"))
      ?? focusable[0]
      ?? element;
    target.focus({ preventScroll: true });
  }

  function onFocusIn(event: FocusEvent): void {
    if (!modalRegistration?.isTopmost()) return;
    if (ownsNode(event.target)) return;
    focusInitial();
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key !== "Tab" || !modalRegistration?.isTopmost()) return;
    const focusable = getFocusableElements();
    if (focusable.length === 0) {
      event.preventDefault();
      element.focus({ preventScroll: true });
      return;
    }

    const first = focusable[0];
    const last = focusable.at(-1);
    const active = doc.activeElement;
    if (event.shiftKey && (active === first || !ownsNode(active))) {
      event.preventDefault();
      last?.focus({ preventScroll: true });
    } else if (!event.shiftKey && (active === last || !ownsNode(active))) {
      event.preventDefault();
      first?.focus({ preventScroll: true });
    }
  }

  function show(): void {
    const active = doc.activeElement;
    restoreFocus = active instanceof browserWindow.HTMLElement && active !== mount
      ? active
      : undefined;
    open = true;
    layer.hidden = false;
    element.classList.add("jso-is-active");
    mount.append(layer);
    if (modal) {
      modalRegistration = registerModal(doc, layer);
      doc.addEventListener("focusin", onFocusIn, true);
      layer.addEventListener("keydown", onKeyDown);
    }
    unregisterOverlay = registerOverlay(doc, () => {
      if (options.closeOnEscape !== false) setOpen(false);
    }, {
      outside: (path) => path.some((node) => ownsNode(node)),
      dismissOutside: () => {
        if (options.closeOnBackdrop) setOpen(false);
      }
    });
    focusInitial();
    options.onOpenChange?.(true);
  }

  function hide(): void {
    open = false;
    layer.hidden = true;
    element.classList.remove("jso-is-active");
    doc.removeEventListener("focusin", onFocusIn, true);
    layer.removeEventListener("keydown", onKeyDown);
    unregisterOverlay?.();
    unregisterOverlay = undefined;
    modalRegistration?.unregister();
    modalRegistration = undefined;
    if (restoreFocus?.isConnected && !restoreFocus.closest("[inert]")) {
      restoreFocus.focus({ preventScroll: true });
    }
    restoreFocus = undefined;
    options.onOpenChange?.(false);
  }

  function setOpen(nextOpen: boolean): void {
    if (destroyed && nextOpen) ensureAlive();
    if (destroyed) return;
    if (open === nextOpen) return;
    if (nextOpen && (!mount.isConnected || !element.isConnected)) {
      throw new Error("Dialog document body must be connected before opening");
    }

    if (nextOpen) {
      show();
      return;
    }

    hide();
  }

  return {
    element,
    open() {
      ensureAlive();
      setOpen(true);
    },
    close() {
      setOpen(false);
    },
    isOpen() {
      return open;
    },
    setTheme(theme: OverlayTheme) {
      ensureAlive();
      element.dataset.jsoTheme = theme;
    },
    setSize(size: OverlaySize) {
      ensureAlive();
      element.classList.remove("small", "normal", "large");
      if (size !== "normal") element.classList.add(size);
    },
    setColorScheme(scheme: OverlayColorScheme) {
      ensureAlive();
      element.dataset.jsoColorScheme = scheme;
    },
    setRadius(radius?: string) {
      ensureAlive();
      validateRadius(radius);
      if (radius === undefined) element.style.removeProperty("border-radius");
      else element.style.setProperty("border-radius", radius);
    },
    setItemStyle(style?: MenuItemStyle) {
      ensureAlive();
      setItemStyle(element, style);
    },
    destroy() {
      if (destroyed) return;
      setOpen(false);
      destroyed = true;
      if (content.parentNode === element) {
        if (placeholder.parentNode) {
          placeholder.parentNode.replaceChild(content, placeholder);
        } else {
          content.remove();
        }
      } else {
        placeholder.remove();
      }
      layer.remove();
    }
  };
}
