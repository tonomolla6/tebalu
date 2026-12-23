import { copy } from "./copy.js";
import { fill, plural } from "../shared/text.js";

/** The team being watched: loads it, keeps it live and answers what every view asks. It only ever reads. */
export class Room {
  data = $state.raw(null);
  messages = $state.raw([]);
  hasOlder = $state(false);
  problem = $state(null);
  live = $state(false);
  now = $state(Date.now());
  route = $state({ view: "today", id: "" });
  me = $state("");

  #loading = false;
  #again = false;
  #closed = false;
  #retry = 1000;

  constructor(lang, base) {
    this.lang = lang;
    this.base = base;
    this.t = copy[lang];
  }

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
    try {
      const response = await fetch(`${this.base}/data`, { cache: "no-store" });
      if (response.status === 404) { this.problem = this.t.gone; this.data = null; this.#closed = true; return; }
      if (!response.ok) throw new Error(String(response.status));
      const next = await response.json();
      const oldest = next.messages[0]?.id ?? Infinity;
      const kept = this.messages.filter((m) => m.id < oldest);
      this.messages = [...kept, ...next.messages];
      if (!kept.length) this.hasOlder = next.has_older;
      if (!this.data) this.me = this.#remembered(next);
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

  // Which person is looking is a preference of this browser. It is never sent anywhere.
  #key(data) { return `tebalu:${data.team.created_at}`; }
  #remembered(data) {
    try { const name = localStorage.getItem(this.#key(data)) ?? ""; return data.people.some((p) => p.name === name) ? name : ""; } catch { return ""; }
  }
  look(name) {
    this.me = name;
    try { localStorage.setItem(this.#key(this.data), name); } catch { /* private window */ }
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
  open = (task) => task.status !== "done" && task.status !== "cancelled";
  tasksOf = (name, ...states) => this.data.tasks.filter((x) => x.assignee === name && states.includes(x.status));
  counts = $derived(this.data && {
    board: this.data.tasks.filter(this.open).length, votes: this.pending.length, agreements: this.data.decisions.filter((d) => d.status === "agreed" && d.kind === "agreement").length,
    notes: this.data.notes.length, files: this.data.files.length, team: this.data.members.length,
  });

  /** Everything that only a person can move forward, for the whole team or for whoever is looking. */
  waiting = $derived((this.data?.needs_a_person ?? []).filter((x) => !this.me || !x.people.length || x.people.includes(this.me)));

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
