import { copy } from "./copy.js";
import { fill, plural } from "../shared/text.js";

/** The team being watched: loads it, keeps it live and answers what every view asks. All a person can send is who they are and their vote. */
export class Room {
  data = $state.raw(null);
  messages = $state.raw([]);
  hasOlder = $state(false);
  problem = $state(null);
  live = $state(false);
  now = $state(Date.now());
  route = $state({ view: "today", id: "" });
  /** Who came in from this browser. The server says so: the page cannot. */
  me = $derived(this.data?.you ?? "");
  /** Someone who came in without saying who they are, until they close the tab. */
  looking = $state(false);
  /** Today shows what waits for whoever came in, or for everyone. */
  everyone = $state(false);
  /** What they have just voted on: it stays in its place, so they see that it counted. */
  voted = $state.raw([]);

  #loading = false;
  #again = false;
  #closed = false;
  #era = 0;
  #retry = 1000;

  constructor(lang, base) {
    this.lang = lang;
    this.base = base;
    this.t = copy[lang];
    try { this.looking = Boolean(sessionStorage.getItem(this.#tab)); } catch { /* private window */ }
  }
  get #tab() { return `tebalu:looking:${this.base}`; }

  start() {
    const go = () => {
      const [view, ...rest] = location.hash.slice(1).split("/");
      this.route = { view: view in this.t.views ? view : "today", id: decodeURIComponent(rest.join("/")) };
    };
    go();
    this.load().then(() => this.#connect());
    const clock = setInterval(() => (this.now = Date.now()), 30_000);
    addEventListener("hashchange", go);
    return () => { this.#closed = true; clearInterval(clock); removeEventListener("hashchange", go); };
  }

  async load() {
    if (this.#loading) { this.#again = true; return; }
    this.#loading = true;
    const era = this.#era;
    try {
      const response = await fetch(`${this.base}/data`, { cache: "no-store" });
      if (response.status === 404) { this.problem = this.t.gone; this.data = null; this.#closed = true; return; }
      if (!response.ok) throw new Error(String(response.status));
      const next = await response.json();
      if (era !== this.#era) { this.#again = true; return; } // asked before coming in or leaving
      const oldest = next.messages[0]?.id ?? Infinity;
      const kept = this.messages.filter((m) => m.id < oldest);
      this.messages = [...kept, ...next.messages];
      if (!kept.length) this.hasOlder = next.has_older;
      this.data = next;
      this.problem = null;
    } catch {
      if (!this.data) this.problem = this.t.failed;
      setTimeout(() => this.load(), 5000);
    } finally {
      this.#loading = false;
      if (this.#again) { this.#again = false; setTimeout(() => this.load(), 300); }
    }
  }
  async older() {
    const response = await fetch(`${this.base}/data?before=${this.messages[0].id}`, { cache: "no-store" });
    if (!response.ok) return;
    const page = await response.json();
    this.messages = [...page.messages, ...this.messages];
    this.hasOlder = page.has_older;
  }
  #connect() {
    if (this.#closed) return;
    const socket = new WebSocket(`${location.origin.replace(/^http/, "ws")}${this.base}/live`);
    socket.onopen = () => { this.live = true; this.#retry = 1000; this.load(); };
    socket.onmessage = () => this.load();
    socket.onclose = (event) => {
      this.live = false;
      if (event.code === 4001 || event.code === 4002) this.load();
      else setTimeout(() => this.#connect(), (this.#retry = Math.min(this.#retry * 2, 30_000)));
    };
  }

  /** Sends something in the name of whoever is here. Returns "" when it worked, or the code of what went wrong. */
  async #send(action, body) {
    try {
      const answer = await (await fetch(`${this.base}/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json();
      return answer.ok ? "" : answer.error.code;
    } catch { return "offline"; }
  }
  /** Coming in: who you are, and your password if you have one. The browser is recognised from then on. */
  async enter(person, password) {
    const code = await this.#send("enter", { person, password: password || undefined });
    if (code) { if (/password_required|person_not_found/.test(code)) this.load(); return code; }
    this.#era++;
    this.#look(false);
    this.everyone = false;
    this.data = { ...this.data, you: person };
    this.load();
    return "";
  }
  async leave() {
    const code = await this.#send("leave", {});
    if (code) return code;
    this.#era++;
    this.#look(false);
    this.data = { ...this.data, you: null };
    return "";
  }
  #look(only) {
    this.looking = only;
    try { if (only) sessionStorage.setItem(this.#tab, "1"); else sessionStorage.removeItem(this.#tab); } catch { /* private window */ }
  }
  /** Coming in without a name, or going back to the door to say it. */
  look = () => this.#look(true);
  door = () => this.#look(false);

  /** Sends one vote, in the name of whoever came in. */
  async vote(ballot) {
    const code = await this.#send("vote", ballot);
    if (code) { if (/version_changed|already_closed|enter_first/.test(code)) this.load(); return code; }
    this.voted = [...this.voted, ballot.id];
    await this.load();
    return "";
  }

  // ── Words ──
  say = (text, values) => fill(text, values);
  many = (forms, n) => plural(forms, n, this.lang);

  // ── People ──
  member = (name) => this.data.members.find((m) => m.name === name);
  person = (name) => this.data.people.find((p) => p.name === name);
  /** A person is recognised by the face of their first agent. */
  faceOf = (name) => this.member(name) ?? this.member(this.person(name)?.agents[0]);
  tone = (name) => { const i = this.data.members.findIndex((m) => m.name === name); return i < 0 ? "tone-gone" : `tone-${i % 8}`; };
  mine = (agent) => Boolean(this.me) && this.member(agent)?.human === this.me;
  leads = (name) => this.data.areas.filter((a) => a.lead === name).map((a) => a.name).join(", ");

  // ── Work ──
  pending = $derived((this.data?.decisions ?? []).filter((d) => d.status === "open" || d.status === "objected"));
  /** The ones that still need whoever came in or, if they are only looking, all of them. */
  asked = $derived(this.me ? this.pending.filter((d) => d.waiting_for.includes(this.me)).length : this.pending.length);
  open = (task) => task.status !== "done" && task.status !== "cancelled";
  tasksOf = (name, ...states) => this.data.tasks.filter((x) => x.assignee === name && states.includes(x.status));
  counts = $derived(this.data && {
    board: this.data.tasks.filter(this.open).length, votes: this.pending.length, agreements: this.data.decisions.filter((d) => d.status === "agreed" && d.kind === "agreement").length,
    notes: this.data.notes.length, files: this.data.files.length, team: this.data.members.length,
  });

  /** Everything that only a person can move forward, and the part of it that waits for whoever came in. */
  forMe = $derived((this.data?.needs_a_person ?? []).filter((x) => !this.me || !x.people.length || x.people.includes(this.me)));
  waiting = $derived(this.everyone ? this.data.needs_a_person : this.forMe);

  /** Channels, and one conversation for each group of agents that write to each other. */
  conversations = $derived.by(() => {
    const found = new Map();
    for (const m of this.messages) {
      const people = m.to ? [...new Set([m.from, ...m.to])].sort() : null;
      const id = people ? people.join(" + ") : `#${m.channel}`;
      const entry = found.get(id) ?? { id, channel: m.channel, people, messages: [] };
      entry.messages.push(m);
      found.set(id, entry);
    }
    return [...found.values()].sort((a, b) => b.messages.at(-1).id - a.messages.at(-1).id);
  });
}
