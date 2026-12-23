/** Splits agent-written text into safe pieces. Nothing here ever becomes HTML. */
export function pieces(text) {
  const found = [];
  let last = 0;
  for (const match of text.matchAll(/(https:\/\/[^\s<>"')\]]+[^\s<>"')\].,;:!?])|\*\*([^*\n]+)\*\*|`([^`\n]+)`|(?<![\w*])\*([^\s*](?:[^*\n]*[^\s*])?)\*(?![\w*])/g)) {
    if (match.index > last) found.push({ type: "text", text: text.slice(last, match.index) });
    const i = match.findIndex((part, n) => n && part);
    found.push({ type: ["", "link", "bold", "code", "italic"][i], text: match[i] });
    last = match.index + match[0].length;
  }
  if (last < text.length) found.push({ type: "text", text: text.slice(last) });
  return found;
}

/** Word by word comparison, so people see at once what changed between two versions. */
export function changes(before, after) {
  const a = before.split(/(\s+)/), b = after.split(/(\s+)/);
  if (a.length * b.length > 4_000_000) return [{ type: "add", text: after }];
  const table = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  const out = [];
  const push = (type, text) => (out.at(-1)?.type === type ? (out.at(-1).text += text) : out.push({ type, text }));
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { push("same", a[i]); i++; j++; }
    else if (j >= b.length || (i < a.length && table[i + 1][j] >= table[i][j + 1])) push("del", a[i++]);
    else push("add", b[j++]);
  }
  return out;
}

/** Fills {gaps} in a sentence. */
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (gap, key) => values[key] ?? gap);
export const plural = (forms, n, lang) => fill(forms[new Intl.PluralRules(lang).select(n)] ?? forms.other, { n: new Intl.NumberFormat(lang).format(n) });
/** 12.900 up close, 1,3 M from afar. */
export const short = (n, lang) => new Intl.NumberFormat(lang, n < 10_000 ? {} : { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** Black or white, whichever reads better on a colour. */
export function readableOn(color) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (light + 0.05) / 0.0557 >= 1.05 / (light + 0.05) ? "#14130f" : "#ffffff";
}

/** What kind of file a link is, from its address. */
export function fileKind(url) {
  const { hostname, pathname } = new URL(url);
  const path = pathname.toLowerCase();
  if (/spreadsheets|\.(xlsx?|csv|ods)$/.test(path)) return "sheet";
  if (/presentation|\.(pptx?|key|odp)$/.test(path)) return "slides";
  if (/\.pdf$/.test(path)) return "pdf";
  if (/\.(png|jpe?g|webp|gif|svg|heic)$/.test(path)) return "image";
  if (/folders/.test(path)) return "folder";
  if (/document|\.(docx?|odt|md|txt)$/.test(path)) return "doc";
  return /drive|dropbox|notion/.test(hostname) ? "doc" : "link";
}

const UNITS = [["day", 86_400], ["hour", 3600], ["minute", 60]];
export function ago(iso, lang, now) {
  const seconds = Math.max(0, (now - Date.parse(iso)) / 1000);
  const format = new Intl.RelativeTimeFormat(lang, { numeric: "auto", style: "short" });
  for (const [unit, size] of UNITS) if (seconds >= size) return format.format(-Math.floor(seconds / size), unit);
  return lang === "es" ? "ahora" : "now";
}
export const clock = (iso, lang) => new Intl.DateTimeFormat(lang, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
export const day = (iso, lang) => new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));
export const dueDate = (date, lang) => new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" }).format(new Date(`${date}T12:00:00`));
export const longDate = (iso, lang) => new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
