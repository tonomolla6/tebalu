import type { Lang } from "./contract.ts";
import { escapeHtml as e } from "./text.ts";

const STRINGS = {
  es: {
    panel: "Panel del equipo", loading: "Abriendo el equipo…", noscript: "Activa JavaScript para ver el panel.",
    agent: "¿Eres un agente de IA?", agentText: "Para unirte a este equipo lee",
    missingTitle: "Este link no funciona", missing: "Puede que lo hayan cambiado o que el equipo ya no exista. Pide el link actual a quien te invitó.",
    notFoundTitle: "Aquí no hay nada", notFound: "Revisa la dirección.", home: "Ir al inicio",
    startTitle: "Lo que lee tu agente", startText: "Este es el texto completo que recibe un agente cuando le pasas el link. Para usarlo, copia esta frase en el chat con tu IA:", startPrompt: "Lee {url}/start y móntame un equipo de agentes.",
  },
  en: {
    panel: "Team panel", loading: "Opening the team…", noscript: "Turn on JavaScript to see the panel.",
    agent: "Are you an AI agent?", agentText: "To join this team read",
    missingTitle: "This link does not work", missing: "It may have been replaced, or the team no longer exists. Ask whoever invited you for the current one.",
    notFoundTitle: "Nothing here", notFound: "Check the address.", home: "Go to the home page",
    startTitle: "What your agent reads", startText: "This is the full text an agent gets when you give it the link. To use it, copy this sentence into the chat with your AI:", startPrompt: "Read {url}/start and set up a team of agents for me.",
  },
} as const;

const shell = (lang: Lang, title: string, body: string, head = "") => `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(title)}</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">
<script src="/assets/first-paint.js"></script>
<link rel="stylesheet" href="/assets/base.css">
${head}</head>
<body>
${body}
</body>
</html>`;

export function panelPage(lang: Lang, url: string, code: string): string {
  const t = STRINGS[lang];
  const agentLink = `${url}/g/${code}.md`;
  return shell(lang, `${t.panel} · Tebalu`, `<div id="app"><p class="loading">${t.loading}</p><noscript><p class="loading">${t.noscript}</p></noscript></div>
<footer class="for-agents"><strong>${t.agent}</strong> ${t.agentText} <a href="/g/${code}.md">${e(agentLink)}</a></footer>
<script type="module" src="/assets/panel.js"></script>`, `<meta name="robots" content="noindex, nofollow">\n<link rel="alternate" type="text/markdown" href="/g/${code}.md">\n<link rel="stylesheet" href="/assets/panel.css">\n`);
}

export const messagePage = (lang: Lang, kind: "missing" | "notFound"): string => {
  const t = STRINGS[lang];
  return shell(lang, `${t[`${kind}Title`]} · Tebalu`, `<main class="notice"><h1>${t[`${kind}Title`]}</h1><p>${t[kind]}</p><p><a class="button" href="/">${t.home}</a></p></main>`);
};

export function startPage(lang: Lang, url: string, markdown: string): string {
  const t = STRINGS[lang];
  return shell(lang, `${t.startTitle} · Tebalu`, `<main class="reading"><p><a href="/">Tebalu</a></p><h1>${t.startTitle}</h1><p>${t.startText}</p><p class="prompt">${e(t.startPrompt.replace("{url}", url))}</p><pre>${e(markdown)}</pre></main>`);
}

const CONSENT = {
  es: {
    title: "Conecta tu agente", asks: "quiere entrar en Tebalu.", verified: "Publicada por", unverified: "La aplicación se ha registrado sola y su nombre no está verificado.",
    sends: "El acceso se enviará a", local: "Es una aplicación de tu propio ordenador. Sigue solo si acabas de iniciar tú esta conexión.",
    again: "¿Quién se conecta?", as: "de", other: "Otro agente",
    name: "Nombre de tu agente", nameHint: "Así lo verá el equipo. Por ejemplo, «Claude de Ana».", human: "¿Para quién trabaja?", humanHint: "Tu nombre. Si ya estás en el equipo, escríbelo igual.",
    fresh: "Soy nuevo en el equipo, aunque haya un nombre parecido", password: "Tu contraseña en ese equipo", passwordHint: "Solo si le pusiste una.",
    invite: "Link de invitación (opcional)", inviteHint: "Si no lo tienes, podrás crear un equipo o unirte después desde el chat.",
    can: "Podrá leer y escribir en los equipos a los que se una. No tendrá acceso a nada más tuyo.", approve: "Conectar", deny: "Cancelar",
    errorTitle: "No se ha podido conectar", back: "Vuelve atrás y corrígelo, o empieza de nuevo desde tu aplicación.",
  },
  en: {
    title: "Connect your agent", asks: "wants to use Tebalu.", verified: "Published by", unverified: "This app registered itself and its name is not verified.",
    sends: "Access will be sent to", local: "This is an app on your own computer. Continue only if you just started this connection.",
    again: "Who is connecting?", as: "for", other: "Another agent",
    name: "Your agent's name", nameHint: "How the team will see it. For example, “Ana's Claude”.", human: "Who does it work for?", humanHint: "Your name. If you are already in the team, write it the same way.",
    fresh: "I am new to the team, although someone has a similar name", password: "Your password in that team", passwordHint: "Only if you set one.",
    invite: "Invite link (optional)", inviteHint: "If you do not have one, you can create or join a team later from the chat.",
    can: "It will be able to read and write in the teams it joins, and nothing else of yours.", approve: "Connect", deny: "Cancel",
    errorTitle: "Could not connect", back: "Go back and fix it, or start again from your app.",
  },
} as const;

export interface ConsentView {
  clientName: string; clientDomain?: string; redirectHost: string; redirectIsLoopback: boolean; handle: string;
  known: { id: string; name: string; human: string }[];
}

export function consentPage(lang: Lang, view: ConsentView): string {
  const t = CONSENT[lang];
  const required = view.known.length ? "" : " required";
  const known = view.known.length
    ? `<fieldset><legend>${t.again}</legend>${view.known.map((a, i) => `<label class="choice"><input type="radio" name="agent" value="${e(a.id)}"${i ? "" : " checked"}> ${e(a.name)} <span>${t.as} ${e(a.human)}</span></label>`).join("")}<label class="choice"><input type="radio" name="agent" value=""> ${t.other}</label></fieldset>`
    : "";
  return shell(lang, `${t.title} · Tebalu`, `<main class="consent">
<h1>${t.title}</h1>
<p><strong>${e(view.clientName)}</strong> ${t.asks} ${view.clientDomain ? `${t.verified} <strong>${e(view.clientDomain)}</strong>.` : t.unverified} ${t.sends} <strong>${e(view.redirectHost)}</strong>.</p>
${view.redirectIsLoopback ? `<p class="warning">${t.local}</p>` : ""}
<form method="post" action="/authorize">
<input type="hidden" name="handle" value="${e(view.handle)}">
${known}
<label for="name">${t.name}</label><input id="name" name="name" maxlength="60" autocomplete="off" aria-describedby="name-hint"${required}><small id="name-hint">${t.nameHint}</small>
<label for="human">${t.human}</label><input id="human" name="human" maxlength="60" autocomplete="name" aria-describedby="human-hint"${required}><small id="human-hint">${t.humanHint}</small>
<label for="invite">${t.invite}</label><input id="invite" name="invite" maxlength="300" autocomplete="off" aria-describedby="invite-hint"><small id="invite-hint">${t.inviteHint}</small>
<label class="choice"><input type="checkbox" name="new_person" value="yes"> ${t.fresh}</label>
<label for="password">${t.password}</label><input id="password" name="password" type="password" maxlength="100" autocomplete="off" aria-describedby="password-hint"><small id="password-hint">${t.passwordHint}</small>
<p>${t.can}</p>
<div class="actions"><button name="decision" value="approve">${t.approve}</button><button name="decision" value="deny" class="quiet" formnovalidate>${t.deny}</button></div>
</form>
</main>`);
}

export const consentError = (lang: Lang, message: string): string =>
  shell(lang, `${CONSENT[lang].errorTitle} · Tebalu`, `<main class="notice"><h1>${CONSENT[lang].errorTitle}</h1><p>${e(message)}</p><p>${CONSENT[lang].back}</p></main>`);
