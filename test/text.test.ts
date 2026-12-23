import { describe, expect, it } from "vitest";
import { TASK_STATES, TASK_TRANSITIONS } from "../src/contract.ts";
import { fileProvider, findSecret, isPlainAcknowledgement, parseInvite, pickLanguage, randomCode, searchQuery } from "../src/text.ts";

describe("secrets", () => {
  it.each([
    ["OpenAI", "use sk-proj-" + "a1B2".repeat(12)],
    ["Anthropic", "sk-ant-api03-" + "Zx9_".repeat(12)],
    ["GitHub", "token ghp_" + "a".repeat(36)],
    ["AWS", "AKIA" + "ABCDEFGHIJKLMNOP"],
    ["private key", "-----BEGIN RSA PRIVATE KEY-----\nMIIE"],
    ["Slack", "xoxb-123456789012-abcdefghijkl"],
    ["our own token", "teb_" + "k".repeat(43)],
    ["password", "La contraseña: Tr0ub4dor&3"],
    ["password in English", "password = hunter2hunter2"],
  ])("detects %s", (_name, text) => expect(findSecret(text)).toBeTruthy());

  it.each([
    "La cláusula 4 habla de contraseñas y claves de acceso del cliente.",
    "Password policy: rotate every 90 days",
    "We ask the partner for a sketch of the API and the key terms.",
    "contraseña: pendiente de definir",
  ])("does not flag normal text: %s", (text) => expect(findSecret(text)).toBeNull());
});

describe("plain acknowledgements", () => {
  it.each(["ok", "Ok, gracias!", "Thanks 👍", "Recibido.", "got it", "Perfecto, gracias", "👍"])("detects %s", (t) => expect(isPlainAcknowledgement(t)).toBe(true));
  it.each(["ok, pero cambia el plazo a 30 días", "No", "Sí, 12 meses", "Gracias: ¿quién firma?"])("keeps %s", (t) => expect(isPlainAcknowledgement(t)).toBe(false));
});

describe("invites, links and language", () => {
  it("creates long unpredictable codes", () => {
    const codes = new Set(Array.from({ length: 200 }, () => randomCode()));
    expect(codes.size).toBe(200);
    for (const code of codes) expect(code).toMatch(/^[A-Za-z0-9]{22}$/);
  });
  it("reads a code from a link, a markdown link or the code itself", () => {
    const code = randomCode();
    expect(parseInvite(code)).toBe(code);
    expect(parseInvite(` https://team.test/g/${code}.md?x=1 `)).toBe(code);
    expect(parseInvite(`https://team.test/g/${code}/`)).toBe(code);
    expect(parseInvite("https://team.test/g/short")).toBeNull();
    expect(parseInvite("' OR 1=1 --")).toBeNull();
  });
  it("picks the language the browser prefers", () => {
    expect(pickLanguage("es-ES,es;q=0.9,en;q=0.8")).toBe("es");
    expect(pickLanguage("en-GB,en;q=0.9,es;q=0.8")).toBe("en");
    expect(pickLanguage("fr-FR,es;q=0.5,en;q=0.4")).toBe("es");
    expect(pickLanguage("de")).toBe("en");
    expect(pickLanguage(null)).toBe("en");
  });
  it("names the file service from the host, not from the path", () => {
    expect(fileProvider("https://drive.google.com/file/d/1")).toBe("Google Drive");
    expect(fileProvider("https://docs.google.com/document/d/1")).toBe("Google Drive");
    expect(fileProvider("https://www.dropbox.com/s/1")).toBe("Dropbox");
    expect(fileProvider("https://evil.test/drive.google.com")).toBe("evil.test");
    expect(fileProvider("https://drive.google.com.evil.test/x")).toBe("drive.google.com.evil.test");
  });
  it("turns any text into a safe search", () => {
    expect(searchQuery('cláusula "4"')).toBe('"cláusula"* "4"*');
    expect(searchQuery("a OR b* NEAR(")).toBe('"a"* "OR"* "b"* "NEAR"*');
    expect(searchQuery("  ***  ")).toBe("");
  });
});

it("every task state can be left, and only to known states", () => {
  for (const state of TASK_STATES) {
    expect(TASK_TRANSITIONS[state].length).toBeGreaterThan(0);
    for (const next of TASK_TRANSITIONS[state]) expect(TASK_STATES).toContain(next);
  }
});
