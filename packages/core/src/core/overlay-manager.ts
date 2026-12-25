type OverlayOutside =
  | readonly HTMLElement[]
  | ((path: readonly EventTarget[]) => boolean);

interface ActiveOverlay {
  dismiss: () => void;
  dismissOutside?: () => void;
  outside?: OverlayOutside;
}

function containsOutsideTarget(
  outside: OverlayOutside,
  path: readonly EventTarget[]
): boolean {
  if (typeof outside === "function") return outside(path);
  return outside.some((element) => path.includes(element));
}

interface OverlayManager {
  active: ActiveOverlay[];
  outsideCount: number;
  onKeyDown: (event: KeyboardEvent) => void;
}

const managers = new WeakMap<Document, OverlayManager>();

function onOutsidePointerDown(this: Document, event: PointerEvent): void {
  const manager = managers.get(this);
  if (!manager) return;
  const path = event.composedPath();
  for (let index = manager.active.length - 1; index >= 0; index -= 1) {
    const overlay = manager.active[index];
    if (!overlay?.outside) continue;
    if (containsOutsideTarget(overlay.outside, path)) return;
    (overlay.dismissOutside ?? overlay.dismiss)();
    return;
  }
}

function createManager(doc: Document): OverlayManager {
  const manager: OverlayManager = {
    active: [],
    outsideCount: 0,
    onKeyDown(event) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const topmost = manager.active.at(-1);
      if (!topmost) return;
      event.preventDefault();
      topmost.dismiss();
    }
  };
  doc.addEventListener("keydown", manager.onKeyDown);
  managers.set(doc, manager);
  return manager;
}

export function registerOverlay(
  doc: Document,
  dismiss: () => void,
  options?: {
    outside?: OverlayOutside;
    dismissOutside?: () => void;
  }
): () => void {
  const manager = managers.get(doc) ?? createManager(doc);
  const outside = typeof options?.outside === "function" || options?.outside?.length
    ? options.outside
    : undefined;
  const overlay: ActiveOverlay = outside
    ? {
        dismiss,
        outside,
        ...(options?.dismissOutside ? { dismissOutside: options.dismissOutside } : {})
      }
    : { dismiss };
  manager.active.push(overlay);
  if (outside) {
    manager.outsideCount += 1;
    if (manager.outsideCount === 1) {
      doc.addEventListener("pointerdown", onOutsidePointerDown, true);
    }
  }
  let registered = true;

  return () => {
    if (!registered) return;
    registered = false;
    const index = manager.active.indexOf(overlay);
    if (index !== -1) manager.active.splice(index, 1);
    if (outside) {
      manager.outsideCount -= 1;
      if (manager.outsideCount === 0) {
        doc.removeEventListener("pointerdown", onOutsidePointerDown, true);
      }
    }
    if (manager.active.length > 0) return;
    doc.removeEventListener("keydown", manager.onKeyDown);
    managers.delete(doc);
  };
}
