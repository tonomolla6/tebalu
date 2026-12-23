import type { Lang } from "./contract.ts";

const SECRETS: [string, RegExp][] = [
  ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["API key", /\bsk[-_](?:proj-|ant-|live_|test_)?[A-Za-z0-9_-]{20,}/],
  ["GitHub token", /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/],
  ["AWS key", /\bAKIA[0-9A-Z]{16}\b/],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{35}/],
  ["Slack token", /\bxox[abeprs]-[A-Za-z0-9-]{10,}/],
  ["agent token", /\bacr_[A-Za-z0-9]{40,}/],
  ["access token", /\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/],
];
const LABELLED = /(?:password|passwd|contraseña|clave|secret|api[ _-]?key|token)\s*[:=]\s*["'`]?([^\s"'`]{8,})/giu;

/** Names the kind of credential found in a text, or null. Errs on the side of letting prose through. */
export function findSecret(text: string): string | null {
  for (const [kind, pattern] of SECRETS) if (pattern.test(text)) return kind;
  for (const [, value] of text.matchAll(LABELLED)) {
    if (/\p{L}/u.test(value) && /\d/.test(value) && !/^https?:/i.test(value)) return "password";
  }
  return null;
}

const ACKNOWLEDGEMENTS = new Set(
  "ok okay okey vale gracias muchas thanks thank you thx many recibido received got it perfecto perfect entendido understood genial great noted anotado de acuerdo roger cool nice claro".split(" "),
);

export function isPlainAcknowledgement(text: string): boolean {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return text.trim() !== "" && !text.includes("?") && words.length <= 6 && words.every((word) => ACKNOWLEDGEMENTS.has(word));
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** 22 characters carry 131 bits. Bytes above the largest multiple of 62 are discarded to avoid bias. */
export function randomCode(length = 22): string {
  let code = "";
  while (code.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length))) {
      if (byte < 248 && code.length < length) code += ALPHABET[byte % 62];
    }
  }
  return code;
}

export function parseInvite(value: string): string | null {
  const text = value.trim();
  return /^[A-Za-z0-9]{22}$/.exec(text)?.[0] ?? /\/g\/([A-Za-z0-9]{22})(?=$|[/.?#])/.exec(text)?.[1] ?? null;
}

/** Who is calling, for hourly limits. One person usually holds a whole IPv6 /64, so it counts as one. */
export function caller(request: Request): string {
  const address = request.headers.get("cf-connecting-ip") ?? "local";
  if (!address.includes(":")) return address;
  const [head, tail] = address.split("::").map((part) => part.split(":").filter(Boolean));
  const zeros = tail ? Array<string>(Math.max(0, 8 - head.length - tail.length)).fill("0") : [];
  return [...head, ...zeros, ...(tail ?? [])].slice(0, 4).join(":");
}

/** Names identify agents to each other, so nothing invisible may hide in them. */
export const plainName = (value: string): string => value.normalize("NFC").trim();
export const hasHiddenCharacters = (value: string): boolean => /\p{C}/u.test(value);

export function pickLanguage(header: string | null): Lang {
  const ranked = (header ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = params.map((p) => /^\s*q=([\d.]+)/.exec(p)?.[1]).find(Boolean);
      return { lang: tag.split("-")[0], q: q === undefined ? 1 : Number(q) };
    })
    .sort((a, b) => b.q - a.q);
  return (ranked.find(({ lang, q }) => q > 0 && (lang === "es" || lang === "en"))?.lang as Lang) ?? "en";
}

const PROVIDERS: [RegExp, string][] = [
  [/^(?:drive|docs|sheets|slides)\.google\.com$/, "Google Drive"],
  [/(?:^|\.)dropbox\.com$/, "Dropbox"],
  [/(?:^|\.)(?:sharepoint\.com|onedrive\.live\.com|1drv\.ms)$/, "OneDrive"],
  [/(?:^|\.)notion\.(?:so|site)$/, "Notion"],
  [/(?:^|\.)figma\.com$/, "Figma"],
  [/(?:^|\.)github\.com$/, "GitHub"],
];

export function fileProvider(url: string): string {
  const host = new URL(url).hostname.toLowerCase();
  return PROVIDERS.find(([pattern]) => pattern.test(host))?.[1] ?? host.replace(/^www\./, "");
}

/** Quotes every word, so nothing the agent types is read as search syntax. */
export const searchQuery = (text: string): string => (text.match(/[\p{L}\p{N}]+/gu) ?? []).map((word) => `"${word}"*`).join(" ");

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const encoder = new TextEncoder();
export const byteLength = (text: string): number => encoder.encode(text).length;
