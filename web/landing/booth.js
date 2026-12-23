// The pictures further down the page. One hidden WebGL canvas draws them all and copies each one into place,
// so they react to scrolling and to the pointer without a context per picture.
import { Stage, box, clamp, hex, lens, lerp, lookAt, mul, node, ortho, sheet, slab, torus } from "./gl.js";
import { SIGN, TEXT, agent, block, bubble, envelope, key, limbs, line, paper, parts, presence, rubber, settle, tint as c } from "./crew.js";

const smooth = (x) => x * x * (3 - 2 * x), span = (t, a, b) => smooth(clamp((t - a) / (b - a)));
const spring = (t, a, b) => { const x = (t - a) / (b - a); return x <= 0 ? 0 : 1 - Math.exp(-6 * x) * Math.cos(9 * x); };
const hop = (t, at, length = .45) => { const x = (t - at) / length; return x > 0 && x < 1 ? 4 * x * (1 - x) : 0; };
const LIGHT = { sky: [.92, .92, .96], ground: [.52, .5, .5], key: [.72, .68, .58], at: [-.5, .95, .72, 0], spread: .006 };
const NIGHT_SET = hex("#2b2923");

const base = slab(2.45, .2, 1.95, .5, .09, 10), back = box(2.45, 1.75, .16, .15, 6), ground = sheet(14, 12, 1);
const set = (color) => node({}, node({ mesh: base, color, p: [0, -.2, 0] }), node({ mesh: back, color, p: [0, 1.62, -1.72] }), node({ mesh: ground, catch: true, dim: 3.5, alpha: .2, color: [.02, .015, 0], p: [0, -.42, 0], r: [-Math.PI / 2, 0, 0] }));
const place = (g, x, z, s, turn = 0) => { g.p = [x, 0, z]; g.s = s; g.r = [0, turn, 0]; g.home = [x, 0, z]; g.size = s; g.turn = turn; return g; };
const idle = (g, now, look, i = 0) => { const beat = (now + i * 1.3) % (3.6 + i * .7); g.blink = beat < .16 ? Math.sin(beat / .16 * Math.PI) : 0; g.gaze = g.gaze.map((v, k) => lerp(v, clamp(look[k], -1, 1), .2)); settle(g); };
const near = (g, s, x, y, z) => [g.p[0] + s * x * g.size, g.p[1] + y * g.size, g.p[2] + z * g.size];

function sets(kind) {
  const list = {
    ask() {
      const a = place(agent("a", 0), -.95, .1, .92, .2), say = bubble(), root = node({}, set(c.CORAL), a, say);
      return { root, crew: [a], step(t, now, look) {
        const k = spring(t, .1, 1); say.p = [.98, 2.3 + (1 - k) * 2.6 + Math.sin(now * 1.3) * .035, .35]; say.r = [0, -.12, .05 + (1 - k) * .5]; say.s = .3 + .7 * clamp(k * 1.4);
        a.p[1] = hop(t, .75) * .3; a.grip = [near(a, -1, .95, .1, .5), [lerp(a.p[0] + .9, .15, span(t, .5, 1)), lerp(.1, 1.45, span(t, .5, 1)), .75]]; idle(a, now, [.7 + look[0] * .3, .55 + look[1] * .3]);
      } };
    },
    key() {
      const a = place(agent("a", 0), -.1, -.1, .92), k = key(), root = node({}, set(c.BLUE), a, k);
      return { root, crew: [a], step(t, now, look) {
        const up = spring(t, .2, 1.2); k.p = [1.18, 1.05 + up * 1.05 + Math.sin(now * 1.5) * .03, .75]; k.r = [0, (1 - up) * 7 + Math.sin(now * .9) * .25, -.16]; k.s = 1.12;
        a.p[1] = hop(t, .6) * .35; a.grip = [near(a, -1, 1.05, 1.5 + Math.sin(now * 2) * .04, .3), [k.p[0] - .02, k.p[1] - .35, .82]]; a.reach = [0, .4]; idle(a, now, [.6 + look[0] * .3, .2 + look[1] * .3]);
      } };
    },
    door() {
      const b = place(agent("b", 1), -1.12, .35, .8, .12), g = place(agent("c", 2), 1.02, .1, .78, -.12), keys = [key(), key()];
      const leaf = node({ p: [-.74, 0, -1.5], r: [0, -1.9, 0] }, block(.72, 1.33, .06, .05, c.PAPER, { p: [.72, 1.33, 0] }), node({ mesh: parts.ball(.075, 4), color: c.INK, p: [1.24, 1.25, .1] }));
      const root = node({}, set(NIGHT_SET), block(.92, 1.5, .06, .06, c.PAPER, { p: [0, 1.42, -1.6] }), block(.74, 1.34, .05, .03, c.SIGN, { p: [0, 1.32, -1.56], glow: .7 }), leaf, b, g, ...keys);
      return { root, crew: [b, g], step(t, now, look) {
        [b, g].forEach((m, i) => {
          const at = .1 + i * .35, go = span(t, at, at + .8); m.p = [lerp(0, m.home[0], go), hop(t, at, .4) * .45 + hop(t, at + .4, .4) * .3, lerp(-1.75, m.home[2], go)]; m.s = lerp(.35, m.size, go);
          const side = i ? 1 : -1, hand = [m.p[0] + side * 1.16 * m.s, m.p[1] + 1.05 * m.s, m.p[2] + .72 * m.s];
          keys[i].p = [hand[0], hand[1] + .32, hand[2] + .08]; keys[i].s = .62 * m.s / m.size; keys[i].r = [0, Math.sin(now * 1.1 + i * 2) * .3, side * .22];
          m.grip = [near(m, -1, 1.1, .12, .5), near(m, 1, 1.1, .12, .5)]; m.grip[i ? 0 : 1] = hand; idle(m, now, look, i);
        });
      } };
    },
    window() {
      const [a, b, g] = [place(agent("a", 0), -1.1, -.75, .5, .2), place(agent("b", 1), 1.1, -.75, .5, -.2), place(agent("c", 2), 0, -1.1, .5)];
      const deal = paper(1.5, .95); deal.kids[0].art = true; deal.p = [0, 1.58, -.3]; deal.r = [-.05, 0, 0];
      const bar = (x, y, px, py) => block(x, y, .17, .1, c.PAPER, { p: [px, py, .55] });
      const person = node({ s: .82 }, node({ mesh: parts.ball(.5, 7), color: c.INK, p: [0, 1.05, 0], s: [.9, 1.08, .95], gloss: .05 }), block(.86, .75, .4, .38, c.INK, { p: [0, -.12, 0], gloss: .05 }), block(.2, .3, .2, .18, c.INK, { p: [0, .55, 0], gloss: .05 }));
      const root = node({}, node({ mesh: base, color: c.PAPER, p: [0, -.2, 0] }), node({ mesh: back, color: c.SIGN, p: [0, 1.62, -1.72] }), ...[-1, 1].map((s) => block(.1, 1.62, 1.05, .06, c.SIGN, { p: [s * 2.33, 1.6, -.62] })), block(2.2, .4, .9, .1, c.SIGN, { p: [0, .4, -.85] }), node({ p: [0, .8, 0] }, a, b, g), deal, bar(2.45, .2, 0, 3.2), bar(2.45, .2, 0, .14), bar(.2, 1.7, -2.26, 1.67), bar(.2, 1.7, 2.26, 1.67), person, node({ mesh: ground, catch: true, dim: 3.5, alpha: .2, color: [.02, .015, 0], p: [0, -.42, 0], r: [-Math.PI / 2, 0, 0] }));
      return { root, crew: [a, b, g], up: .8, eye: [1.3, 2.7, 11.6], step(t, now, look) {
        const walk = span(t, 0, 1); person.p = [lerp(4.4, 1.42, walk) + look[0] * .1, 0, 2.3]; person.p[1] = .29 + Math.abs(Math.sin(walk * 12)) * .06 * (1 - walk);
        [a, b, g].forEach((m, i) => { m.p[1] = hop(t, 1.1 + i * .12) * .35 + (i === 2 ? .3 : 0); m.grip = i === 2 ? [[-.62, 1.22, -.3], [.62, 1.22, -.3]] : [near(m, -1, 1, .1, .5), near(m, 1, 1, .1, .5)]; if (i === 2) m.palm = [[0, -1.2, Math.PI], [0, 1.2, Math.PI]]; idle(m, now, [look[0] * .5 + .15, -.35], i); });
      } };
    },
  };
  return { make: list[kind], eye: [3.1, 3.3, 11.5], at: [0, 1.33, 0], units: 6.5 };
}

// Six recesses in one wall. Every hole is drawn from where the visitor really is, like looking into a cabinet.
const HOLE = { w: 4, h: 2.75, d: 2.3 };
const inner = hex("#3d93f5");
function hole(...things) {
  const { w, h, d } = HOLE, wall = (x, y, z, p) => block(x, y, z, .01, inner, { p, gloss: 0 });
  return node({}, wall(w / 2 + 1, h / 2 + 1, .1, [0, 0, -d - .1]), wall(w / 2 + 1, .5, d / 2, [0, -h / 2 - .5, -d / 2]), wall(w / 2 + 1, .5, d / 2, [0, h / 2 + .5, -d / 2]), wall(.5, h / 2 + 1, d / 2, [-w / 2 - .5, 0, -d / 2]), wall(.5, h / 2 + 1, d / 2, [w / 2 + .5, 0, -d / 2]), node({ p: [0, -h / 2, 0] }, ...things));
}
function lockers(kind) {
  const list = {
    mail() {
      const g = place(agent("c", 2), -1.0, -1.45, .56, .25), a = envelope(), b = envelope(c.SIGN, c.INK), say = bubble(c.PAPER, [[1.4, c.INK], [.9, c.INK]]);
      return { root: hole(g, b, a, say), crew: [g], step(t, now, look) {
        const k = spring(t, 0, .9), q = spring(t, .15, 1.05); a.p = [.42, .66 + hop(t, .5) * .25, -.62]; a.r = [-.16, -.2, (1 - k) * 2]; a.s = k; b.p = [1.02, .68, -1.15]; b.r = [-.1, -.35, .16 + (1 - q) * 2]; b.s = q * .95;
        say.p = [.75, 1.95 + Math.sin(now * 1.4) * .03, -1.3]; say.s = .62 * spring(t, .35, 1.1); say.r = [0, -.15, 0]; g.p[1] = .53; g.grip = [near(g, -1, 1.3, -.35, .6), [-.42, .62, -.68]]; idle(g, now, [.4 + look[0] * .5, look[1] * .5]);
      } };
    },
    tasks() {
      const board = node({ p: [0, 1.2, -1.75], r: [-.12, 0, 0] }, block(1.72, 1.08, .07, .07, c.PAPER)), card = (col, row, color) => block(.33, .2, .045, .04, color, { p: [-1.24 + col * .826, .42 - row * .5, .11] });
      [0, 1, 2, 3].forEach((i) => board.kids.push(block(.33, .045, .02, .02, c.INK, { p: [-1.24 + i * .826, .82, .08] }))); [1, 2, 3].forEach((i) => board.kids.push(block(.012, .85, .01, .009, [.55, .52, .45], { p: [-1.653 + i * .826, -.08, .07] })));
      const mover = card(1, 0, c.CORAL); board.kids.push(card(0, 0, c.SIGN), card(0, 1, c.BLUE), card(0, 2, c.SIGN), card(1, 1, c.INK), card(2, 1, c.BLUE), card(3, 0, c.SIGN), card(3, 1, c.INK), mover);
      const a = place(agent("a", 0), 1.45, -.85, .5, -.45);
      return { root: hole(board, a), crew: [a], step(t, now, look) {
        const k = span(t, .7, 1.4); mover.p = [lerp(-.414, .412, k), .42 + Math.sin(k * Math.PI) * .12, .11 + Math.sin(k * Math.PI) * .3]; mover.r = [0, 0, Math.sin(k * Math.PI) * -.18];
        const m = [mover.p[0] + .34, mover.p[1] + 1.02, -1.45 + Math.sin(k * Math.PI) * .3], hold = span(t, .3, .65) * (1 - span(t, 1.5, 2)); a.grip = [near(a, -1, .95, .12, .5).map((v, i) => lerp(v, m[i], hold)), near(a, 1, .95, .12, .5)]; a.p[1] = hop(t, 1.45) * .2; idle(a, now, [-.6 + look[0] * .4, .2 + look[1] * .4]);
      } };
    },
    votes() {
      const page = paper(2.6, 1.62), stamp = rubber(); page.kids[0].art = true; page.p = [-.38, .82, -1.2]; page.r = [-.3, .14, 0];
      return { root: hole(page, stamp), crew: [], step(t, now) {
        const down = span(t, .35, .6) * (1 - span(t, .95, 1.35)); page.kids[0].inked = t > .6;
        stamp.p = [lerp(1.32, .32, down), lerp(0, .82, down) + Math.sin(span(t, .1, 1.5) * Math.PI) * .45 * (1 - down), lerp(-.75, -.98, down)]; stamp.r = [lerp(0, 1.22, down), .1, lerp(.0, .1, down)]; page.p[2] = -1.25 - hop(t, .6, .2) * .12;
      } };
    },
    rules() {
      const a = place(agent("a", 0), 0, -1.5, .84), cover = [-1, 1].map((s) => node({ p: [0, .52, -.62], r: [-.95, 0, 0] }, node({ r: [0, s * -.2, 0] }, block(.84, .6, .05, .04, c.CORAL, { p: [s * .82, 0, 0] }), block(.77, .54, .07, .04, c.PAPER, { p: [s * .78, 0, .06] }), ...[0, 1, 2, 3].map((i) => block(i === 3 ? .3 : .52, .028, .01, .009, c.INK, { p: [s * .78 - (i === 3 ? .22 : 0), .3 - i * .19, .135] }))))), leaf = node({ p: [0, .52, -.62], r: [-.95, 0, 0] }, node({}, block(.74, .52, .012, .01, c.PAPER, { p: [.76, 0, .1] })));
      return { root: hole(a, ...cover, leaf), crew: [a], step(t, now, look) {
        leaf.kids[0].r = [0, -.2 - span(t, .5, 1.3) * 2.72, 0]; a.grip = [[-1.5, .66, -.5], [1.5, .66, -.5]]; a.p[1] = .32; idle(a, now, [Math.sin(now * .8) * .45 + look[0] * .2, -.85]);
      } };
    },
    files() {
      const folder = node({ p: [-.55, .72, -1.1], r: [-.12, .22, 0] }, block(1.05, .72, .05, .08, c.SIGN), block(.36, .16, .05, .07, c.SIGN, { p: [-.62, .74, 0] })), sheetA = block(.86, .62, .025, .02, c.PAPER, { p: [.08, .22, .1] }), front = block(1.05, .6, .05, .08, c.SIGN, { p: [0, -.1, .22], r: [.16, 0, 0] });
      folder.kids.push(sheetA, front); const link = torus(.2, .062, Math.PI * 2, 26, 10), chain = Array.from({ length: 6 }, () => node({ mesh: link, color: c.INK, s: [1.28, .92, 1], gloss: .5 }));
      return { root: hole(folder, ...chain), crew: [], step(t, now) {
        sheetA.p[1] = .22 + spring(t, .2, .9) * .2 + hop(t, .2, .5) * .1; chain.forEach((n, i) => { const x = i / 5; n.p = [.5 + i * .37, .66 - Math.sin(x * Math.PI) * .34 + x * .35 + Math.sin(now * 1.6 + i * .9) * .02 - (1 - spring(t, .1 + i * .06, .9 + i * .06)) * .5, -.68 + x * .5]; n.r = [i % 2 ? Math.PI / 2.4 : .15, 0, Math.sin((x - .5) * 2) * .5 + Math.sin(now * 1.6 + i) * .05]; });
      } };
    },
    search() {
      const g = place(agent("c", 2), .1, -1.35, .78, 0), glass = node({}, node({ mesh: torus(.6, .095, Math.PI * 2, 40, 12), color: c.INK, gloss: .5 }), block(.1, .48, .1, .09, c.SIGN, { p: [.62, -.86, 0], r: [0, 0, .62], gloss: .3 }), node({ mesh: slab(.6, .01, .6, .59, .01, 14), color: [.9, .97, 1], r: [Math.PI / 2, 0, 0], alpha: .16, gloss: 0, glow: 1 }));
      return { root: hole(g, glass), crew: [g], step(t, now, look) {
        const s = Math.sin(now * .7) * .5 + look[0] * .5, k = spring(t, 0, .9); g.p[1] = -.12; glass.p = [.12 + s * .55, lerp(-1, 1.52, k), -.35]; glass.r = [0, 0, -s * .1]; g.grip = [near(g, -1, 1.35, .3, .6), [glass.p[0] + .72, glass.p[1] - .98, -.33]];
        idle(g, now, [s * .8, .1]); g.eyes.forEach((e) => { const d = Math.abs(g.p[0] + e.p[0] * g.size - glass.p[0]); const big = 1 + .95 * clamp(1.25 - d / .3); e.s = [big, e.s[1] * big, .55]; });
      } };
    },
  };
  return { make: list[kind], hole: true };
}

// The whole crew as a construction kit, still on its frame.
function kit() {
  return { units: 10.3, eye: [0, -2.4, 15], at: [0, 0, 0], light: { ground: [.8, .56, .26], sky: [1, .86, .62], key: [.62, .6, .5], at: [-.7, .8, .95, 0] }, make() {
    const y = c.SIGN, part = (mesh, p, r = [0, 0, 0], s = 1) => node({ mesh, color: y, p, r, s, gloss: .22, sharp: 22 }), stick = (a, b, thick = .085) => { const n = line([a, a.map((v, i) => (v + b[i]) / 2), b], thick, y); n.gloss = .2; return n; };
    const X = 4.1, Y = 3.05, frame = [[-X, -Y, X, -Y], [X, -Y, X, Y], [X, Y, -X, Y], [-X, Y, -X, -Y], [-X, .15, X, .15], [-1.2, Y, -1.2, -Y], [1.75, Y, 1.75, .15]].map(([a, b, d, e]) => stick([a, b, 0], [d, e, 0], .11));
    const joints = [[-X, -Y], [X, -Y], [X, Y], [-X, Y], [-1.2, .15], [1.75, .15], [-1.2, Y], [-1.2, -Y], [1.75, Y], [X, .15], [-X, .15]].map(([a, b]) => part(parts.ball(.19, 5), [a, b, 0]));
    const gates = [[-2.65, .15, -2.65, .55], [-2.65, 3.05, -2.65, 2.7], [.25, .15, .25, .5], [.25, 3.05, .25, 2.7], [2.95, 3.05, 2.95, 2.6], [2.95, .15, 2.95, .6], [-2.65, .15, -2.65, -.35], [-2.65, -3.05, -2.65, -2.1], [-1.2, -1.45, -.6, -1.45], [1.45, .15, 1.45, -.1], [3.1, .15, 3.1, -.35], [2.9, -3.05, 2.9, -2.25], [.3, -3.05, .3, -2.5]].map(([a, b, d, e]) => stick([a, b, 0], [d, e, 0], .06));
    const pieces = [
      node({ p: [-2.65, .58, 0] }, part(parts.tall, [0, 0, 0], [0, 0, 0], [1, 1.02, .55])),
      node({ p: [.25, 1.6, 0] }, part(parts.crate, [0, 0, 0], [0, 0, 0], [1.05, 1.15, .55])),
      node({ p: [2.95, 1.35, 0] }, part(parts.pear, [0, -.32, 0], [0, 0, 0], [.72, .56, .45])),
      node({ p: [-2.65, -1.5, 0] }, part(parts.crown, [0, .12, 0], [.42, 0, 0], 1.3), part(parts.band, [0, -.06, .06], [.42, 0, 0], 1.3), part(parts.peak, [0, -.2, .5], [.62, 0, 0], 1.24)),
      node({ p: [.1, -1.35, 0] }, part(parts.arch, [0, -.3, 0], [0, 0, 0], .82), part(parts.pad, [-.85, -.35, 0], [0, 0, Math.PI / 2]), part(parts.pad, [.85, -.35, 0], [0, 0, Math.PI / 2])),
      node({ p: [1.62, -1.1, 0], r: [0, 0, .3], s: .82 }, ...key(y).kids),
      node({ p: [3.1, -1, 0] }, part(parts.pill, [0, -.1, 0], [1, 0, 0], 1.5)),
      node({ p: [2.9, -2.15, 0] }, part(parts.claw, [-.15, 0, 0], [0, 0, .5], 1.3), part(parts.claw, [.15, 0, 0], [0, 0, -.55], 1.15)),
      node({ p: [.3, -2.35, 0] }, part(slab(.95, .12, .34, .33, .06), [0, 0, 0], [Math.PI / 2, 0, 0])),
    ];
    const all = node({}, ...frame, ...joints, ...gates, ...pieces);
    const shade = node({ mesh: ground, s: 2, p: [0, 0, -.75], catch: true, dim: 40, alpha: .5, color: [.74, .42, 0] });
    return { root: node({}, all, shade), crew: [], step(t, now, look) {
      shade.color = this.night ? [.05, .03, 0] : [.74, .42, 0];
      all.r = [-.1 - look[1] * .1 - (1 - spring(t, 0, 1.3)) * .9, look[0] * .16, -.035]; pieces.forEach((n, i) => { n.p[2] = hop(t, .35 + i * .08, .5) * .7 + Math.max(0, Math.sin(now * .9 - i * .7)) ** 6 * .16; });
    } };
  } };
}

// The crew at work: they stand on the edge of the task board and follow whatever moves on it.
function desk() {
  return { fit: 3.55, at: [0, 1.76, 0], eye: [0, 2.7, 14], make() {
    const b = place(agent("b", 1), 0, 0, .98, .1), a = place(agent("a", 0), 0, 0, .98), g = place(agent("c", 2), 0, 0, .92, -.1), slip = node({}, block(.5, .34, .025, .02, c.PAPER), block(.36, .045, .01, .009, c.INK, { p: [0, .1, .03] }), block(.24, .045, .01, .009, c.CORAL, { p: [-.12, -.08, .03] }));
    return { root: node({}, b, a, g, slip), crew: [b, a, g], step(t, now, look) {
      const wide = this.spread ?? 3.6; b.p[0] = -wide; g.p[0] = wide; g.p[1] = .06;
      [b, a, g].forEach((m, i) => { const beat = Math.sin(now * 1.6 + i * 2) * .012; m.p[1] = (i === 2 ? .06 : -.12) + hop(t, .2 + i * .16) * .35; m.s = [m.size * (1 - beat), m.size * (1 + beat), m.size]; m.grip = [near(m, -1, 1.12, i === 2 ? -.02 : .2, .75), near(m, 1, 1.12, i === 2 ? -.02 : .2, .75)]; });
      const lift = 1.75 + Math.sin(now * 1.4) * .05; slip.p = [a.p[0] + 1.2, lift + .28, .62]; slip.r = [-.1, -.1, .1 + Math.sin(now * 1.4) * .04]; a.grip[1] = [a.p[0] + 1.12, lift, .55];
      const lean = [clamp((look[0] + .75) * 1.1, -1, 1), look[0], clamp((look[0] - .75) * 1.1, -1, 1)];
      [b, a, g].forEach((m, i) => { m.r[1] = m.turn + lean[i] * .18; idle(m, now, [lean[i], look[1] - .15], i); });
    } };
  } };
}

export const NAMES = { desk, ask: sets, key: sets, door: sets, window: sets, mail: lockers, tasks: lockers, votes: lockers, rules: lockers, files: lockers, search: lockers, kit };

export class Booth {
  constructor(words, options) { this.canvas = document.createElement("canvas"); this.gl = new Stage(this.canvas, options); this.words = words; this.made = {}; }
  /** A small signed page, drawn with the visitor's language. */
  page(node) {
    if (node.map && node.was === !!node.inked) return; node.was = !!node.inked;
    const k = document.createElement("canvas"); k.width = 512; k.height = 320; const x = k.getContext("2d"), { text, after, title } = this.words;
    x.fillStyle = "#fffdf6"; x.fillRect(0, 0, 512, 320); x.fillStyle = SIGN; x.fillRect(0, 0, 512, 58); x.fillStyle = TEXT; x.font = "750 29px Inter, sans-serif"; x.textAlign = "center"; x.fillText(title, 256, 39); x.textAlign = "left";
    x.letterSpacing = "-6px"; x.font = "850 150px Inter, sans-serif"; x.fillText(after, 24, 214); x.letterSpacing = "0px"; x.font = "720 48px Inter, sans-serif"; x.fillText(text.split(after)[1].trim().split(" ")[0], 214, 214);
    x.fillStyle = "#cfc9b8"; for (const [y, w] of [[248, 300], [276, 220]]) { x.beginPath(); x.roundRect(28, y, w, 13, 6); x.fill(); }
    const mark = (px, py, turn, color) => { x.save(); x.translate(px, py); x.rotate(turn); x.strokeStyle = x.fillStyle = color; x.lineWidth = 7; x.beginPath(); x.arc(0, 0, 46, 0, 7); x.stroke(); x.font = "850 40px Inter, sans-serif"; x.textAlign = "center"; x.fillText("OK", 0, 14); x.restore(); };
    mark(386, 128, -.15, "#1c62c9"); mark(450, 206, .12, "#d13f20"); if (node.inked !== false) mark(376, 250, .08, TEXT);
    node.map = this.gl.texture(k, node.map);
  }
  build(name) {
    if (this.made[name]) return this.made[name];
    const s = { ...NAMES[name](name), pages: [] }; Object.assign(s, s.make()); const walk = (n) => { if (n.art) s.pages.push(n); n.kids.forEach(walk); }; walk(s.root);
    return (this.made[name] = s);
  }
  /** t: seconds since the picture came into view. eye: where the visitor is, relative to the picture, in its own widths. */
  paint(name, width, height, t, now, look, eye = [0, 0]) {
    const s = this.build(name); s.night = this.night; if (s.fit) { s.units = s.fit * width / height; s.spread = Math.min(5.5, s.units * .345); } s.step(t, now, look); s.pages.forEach((n) => this.page(n));
    if (this.canvas.width < width || this.canvas.height < height) { this.canvas.width = Math.max(this.canvas.width, width); this.canvas.height = Math.max(this.canvas.height, height); }
    let view, from;
    if (s.hole) {
      const D = 9, f = 2 * D / HOLE.w; from = [clamp(eye[0], -1.6, 1.6) * HOLE.w * .55, clamp(eye[1], -1.6, 1.6) * HOLE.w * .5, D];
      view = mul(lens(f, f * width / height, from[0] * f / D, from[1] * f * width / height / D, 3, 20), lookAt(from, [from[0], from[1], 0]));
    } else {
      from = [s.eye[0] + look[0] * 1.6 + eye[0], s.eye[1] + eye[1] * 1.5 + look[1] * .4, s.eye[2]]; const D = Math.hypot(...from.map((v, i) => v - s.at[i])), f = 2 * D / s.units;
      view = mul(lens(f, f * width / height, 0, 0, 3, 40), lookAt(from, s.at));
    }
    const light = { ...LIGHT, ...s.light, ...(s.hole ? { at: [-.3, .4, 1, 0], ground: [.45, .53, .7], sky: [.78, .87, 1], spread: .011 } : {}) }, n = Math.hypot(...light.at.slice(0, 3)), dir = light.at.slice(0, 3).map((v) => v / n), at = s.hole ? [0, 0, -.8] : s.at;
    const matrix = mul(ortho(s.hole ? 4.4 : s.units * .62, 9, 24), lookAt(dir.map((v, i) => v * 16 + at[i]), at));
    const list = this.gl.collect(s.root); limbs([...list.solid, ...list.clear]);
    this.gl.draw(list, { view, eye: from, width, height, light: { ...light, at: [...dir, 0], matrix }, balls: s.crew.flatMap((g) => presence(g, s.hole ? -HOLE.h / 2 : s.up)).slice(0, 6) });
  }
  copy(target, width, height) {
    if (target.width !== width || target.height !== height) { target.width = width; target.height = height; }
    const x = target.getContext("2d"); x.clearRect(0, 0, width, height); x.drawImage(this.canvas, 0, this.canvas.height - height, width, height, 0, 0, width, height);
  }
}
