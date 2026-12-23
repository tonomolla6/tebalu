import { LIMITS, ToolError } from "./contract.ts";

/** Profile pictures and logos. They are copied once, so nobody watching a team tells another site about it. */
export interface Picture { type: string; data: ArrayBuffer }

const starts = (bytes: Uint8Array, ...signature: number[]) => signature.every((value, i) => bytes[i] === value);

/** Trusts the content, never the label it came with. */
function kindOf(data: ArrayBuffer): string | null {
  const bytes = new Uint8Array(data);
  if (starts(bytes, 0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(bytes, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(bytes, 0x52, 0x49, 0x46, 0x46) && starts(bytes.subarray(8), 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  return /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(new TextDecoder().decode(bytes.subarray(0, 2000))) ? "image/svg+xml" : null;
}

export function checkPicture(data: ArrayBuffer, allowSvg: boolean): Picture {
  if (data.byteLength > LIMITS.pictureBytes) throw new ToolError("picture_too_big", `Use a picture under ${LIMITS.pictureBytes / 1024} KB.`);
  const type = kindOf(data);
  if (!type || (type === "image/svg+xml" && !allowSvg)) throw new ToolError("not_a_picture", `That is not a ${allowSvg ? "PNG, JPEG, WebP or SVG" : "PNG, JPEG or WebP"} picture. Use the direct link to the image file.`);
  return { type, data };
}

export async function downloadPicture(url: string, allowSvg = false): Promise<Picture> {
  const response = await fetch(url, { headers: { accept: "image/*" }, signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!response?.ok || !response.body) throw new ToolError("picture_not_found", "That link does not open without signing in. Use the public, direct link to the image file.");
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of response.body as unknown as AsyncIterable<Uint8Array>) {
    parts.push(part);
    size += part.byteLength;
    if (size > LIMITS.pictureBytes) break; // checkPicture explains it; the rest is not downloaded
  }
  const data = new Uint8Array(size);
  let at = 0;
  for (const part of parts) { data.set(part, at); at += part.byteLength; }
  return checkPicture(data.buffer, allowSvg);
}
