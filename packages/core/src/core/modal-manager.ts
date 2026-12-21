interface OverflowSnapshot {
  element: HTMLElement;
  value: string;
  priority: string;
}

interface InertSnapshot {
  value: boolean;
  managed: boolean;
}

interface ModalManager {
  stack: HTMLElement[];
  inert: Map<HTMLElement, InertSnapshot>;
  overflow: OverflowSnapshot[];
  observer?: MutationObserver;
}

const managers = new WeakMap<Document, ModalManager>();

function staysInteractive(
  child: HTMLElement,
  topmost: HTMLElement | undefined
): boolean {
  if (child === topmost) return true;
  return child.classList.contains("jso-context-menu")
    || child.classList.contains("jso-toast-region")
    || child.classList.contains("jso-spotlight-layer");
}

function createManager(doc: Document): ModalManager {
  const elements = [doc.documentElement, doc.body];
  const manager: ModalManager = {
    stack: [],
    inert: new Map(),
    overflow: elements.map((element) => ({
      element,
      value: element.style.getPropertyValue("overflow"),
      priority: element.style.getPropertyPriority("overflow")
    }))
  };
  for (const element of elements) {
    element.style.setProperty("overflow", "hidden");
  }
  const Observer = doc.defaultView?.MutationObserver;
  if (Observer) {
    manager.observer = new Observer(() => updateInert(doc, manager));
    manager.observer.observe(doc.body, { childList: true });
  }
  managers.set(doc, manager);
  return manager;
}

function updateInert(doc: Document, manager: ModalManager): void {
  const HTMLElementConstructor = doc.defaultView?.HTMLElement;
  if (!HTMLElementConstructor) return;
  const topmost = manager.stack.at(-1);
  for (const child of doc.body.children) {
    if (!(child instanceof HTMLElementConstructor)) continue;
    let snapshot = manager.inert.get(child);
    if (!snapshot) {
      snapshot = { value: child.inert, managed: child.inert };
      manager.inert.set(child, snapshot);
    } else if (child.inert !== snapshot.managed) {
      snapshot.value = child.inert;
    }
    snapshot.managed = !staysInteractive(child, topmost);
    child.inert = snapshot.managed;
  }
}

function restoreManager(doc: Document, manager: ModalManager): void {
  manager.observer?.disconnect();
  for (const [element, snapshot] of manager.inert) {
    if (element.inert === snapshot.managed) {
      element.inert = snapshot.value;
    }
  }
  for (const { element, value, priority } of manager.overflow) {
    if (element.style.getPropertyValue("overflow") !== "hidden") continue;
    if (value) element.style.setProperty("overflow", value, priority);
    else element.style.removeProperty("overflow");
  }
  managers.delete(doc);
}

export function registerModal(
  doc: Document,
  layer: HTMLElement
): { isTopmost: () => boolean; unregister: () => void } {
  const manager = managers.get(doc) ?? createManager(doc);
  manager.stack.push(layer);
  updateInert(doc, manager);
  let registered = true;

  return {
    isTopmost() {
      return manager.stack.at(-1) === layer;
    },
    unregister() {
      if (!registered) return;
      registered = false;
      const index = manager.stack.indexOf(layer);
      if (index !== -1) manager.stack.splice(index, 1);
      if (manager.stack.length) updateInert(doc, manager);
      else restoreManager(doc, manager);
    }
  };
}
