// The three agents and the things in their room. One vinyl-toy world for every picture on the page.
import { apply, backdrop, ball, box, curve, hex, lathe, node, sheet, slab, torus, tube } from "./gl.js";

// The palette comes from the variables of the page. The ink is lifted a little so the light has something to shape.
const style = getComputedStyle(document.documentElement), css = (name, spare) => { const v = style.getPropertyValue(name).trim(); return /^#[0-9a-f]{6}$/i.test(v) ? v : spare; };
export const TEXT = css("--on-sign", "#14130f"), INK = "#1b1a16", SIGN = css("--sign", "#ffcf0d"), BLUE = css("--blue", "#4fa3ff"), CORAL = css("--coral", "#ff7a5c"), PAPER = "#fffdf6";
const c = Object.fromEntries(Object.entries({ INK, SIGN, BLUE, CORAL, PAPER }).map(([k, v]) => [k, hex(v)]));

// Shared shapes, uploaded once.
const eye = box(.095, .185, .095, .095, 6), glint = ball(.034, 4), palm = box(.2, .23, .17, .165, 5), limb = tube();
const claw = lathe(curve([[0, 0], [.13, .02], [.17, .16], [.12, .34], [0, .47]], 5), 16);
const tall = lathe(curve([[0, -.02], [.7, -.02], [.82, .1], [.85, .5], [.83, .9], [.76, 1.25], [.6, 1.72], [.32, 1.95], [0, 2.02]], 7), 40);
const pear = lathe(curve([[0, -.97], [.94, -.97], [1.07, -.82], [1.07, -.3], [.93, .6], [.7, 1.6], [.55, 2.3], [.4, 2.68], [.2, 2.85], [0, 2.89]], 7), 40);
const crate = box(.98, .91, .84, .42, 8), pill = lathe(curve([[.33, 0], [.36, .03], [.35, .2], [.3, .26], [0, .27]], 5), 30);
const crown = lathe(curve([[.6, 0], [.68, .08], [.84, .24], [.83, .33], [.5, .44], [0, .5]], 6), 40), band = lathe([[.6, -.03], [.655, -.01], [.665, .16], [.6, .19]], 40), peak = slab(.66, .035, .66, .65, .033, 14), badge = slab(.13, .035, .13, .125, .03);
const arch = torus(1.05, .085, Math.PI, 28, 10), pad = slab(.27, .1, .27, .27, .07), mic = ball(.08, 4);
const scarf = torus(.74, .115, Math.PI * 2, 36, 12), knot = ball(.13, 4), tail = lathe(curve([[0, 0], [.08, .05], [.15, .3], [.1, .36], [0, .37]], 4), 14);

const front = { // Radius of each body at eye height, to slide the eyes over its surface.
  a: { y: 1.12, gap: .29, at: (x, y) => { const R = .79 - Math.max(0, y - 1.1) * .22; return [Math.sin(x / R) * R, y, Math.cos(x / R) * R, x / R]; } },
  b: { y: .92, gap: .36, at: (x, y) => [x, y, .845, 0] },
  c: { y: 2.08, gap: .23, at: (x, y) => { const R = .6 - (y - 2.08) * .3; return [Math.sin(x / R) * R, y, Math.cos(x / R) * R, x / R]; } },
};

/** kind: a = captain, b = dispatcher, c = cabin crew. Origin at the table top, where the body meets it. */
export function agent(kind, id = 0) {
  const skin = { a: c.INK, b: c.BLUE, c: c.CORAL }[kind], look = kind === "a" ? c.SIGN : c.INK;
  const vinyl = { color: skin, gloss: kind === "a" ? .5 : .28, sharp: kind === "a" ? 34 : 26 };
  const eyes = [-1, 1].map((side) => node({ side }, node({ mesh: eye, color: look, gloss: .6, sharp: 60, glow: kind === "a" ? .25 : 0 }), node({ mesh: glint, color: c.PAPER, p: [.032, .075, .085], glow: .9, on: kind !== "a", ghost: true })));
  const wear = {
    a: [node({ p: [0, 1.6, -.02], r: [-.1, 0, -.08] }, node({ mesh: crown, color: c.PAPER, p: [0, .15, 0], gloss: .15 }), node({ mesh: band, color: c.SIGN, gloss: .2 }), node({ mesh: peak, color: c.SIGN, p: [0, .06, .29], r: [.25, 0, 0], gloss: .4 }), node({ mesh: badge, color: c.CORAL, p: [0, .13, .67], r: [1.45, 0, 0] }))],
    b: [node({ p: [0, .86, 0] }, node({ mesh: arch, color: c.INK, p: [0, 0, 0], s: [1, .98, 1], gloss: .5 }), ...[-1, 1].map((s) => node({ mesh: pad, color: c.INK, p: [s * 1.05, -.05, 0], r: [0, 0, Math.PI / 2], gloss: .5 })), node({ mesh: limb, color: c.INK, stick: [[1.08, -.2, .1], [1.1, -.55, .8], [.52, -.52, 1.02]], thick: .032 }), node({ mesh: mic, color: c.SIGN, p: [.5, -.52, 1.02] }))],
    c: [node({ p: [.07, 2.72, 0], r: [-.06, 0, -.16] }, node({ mesh: pill, color: c.INK, gloss: .35 }), node({ mesh: badge, color: c.SIGN, p: [.02, .13, .35], r: [1.5, 0, 0], s: .75 })), node({ p: [0, 1.52, 0] }, node({ mesh: scarf, color: c.PAPER, r: [Math.PI / 2, 0, 0], s: [1, 1, 1.25] }), node({ mesh: knot, color: c.PAPER, p: [.2, -.06, .82] }), node({ mesh: tail, color: c.PAPER, p: [.17, -.06, .84], r: [.25, 0, 2.7] }), node({ mesh: tail, color: c.PAPER, p: [.24, -.06, .84], r: [.25, 0, -2.75] }))],
  }[kind];
  const body = node({}, node({ mesh: { a: tall, b: crate, c: pear }[kind], ...vinyl, p: kind === "b" ? [0, .89, 0] : [0, 0, 0] }), ...eyes, ...wear);
  const hands = [-1, 1].map((side) => node({ side }, ...(kind === "c"
    ? [node({ mesh: ball(.17, 5), ...vinyl }), node({ mesh: claw, ...vinyl, p: [-.08, .04, 0], r: [0, 0, .5], s: [1.05, 1.05, .9] }), node({ mesh: claw, ...vinyl, p: [.09, .04, 0], r: [0, 0, -.55], s: [.85, .85, .8] })]
    : [node({ mesh: palm, ...vinyl })])));
  const arms = [-1, 1].map(() => node({ mesh: limb, ...vinyl, color: skin }));
  const me = node({ self: id, kind }, body, ...hands, ...arms);
  Object.assign(me, { body, eyes, hands, arms, gaze: [0, 0], blink: 0, grip: [[-1.1, .1, .8], [1.1, .1, .8]], turn: [0, 0] });
  return me;
}

/** Applies gaze, blink and hands to the figure. Hands are given in room space. */
export function settle(me) {
  const f = front[me.kind];
  for (const e of me.eyes) {
    const [x, y, z, a] = f.at(e.side * f.gap / 2 * 1.25 + me.gaze[0] * .3, f.y + me.gaze[1] * .2);
    e.p = [x, y, z]; e.r = [0, a, 0]; e.s = [1, Math.max(.1, 1 - me.blink), .55];
  }
  const [cx, sx] = [Math.cos(me.r[1]), Math.sin(me.r[1])];
  me.hands.forEach((h, i) => {
    // Room space to the figure's own space.
    const d = me.grip[i].map((v, k) => (v - me.p[k]) / (typeof me.s === "number" ? me.s : me.s[k]));
    h.p = [d[0] * cx - d[2] * sx, d[1], d[0] * sx + d[2] * cx]; h.r = me.palm?.[i] ?? [0, 0, 0];
    const wide = { a: .74, b: .94, c: .82 }[me.kind] * h.side, high = { a: .5, b: .35, c: 1.2 }[me.kind];
    const from = [wide, high, .1], mid = [(from[0] + h.p[0]) / 2 + h.side * .34, Math.min(from[1], h.p[1]) - .12, (from[2] + h.p[2]) / 2 + .1 + (me.reach?.[i] ?? 0)];
    me.arms[i].stick = [from, mid, h.p]; me.arms[i].thick = .1;
  });
}
/** Arms and cords live in their parent's space; the shader wants them in room space. */
export function limbs(list) {
  for (const [n, w] of list) if (n.stick) { const q = n.stick.map((p) => apply(w, p)), k = Math.hypot(w[0], w[1], w[2]) * n.thick; n.arm = new Float32Array(q.flatMap((p) => [...p, k])); }
}
/** Two spheres per agent: the shade each one leaves on whatever is close to it. */
export const presence = (me, up = 0) => {
  const [x, y, z] = me.p, k = me.size ?? 1;
  return { a: [[1.3, .75], [.3, .85]], b: [[1, .95], [.1, 1]], c: [[1.7, .75], [.3, 1.05]] }[me.kind].map(([h, r]) => [x, y + h * k + up, z, r * k]);
};

export const table = (w = 3.75, d = 1.35) => node({}, node({ mesh: slab(w, .13, d, d - .02, .1, 16), color: c.SIGN, p: [0, -.13, 0], gloss: .16, sharp: 18 }), node({ mesh: slab(w - .28, 1.6, d - .28, d - .3, .06, 16), color: c.SIGN, p: [0, -1.85, 0], gloss: .05 }));
export const room = (color = c.SIGN) => node({ mesh: backdrop(-3.4, -2.9, 1.6), color, wall: true, gloss: 0 });
export const paper = (w, h) => node({}, node({ mesh: sheet(w, h, 14), color: c.PAPER, tex: 1, gloss: .04 }));
export const marker = (color = c.CORAL) => node({}, node({ mesh: box(.085, .5, .085, .08, 4), color: c.PAPER, p: [0, .55, 0] }), node({ mesh: box(.095, .17, .095, .06, 4), color, p: [0, 1.02, 0] }), node({ mesh: lathe([[0, -.02], [.03, 0], [.075, .14], [.08, .16]], 14), color }));

// Things from the first scene, reused by the pictures further down the page.
const rod = box(.1, .8, .1, .09, 4), tooth = box(.17, .09, .085, .05, 3);
export const key = (color = c.SIGN) => node({}, node({ mesh: torus(.44, .14, Math.PI * 2, 36, 14), color, p: [0, .95, 0], gloss: .35 }), node({ mesh: rod, color, p: [0, -.2, 0], gloss: .35 }), ...[-.86, -.52].map((y) => node({ mesh: tooth, color, p: [.22, y, 0], gloss: .35 })));
export const line = (points, thick = .03, color = c.INK) => node({ mesh: limb, color, stick: points, thick, gloss: .1 });
export const block = (x, y, z, r, color, more = {}) => node({ mesh: box(x, y, z, r, 5), color, gloss: .12, ...more });
export const envelope = (color = c.PAPER, seal = c.CORAL) => node({}, block(.95, .62, .06, .06, color), line([[-.86, .53, .065], [-.4, .1, .075], [0, -.06, .075]], .022), line([[.86, .53, .065], [.4, .1, .075], [0, -.06, .075]], .022), node({ mesh: badge, color: seal, p: [0, -.06, .085], r: [Math.PI / 2, 0, 0], s: 1.15 }));
export const bubble = (color = c.PAPER, bars = [[1.45, c.INK], [1.1, c.INK], [.7, c.CORAL]]) => node({}, block(1.12, .74, .16, .16, color, { gloss: .2 }), node({ mesh: lathe([[0, -.62], [.05, -.58], [.26, 0], [.2, .1]], 18), color, p: [-.6, -.66, 0], r: [0, 0, -.5], s: [1, 1, .55] }), ...bars.map(([w, k], i) => block(w / 2, .075, .04, .035, k, { p: [w / 2 - .78, .33 - i * .32, .17] })));
export const rubber = (color = c.CORAL) => node({}, node({ mesh: lathe(curve([[0, 1.32], [.2, 1.27], [.27, 1.08], [.17, .82], [.13, .55], [.24, .36], [.46, .3]].reverse(), 6), 30), color, gloss: .35 }), node({ mesh: slab(.5, .13, .5, .49, .05, 12), color: c.INK, p: [0, .17, 0], gloss: .4 }));
export const parts = { tall, pear, crate, crown, band, peak, pill, arch, pad, palm, claw, badge, ball };
export { c as tint };
