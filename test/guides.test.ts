import { describe, expect, it } from "vitest";
import clients from "../src/guides/clients.json";
import { nameOf } from "../src/guides/index.ts";
// @ts-expect-error The site is plain JavaScript, compiled by Svelte.
import { pieces } from "../web/shared/text.js";
import { request } from "./helpers.ts";

const text = async (path: string, accept = "*/*") => {
  const response = await request(path, { headers: { accept } });
  return { status: response.status, type: response.headers.get("content-type") ?? "", body: await response.text() };
};
const all = clients as any[];

describe("the list of apps", () => {
  it("has its names in the language of the page", async () => {
    const spanish = await text("/es/conectar.md"), english = await text("/en/connect.md");
    expect(spanish.body).not.toMatch(/formerly|\(now |desktop app|browser\)|successor|built-in|edition\)|plugins\)/);
    expect(spanish.body).toContain("Vibe (antes Le Chat)");
    expect(english.body).toContain("Vibe (formerly Le Chat)");
    expect((await text("/es/conectar/cursor.md")).body).toContain("Cursor (ahora Grok Build)");
  });
  it("has no repeated ids and speaks both languages everywhere", () => {
    expect(new Set(all.map((c) => c.id)).size).toBe(all.length);
    for (const c of all) {
      expect(c.id, c.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      for (const field of ["plans", "after", "caveats", "instead"]) expect(Boolean(c[field].es), `${c.id}.${field}`).toBe(Boolean(c[field].en));
      expect(c.steps.es.length, `${c.id}.steps`).toBe(c.steps.en.length);
      expect(["chat", "cli", "editor", "agent", "automation"], c.id).toContain(c.group);
    }
  });
  it("shows no loose formatting marks to a person", () => {
    for (const c of all) for (const lang of ["es", "en"]) for (const words of [...c.steps[lang], c.plans[lang], c.after[lang], c.caveats[lang], c.instead[lang]])
      for (const piece of pieces(words)) if (piece.type === "text") expect(piece.text, c.id).not.toMatch(/[*`]/);
  });
  it("never leaves a reader without a way forward", () => {
    for (const c of all) {
      expect(["yes", "partial", "no", "unknown"], c.id).toContain(c.support);
      if (c.support === "yes") expect(c.steps.es.length, c.id).toBeGreaterThan(0);
      else expect(c.instead.es, `${c.id} needs an alternative`).not.toBe("");
      expect(c.source, c.id).toMatch(/^https:\/\//);
      expect(c.checked, c.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  it("gives settings that can be pasted as they are", () => {
    for (const c of all.filter((x) => x.support === "yes" || x.support === "partial")) {
      if (c.command) expect(c.command, c.id).not.toContain("{token}");
      if (c.config) {
        expect(c.config.code, c.id).toContain("{url}/mcp");
        if (c.config.language === "json") expect(() => JSON.parse(c.config.code), `${c.id}: invalid JSON`).not.toThrow();
      }
      if (c.header_variant) expect(c.header_variant, c.id).toMatch(/\{token\}|TOKEN/);
    }
  });
});

describe("guides that an agent can read", () => {
  it("lists every app with its link", async () => {
    for (const [path, lang] of [["/es/conectar.md", "es"], ["/en/connect.md", "en"]]) {
      const { status, type, body } = await text(path);
      expect(status).toBe(200);
      expect(type).toContain("text/markdown");
      for (const c of all) expect(body).toContain(`https://team.test${lang === "es" ? "/es/conectar" : "/en/connect"}/${c.id}.md`);
    }
  });
  it("fills in the real address and leaves no placeholder", async () => {
    for (const c of all) {
      for (const base of ["/es/conectar", "/en/connect"]) {
        const { status, body } = await text(`${base}/${c.id}.md`);
        expect(status, c.id).toBe(200);
        expect(body, c.id).toContain(nameOf(c, base.startsWith("/es") ? "es" : "en"));
        expect(body, c.id).not.toMatch(/\{url\}|\{token\}|undefined|\[object/);
      }
    }
    expect((await text("/es/conectar/claude-code.md")).body).toMatch(/claude mcp add .*tebalu.* https:\/\/team\.test\/mcp/);
  });
  it("answers in text to agents that open the normal page address", async () => {
    expect((await text("/en/connect/claude-code")).type).toContain("text/markdown");
    expect((await text("/en/connect")).type).toContain("text/markdown");
  });
  it("claims nothing until somebody has really used the app", async () => {
    for (const c of all.filter((x) => x.support === "yes").slice(0, 3)) expect((await text(`/es/conectar/${c.id}.md`)).body).toContain("Sin probar aún");
  });
  it("points somewhere useful when the app is not in the list", async () => {
    const { status, body } = await text("/es/conectar/no-existe.md");
    expect(status).toBe(404);
    expect(body).toContain("https://team.test/es/conectar.md");
  });
  it("is mentioned where agents start and join", async () => {
    expect((await text("/start.md?lang=es")).body).toContain("https://team.test/es/conectar.md");
    expect((await text("/start.md?lang=en")).body).toContain("https://team.test/en/connect.md");
  });
});
