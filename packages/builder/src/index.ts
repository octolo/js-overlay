import {
  createContextMenu,
  createDialog,
  sanitizeLinkTarget,
  type Dialog
} from "@octolo/js-overlay";
import { destroyForm } from "@octolo/js-dynamic-form";
import type {
  ColorScheme,
  ContextMenu,
  ElementAppearance,
  MenuBadge,
  MenuItemStyle,
  MenuSize,
  MenuTheme,
  PublicRowIcon,
  LayoutOptions,
  SerializableContent,
  PublicContentItem
} from "@octolo/js-overlay";
import {
  cloneItems,
  emptyBlock,
  emptyHeading,
  emptyItem,
  emptySeparator,
  emptyTrigger,
  findItem,
  findTriggerHost,
  moveItem,
  removeItem,
  renderTree,
  toPublic,
  writeIcon
} from "./model.ts";
import {
  appearanceColorPreset,
  appearanceColorPresets,
  appearancePresetRadiusPx,
  appearancePresetRadiusRem,
  matchAppearanceColorPreset
} from "./appearance-presets.ts";
import type { AppearanceColorPreset } from "./appearance-presets.ts";
import {
  createPaletteItemStyle,
  contrastRatio,
  contrastingColor,
  mixColor,
  parseHexColor,
  toHex
} from "./palette.ts";
import type { RGB } from "./palette.ts";
import { sampleCssBackground, sampleCssColor } from "@octolo/js-builder";
import {
  externalContentFields,
  isStyleColor,
  styleColorNames,
  validateColorInput,
  validateRequiredInputs
} from "./form-fields.ts";
import {
  appearanceFlagInput,
  createInlineActionRow,
  shell
} from "./markup.ts";
import {
  formInput,
  formLabel,
  formSelect,
  formText,
  query,
  queryInput,
  querySelect,
  requireInput,
  requireSelect,
  validateColor,
  validateRadius,
  validateSpacing
} from "@octolo/js-builder";
import {
  childList,
  cloneRootAppearance,
  configureContentMode,
  mountAppearanceFlagsForm,
  normalizeScheme,
  normalizeSize,
  normalizeTheme,
  runtimeItems,
  safeHref,
  validateContentItems,
  type EditableLeaf
} from "./runtime.ts";
import type {
  BuilderAddKind,
  OverlayBuilder,
  ContentBuilder,
  OverlayBuilderOptions,
  EditableActionItem,
  EditableCommand,
  EditableItem,
  PublicMenuItem,
  TriggerKind
} from "./types.ts";

export type {
  AppearanceOverrides,
  BuilderAddKind,
  ColorScheme,
  OverlayBuilder,
  ContextMenuBuilder,
  ContentBuilder,
  OverlayBuilderOptions,
  ContextMenuBuilderOptions,
  OverlayBuilderTheme,
  ContextMenuBuilderTheme,
  MenuItemStyle,
  MenuSize,
  MenuTheme,
  PublicMenuItem,
  TriggerKind
} from "./types.ts";
export { contrastRatio, contrastingColor, mixColor, parseHexColor, toHex };
export type { RGB } from "./palette.ts";
export {
  appearanceColorPreset,
  appearanceColorPresets,
  appearancePresetRadiusPx,
  appearancePresetRadiusRem,
  matchAppearanceColorPreset
};
export type { AppearanceColorPreset };

/**
 * Mount the visual menu or content builder.
 */
export function createOverlayBuilder(
  container: HTMLElement,
  initialItems: PublicContentItem[],
  options: OverlayBuilderOptions & { contentMode: "row" | "block" }
): ContentBuilder;
export function createOverlayBuilder(
  container: HTMLElement,
  initialItems?: PublicMenuItem[],
  options?: OverlayBuilderOptions
): OverlayBuilder;
export function createOverlayBuilder(
  container: HTMLElement,
  initialItems: PublicMenuItem[] = [],
  options: OverlayBuilderOptions = {}
): OverlayBuilder {
  validateContentItems(initialItems, options.contentMode);
  let items = cloneItems(initialItems);
  let editingId: string | null = null;
  let editingRoot = false;
  let appearanceDirty = false;
  let rootAppearance: ElementAppearance = cloneRootAppearance(options.rootAppearance);
  let menu: ContextMenu | null = null;
  let previewBindings: Array<() => void> = [];
  let theme = normalizeTheme(options.theme);
  let size = normalizeSize(options.size);
  let radius = options.radius;
  let colorScheme = normalizeScheme(options.colorScheme);
  let wrapLabels = options.wrapLabels ?? false;
  let closeOnMouseLeave = options.closeOnMouseLeave !== false;
  let itemStyle = { ...options.itemStyle };
  let hasPalette = false;
  let appearanceFlagsForm: HTMLFormElement | null = null;
  const previousDocumentScheme = document.documentElement.dataset.jsoColorScheme;
  const title = options.structureTitle || "Menu";

  container.innerHTML = shell(options, title, { theme, size, colorScheme });
  const root = query(container, ".jsob");
  const treeHost = query(container, "[data-tree]");
  const preview = query(container, "[data-preview]");
  const jsonOut = query(container, "[data-json]");
  const optionsJson = query(container, "[data-options-json]");
  const styleControls = query(container, "[data-item-style]");
  const colorPresetSelectEl = query(container, "[data-color-preset]");
  const colorPresetSelect = requireSelect(colorPresetSelectEl, "Missing color preset select");
  const formJson = query(container, "[data-form-json]");
  const log = query(container, "[data-log]");
  const themeSelectEl = query(container, "[data-theme]");
  const sizeSelectEl = query(container, "[data-size]");
  const radiusEl = query(container, "[data-radius]");
  const wrapLabelsEl = query(container, "[data-wrap-labels]");
  const closeOnMouseLeaveEl = query(container, "[data-close-on-mouse-leave]");
  const formEl = query(container, "[data-editor]");
  const deleteBtn = query(container, "[data-delete]");
  const editorTitle = query(container, "[data-editor-title]");
  const inlineActionsHost = query(container, "[data-inline-actions]");
  if (!(formEl instanceof HTMLFormElement)) {
    throw new TypeError("Missing builder dialog");
  }
  const form = formEl;
  const overlayDialog: Dialog = createDialog(form, {
    label: "Item",
    closeOnBackdrop: true
  });
  overlayDialog.element.style.setProperty("--jso-dialog-width", "min(56rem, calc(100% - 2rem))");
  const dialog = {
    showModal() {
      overlayDialog.open();
    },
    close() {
      overlayDialog.close();
    },
    setAttribute(name: string, value: string) {
      overlayDialog.element.setAttribute(name, value);
    }
  };
  appearanceFlagsForm = mountAppearanceFlagsForm(form);
  const themeSelect = requireSelect(themeSelectEl, "Missing theme controls");
  const sizeSelect = requireSelect(sizeSelectEl, "Missing theme controls");
  const wrapLabelsInput = requireInput(wrapLabelsEl, "Missing label wrapping control");
  const closeOnMouseLeaveInput = requireInput(
    closeOnMouseLeaveEl, "Missing pointer leave control"
  );
  const radiusInput = requireInput(radiusEl, "Missing radius control");
  const darkPreference = window.matchMedia("(prefers-color-scheme: dark)");
  configureContentMode(root, form, options.contentMode);

  function renderedBackground(background: string, overlay?: string): RGB {
    const host = menu?.element ?? root;
    const backdrop = colorScheme === "dark" || (colorScheme === "auto" && darkPreference.matches)
      ? "#000000"
      : "#ffffff";
    const resolved = sampleCssBackground(background, host, backdrop);
    if (!overlay) return resolved;
    return sampleCssBackground(overlay, host, toHex(resolved));
  }

  function syncColorPicker(input: HTMLInputElement, colorValue = input.value): void {
    const sibling = input.parentElement?.querySelector("input[type='color']");
    const named = input.name
      ? (root.querySelector(`[data-color-for="${input.name}"]`)
        ?? form.querySelector(`[data-color-for="${input.name}"]`))
      : null;
    const picker = sibling instanceof HTMLInputElement ? sibling : named;
    if (!(picker instanceof HTMLInputElement)) return;
    const value = colorValue.trim();
    picker.value = "#000000";
    if (!value) return;
    try {
      validateColor(value, "color");
    } catch {
      return;
    }
    picker.value = toHex(sampleCssColor(value, input.parentElement ?? root));
  }

  for (const host of [root, form]) {
    for (const input of host.querySelectorAll<HTMLInputElement>('.jsob-color-control input[type="text"]')) {
      syncColorPicker(input);
    }
  }

  function applyDocumentScheme(): void {
    if (colorScheme === "auto") {
      delete document.documentElement.dataset.jsoColorScheme;
      delete document.documentElement.dataset.builderScheme;
      delete root.dataset.jsoColorScheme;
      delete root.dataset.builderScheme;
      return;
    }
    document.documentElement.dataset.jsoColorScheme = colorScheme;
    document.documentElement.dataset.builderScheme = colorScheme;
    root.dataset.jsoColorScheme = colorScheme;
    root.dataset.builderScheme = colorScheme;
  }

  function emitAppearance(): void {
    options.onThemeChange?.(theme);
    options.onSizeChange?.(size);
    options.onColorSchemeChange?.(colorScheme);
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:themechange", { detail: theme })
    );
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:sizechange", { detail: size })
    );
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:colorschemechange", { detail: colorScheme })
    );
  }

  function emit(): void {
    const publicItems = toPublic(items);
    const json = JSON.stringify(publicItems, null, 2);
    jsonOut.textContent = json;
    emitOptions();
    formJson.textContent = json;
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:change", { detail: publicItems })
    );
  }

  function emitOptions(): void {
    optionsJson.textContent = JSON.stringify({ itemStyle, wrapLabels, closeOnMouseLeave, ...(radius !== undefined ? { radius } : {}) }, null, 2);
  }

  function previewMenuOptions() {
    const previewRadius = rootAppearance.radius ?? radius;
    return {
      mount: document.body,
      theme: (rootAppearance.theme ?? theme) as MenuTheme,
      size: rootAppearance.size ?? size,
      ...(previewRadius !== undefined ? { radius: previewRadius } : {}),
      colorScheme,
      itemStyle: { ...itemStyle, ...rootAppearance.style },
      wrapLabels: rootAppearance.wrapLabels ?? wrapLabels,
      closeOnMouseLeave: rootAppearance.closeOnMouseLeave ?? closeOnMouseLeave,
      ...(rootAppearance.padding ? { padding: rootAppearance.padding } : {}),
      ...(rootAppearance.margin ? { margin: rootAppearance.margin } : {}),
      ...(options.showShortcuts !== undefined
        ? { showShortcuts: options.showShortcuts }
        : {})
    };
  }

  function logPreviewAction(label: string, checked: boolean | undefined): void {
    log.textContent = checked === undefined
      ? `Action: ${label}`
      : `${label}: ${checked ? "checked" : "unchecked"}`;
    if (checked === undefined) return;
    treeHost.innerHTML = renderTree(items, title, options.contentMode);
    emit();
  }

  function bindPreview(): void {
    if (options.contentMode || options.preview === false) return;
    for (const unbind of previewBindings) unbind();
    previewBindings = [];
    menu?.destroy();
    const previewMenu = createContextMenu(previewMenuOptions());
    menu = previewMenu;
    const getPreviewItems = () => {
      const previewItems = runtimeItems(items, logPreviewAction);
      return options.transformPreviewItems?.(previewItems, previewMenu) ?? previewItems;
    };
    previewBindings.push(previewMenu.attach(preview, getPreviewItems));
    const dropdown = preview.querySelector("[data-preview-dropdown]");
    if (dropdown instanceof HTMLElement && options.previewDropdown) {
      previewBindings.push(previewMenu.attach(dropdown, getPreviewItems, {
        openEvents: ["click"],
        position: "anchor",
        offset: options.previewDropdown.offset ?? 0,
        longPressMs: false
      }));
    }
    const menuTrigger = preview.querySelector("[data-preview-menu-trigger]");
    if (menuTrigger instanceof HTMLElement) {
      previewBindings.push(previewMenu.attach(menuTrigger, getPreviewItems, {
        openEvents: ["click"],
        position: "anchor",
        longPressMs: false
      }));
    }
  }

  let insertOwner: string | null = null;
  let insertAsSibling = false;

  function redraw(): void {
    treeHost.innerHTML = renderTree(items, title, options.contentMode);
    emit();
    bindPreview();
  }

  function setTheme(next: MenuTheme | string): void {
    theme = normalizeTheme(next);
    themeSelect.value = theme;
    emitAppearance();
    if (hasPalette) updateItemStyle();
    else bindPreview();
  }

  function setSize(next: MenuSize): void {
    size = normalizeSize(next);
    sizeSelect.value = size;
    menu?.setSize(size);
    emitAppearance();
  }

  function setRadius(next?: string): void {
    validateRadius(next);
    menu?.setRadius(next);
    radius = next;
    radiusInput.value = next ?? "";
    radiusInput.setCustomValidity("");
    emitOptions();
    options.onRadiusChange?.(radius);
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:radiuschange", { detail: radius ?? null })
    );
  }

  function setColorScheme(next: ColorScheme): void {
    colorScheme = normalizeScheme(next);
    applyDocumentScheme();
    for (const input of root.querySelectorAll('input[name="colorScheme"]')) {
      if (input instanceof HTMLInputElement) {
        input.checked = input.value === colorScheme;
      }
    }
    menu?.setColorScheme(colorScheme);
    emitAppearance();
    if (hasPalette) updateItemStyle();
  }

  function setWrapLabels(next: boolean): void {
    wrapLabels = next;
    wrapLabelsInput.checked = next;
    emitOptions();
    bindPreview();
    options.onWrapLabelsChange?.(next);
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:wraplabelschange", { detail: next })
    );
  }

  function setCloseOnMouseLeave(next: boolean): void {
    closeOnMouseLeave = next;
    closeOnMouseLeaveInput.checked = next;
    emitOptions();
    bindPreview();
    options.onCloseOnMouseLeaveChange?.(next);
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:closeonmouseleavechange", { detail: next })
    );
  }

  function updateItemStyle(): void {
    const values: MenuItemStyle = {
      ...(options.itemStyle?.borderWidth !== undefined ? { borderWidth: options.itemStyle.borderWidth } : {}),
      ...(options.itemStyle?.badgeBackground ? { badgeBackground: options.itemStyle.badgeBackground } : {}),
      ...(options.itemStyle?.badgeColor ? { badgeColor: options.itemStyle.badgeColor } : {})
    };
    const palette = { primaryColor: "", secondaryColor: "" };
    if (!readStyleControls(values, palette)) return;
    hasPalette = Boolean(palette.primaryColor || palette.secondaryColor);
    const generatedStyle = createPaletteItemStyle(
      values,
      palette.primaryColor,
      palette.secondaryColor,
      renderedBackground,
      colorScheme === "dark" || (colorScheme === "auto" && darkPreference.matches)
        ? "dark" : "light"
    );
    syncGeneratedStyle(generatedStyle);
    itemStyle = generatedStyle;
    syncColorPresetSelect();
    emitOptions();
    bindPreview();
    options.onItemStyleChange?.({ ...itemStyle });
    container.dispatchEvent(
      new CustomEvent("contextmenubuilder:itemstylechange", { detail: { ...itemStyle } })
    );
  }

  function syncColorPresetSelect(): void {
    const values: MenuItemStyle = {};
    const palette = { primaryColor: "", secondaryColor: "" };
    if (!readStyleControls(values, palette)) {
      colorPresetSelect.value = "";
      return;
    }
    colorPresetSelect.value = matchAppearanceColorPreset({
      theme,
      radius,
      itemStyle: values,
      ...(palette.primaryColor || palette.secondaryColor ? palette : {})
    });
  }

  function writeStyleControlValue(name: string, value: string): void {
    const input = styleControls.querySelector<HTMLInputElement>(`input[name="${name}"]`);
    if (!input) return;
    input.value = value;
    input.setCustomValidity("");
    if (input.parentElement?.classList.contains("jsob-color-control")) {
      syncColorPicker(input);
    }
  }

  function applyColorPreset(preset: AppearanceColorPreset): void {
    theme = normalizeTheme(preset.theme);
    themeSelect.value = theme;
    if (preset.radius) setRadius(preset.radius);
    if (preset.colorScheme) setColorScheme(preset.colorScheme);
    writeStyleControlValue("primaryColor", preset.primaryColor);
    writeStyleControlValue("secondaryColor", preset.secondaryColor);
    for (const key of styleColorNames) {
      writeStyleControlValue(key, "");
    }
    for (const key of ["bold", "italic", "underline"] as const) {
      const input = styleControls.querySelector<HTMLInputElement>(`input[name="${key}"]`);
      if (input) input.checked = preset.itemStyle[key] === true;
    }
    colorPresetSelect.value = preset.id;
    emitAppearance();
    updateItemStyle();
  }

  function readStyleControls(
    values: MenuItemStyle,
    palette: { primaryColor: string; secondaryColor: string }
  ): boolean {
    for (const input of styleControls.querySelectorAll("input")) {
      if (!(input instanceof HTMLInputElement)) continue;
      if (!readStyleInput(input, values, palette)) return false;
    }
    return true;
  }

  function readStyleInput(
    input: HTMLInputElement,
    values: MenuItemStyle,
    palette: { primaryColor: string; secondaryColor: string }
  ): boolean {
    const name = input.name;
    if (name === "bold" || name === "italic" || name === "underline") {
      if (input.checked) values[name] = true;
      return true;
    }
    if (name === "primaryColor" || name === "secondaryColor") {
      if (!validateColorInput(input, true)) return false;
      palette[name] = input.value.trim();
      return true;
    }
    if (isStyleColor(name)) {
      return readStyleColor(input, name, values);
    }
    return true;
  }

  function readStyleColor(
    input: HTMLInputElement,
    name: typeof styleColorNames[number],
    values: MenuItemStyle
  ): boolean {
    if (!validateColorInput(input)) return false;
    const value = input.value.trim();
    if (value) values[name] = value;
    return true;
  }

  function syncGeneratedStyle(generatedStyle: MenuItemStyle): void {
    for (const name of styleColorNames) {
      const input = styleControls.querySelector<HTMLInputElement>(`input[name="${name}"]`);
      if (!input) throw new TypeError(`Missing ${name}`);
      const generated =
        hasPalette && !input.value.trim() ? generatedStyle[name] : undefined;
      syncGeneratedColor(input, generated);
    }
  }

  function syncGeneratedColor(input: HTMLInputElement, generated?: string): void {
    input.placeholder = generated ? `Generated: ${generated}` : "Theme default";
    if (generated) syncColorPicker(input, generated);
    else if (!input.value.trim()) syncColorPicker(input);
  }

  function onSystemColorSchemeChange(): void {
    if (colorScheme === "auto" && hasPalette) updateItemStyle();
  }
  darkPreference.addEventListener("change", onSystemColorSchemeChange);

  function populateBadgeEditor(badge?: MenuBadge): void {
    setOptionalFields("badge", badge !== undefined);
    formInput(form, "badgeText").value =
      badge?.text === undefined ? "" : String(badge.text);
    for (const [name, value] of [
      ["badgeColor", badge?.color],
      ["badgeBackgroundColor", badge?.backgroundColor],
      ["badgeAriaLabel", badge?.ariaLabel]
    ] as const) {
      const input = formInput(form, name);
      input.value = value ?? "";
      input.setCustomValidity("");
      if (name !== "badgeAriaLabel") syncColorPicker(input);
    }
  }

  function populateActionEditor(item: EditableLeaf | undefined): void {
    formInput(form, "shortcut").value = item?.shortcut ?? "";
    setOptionalFields("shortcut", Boolean(item?.shortcut));
    formInput(form, "detail").value = item?.detail ?? "";
    formInput(form, "danger").checked = Boolean(item?.danger);
    formInput(form, "disabled").checked = Boolean(item?.disabled);
    populateBadgeEditor(item?.badge);
    populateInlineActions(item);
  }

  function populateInlineActions(item: EditableLeaf | undefined): void {
    inlineActionsHost.replaceChildren();
    const actions = item?.inlineActions ?? [];
    actions.filter((action) => action.position === "left")
      .forEach(addInlineAction);
    if (item?.icon) addInlineAction({ icon: item.icon });
    actions.filter((action) => action.position !== "left")
      .forEach(addInlineAction);
    (item?.icons ?? []).forEach(addInlineAction);
  }

  function populateActionTypeEditor(item: EditableCommand | null): void {
    populateLinkEditor(item);
    formInput(form, "checked").checked =
      (item?.type === "checkbox" || item?.type === "radio") && item.checked;
    formInput(form, "radioGroup").value =
      item?.type === "radio" ? item.radioGroup : "default";
  }

  function populateLinkEditor(item: EditableCommand | null): void {
    const action = item?.type === undefined ? item : undefined;
    formInput(form, "href").value = action?.href ?? "";
    formInput(form, "target").value = action?.target ?? "";
    setOptionalFields("link", Boolean(action?.href || action?.target));
    formInput(form, "input").checked = Boolean(action?.input);
  }

  function populateBlockEditor(item: EditableCommand | null): void {
    const lines = formInput(form, "lines");
    lines.value = item?.type === "block" && item.lines !== undefined
      ? String(item.lines) : "";
    lines.setCustomValidity("");
    populateCompositionEditor(item);
  }

  function populateCompositionEditor(item: EditableCommand | null): void {
    const composition = item && item.type !== "heading" && item.type !== "separator"
      ? item : undefined;
    formInput(form, "grow").checked = composition?.grow ?? false;
    formInput(form, "scroll").checked = composition?.scroll ?? false;
    formSelect(form, "border").value = composition?.border ?? "";
    populateExternalContent(composition?.content);
  }

  function populateExternalContent(content: SerializableContent | undefined): void {
    formSelect(form, "contentFormat").value = content === undefined
      ? "none" : typeof content === "string" ? "text" : "html";
    const external = form.elements.namedItem("externalContent");
    if (!(external instanceof HTMLTextAreaElement)) throw new TypeError("Missing external content input");
    external.value = typeof content === "string" ? content : content?.html ?? "";
  }

  function editorLabelValue(item: EditableCommand | null): string {
    if (item?.type === "block" || item?.type === "separator") return "";
    return item?.label ?? (options.contentMode ? "Row" : "New action");
  }

  function focusEditorField(
    typeInput: HTMLSelectElement,
    labelInput: HTMLInputElement | HTMLTextAreaElement
  ): void {
    if (typeInput.value === "separator") {
      typeInput.focus();
      return;
    }
    labelInput.focus();
    labelInput.select();
  }

  function syncEditorChrome(
    item: EditableCommand | null,
    typeInput: HTMLSelectElement
  ): void {
    const typeField = typeInput.closest("label");
    if (typeField instanceof HTMLElement) {
      typeField.hidden = Boolean(item && isFixedContentRoot(item));
    }
    deleteBtn.hidden = !item || isFixedContentRoot(item);
  }

  function openEditor(item: EditableCommand | null): void {
    editingId = item?.id ?? null;
    setRootEditorMode(false);
    appearanceDirty = false;
    if (item) {
      insertOwner = null;
      insertAsSibling = false;
    }
    const labelInput = formLabel(form);
    const typeInput = formSelect(form, "itemType");
    const actionItem = item && item.type !== "heading" && item.type !== "block"
      && item.type !== "separator"
      ? item : undefined;
    typeInput.value = item?.type ?? "action";
    editorTitle.textContent = editorHeading(item);
    dialog.setAttribute("aria-label", editorTitle.textContent);
    labelInput.value = editorLabelValue(item);
    populateActionEditor(actionItem);
    if (!item) addInlineAction({ icon: "●" });
    populateActionTypeEditor(item);
    populateBlockEditor(item);
    populateAppearanceOverrides();
    setEditorSection("general");
    syncEditorTypeFields(typeInput.value);
    syncEditorChrome(item, typeInput);
    dialog.showModal();
    focusEditorField(typeInput, labelInput);
  }

  function beginAdd(owner: string | undefined): void {
    if (!owner) return;
    if (options.onAdd) {
      options.onAdd(owner);
      return;
    }
    insertOwner = owner;
    insertAsSibling = owner !== "root" && !canOwnChildren(owner);
    openEditor(null);
  }

  function canOwnChildren(owner: string): boolean {
    if (owner === "root") return true;
    if (findTriggerHost(items, owner)?.trigger?.id === owner) return true;
    const found = findItem(items, owner);
    return Boolean(found && !found.triggerParent
      && childList(found.item, Boolean(options.contentMode)));
  }

  function createAddedItem(kind: BuilderAddKind): EditableItem {
    if (kind === "separator") return emptySeparator();
    if (kind === "heading") return emptyHeading();
    if (kind === "block") return emptyBlock();
    if (kind === "checkbox") {
      return { ...emptyItem("New checkbox"), type: "checkbox", checked: false };
    }
    if (kind === "radio") {
      return {
        ...emptyItem("New option"),
        type: "radio",
        checked: false,
        radioGroup: "default"
      };
    }
    if (kind === "submenu") {
      return { ...emptyItem("New submenu"), icon: "▸", subMenu: [] };
    }
    return emptyItem(options.contentMode ? "Row" : "New action");
  }

  function insertIntoOwner(ownerId: string, item: EditableItem): boolean {
    if (ownerId === "root") {
      items.push(item);
      return true;
    }
    const triggerHost = findTriggerHost(items, ownerId);
    if (triggerHost?.trigger?.id === ownerId) {
      triggerHost.trigger.items.push(item);
      return true;
    }
    const found = findItem(items, ownerId);
    if (!found || found.triggerParent) return false;
    if (canOwnChildren(ownerId)) {
      const children = childList(found.item, Boolean(options.contentMode));
      if (!children) return false;
      children.push(item);
      return true;
    }
    found.list.splice(found.index + 1, 0, item);
    return true;
  }

  function insertUnder(ownerId: string, kind: BuilderAddKind): void {
    const item = createAddedItem(kind);
    if (!insertIntoOwner(ownerId, item)) return;
    redraw();
    if (item.type !== "separator") openEditor(item);
  }

  function setTrigger(ownerId: string, kind: TriggerKind): void {
    const found = findItem(items, ownerId);
    if (!found || found.triggerParent) return;
    const host = found.item;
    if (host.type !== undefined && host.type !== "checkbox" && host.type !== "radio") {
      return;
    }
    host.trigger = emptyTrigger(kind);
    redraw();
    const first = host.trigger.items[0];
    if (first && first.type !== "separator") openEditor(first);
  }

  function setRootEditorSections(active: boolean): void {
    for (const name of ["general", "icons"] as const) {
      const section = form.querySelector<HTMLElement>(
        `.jsob-editor-sections [data-editor-section="${name}"]`
      );
      if (!section) continue;
      section.hidden = active;
      const radio = section.querySelector("input");
      if (radio instanceof HTMLInputElement) radio.disabled = active;
    }
  }

  function setRootEditorCopy(active: boolean): void {
    const intro = form.querySelector("[data-editor-intro]");
    if (intro) {
      intro.textContent = active
        ? "Configure this component. Its settings stay separate from its children."
        : "Configure the content and behavior of this item.";
    }
    const hint = form.querySelector(".jsob-appearance-hint");
    if (hint) {
      hint.textContent = active
        ? "These settings apply to this component only. They do not change its children. Leave a field empty to keep its current look."
        : "These settings apply to this element only. Leave a field empty to keep its current look.";
    }
  }

  function setRootEditorMode(active: boolean): void {
    editingRoot = active;
    setRootEditorSections(active);
    setRootEditorCopy(active);
  }

  function openRootEditor(): void {
    editingId = null;
    appearanceDirty = false;
    insertOwner = null;
    insertAsSibling = false;
    setRootEditorMode(true);
    editorTitle.textContent = `Edit ${title}`;
    dialog.setAttribute("aria-label", editorTitle.textContent);
    deleteBtn.hidden = true;
    formLabel(form).required = false;
    setEditorSection("appearance");
    dialog.showModal();
    form.querySelector<HTMLElement>('[data-appearance="theme"]')?.focus();
  }

  function editorHeading(item: EditableCommand | null): string {
    if (item?.type === "block") return "Edit block";
    if (item?.type === "separator") return "Edit separator";
    if (options.contentMode) return item ? "Edit row" : "New row";
    return item ? "Edit item" : "New action";
  }

  function isFixedContentRoot(item: EditableItem): boolean {
    return options.contentMode === "row" && item === items[0];
  }

  function addInlineAction(action?: PublicRowIcon): void {
    inlineActionsHost.appendChild(
      createInlineActionRow(action, Boolean(options.contentMode))
    );
  }

  function readInlineActions(): PublicRowIcon[] | undefined {
    const actions: PublicRowIcon[] = [];
    for (const row of inlineActionsHost.querySelectorAll<HTMLElement>("[data-inline-action]")) {
      const action = readInlineAction(row);
      if (!action) return undefined;
      actions.push(action);
    }
    return actions;
  }

  function readInlineAction(row: HTMLElement): PublicRowIcon | undefined {
    const icon = readInlineActionIcon(row);
    if (icon === undefined) return undefined;
    const name = queryInput(row, "[data-inline-name]").value.trim();
    const position = querySelect(row, "[data-inline-position]").value;
    if (!name) return { icon, ...(position === "right" ? { position: "right" } : {}) };
    return readInteractiveInlineAction(row, name, icon, position);
  }

  function readInteractiveInlineAction(
    row: HTMLElement,
    name: string,
    icon: NonNullable<ReturnType<typeof writeIcon>>,
    position: string
  ): PublicRowIcon | undefined {
    const label = queryInput(row, "[data-inline-label]");
    if (!validateRequiredInputs([label])) return undefined;
    const options: {
      position?: "left";
      showLabel?: true;
      disabled?: true;
      closeOnActivate?: true;
    } = {};
    if (position === "left") options.position = "left";
    if (queryInput(row, "[data-inline-show-label]").checked) {
      options.showLabel = true;
    }
    if (queryInput(row, "[data-inline-disabled]").checked) {
      options.disabled = true;
    }
    if (queryInput(row, "[data-inline-close]").checked) {
      options.closeOnActivate = true;
    }
    return {
      name,
      label: label.value.trim(),
      icon,
      ...options
    };
  }

  function readInlineActionIcon(row: HTMLElement): ReturnType<typeof writeIcon> {
    const iconText = queryInput(row, "[data-inline-icon-text]");
    const iconClass = queryInput(row, "[data-inline-icon-class]");
    const icon = writeIcon(iconText.value, iconClass.value);
    if (icon !== undefined) return icon;
    iconText.setCustomValidity("Enter a symbol or CSS class.");
    iconText.reportValidity();
    return undefined;
  }

  function setOptionalFields(
    name: "shortcut" | "badge" | "link",
    enabled: boolean
  ): void {
    const fields = query(form, `[data-${name}-fields]`);
    if (!(fields instanceof HTMLFieldSetElement)) {
      throw new TypeError(`Missing ${name} controls`);
    }
    fields.disabled = !enabled;
    formInput(form, `${name}Enabled`).checked = enabled;
  }

  function readBadge(data: FormData, existing?: MenuBadge): MenuBadge | undefined {
    if (data.get("badgeEnabled") !== "on") return undefined;
    const text = formText(data, "badgeText");
    const color = formText(data, "badgeColor");
    const backgroundColor = formText(data, "badgeBackgroundColor");
    const ariaLabel = formText(data, "badgeAriaLabel");
    const originalText = existing?.text;
    const resolvedText = originalText !== undefined && String(originalText) === text
      ? originalText : text;
    return {
      ...(text ? { text: resolvedText } : {}),
      ...(color ? { color } : {}),
      ...(backgroundColor ? { backgroundColor } : {}),
      ...(ariaLabel ? { ariaLabel } : {})
    };
  }

  function validateBadgeColor(input: HTMLInputElement, name: string): boolean {
    const value = input.value.trim();
    let valid = true;
    if (value) {
      try {
        validateColor(value, name);
      } catch {
        valid = false;
      }
    }
    input.setCustomValidity(valid ? "" : "Enter a valid CSS color.");
    if (valid) return true;
    input.reportValidity();
    return false;
  }

  function validateBadgeColors(): boolean {
    for (const name of ["badgeColor", "badgeBackgroundColor"]) {
      const input = form.elements.namedItem(name);
      if (!(input instanceof HTMLInputElement)) throw new TypeError(`Missing ${name}`);
      if (!validateBadgeColor(input, name)) return false;
    }
    return true;
  }

  function setEditorSection(section: "general" | "icons" | "appearance"): void {
    for (const panel of form.querySelectorAll<HTMLElement>("[data-editor-panel]")) {
      panel.hidden = panel.dataset.editorPanel !== section;
    }
    const radio = form.querySelector<HTMLInputElement>(
      `input[name="editorSection"][value="${section}"]`
    );
    if (!radio) throw new TypeError(`Missing ${section} editor section`);
    radio.checked = true;
    if (section === "appearance") populateAppearanceOverrides();
  }

  function syncEditorSectionAvailability(structural: boolean): void {
    const iconsRadio = form.querySelector<HTMLInputElement>(
      'input[name="editorSection"][value="icons"]'
    );
    const iconsTab = iconsRadio?.closest("label");
    if (!iconsRadio || !(iconsTab instanceof HTMLElement)) {
      throw new TypeError("Missing icons editor section");
    }
    if (structural && iconsRadio.checked) setEditorSection("general");
    iconsTab.hidden = structural;
    iconsRadio.disabled = structural;
  }

  function appearanceOverridesRoot(): HTMLElement | null {
    return form.querySelector<HTMLElement>("[data-appearance-overrides]");
  }

  function itemSpacing(
    item: EditableCommand | undefined,
    name: "padding" | "margin"
  ): string {
    if (!item || item.type === "heading" || item.type === "separator") return "";
    return item[name] ?? "";
  }

  function spacingValue(
    root: ParentNode,
    name: "padding" | "margin"
  ): string | undefined {
    const input = root.querySelector<HTMLInputElement>(`[data-appearance="${name}"]`);
    if (!input) throw new TypeError(`Missing ${name}`);
    const value = input.value.trim();
    let valid = true;
    if (value) {
      try {
        validateSpacing(value, name);
      } catch {
        valid = false;
      }
    }
    input.setCustomValidity(valid ? "" : `Enter valid CSS ${name}, for example 0.75rem 1rem.`);
    return valid && value ? value : undefined;
  }

  function editedItem(): EditableCommand | undefined {
    const found = editingId ? findItem(items, editingId) : null;
    if (!found || found.triggerParent) return undefined;
    return found.item;
  }

  function populateAppearanceSpacing(
    root: HTMLElement,
    overrides: ElementAppearance
  ): void {
    for (const name of ["padding", "margin"] as const) {
      const control = root.querySelector<HTMLInputElement>(`[data-appearance="${name}"]`);
      if (!control) throw new TypeError(`Missing ${name}`);
      control.value = overrides[name] ?? itemSpacing(editedItem(), name);
      control.setCustomValidity("");
    }
  }

  function populateAppearanceColors(root: HTMLElement, style: MenuItemStyle): void {
    const borderWidth = root.querySelector<HTMLInputElement>(
      '[data-appearance-style="borderWidth"]'
    );
    if (!borderWidth) throw new TypeError("Missing borderWidth");
    borderWidth.value = style.borderWidth === undefined ? "" : String(style.borderWidth);
    for (const key of styleColorNames) {
      const control = root.querySelector<HTMLInputElement>(
        `[data-appearance-style="${key}"]`
      );
      if (!control) throw new TypeError(`Missing ${key}`);
      control.value = typeof style[key] === "string" ? style[key] : "";
      syncColorPicker(control);
    }
  }

  function populateAppearanceFlags(root: HTMLElement, style: MenuItemStyle): void {
    for (const key of ["bold", "italic", "underline"] as const) {
      const control = appearanceFlagInput(root, key);
      if (!control) throw new TypeError(`Missing ${key}`);
      control.checked = style[key] === true;
    }
  }

  function populateAppearanceOverrides(): void {
    const root = appearanceOverridesRoot();
    if (!root) return;
    const overrides = editingRoot ? rootAppearance : editedItem()?.appearance ?? {};
    const style = overrides.style ?? {};
    const theme = root.querySelector<HTMLSelectElement>('[data-appearance="theme"]');
    const sizeControl = root.querySelector<HTMLSelectElement>('[data-appearance="size"]');
    const radiusControl = root.querySelector<HTMLInputElement>('[data-appearance="radius"]');
    const truncate = appearanceFlagInput(root, "truncateLabels");
    const closeLeave = appearanceFlagInput(root, "closeOnMouseLeave");
    if (!theme || !sizeControl || !radiusControl || !truncate || !closeLeave) {
      throw new TypeError("Missing appearance override controls");
    }
    theme.value = overrides.theme ?? "";
    sizeControl.value = overrides.size ?? "";
    populateAppearanceSpacing(root, overrides);
    const radius = appearancePresetRadiusPx(overrides.radius);
    radiusControl.value = radius === undefined ? "" : String(Math.round(radius));
    truncate.checked = overrides.wrapLabels !== true;
    closeLeave.checked = overrides.closeOnMouseLeave !== false;
    populateAppearanceColors(root, style);
    populateAppearanceFlags(root, style);
  }

  function readAppearanceSpacing(root: HTMLElement, next: ElementAppearance): void {
    for (const name of ["padding", "margin"] as const) {
      const spacing = spacingValue(root, name);
      if (spacing) next[name] = spacing;
    }
  }

  function readAppearanceStyle(root: HTMLElement): MenuItemStyle {
    const style: MenuItemStyle = {};
    for (const key of styleColorNames) {
      const value = root.querySelector<HTMLInputElement>(
        `[data-appearance-style="${key}"]`
      )?.value.trim();
      if (value) style[key] = value;
    }
    for (const key of ["bold", "italic", "underline"] as const) {
      if (appearanceFlagInput(root, key)?.checked) style[key] = true;
    }
    const borderWidth = root.querySelector<HTMLInputElement>(
      '[data-appearance-style="borderWidth"]'
    )?.value;
    if (borderWidth) style.borderWidth = Number(borderWidth);
    return style;
  }

  function readAppearanceThemeSize(
    root: HTMLElement,
    next: ElementAppearance
  ): void {
    const theme = root.querySelector<HTMLSelectElement>('[data-appearance="theme"]')?.value;
    if (
      theme === "none" ||
      theme === "default" ||
      theme === "glass" ||
      theme === "octolo" ||
      theme === "octolo-primary" ||
      theme === "octolo-secondary"
    ) {
      next.theme = theme;
    }
    const sizeValue = root.querySelector<HTMLSelectElement>('[data-appearance="size"]')
      ?.value;
    if (sizeValue === "small" || sizeValue === "normal" || sizeValue === "large") {
      next.size = sizeValue;
    }
    const radiusRaw = root.querySelector<HTMLInputElement>('[data-appearance="radius"]')
      ?.value;
    if (radiusRaw) next.radius = `${Number(radiusRaw)}px`;
  }

  function readAppearanceOverrides(): ElementAppearance {
    const root = appearanceOverridesRoot();
    if (!root) return {};
    const next: ElementAppearance = {};
    readAppearanceThemeSize(root, next);
    readAppearanceSpacing(root, next);
    const truncate = appearanceFlagInput(root, "truncateLabels");
    if (truncate) next.wrapLabels = !truncate.checked;
    const closeLeave = appearanceFlagInput(root, "closeOnMouseLeave");
    if (closeLeave) next.closeOnMouseLeave = closeLeave.checked;
    const style = readAppearanceStyle(root);
    if (Object.keys(style).length) next.style = style;
    return next;
  }

  function commitAppearanceOverrides(): void {
    appearanceDirty = true;
    const appearance = readAppearanceOverrides();
    if (editingRoot) {
      rootAppearance = appearance;
      redraw();
      return;
    }
    const item = editedItem();
    if (!item) return;
    item.appearance = appearance;
    syncLayoutSpacing(item, appearance);
    redraw();
  }

  function syncLayoutSpacing(
    item: EditableCommand,
    appearance: ElementAppearance
  ): void {
    if (!options.contentMode || item.type === "heading" || item.type === "separator") {
      return;
    }
    if (appearance.padding) item.padding = appearance.padding;
    else delete item.padding;
    if (appearance.margin) item.margin = appearance.margin;
    else delete item.margin;
  }

  function syncEditorTypeFields(type: string): void {
    const heading = type === "heading";
    const block = type === "block";
    const separator = type === "separator";
    const structural = heading || block || separator;
    syncEditorSectionAvailability(structural);
    for (const field of form.querySelectorAll("[data-item-field]")) {
      if (field instanceof HTMLElement) field.hidden = structural;
    }
    const labelField = query(form, "[data-label-field]");
    if (labelField instanceof HTMLElement) labelField.hidden = block || separator;
    formLabel(form).required = heading || (!block && !separator && !options.contentMode);
    setFieldsHidden("[data-content-fields]", !options.contentMode || heading || separator);
    const checkedField = query(form, "[data-checked-field]");
    const fileInputField = query(form, "[data-file-input-field]");
    const radioGroupField = query(form, "[data-radio-group-field]");
    const inlineField = query(form, "[data-inline-field]");
    if (!(inlineField instanceof HTMLFieldSetElement)) throw new TypeError("Missing inline action controls");
    inlineField.disabled = structural;
    setFieldsHidden("[data-link-field]", type !== "action");
    setFieldsHidden("[data-block-field]", !block);
    checkedField.hidden = type === "action" || structural;
    fileInputField.hidden = type !== "action";
    radioGroupField.hidden = type !== "radio";
  }

  function setFieldsHidden(selector: string, hidden: boolean): void {
    for (const field of form.querySelectorAll(selector)) {
      if (field instanceof HTMLElement) field.hidden = hidden;
    }
  }

  function readActionBase(
    data: FormData,
    id: string,
    label: string,
    badge: MenuBadge | undefined,
    icons: PublicRowIcon[]
  ): EditableActionItem {
    const shortcut = formText(data, "shortcut");
    const detail = formText(data, "detail");
    return {
      id,
      label,
      ...(data.get("disabled") === "on" ? { disabled: true } : {}),
      ...(shortcut ? { shortcut } : {}),
      ...(detail ? { detail } : {}),
      ...(data.get("danger") === "on" ? { danger: true } : {}),
      ...(badge !== undefined ? { badge } : {}),
      ...(icons.length > 0 ? { icons } : {})
    };
  }

  function readEditedCommand(
    data: FormData,
    existing: EditableItem | undefined,
    icons: PublicRowIcon[]
  ): EditableCommand {
    const itemType = data.get("itemType");
    const label = editedLabel(data);
    const id = existing?.id ?? emptyItem(label).id;
    if (itemType === "heading") {
      return assignAppearance({ type: "heading", id, label }, existing);
    }
    if (itemType === "separator") {
      return assignAppearance({ type: "separator", id }, existing);
    }
    if (itemType === "block") {
      return assignAppearance(readEditedBlock(data, id, existing), existing);
    }
    const badge = readBadge(
      data, existing && "badge" in existing ? existing.badge : undefined
    );
    const base = readActionBase(data, id, label, badge, icons);
    const checked = data.get("checked") === "on";
    if (itemType === "checkbox") {
      return assignAppearance({ ...base, type: "checkbox", checked }, existing);
    }
    if (itemType === "radio") {
      return assignAppearance({
        ...base, type: "radio", checked,
        radioGroup: formText(data, "radioGroup") || "default"
      }, existing);
    }
    return assignAppearance(readEditedAction(data, base, existing), existing);
  }

  function assignAppearance<T extends EditableCommand>(
    command: T,
    existing: EditableItem | undefined
  ): T {
    if (!appearanceDirty && !existing?.appearance) return command;
    const appearance = readAppearanceOverrides();
    const next = { ...command, appearance };
    syncLayoutSpacing(next, appearance);
    return next;
  }

  function editedLabel(data: FormData): string {
    return formText(data, "label") || (options.contentMode ? "" : "Untitled");
  }

  function readEditedBlock(
    data: FormData,
    id: string,
    existing: EditableItem | undefined
  ): Extract<EditableItem, { type: "block" }> {
    const linesText = formText(data, "lines");
    return {
      type: "block",
      id,
      ...readComposition(data, existing),
      ...(linesText ? { lines: Number(linesText) } : {}),
      items: existing?.type === "block" ? existing.items : []
    };
  }

  function readComposition(
    data: FormData,
    existing: EditableItem | undefined
  ): LayoutOptions & { content?: SerializableContent } {
    if (!options.contentMode) return {};
    const className = existing && "className" in existing ? existing.className : undefined;
    const border = (["top", "right", "bottom", "left", "all"] as const)
      .find((edge) => edge === data.get("border"));
    return {
      ...(border ? { border } : {}),
      ...(className !== undefined ? { className } : {}),
      ...(data.get("grow") === "on" ? { grow: true } : {}),
      ...(data.get("scroll") === "on" ? { scroll: true } : {}),
      ...externalContentFields(data)
    };
  }

  function readEditedAction(
    data: FormData,
    base: EditableActionItem,
    existing: EditableItem | undefined
  ): EditableActionItem {
    const href = safeHref(formText(data, "href"));
    const target = formText(data, "target");
    const safeTarget = target ? sanitizeLinkTarget(target) : "";
    return {
      ...base,
      ...readComposition(data, existing),
      ...(data.get("input") === "on" ? { input: true } : {}),
      ...(href ? { href } : {}),
      ...(safeTarget && safeTarget !== "_self" ? { target: safeTarget } : {}),
      ...(existing?.type === undefined && existing?.subMenu
        ? { subMenu: existing.subMenu } : {}),
      ...(existing?.type === undefined && existing?.items
        ? { items: existing.items } : {})
    };
  }

  function validateBlockLines(data: FormData): boolean {
    if (data.get("itemType") !== "block") return true;
    const text = formText(data, "lines");
    if (!text) return true;
    const lines = Number(text);
    const input = formInput(form, "lines");
    const valid = Number.isInteger(lines) && lines >= 1;
    input.setCustomValidity(valid ? "" : "Enter an integer of at least 1.");
    if (!valid) input.reportValidity();
    return valid;
  }

  function resetEditorSession(): void {
    editingId = null;
    editingRoot = false;
    insertOwner = null;
    insertAsSibling = false;
  }

  function saveRootEditor(event: Event): void {
    event.preventDefault();
    rootAppearance = readAppearanceOverrides();
    editingRoot = false;
    dialog.close();
    redraw();
  }

  function saveItemEditor(event: Event): void {
    event.preventDefault();
    const data = new FormData(form);
    const itemType = data.get("itemType");
    const structural = itemType === "heading" || itemType === "block"
      || itemType === "separator";
    if (!structural && data.get("badgeEnabled") === "on" && !validateBadgeColors()) return;
    const inlineActions = structural ? [] : readInlineActions();
    if (!inlineActions || !validateBlockLines(data)) return;
    const existing = editingId ? findItem(items, editingId)?.item : undefined;
    const updated = readEditedCommand(data, existing, inlineActions);
    saveEditedCommand(updated);
    editingId = null;
    insertOwner = null;
    insertAsSibling = false;
    dialog.close();
    redraw();
  }

  form.addEventListener("submit", (event) => {
    const submitter = event.submitter;
    const value =
      submitter instanceof HTMLButtonElement ? submitter.value : "cancel";
    if (value !== "save") {
      event.preventDefault();
      resetEditorSession();
      dialog.close();
      return;
    }
    if (editingRoot) {
      saveRootEditor(event);
      return;
    }
    saveItemEditor(event);
  });

  let invalidSectionSelected = false;
  form.addEventListener("invalid", (event) => {
    if (invalidSectionSelected) return;
    if (!(event.target instanceof HTMLElement)) return;
    const panel = event.target.closest<HTMLElement>("[data-editor-panel]");
    if (panel?.dataset.editorPanel === "general") setEditorSection("general");
    if (panel?.dataset.editorPanel === "icons") setEditorSection("icons");
    invalidSectionSelected = true;
    queueMicrotask(() => { invalidSectionSelected = false; });
  }, true);

  function insertNewEditedCommand(updated: EditableCommand): void {
    const owner = insertOwner ?? "root";
    const asSibling = insertAsSibling;
    insertOwner = null;
    insertAsSibling = false;
    if (asSibling && owner !== "root") {
      const found = findItem(items, owner);
      if (found && !found.triggerParent) {
        found.list.splice(found.index + 1, 0, updated);
        return;
      }
    }
    if (!insertIntoOwner(owner, updated)) items.push(updated);
  }

  function saveEditedCommand(updated: EditableCommand): void {
    if (!editingId) {
      insertNewEditedCommand(updated);
      return;
    }
    const found = findItem(items, editingId);
    if (found && !found.triggerParent) found.list[found.index] = updated;
  }

  deleteBtn.addEventListener("click", () => {
    if (!editingId) return;
    removeItem(items, editingId);
    editingId = null;
    dialog.close();
    redraw();
  });

  function handleColorChange(target: HTMLInputElement | HTMLSelectElement): boolean {
    if (!(target instanceof HTMLInputElement)) return false;
    if (target.dataset.colorFor) {
      const input = target.parentElement?.querySelector<HTMLInputElement>('input[type="text"]');
      if (!input) throw new TypeError(`Missing ${target.dataset.colorFor}`);
      input.value = target.value;
      input.setCustomValidity("");
      if (styleControls.contains(target)) updateItemStyle();
      return true;
    }
    if (target.parentElement?.classList.contains("jsob-color-control")) {
      syncColorPicker(target);
    }
    return false;
  }

  function updateRadiusInput(): void {
    const value = radiusInput.value.trim();
    try {
      if (value) validateRadius(value);
      setRadius(value || undefined);
    } catch {
      radiusInput.setCustomValidity("Enter a valid CSS border radius.");
      radiusInput.reportValidity();
    }
  }

  const controlChanges = new Map<HTMLElement, () => void>([
    [wrapLabelsInput, () => setWrapLabels(wrapLabelsInput.checked)],
    [closeOnMouseLeaveInput, () => setCloseOnMouseLeave(closeOnMouseLeaveInput.checked)],
    [radiusInput, updateRadiusInput],
    [themeSelect, () => setTheme(themeSelect.value)],
    [sizeSelect, () => setSize(normalizeSize(sizeSelect.value))]
  ]);

  for (const name of ["shortcut", "badge", "link"] as const) {
    const toggle = formInput(form, `${name}Enabled`);
    controlChanges.set(toggle, () => setOptionalFields(name, toggle.checked));
  }

  for (const section of ["general", "icons", "appearance"] as const) {
    const radio = form.querySelector<HTMLInputElement>(
      `input[name="editorSection"][value="${section}"]`
    );
    if (!radio) {
      if (section === "appearance") continue;
      throw new TypeError(`Missing ${section} editor section`);
    }
    controlChanges.set(radio, () => setEditorSection(section));
  }

  function handleColorPresetChange(): void {
    const preset = appearanceColorPreset(colorPresetSelect.value);
    if (preset) applyColorPreset(preset);
    else syncColorPresetSelect();
  }

  function handleMappedControl(target: HTMLInputElement | HTMLSelectElement): boolean {
    const changeControl = controlChanges.get(target);
    if (!changeControl) return false;
    changeControl();
    syncColorPresetSelect();
    return true;
  }

  function handleStyleRootChange(target: HTMLInputElement | HTMLSelectElement): boolean {
    if (!styleControls.contains(target)) return false;
    updateItemStyle();
    return true;
  }

  function handleNamedRootChange(target: HTMLInputElement | HTMLSelectElement): boolean {
    if (target.name === "colorScheme") {
      setColorScheme(normalizeScheme(target.value));
      return true;
    }
    if (target.name === "itemType") {
      syncEditorTypeFields(target.value);
      return true;
    }
    return false;
  }

  function handleRootChange(target: HTMLInputElement | HTMLSelectElement): void {
    if (target === colorPresetSelect) {
      handleColorPresetChange();
      return;
    }
    if (handleColorChange(target)) {
      if (appearanceOverridesRoot()?.contains(target)) commitAppearanceOverrides();
      return;
    }
    if (handleMappedControl(target)) return;
    if (handleStyleRootChange(target) || handleNamedRootChange(target)) return;
    if (appearanceOverridesRoot()?.contains(target)) commitAppearanceOverrides();
  }

  const onEditorHostChange = (event: Event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    handleRootChange(target);
  };
  root.addEventListener("change", onEditorHostChange);
  form.addEventListener("change", onEditorHostChange);

  form.addEventListener("input", (event) => {
    const target = event.target;
    if (
      target instanceof HTMLInputElement &&
      (target.name === "badgeColor" || target.name === "badgeBackgroundColor" || target.name === "lines")
    ) {
      target.setCustomValidity("");
    }
    if (target instanceof HTMLInputElement && target.closest("[data-inline-action]")) {
      for (const input of target.closest("[data-inline-action]")?.querySelectorAll("input") ?? []) {
        input.setCustomValidity("");
      }
    }
  });

  radiusInput.addEventListener("input", () => radiusInput.setCustomValidity(""));
  for (const name of ["padding", "margin"] as const) {
    const appearanceInput = form.querySelector<HTMLInputElement>(
      `[data-appearance="${name}"]`
    );
    appearanceInput?.addEventListener("input", () => {
      const spacing = appearanceInput.value.trim();
      let valid = true;
      if (spacing) {
        try {
          validateSpacing(spacing, name);
        } catch {
          valid = false;
        }
      }
      appearanceInput.setCustomValidity(
        valid ? "" : `Enter valid CSS ${name}, for example 0.75rem 1rem.`
      );
    });
  }

  function moveSelected(id: string | undefined, direction: -1 | 1): void {
    if (!id) return;
    moveItem(items, id, direction);
    redraw();
  }

  const clickActions: Record<string, (target: HTMLElement) => void> = {
    "add-inline-action": () => addInlineAction(),
    "remove-inline-action": (target) => {
      target.closest("[data-inline-action]")?.remove();
    },
    add(target) {
      beginAdd(target.dataset.add);
    },
    edit(target) {
      const id = target.dataset.edit;
      if (!id) return;
      if (id === "root") {
        openRootEditor();
        return;
      }
      const triggerHost = findTriggerHost(items, id);
      if (triggerHost?.trigger?.id === id) {
        const first = triggerHost.trigger.items[0];
        if (first && first.type !== "separator") openEditor(first);
        return;
      }
      const found = findItem(items, id);
      if (found && !found.triggerParent) openEditor(found.item);
    },
    up: (target) => moveSelected(target.dataset.up, -1),
    down: (target) => moveSelected(target.dataset.down, 1),
    remove(target) {
      if (!target.dataset.remove) return;
      removeItem(items, target.dataset.remove);
      redraw();
    }
  };

  function onContainerClick(event: MouseEvent): void {
    if (!(event.target instanceof Element)) return;
    for (const [action, handle] of Object.entries(clickActions)) {
      const target = event.target.closest(`[data-${action}]`);
      if (!(target instanceof HTMLElement)) continue;
      handle(target);
      return;
    }
  }
  container.addEventListener("click", onContainerClick);
  form.addEventListener("click", onContainerClick);

  applyDocumentScheme();
  redraw();

  return {
    getItems: () => toPublic(items),
    getRootAppearance: () => ({
      ...rootAppearance,
      ...(rootAppearance.style ? { style: { ...rootAppearance.style } } : {})
    }),
    getItemStyle: () => ({ ...itemStyle }),
    getRadius: () => radius,
    getWrapLabels: () => wrapLabels,
    getCloseOnMouseLeave: () => closeOnMouseLeave,
    setItems(next: PublicMenuItem[]) {
      validateContentItems(next, options.contentMode);
      items = cloneItems(next);
      redraw();
    },
    setTheme,
    setSize,
    setRadius,
    setColorScheme,
    setWrapLabels,
    setCloseOnMouseLeave,
    insertUnder,
    setTrigger,
    destroy() {
      if (appearanceFlagsForm) destroyForm(appearanceFlagsForm);
      appearanceFlagsForm = null;
      container.removeEventListener("click", onContainerClick);
      form.removeEventListener("click", onContainerClick);
      root.removeEventListener("change", onEditorHostChange);
      form.removeEventListener("change", onEditorHostChange);
      darkPreference.removeEventListener("change", onSystemColorSchemeChange);
      for (const unbind of previewBindings) unbind();
      previewBindings = [];
      menu?.destroy();
      menu = null;
      overlayDialog.destroy();
      container.innerHTML = "";
      if (previousDocumentScheme === undefined) {
        delete document.documentElement.dataset.jsoColorScheme;
      } else {
        document.documentElement.dataset.jsoColorScheme = previousDocumentScheme;
      }
    }
  };
}
