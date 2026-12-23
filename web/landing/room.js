// The first screen: three agents settle one clause while the people watch from the other side of the glass.
// The whole story is a function of time, so any moment can be drawn on its own (start, end, reduced motion).
import { Stage, apply, clamp, hex, lens, lerp, lookAt, mul, node, ortho, sheet } from "./gl.js";
import { SIGN, TEXT, agent, limbs, marker, paper, presence, room, settle, table, tint, INK, BLUE, CORAL } from "./crew.js";

export const END = 15.5, SPEAK = [.5, 4.1, 8], STAMP = [10.7, 11.45, 12.2], RAISE = STAMP.map((t) => t - .95), DONE = 12.75;
const smooth = (x) => x * x * (3 - 2 * x);
const span = (t, a, b, ease = smooth) => ease(clamp((t - a) / (b - a)));
const spring = (x) => (x <= 0 ? 0 : 1 - Math.exp(-6.5 * x) * Math.cos(11 * x));
const kick = (t, at, size = 1, speed = 13, fade = 5) => (t < at ? 0 : size * Math.exp(-(t - at) * fade) * Math.sin((t - at) * speed));
const hop = (t, at, length = .5) => { const x = (t - at) / length; return x > 0 && x < 1 ? 4 * x * (1 - x) : 0; };

const DAY = { sky: [.98, .87, .68], ground: [.74, .53, .28], key: [.5, .52, .5], at: [-.6, .56, .7, 0], wash: [-8.2, -.6, .0, 1], spread: .007, wall: hex(SIGN) };
const NIGHT = { sky: [.4, .34, .27], ground: [.34, .22, .1], key: [2.3, 1.95, 1.4], at: [.4, 7.4, 2.6, 1], spread: .008, wall: hex(SIGN), dim: .1 };

const W = 3.3, H = 2.05, TW = 1024, TH = Math.round(TW * H / W);

export class Room {
  constructor(canvas, words, options) {
    this.words = words; this.canvas = canvas;
    this.gl = new Stage(canvas, options);
    this.a = agent("a", 0); this.b = agent("b", 1); this.c = agent("c", 2);
    this.wall = room(); this.table = table();
    this.page = paper(W, H); this.face = this.page.kids[0];
    this.pen = marker();
    this.stamps = words.votes.map((name, i) => node({ mesh: sheet(.86, .86, 1), color: tint.INK, tex: 2, on: false, map: this.gl.texture(this.stampArt(name, [INK, "#1c62c9", "#d13f20"][i])) }));
    this.page.kids.push(...this.stamps);
    this.bits = Array.from({ length: 36 }, (_, i) => node({ mesh: Room.bit ??= sheet(.13, .13, 1), color: [tint.INK, tint.PAPER, tint.BLUE, tint.CORAL][i % 4], tex: 0, ghost: true, glow: .9, on: false, seed: [i * .618 % 1, i * .417 % 1, i * .271 % 1] }));
    this.root = node({}, this.wall, this.table, this.page, this.pen, this.a, this.b, this.c, ...this.bits);
    this.art = document.createElement("canvas"); this.art.width = TW; this.art.height = TH;
    this.written = ""; this.pointer = [0, 0]; this.eyes = null; this.taps = [-9, -9, -9]; this.night = 0;
    this.write(0);
  }
  stampArt(name, color) {
    const k = document.createElement("canvas"); k.width = k.height = 256; const x = k.getContext("2d");
    x.translate(128, 128); x.strokeStyle = x.fillStyle = color; x.globalAlpha = .92;
    x.lineWidth = 13; x.beginPath(); x.arc(0, 0, 113, 0, 7); x.stroke(); x.lineWidth = 4; x.beginPath(); x.arc(0, 0, 98, 0, 7); x.stroke();
    x.textAlign = "center"; x.font = "850 92px Inter, sans-serif"; x.fillText("OK", 0, 20); x.font = "750 40px Inter, sans-serif"; x.fillText(name, 0, 64);
    x.globalCompositeOperation = "destination-out"; x.globalAlpha = .5;
    for (let i = 0; i < 90; i++) { const a = i * 2.4, r = 12 * Math.sqrt(i); x.beginPath(); x.arc(Math.cos(a) * r, Math.sin(a) * r, (i * .618 % 1) * 2.6, 0, 7); x.fill(); }
    return k;
  }
  /** Draws the clause. cut: how far the old number is crossed out. fresh: how far the new one is written. */
  write(cut, fresh = 0) {
    const key = cut.toFixed(2) + fresh.toFixed(2); if (key === this.written) return; this.written = key;
    const x = this.art.getContext("2d"), { title, text, before, after } = this.words, [head, tail] = text.split(after).map((s) => s.trim());
    const [unit, ...rest] = tail.split(" ");
    x.fillStyle = "#fffdf6"; x.fillRect(0, 0, TW, TH);
    x.fillStyle = SIGN; x.fillRect(0, 0, TW, 112);
    x.fillStyle = TEXT; x.textBaseline = "alphabetic"; x.letterSpacing = "-1px";
    x.font = "750 60px Inter, sans-serif"; x.textAlign = "center"; x.fillText(title, TW / 2, 77); x.textAlign = "left";
    x.font = "560 68px Inter, sans-serif"; x.fillText(head, 56, 212);
    x.fillText(rest.join(" "), 56, 578);
    x.letterSpacing = "-12px"; x.font = "850 300px Inter, sans-serif";
    const old = x.measureText(before).width;
    if (fresh < 1) { x.save(); x.globalAlpha = 1 - fresh; x.translate(0, -fresh * 70); x.fillText(before, 44, 482); x.restore(); }
    if (fresh > 0) { x.save(); x.beginPath(); x.rect(0, 225, 56 + (old + 40) * fresh, 300); x.clip(); x.fillText(after, 44, 482); x.restore(); }
    x.letterSpacing = "-4px"; x.font = "750 96px Inter, sans-serif"; x.fillText(unit, 56 + old + 2, 482);
    if (cut > 0 && fresh < 1) {
      x.globalAlpha = 1 - fresh; x.strokeStyle = "#e2472a"; x.lineWidth = 30; x.lineCap = x.lineJoin = "round"; x.beginPath();
      const path = [[40, 440], [old + 40, 296], [70, 372], [old + 60, 410]], n = cut * 3;
      path.forEach(([px, py], i) => { if (!i) x.moveTo(px, py); else if (n > i - 1) { const f = Math.min(1, n - i + 1), [qx, qy] = path[i - 1]; x.lineTo(lerp(qx, px, f), lerp(qy, py, f)); } });
      x.stroke(); x.globalAlpha = 1;
    }
    this.face.map = this.gl.texture(this.art, this.face.map);
  }
  /** frame: { x, y, w } centre and width of the stage in CSS pixels inside the canvas, units: how much room fits in it. */
  size(width, height, frame, units, ratio) {
    this.canvas.width = Math.round(width * ratio); this.canvas.height = Math.round(height * ratio);
    this.box = { width, height, frame, units };
  }
  /** Which agent is under a point of the canvas, if any. */
  hit(x, y) {
    let best = -1, near = 90;
    [this.a, this.b, this.c].forEach((g, i) => { const [px, py, s] = this.project([g.p[0], g.p[1] + [1.2, .9, 2][i], g.p[2]]); const d = Math.hypot(px - x, py - y) / s; if (d < 1.1 && d < near) { near = d; best = i; } });
    return best;
  }
  project(p) {
    const { width, height, units, frame } = this.box, [x, y, , w] = [0, 1, 2, 3].map((i) => this.view[i] * p[0] + this.view[4 + i] * p[1] + this.view[8 + i] * p[2] + this.view[12 + i]);
    return [(x / w * .5 + .5) * width, (.5 - y / w * .5) * height, frame.w / units];
  }
  pose(t, now) {
    const { a, b, c, page, pen } = this, m = this.motion ?? 1;
    const breathe = (k) => Math.sin(now * 1.7 + k) * .012 * m;
    const toB = span(t, 3.1, 3.75), pull = kick(t, 3.72, .1, 15, 5), toC = span(t, 7.1, 7.8), lift = span(t, 7.5, 8.3, spring);
    const party = t > DONE ? 1 : 0;

    // The page: A holds it, B pulls it over, C lifts it for everybody to see.
    const impact = STAMP.reduce((s, at) => s + kick(t, at, .1, 24, 9), 0);
    const drop = m ? 1 - span(t, -.5, .15, spring) : 0;
    page.p = [lerp(lerp(-.3, .34, toB) + pull, 0, toC), H / 2 + .04 + drop * 7 + lift * .3 + hop(t, 3.1, .65) * .12, .8 - impact * 1.6];
    page.r = [-.07 - impact * .7, lerp(lerp(-.2, .2, toB) + pull, 0, toC) + kick(t, .2, .05), lerp(lerp(.028, -.03, toB), 0, toC) - pull * .5 + impact * .12];
    this.face.bend = lerp(.035, .012, toC) + impact * .25;
    const edge = (x, y, z = 0) => { const s = Math.sin(page.r[1]), k = Math.cos(page.r[1]); return [page.p[0] + x * k + z * s, page.p[1] + y + x * Math.sin(page.r[2]), page.p[2] - x * s + z * k]; };

    // Writing: 30 is crossed out and 45 takes its place.
    const cut = span(t, 5, 5.75, (x) => x), fresh = span(t, 5.95, 6.6);
    this.write(cut, fresh);

    const talk = SPEAK.map((at, i) => (t > at && t < at + 1.5 ? Math.abs(Math.sin((t - at) * 9)) * (1 - (t - at) / 1.5) * .045 * (i === 1 ? .8 : 1) : 0));
    const jumps = [a, b, c].map((_, i) => hop(t, DONE + i * .09, .52) * .75 + hop(t, DONE + .62 + i * .09, .4) * .32 + hop(now, this.taps[i], .5) * .55);
    const squash = (i, talkAmount) => { const j = jumps[i], s = 1 + breathe(i * 2) + talkAmount + (j > 0 ? .05 : 0) - Math.max(0, kick(t, DONE + .52 + i * .09, .09, 14, 9)) - Math.max(0, kick(now, this.taps[i] + .5, .09, 14, 9)); return [1 / Math.sqrt(s), s, 1 / Math.sqrt(s)]; };
    const side = this.box?.units < 6.5 ? 2.22 : 2.7;
    const enter = [0, 1, 2].map((i) => (m ? 1 - span(t, -1.1 + i * .16, -.45 + i * .16, spring) : 0) * -4.2);
    a.p = [-side - .06 + lerp(0, .12, toB) * (1 - party), jumps[0] + enter[0], -.62]; a.r = [0, lerp(.1, .28, party), 0]; a.s = squash(0, talk[0]);
    b.p = [side + .1 - toB * (1 - toC) * .1, jumps[1] + enter[1], -.55]; b.r = [0, lerp(-.12, -.28, party), 0]; b.s = squash(1, talk[1]);
    c.p = [Math.sin(now * .5) * .02 * m, jumps[2] + .5 + lift * .34 + enter[2], -.95]; c.r = [0, lerp(lerp(-.35, .3, toB), 0, toC), 0]; c.s = squash(2, talk[2]);

    // Hands.
    const rest = (g, s, x, y = .16, z = .55) => [g.p[0] + s * x, y + jumps[[a, b, c].indexOf(g)] * 1.1, g.p[2] + z];
    const mix = (p, q, k) => p.map((v, i) => lerp(v, q[i], k));
    const cheer = (g, s, i) => [g.p[0] + s * 1.2, 2.2 + [.1, -.1, .9][i] + jumps[i] * 1.2 + Math.sin(now * 5 + i + s) * .03, g.p[2] + .35];
    const joy = span(t, DONE - .1, DONE + .2) * (1 - span(t, DONE + 1.2, DONE + 1.7));
    const letGo = span(t, 3.5, 3.9), grab = span(t, 2.7, 3.1), over = span(t, 6.9, 7.2), take = span(t, 7.0, 7.45);
    a.grip = [rest(a, -1, .62), mix(edge(-W / 2 - .06, -.3, .1), rest(a, 1, .72, .16, .8), letGo)];
    a.grip = a.grip.map((g, i) => mix(g, cheer(a, i ? 1 : -1, 0), joy));
    const nib = this.nib(cut, fresh, edge), writing = span(t, 4.5, 4.95) * (1 - span(t, 6.65, 7));
    b.grip = [mix(rest(b, -1, .78, .16, .9), edge(W / 2 + .06, -.3, .1), grab * (1 - over)), mix(rest(b, 1, .7), nib.map((v, i) => v + [.2, .42, .16][i]), writing)];
    b.grip = b.grip.map((g, i) => mix(g, cheer(b, i ? 1 : -1, 1), joy));
    b.reach = [.3 * grab * (1 - over), writing * 2.2]; a.reach = [0, .35 * (1 - letGo)];
    const hold = (s) => edge(s * 1.36, H / 2 + .2, 0);
    c.grip = [-1, 1].map((s) => mix(rest(c, s, 1.15, .14, .5), hold(s), take));
    c.palm = [-1, 1].map((s) => [0, take * 1.25 * s, lerp(-s * .5, Math.PI, take)]);

    // The marker rests on the table, except while B writes.
    const lying = [2.15, .1, 1.08];
    pen.p = mix(lying, nib, writing); pen.r = [lerp(0, .45, writing), 0, lerp(1.45, -.5, writing)];

    // Each person's OK flies in from this side of the glass and lands on the text.
    this.stamps.forEach((s, i) => {
      const at = STAMP[i], fly = clamp((t - at + .5) / .5), [x, y, turn] = [[.8, -.2, -.2], [1.23, .27, .14], [1.24, -.56, -.08]][i];
      s.on = t > at - .5; const e = fly ** 2, land = 1 + Math.max(0, kick(t, at, .16, 20, 10));
      s.p = [lerp((i - 1) * 1.7 - page.p[0], x, e), lerp(-1.1, y, e) + Math.sin(fly * Math.PI) * .9, lerp(5.4, .03 + i * .004, e)];
      s.r = [0, 0, turn + (1 - e) * 2.4]; s.s = lerp(1.25, 1, e) * land; s.alpha = clamp(fly * 5);
    });
    this.bits.forEach((k, i) => {
      const u = t - DONE - .05, [p, q, r] = k.seed; k.on = u > 0 && u < 2.6; if (!k.on) return;
      const v = 5.2 + q * 3.4; k.p = [(p - .5) * 1.4 + (p - .5) * u * 5.4, 2.4 + v * u - 5.2 * u * u, -1.6 + r * 1.2 + u * r * 1.6];
      k.r = [u * 9 * (p + .4), u * 7 * (q + .3), i]; k.s = clamp((2.6 - u) * 3) * (.8 + r * .7);
    });

    // Where they look: whoever is speaking, the text, the pointer, or what the visitor is about to press.
    const watch = this.eyes ?? this.pointer, focus = [[-1, 0], [1, 0], [0, .3]];
    const speaker = t < SPEAK[1] ? 0 : t < SPEAK[2] ? 1 : 2, follow = this.eyes ? 1 : span(t, DONE + 1.4, DONE + 2.4) * .85 + .15;
    [a, b, c].forEach((g, i) => {
      const story = i === speaker ? [Math.sin(now * .6) * .2, -.1] : [(focus[speaker][0] - focus[i][0]) * .55, .1 - (i === 2 ? .45 : 0)];
      const [gx, gy] = [0, 1].map((k) => lerp(story[k], clamp(watch[k] - (k ? 0 : focus[i][0] * .35), -1, 1), follow));
      g.gaze = [lerp(g.gaze[0], gx, .18), lerp(g.gaze[1], gy, .18)]; g.r[1] += g.gaze[0] * .1; g.r[2] = -g.gaze[0] * .035;
      const beat = (now + i * 1.37) % (3.7 + i * .6); g.blink = m && beat < .16 ? Math.sin(beat / .16 * Math.PI) : 0;
      settle(g);
    });
  }
  /** Tip of the marker while it crosses out and writes. */
  nib(cut, fresh, edge) {
    const at = (x, y) => edge((x / TW - .5) * W, (.5 - y / TH) * H, .06);
    if (fresh > 0) return at(60 + 360 * fresh, 370 + Math.sin(fresh * 26) * 90);
    const path = [[40, 440], [400, 296], [70, 372], [420, 410]], n = Math.min(2.999, cut * 3), i = Math.floor(n), f = n - i;
    return at(lerp(path[i][0], path[i + 1][0], f), lerp(path[i][1], path[i + 1][1], f));
  }
  render(t, now) {
    const { width, height, frame, units } = this.box, light = this.night ? NIGHT : DAY;
    this.pose(t, now);
    this.wall.color = light.wall; this.wall.dim = light.dim ?? 1;
    const [px, py] = this.pointer, m = this.motion ?? 1, push = this.push ?? 0;
    const shake = STAMP.reduce((s, at) => s + kick(t, at, .03, 40, 11), 0) * m;
    const eye = [px * .7 * m, 3.7 + py * .35 * m + push * 1.6, 15.2 - push * 1.5], at = [0, .95 + shake, 0], D = 15.4;
    const fy = 2 * D * (frame.w / units) / height, fx = fy * height / width;
    this.view = mul(lens(fx, fy, (frame.x / width) * 2 - 1, 1 - (frame.y / height) * 2, 4, 60), lookAt(eye, at));
    const L = light.at, matrix = L[3] ? mul(lens(1.05, 1.05, 0, 0, 2, 16), lookAt(L.slice(0, 3), [0, 0, 0], [0, 0, -1])) : mul(ortho(5.6, 8, 25), lookAt(L.slice(0, 3).map((v) => v * 16), [0, .2, -.6]));
    const list = this.gl.collect(this.root); limbs(list.solid);
    const n = Math.hypot(L[0], L[1], L[2]);
    this.gl.draw(list, { view: this.view, eye, balls: [presence(this.a), presence(this.b), presence(this.c)].flat(), light: { ...light, matrix, at: L[3] ? L : [...L.slice(0, 3).map((v) => v / n), 0] } });
  }
}
