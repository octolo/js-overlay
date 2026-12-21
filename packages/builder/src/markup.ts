import { escapeText, sanitizeHref } from "@octolo/js-overlay";
import type { FormConfig } from "@octolo/js-dynamic-form";
import type {
  ColorScheme,
  MenuItemStyle,
  MenuSize,
  PublicRowIcon
} from "@octolo/js-overlay";
import {
  appearanceColorPresets,
  matchAppearanceColorPreset
} from "./appearance-presets.ts";
import { readIconFields } from "./model.ts";
import { queryInput } from "./query.ts";
import type { OverlayBuilderOptions, OverlayBuilderTheme } from "./types.ts";

function safeHref(value: unknown): string {
  return sanitizeHref(String(value ?? "")) ?? "";
}

const styleColorNames = [
  "background", "borderColor", "color", "hoverBackground", "hoverColor"
] as const;

export const DEFAULT_THEMES: OverlayBuilderTheme[] = [
  { value: "none", label: "No theme" },
  { value: "default", label: "Default" },
  { value: "glass", label: "Glass" }
];

export function createInlineActionRow(
  action: PublicRowIcon | undefined,
  contentMode: boolean
): HTMLFieldSetElement {
  const icon = readIconFields(action?.icon);
  const interactive = action?.name !== undefined;
  const row = document.createElement("fieldset");
  row.dataset.inlineAction = "true";
  row.innerHTML = inlineActionMarkup(action, icon, interactive, contentMode);
  const actionOptions = row.querySelector("fieldset");
  const name = queryInput(row, "[data-inline-name]");
  if (!actionOptions) throw new TypeError("Missing icon action options");
  name.addEventListener("input", () => {
    actionOptions.hidden = !name.value.trim();
    actionOptions.disabled = actionOptions.hidden;
  });
  return row;
}

export function inlineActionMarkup(
  action: PublicRowIcon | undefined,
  icon: ReturnType<typeof readIconFields>,
  interactive: boolean,
  contentMode: boolean
): string {
  const interactiveAction = action && action.name !== undefined
    ? action : undefined;
  const position = action?.position ?? (interactive ? "right" : "left");
  const closeTarget = contentMode ? "overlay" : "menu";
  const optionsState = interactive ? "" : " hidden disabled";
  const actionLabel = interactiveAction?.label ?? "";
  const disabledState = interactiveAction?.disabled ? " checked" : "";
  const showLabelState = interactiveAction?.showLabel ? " checked" : "";
  const closeState = interactiveAction?.closeOnActivate ? " checked" : "";
  return `<legend>Icon</legend>
    <label>Symbol<input data-inline-icon-text type="text" value="${escapeText(icon.text)}"></label>
    <label>CSS class<input data-inline-icon-class type="text" value="${escapeText(icon.className)}"></label>
    <label>Position<select data-inline-position>
      <option value="left"${position === "left" ? " selected" : ""}>Before text</option>
      <option value="right"${position === "right" ? " selected" : ""}>After text</option>
    </select></label>
    <label>Action name (optional)<input data-inline-name type="text" value="${escapeText(action?.name ?? "")}"></label>
    <fieldset data-icon-action-options${optionsState}>
      <legend>Action options</legend>
      <label>Accessible label<input data-inline-label type="text" value="${escapeText(actionLabel)}"></label>
      <label class="jsob-switch"><input data-inline-disabled type="checkbox"${disabledState}> Disabled</label>
      <label class="jsob-switch"><input data-inline-show-label type="checkbox"${showLabelState}> Show button label</label>
      <label class="jsob-switch"><input data-inline-close type="checkbox"${closeState}> Close ${closeTarget} on activation</label>
    </fieldset>
    <button type="button" data-remove-inline-action>Remove icon</button>`;
}

export function structureHeading(options: OverlayBuilderOptions, name: string): string {
  const href = safeHref(options.structureTitleHref);
  const title = escapeText(options.structureTitle || name);
  if (href) {
    return `<h2><a href="${escapeText(href)}" title="Back to presets">‹ ${title}</a></h2>`;
  }
  return `<h2>${title}</h2>`;
}

export function themeOptions(themes: OverlayBuilderTheme[], selected: string): string {
  return themes
    .map((theme) => {
      const current = theme.value === selected ? " selected" : "";
      return `<option value="${escapeText(theme.value)}"${current}>${escapeText(theme.label)}</option>`;
    })
    .join("");
}

export function sizeOptions(selected: MenuSize): string {
  return [
    { value: "large", label: "Large" },
    { value: "normal", label: "Normal" },
    { value: "small", label: "Small" }
  ]
    .map((size) => {
      const current = size.value === selected ? " selected" : "";
      return `<option value="${size.value}"${current}>${size.label}</option>`;
    })
    .join("");
}

export function schemeButtons(selected: ColorScheme): string {
  return [
    { value: "auto", label: "Automatic" },
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" }
  ]
    .map((scheme) => {
      const checked = scheme.value === selected ? " checked" : "";
      return `<label><input type="radio" name="colorScheme" value="${scheme.value}"${checked}> ${scheme.label}</label>`;
    })
    .join("");
}

export function colorControl(label: string, name: string, value = "", placeholder = "Default"): string {
  return `<label>${label}<span class="jsob-color-control">
    <input type="text" name="${name}" value="${escapeText(value)}" placeholder="${placeholder}" aria-label="${label}">
    <input type="color" data-color-for="${name}" aria-label="Choose ${label.toLowerCase()}">
  </span></label>`;
}

export function surfaceColorControl(
  label: string,
  name: typeof styleColorNames[number],
  style: MenuItemStyle,
  placeholder = "Theme default"
): string {
  return `<div class="jsob-surface-color" data-surface-color="${name}">
    ${colorControl(label, name, style[name], placeholder)}
  </div>`;
}

export function colorPresetOptions(selected: string): string {
  return [
    `<option value=""${selected === "" ? " selected" : ""}>Custom / none</option>`,
    ...appearanceColorPresets.map((preset) =>
      `<option value="${escapeText(preset.id)}"${
        selected === preset.id ? " selected" : ""
      }>${escapeText(preset.title)}</option>`
    )
  ].join("");
}

export function itemStyleControls(
  style: MenuItemStyle,
  selectedPreset = ""
): string {
  const checked = (value?: boolean) => value ? " checked" : "";
  return `<fieldset data-item-style>
    <legend>Item style</legend>
    <div class="jsob-theme-controls jsob-color-preset">
      <label>Color preset<select name="colorPreset" data-color-preset
        aria-label="Color preset">${colorPresetOptions(selectedPreset)}</select></label>
    </div>
    <div class="jsob-style-flags">
      <label><input type="checkbox" name="bold"${checked(style.bold)}> Bold</label>
      <label><input type="checkbox" name="italic"${checked(style.italic)}> Italic</label>
      <label><input type="checkbox" name="underline"${checked(style.underline)}> Underline</label>
    </div>
    <div class="jsob-theme-controls">
      ${colorControl("Primary color", "primaryColor", "", "#rrggbb")}
      ${colorControl("Secondary color", "secondaryColor", "", "#rrggbb")}
    </div>
    <small>The primary color is the menu background; the secondary influences the text and accents. Either color can be used alone.</small>
    <div class="jsob-theme-controls jsob-surface-colors">
      ${surfaceColorControl("Background", "background", style)}
      ${surfaceColorControl("Border and separator", "borderColor", style)}
      ${surfaceColorControl("Text color", "color", style)}
      ${surfaceColorControl("Hover background", "hoverBackground", style)}
      ${surfaceColorControl("Hover text color", "hoverColor", style)}
    </div>
    <small>Color may be empty. Glass and default themes own surface opacity and blur.</small>
  </fieldset>`;
}

export function appearanceFlagsConfig(): FormConfig {
  const flags = [
    ["truncateLabels", "Truncate titles and subtitles"],
    ["closeOnMouseLeave", "Close when pointer leaves menu"],
    ["bold", "Bold"],
    ["italic", "Italic"],
    ["underline", "Underline"]
  ] as const;
  return {
    fields: [{
      type: "row",
      class: "jdf-fit",
      fields: flags.map(([name, label]) => ({
        type: "field",
        inputType: "checkbox",
        name,
        label,
        hideLabel: true
      }))
    }]
  };
}

export function appearanceFlagInput(root: ParentNode, name: string): HTMLInputElement | null {
  const input = root.querySelector(`[data-appearance-flags] input[name="${name}"]`);
  return input instanceof HTMLInputElement ? input : null;
}

export function appearanceOverridesPanel(): string {
  const themeOptions = ([
    ["", "Default"], ["none", "No theme"], ["default", "Default"],
    ["glass", "Glass"]
  ] as const).map(([value, label]) =>
    `<option value="${escapeText(value)}">${escapeText(label)}</option>`
  ).join("");
  const sizeOptionsHtml = ([
    ["", "Default"], ["small", "Small"], ["normal", "Normal"],
    ["large", "Large"]
  ] as const).map(([value, label]) =>
    `<option value="${escapeText(value)}">${escapeText(label)}</option>`
  ).join("");
  const colorFields = ([
    ["background", "Background"],
    ["borderColor", "Border"],
    ["color", "Text"],
    ["hoverBackground", "Hover background"],
    ["hoverColor", "Hover text"]
  ] as const).map(([name, label]) => `
    <label>${label}
      <span class="jsob-color-control">
        <input type="text" data-appearance-style="${name}"
          aria-label="Override ${label.toLowerCase()}"
          placeholder="Default" spellcheck="false">
        <input type="color" data-color-for="appearance-${name}"
          aria-label="Choose ${label.toLowerCase()}">
      </span>
    </label>`).join("");
  return `
        <div class="jsob-editor-panel" data-editor-panel="appearance" data-appearance-overrides hidden>
          <p class="jsob-appearance-hint">
            These settings apply to this element only. Leave a field empty to keep its current look.
          </p>
          <section class="jsob-editor-section">
            <h3>Colors</h3>
            <div class="jsob-editor-grid">${colorFields}</div>
          </section>
          <section class="jsob-editor-section">
            <h3>Appearance</h3>
            <div class="jsob-editor-grid">
              <label>Theme
                <select data-appearance="theme" aria-label="Override theme">${themeOptions}</select>
              </label>
              <label>Size
                <select data-appearance="size" aria-label="Override size">${sizeOptionsHtml}</select>
              </label>
              <label>Radius (px)
                <input type="number" data-appearance="radius" min="0" step="1"
                  aria-label="Override radius" placeholder="Default">
              </label>
              <label>Border (px)
                <input type="number" data-appearance-style="borderWidth" min="0" step="1"
                  aria-label="Override border width" placeholder="Default">
              </label>
              <label>Padding
                <input type="text" data-appearance="padding" spellcheck="false"
                  aria-label="Padding" placeholder="0.75rem 1rem">
              </label>
              <label>Margin
                <input type="text" data-appearance="margin" spellcheck="false"
                  aria-label="Margin" placeholder="0.5rem 0">
              </label>
            </div>
          </section>
          <section class="jsob-editor-section">
            <h3>Text</h3>
            <div class="jsob-appearance-flags" data-appearance-flags></div>
          </section>
        </div>`;
}

export function shell(
  options: OverlayBuilderOptions,
  name: string,
  appearance: { theme: string; size: MenuSize; colorScheme: ColorScheme }
): string {
  const themes = options.themes?.length ? options.themes : DEFAULT_THEMES;
  const hint = escapeText(
    options.previewHint ?? "Right-click in this area to test the menu."
  );
  const schemeAttr =
    appearance.colorScheme === "auto"
      ? ""
      : ` data-jso-color-scheme="${appearance.colorScheme}"`;
  const appearanceTab = true;
  return `<div class="jsob"${schemeAttr}${options.preview === false ? ' data-preview-disabled' : ""}>
  <div class="jsob-layout">
    <div class="jsob-section-heading jsob-structure-heading">${structureHeading(options, name)}</div>
    <div class="jsob-section-heading jsob-preview-heading">
      <h2>Preview</h2>
      <span class="jsob-preview-name" data-preview-name>${escapeText(name)}</span>
    </div>
    <div class="jsob-preview-bar jsob-theme-bar" data-theme-bar>
      <fieldset>
        <legend>Mode</legend>
        <div class="jsob-scheme">${schemeButtons(appearance.colorScheme)}</div>
      </fieldset>
      <div class="jsob-theme-controls">
        <label>Theme<select name="theme" data-theme>${themeOptions(themes, appearance.theme)}</select></label>
        <label>Size<select name="size" data-size>${sizeOptions(appearance.size)}</select></label>
        <label>Radius<input type="text" name="radius" data-radius value="${escapeText(options.radius ?? "")}" placeholder="Size default" aria-label="Menu border radius"></label>
      </div>
      <div class="jsob-style-flags jsob-wrap-control">
        <label><input type="checkbox" name="wrapLabels" data-wrap-labels${options.wrapLabels ? " checked" : ""}> Wrap long labels</label>
        <label><input type="checkbox" name="closeOnMouseLeave" data-close-on-mouse-leave${options.closeOnMouseLeave !== false ? " checked" : ""}> Close when pointer leaves menu</label>
      </div>
      ${itemStyleControls(
        options.itemStyle ?? {},
        matchAppearanceColorPreset({
          theme: appearance.theme,
          radius: options.radius,
          itemStyle: options.itemStyle
        })
      )}
    </div>
    <div class="jsob-preview-bar jsob-notes">
      <p>The left panel edits the structure. The preview applies the theme, color scheme, size and radius. The JSON configuration is at the bottom of the page.</p>
    </div>
    <div class="jsob-structure" data-tree></div>
    <div class="jsob-preview-column">
      <section class="jsob-preview-panel" data-preview tabindex="0">
        <strong>Test area</strong>
        <p>${hint}</p>
        ${options.previewDropdown ? '<button type="button" data-preview-dropdown>Open dropdown <span aria-hidden="true">▾</span></button>' : ""}
        ${options.previewDropdown ? "" : '<button type="button" data-preview-menu-trigger><span aria-hidden="true">☰</span> Open menu</button>'}
        <p class="jsob-log" data-log></p>
      </section>
      <details>
        <summary>Menu data</summary>
        <pre class="jsob-json" data-form-json></pre>
      </details>
    </div>
  </div>
  <details>
    <summary>Configuration JSON</summary>
    <pre class="jsob-json" data-json></pre>
  </details>
  <details>
    <summary>Menu options JSON</summary>
    <pre class="jsob-json" data-options-json></pre>
  </details>
  <dialog class="jsob-dialog" data-dialog>
    <form method="dialog" data-editor>
      <header class="jsob-dialog-header">
        <h2 data-editor-title>Item</h2>
        <p data-editor-intro>Configure the content and behavior of this item.</p>
        <div class="jsob-scheme jsob-editor-sections" role="radiogroup" aria-label="Editor section">
          <label data-editor-section="general"><input type="radio" name="editorSection" value="general" checked> General</label>
          <label data-editor-section="icons"><input type="radio" name="editorSection" value="icons"> Icons</label>
          ${appearanceTab
    ? '<label><input type="radio" name="editorSection" value="appearance"> Options</label>'
    : ""}
        </div>
      </header>
      <div class="jsob-dialog-body">
        <div class="jsob-editor-panel" data-editor-panel="general">
        <section class="jsob-editor-section">
          <h3>Content</h3>
          <div class="jsob-editor-grid">
            <label data-label-field>Label${options.contentMode
    ? '<textarea name="label" rows="3" required></textarea>'
    : '<input name="label" type="text" required>'}</label>
            <label>Type<select name="itemType">
              <option value="action">${options.contentMode ? "Row" : "Action"}</option>
              <option value="checkbox">Checkbox</option>
              <option value="radio">Radio option</option>
              <option value="heading">Heading</option>
              <option value="separator">Separator</option>
              <option value="block">Block</option>
            </select></label>
            <label data-item-field>Detail<input name="detail" type="text" placeholder="Second line"></label>
            <label data-block-field>Visible lines<input name="lines" type="number" min="1" step="1" placeholder="All"></label>
          </div>
        </section>
        <section class="jsob-editor-section" data-item-field>
          <h3>Badge and shortcut</h3>
          <label class="jsob-switch"><input name="shortcutEnabled" type="checkbox"> Shortcut</label>
          <fieldset class="jsob-option-fields" data-shortcut-fields disabled>
            <legend>Shortcut</legend>
            <label>Displayed shortcut<input name="shortcut" type="text" placeholder="⌘S"></label>
          </fieldset>
          <label class="jsob-switch"><input name="badgeEnabled" type="checkbox"> Notification badge</label>
          <fieldset class="jsob-option-fields" data-badge-fields disabled>
            <legend>Notification badge</legend>
            <label>Text or number (empty for a dot)<input name="badgeText" type="text"></label>
            ${colorControl("Text color", "badgeColor")}
            ${colorControl("Background color", "badgeBackgroundColor")}
            <label>Accessible description (optional)<input name="badgeAriaLabel" type="text"></label>
          </fieldset>
        </section>
        <section class="jsob-editor-section" data-item-field data-menu-behavior>
          <h3>Behavior</h3>
          <div data-link-field class="jsob-editor-option">
            <label class="jsob-switch"><input name="linkEnabled" type="checkbox"> Link</label>
            <fieldset class="jsob-option-fields" data-link-fields disabled>
              <legend>Link</legend>
              <label>Link URL<input name="href" type="text" placeholder="https://…"></label>
              <label>Link target<input name="target" type="text" placeholder="_self or _blank"></label>
            </fieldset>
          </div>
          <div class="jsob-editor-grid">
            <label data-radio-group-field>Radio group<input name="radioGroup" type="text" value="default"></label>
          </div>
          <div class="jsob-checks">
            <label class="jsob-switch"><input name="disabled" type="checkbox"> Disabled</label>
            <label class="jsob-switch"><input name="danger" type="checkbox"> Destructive</label>
            <label class="jsob-switch" data-file-input-field><input name="input" type="checkbox"> File picker</label>
            <label class="jsob-switch" data-checked-field><input name="checked" type="checkbox"> Checked / selected</label>
          </div>
        </section>
        <fieldset class="jsob-editor-section" data-content-fields${options.contentMode ? "" : " hidden"}>
          <legend>Layout and content</legend>
          <div class="jsob-editor-grid">
            <label>Border<select name="border">
              <option value="">None</option>
              <option value="top">Top</option>
              <option value="right">Right</option>
              <option value="bottom">Bottom</option>
              <option value="left">Left</option>
              <option value="all">All edges</option>
            </select></label>
            <label>External content<select name="contentFormat">
              <option value="none">None</option>
              <option value="text">Plain text</option>
              <option value="html">HTML (sanitized, no scripts)</option>
            </select></label>
            <label>Content<textarea name="externalContent" rows="5"></textarea></label>
          </div>
          <div class="jsob-checks">
            <label class="jsob-switch"><input name="grow" type="checkbox"> Fill available space</label>
            <label class="jsob-switch"><input name="scroll" type="checkbox"> Scroll overflowing content</label>
          </div>
        </fieldset>
        </div>
        <div class="jsob-editor-panel" data-editor-panel="icons" hidden>
        <fieldset data-item-field data-inline-field>
          <legend>Icons</legend>
          <div data-inline-actions></div>
          <button type="button" data-add-inline-action>Add icon</button>
        </fieldset>
        </div>
        ${appearanceTab ? appearanceOverridesPanel() : ""}
      </div>
      <menu>
        <button type="button" class="jsob-danger" data-delete hidden>Delete</button>
        <button value="cancel">Cancel</button>
        <button value="save">Save</button>
      </menu>
    </form>
  </dialog>
</div>`;
}
