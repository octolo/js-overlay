import {
  addLayoutCleanup,
  applyLayoutSpacing as applyUiLayoutSpacing,
  createBlock as createUiBlock,
  createLayoutElement as createUiLayoutElement,
  createRow as createUiRow,
  destroyContent
} from "@octolo/js-ui";
import type { LayoutElement, LayoutOptions, RowOptions } from "../types.ts";

function overlayOptions<T extends LayoutOptions>(options: T): T & { prefix: "jso" } {
  return { ...options, prefix: "jso" };
}

export { addLayoutCleanup, destroyContent };

export function applyLayoutSpacing(element: HTMLElement, options: LayoutOptions): void {
  applyUiLayoutSpacing(element, overlayOptions(options));
}

export function createLayoutElement(
  className: string,
  children: readonly Node[],
  options: LayoutOptions,
  columns?: number,
  doc = document
): LayoutElement {
  return createUiLayoutElement(
    className,
    children,
    overlayOptions(options),
    columns,
    doc
  );
}

export function createRow(
  children: readonly Node[] = [],
  options: RowOptions = {}
): LayoutElement {
  return createUiRow(children, overlayOptions(options));
}

export function createBlock(
  children: readonly Node[] = [],
  options: LayoutOptions = {}
): LayoutElement {
  return createUiBlock(children, overlayOptions(options));
}
