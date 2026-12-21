const hrefProtocols = new Set(["http:", "https:", "mailto:", "tel:"]);
const hrefScheme = /^[a-zA-Z][a-zA-Z\d+.-]*:/;

export function sanitizeHref(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  try {
    const url = new URL(text, "https://js-overlay.invalid");
    if (!hrefScheme.test(text) && !text.startsWith("//")) return text;
    if (text.startsWith("//")) {
      return url.protocol === "http:" || url.protocol === "https:" ? text : null;
    }
    return hrefProtocols.has(url.protocol) ? text : null;
  } catch {
    return null;
  }
}

export function sanitizeLinkTarget(value?: string): string {
  if (!value || value === "_self") return "_self";
  if (value === "_blank" || value === "_parent" || value === "_top") return value;
  return /^[A-Za-z][\w.-]*$/.test(value) ? value : "_self";
}
