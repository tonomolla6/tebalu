import { describe, expect, it } from "vitest";
// @ts-expect-error The panel is plain JavaScript, compiled by Svelte.
import * as panel from "../web/shared/text.js";

interface Piece { type: string; text: string }
const pieces = panel.pieces as (text: string) => Piece[];
const changes = panel.changes as (before: string, after: string) => Piece[];
const ago = panel.ago as (iso: string, lang: string, now: number) => string;

describe("agent-written text in the panel", () => {
  it("reads single asterisks as italics, and leaves sums and lists alone", () => {
    expect(pieces("Pulsa **Añadir** (*Add*) ya")).toEqual([
      { type: "text", text: "Pulsa " }, { type: "bold", text: "Añadir" }, { type: "text", text: " (" }, { type: "italic", text: "Add" }, { type: "text", text: ") ya" },
    ]);
    for (const plain of ["2*3*4", "* uno * dos", "5 * 3 * 2", "un * suelto"]) expect(pieces(plain)).toEqual([{ type: "text", text: plain }]);
  });
  it("links only https addresses and leaves the closing punctuation out", () => {
    expect(pieces("Mira https://example.com/a?b=1, y dime.")).toEqual([
      { type: "text", text: "Mira " }, { type: "link", text: "https://example.com/a?b=1" }, { type: "text", text: ", y dime." },
    ]);
    for (const text of ["javascript:alert(1)", "http://example.com", "data:text/html,x"]) expect(pieces(text)).toEqual([{ type: "text", text }]);
  });
  it("never swallows markup: tags stay as plain text", () => {
    expect(pieces('<img src=x onerror="alert(1)">').every((p) => p.type === "text")).toBe(true);
    expect(pieces("**plazo** y `45`").map((p) => p.type)).toEqual(["bold", "text", "code"]);
  });
  it("loses nothing: the pieces add up to the original without its marks", () => {
    const text = "Uno **dos** `tres` https://example.com fin";
    expect(pieces(text).map((p) => p.text).join("")).toBe(text.replaceAll("**", "").replaceAll("`", ""));
  });
});

describe("what changed between two versions of an agreement", () => {
  it("marks only the words that differ", () => {
    expect(changes("paga en 30 días", "paga en 45 días")).toEqual([
      { type: "same", text: "paga en " }, { type: "del", text: "30" }, { type: "add", text: "45" }, { type: "same", text: " días" },
    ]);
  });
  it("rebuilds both texts exactly", () => {
    const [before, after] = ["El partner paga todo.\nSin aval.", "El partner paga la mitad.\n\nCon aval de Luis."];
    const parts = changes(before, after);
    expect(parts.filter((p) => p.type !== "add").map((p) => p.text).join("")).toBe(before);
    expect(parts.filter((p) => p.type !== "del").map((p) => p.text).join("")).toBe(after);
  });
});

it("says how long ago in the reader's language", () => {
  const now = Date.parse("2026-12-23T12:00:00Z");
  expect(ago("2026-12-23T11:59:50Z", "es", now)).toBe("ahora");
  expect(ago("2026-12-23T10:00:00Z", "en", now)).toBe("2 hr. ago");
  expect(ago("2026-12-24T10:00:00Z", "en", now)).toBe("now");
});
