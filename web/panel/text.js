/** Splits agent-written text into safe pieces. Nothing here ever becomes HTML. */
export function pieces(text) {
  const found = [];
  let last = 0;
  for (const match of text.matchAll(/(https:\/\/[^\s<>"')\]]+[^\s<>"')\].,;:!?])|\*\*([^*\n]+)\*\*|`([^`\n]+)`/g)) {
    if (match.index > last) found.push({ type: "text", text: text.slice(last, match.index) });
    found.push(match[1] ? { type: "link", text: match[1] } : match[2] ? { type: "bold", text: match[2] } : { type: "code", text: match[3] });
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
