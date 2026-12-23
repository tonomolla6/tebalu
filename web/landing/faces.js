// The twelve portraits agents wear in the team panel: the landing's three bodies, a skin colour and one accessory each.
// The landing never loads this file. It is the source of web/public/assets/faces/<id>.webp, drawn by the Booth at 480x480.
import { box, curve, hex, lathe, node, slab, torus } from "./gl.js";
import { agent, block, line, parts, settle, tint as c } from "./crew.js";

const paint = (color, gloss = .25) => ({ color: typeof color === "string" ? hex(color) : color, gloss, sharp: 26 });
const part = (mesh, color, p = [0, 0, 0], r = [0, 0, 0], s = 1, gloss = .25) => node({ mesh, p, r, s, ...paint(color, gloss) });
const flat = [Math.PI / 2, 0, 0];

// Busts: the same bodies, long enough to leave the picture through the bottom.
const bust = {
  a: lathe(curve([[1.02, -2.2], [.95, -1.1], [.87, 0], [.85, .5], [.83, .9], [.76, 1.25], [.6, 1.72], [.32, 1.95], [0, 2.02]], 7), 56),
  b: box(.98, 1.9, .84, .42, 10),
  c: lathe(curve([[1.25, -1.6], [1.12, -.7], [1.05, 0], [.93, .6], [.7, 1.6], [.55, 2.3], [.4, 2.68], [.2, 2.85], [0, 2.89]], 7), 56),
};
const view = { a: { units: 3.05, y: .97 }, b: { units: 3.05, y: .8 }, c: { units: 2.85, y: 1.9 } };

const wear = {
  detective: () => [node({ p: [0, 2.42, .02], r: [-.1, 0, -.13] },
    part(lathe(curve([[.4, .02], [.8, -.04], [1.06, .04], [1.1, .1], [1.02, .12], [.75, .06], [.4, .1]], 5), 48), c.INK, [0, 0, 0], [0, 0, 0], 1, .35),
    part(lathe(curve([[.57, .02], [.56, .3], [.5, .6], [.38, .72], [.2, .66], [0, .6]], 6), 40), c.INK, [0, 0, 0], [0, 0, 0], 1, .35),
    part(lathe([[.56, .07], [.6, .08], [.59, .27], [.55, .28]], 40), c.SIGN))],
  chef: () => [node({ p: [0, 1.52, 0], r: [-.05, 0, .07] },
    part(lathe([[.7, 0], [.76, .02], [.74, .42], [.68, .44]], 44), c.PAPER),
    part(parts.ball(.56, 7), c.PAPER, [0, .66, 0]),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => part(parts.ball(.38, 6), c.PAPER, [Math.sin(i / 7 * Math.PI * 2) * .58, .62, Math.cos(i / 7 * Math.PI * 2) * .6])))],
  astronaut: () => [
    part(lathe(curve([[1.06, .34], [1.14, .1], [1.1, -.4], [.82, -.85], [.4, -1.05], [0, -1.1]].reverse(), 6), 52), c.PAPER, [0, 1.18, 0], flat, 1, .4),
    part(torus(1.04, .13, Math.PI * 2, 56, 16), c.PAPER, [0, 1.18, .36], [0, 0, 0], 1, .4),
    ...[-1, 1].map((s) => part(slab(.26, .12, .26, .26, .07), c.CORAL, [s * 1.14, 1.18, .02], [0, 0, Math.PI / 2])),
    line([[.36, 2.2, 0], [.42, 2.34, 0], [.46, 2.48, 0]], .05), part(parts.ball(.14, 5), c.CORAL, [.47, 2.54, 0]),
    part(lathe(curve([[1.5, -2.2], [1.42, -1.1], [1.25, -.35], [.98, .02], [.7, .1]], 6), 52), c.CORAL),
    part(torus(.98, .1, Math.PI * 2, 48, 12), c.PAPER, [0, .04, 0], flat)],
  gardener: () => {
    const leaf = lathe(curve([[0, 0], [.17, .14], [.33, .46], [.28, .8], [.12, 1.05], [0, 1.14]], 6), 28);
    return [part(slab(.62, .09, .5, .4, .08), "#6b3f24", [0, 1.78, 0], [0, 0, 0], 1, .05), line([[0, 1.75, 0], [.03, 1.98, 0], [0, 2.16, 0]], .075, hex("#137a45")),
      part(leaf, "#137a45", [0, 2.02, 0], [.1, 0, 1.2], [.92, .86, .4]), part(leaf, "#137a45", [0, 2.02, 0], [.1, 0, -.98], [.86, .8, .4])];
  },
  mechanic: () => [node({ p: [.52, 1.02, -.72], r: [0, 0, -.13] },
    part(box(.17, 1.06, .1, .09, 5), "#e6e8ea", [0, 0, 0], [0, 0, 0], 1, .5),
    part(torus(.36, .16, Math.PI * 1.45, 34, 12), "#e6e8ea", [0, 1.36, 0], [0, 0, Math.PI * .775], [1, 1, .8], .5))],
  librarian: () => {
    const book = (w, d, color, y, turn, x = 0) => node({ p: [x, y, 0], r: [0, turn, 0] }, block(w - .05, .11, d - .04, .02, c.PAPER, { p: [.04, 0, .02] }), ...[-1, 1].map((s) => block(w, .04, d, .035, hex(color), { p: [0, s * .125, 0] })), block(.04, .16, d, .035, hex(color), { p: [-w + .02, 0, 0] }));
    return [node({ p: [0, 2.8, 0], r: [0, 0, -.06] }, book(.88, .56, "#ffcf0d", .15, .2), book(.7, .5, "#2458c4", .48, -.28, .05))];
  },
  diver: () => [
    part(torus(.39, .095, Math.PI * 2, 44, 14), c.INK, [0, 1.12, .79], [0, 0, 0], [1.46, 1, 1], .5), part(slab(.38, .03, .38, .375, .02, 14), "#d9f6ff", [0, 1.12, .82], flat, [1.46, 1, 1], .4),
    part(torus(.8, .055, Math.PI * 2, 48, 10), c.INK, [0, 1.12, -.02], flat),
    line([[.2, .5, .88], [1.24, .28, .7], [1.02, 1.2, .25]], .11, c.SIGN), line([[1.02, 1.15, .27], [.98, 1.5, .15], [1.0, 1.84, .1]], .11, c.SIGN), part(box(.16, .17, .16, .11, 5), c.CORAL, [1.0, 1.92, .1])],
  artist: () => [node({ p: [.14, 1.7, 0], r: [-.06, 0, -.17] },
    part(lathe(curve([[.6, -.02], [.95, .02], [1.18, .2], [1.12, .4], [.7, .56], [0, .62]], 7), 52), "#2458c4", [0, 0, 0], [0, 0, 0], [1, 1, .9]),
    line([[0, .58, 0], [.02, .72, 0], [.08, .82, 0]], .065, hex("#2458c4")))],
  pilot: () => [
    part(lathe(curve([[.58, 2.3], [.635, 2.33], [.6, 2.45], [.47, 2.72], [.26, 2.93], [0, 2.98]], 6), 44), "#74421f"),
    ...[-1, 1].map((s) => part(box(.1, .42, .24, .1, 5), "#74421f", [s * .69, 2.02, .04], [0, 0, s * .16])),
    ...[-1, 1].flatMap((s) => [part(torus(.27, .085, Math.PI * 2, 34, 12), c.SIGN, [s * .33, 2.72, .5], [-.3, s * .22, 0], 1, .4), part(slab(.27, .03, .27, .265, .02, 12), "#bfe6ff", [s * .33, 2.72, .49], [Math.PI / 2 - .3, 0, -s * .22], 1, .6)])],
};

/** id: [body, skin, background, frame]. The first three are the landing's own characters, untouched. */
export const FACES = {
  captain: ["a", null, "#ffcf0d", { units: 3.1, y: 1 }],
  dispatcher: ["b", null, "#ffc2ae", { units: 3.15 }],
  steward: ["c", null, "#a9d3ff"],
  detective: ["c", "#12998a", "#ffcf0d", { units: 3.05, y: 2 }],
  chef: ["a", "#d08a55", "#a5e3c6", { units: 3.5, y: 1.15 }],
  astronaut: ["a", "#ffcf0d", "#2f7de0", { units: 3.4, y: 1.05 }],
  gardener: ["b", "#4cb768", "#ffe28a", { units: 3.3, y: 1.08 }],
  mechanic: ["b", "#ff8f2b", "#0f7f78", { units: 3.6, y: 1.12, x: .14 }],
  librarian: ["c", "#ff9fc6", "#a5e3c6", { units: 3.3, y: 2.02 }],
  diver: ["a", "#d8402c", "#a9d3ff", { units: 3.1, y: .95, x: .08 }],
  artist: ["b", "#efcf95", "#ff7a5c", { units: 3.4, y: 1.06 }],
  pilot: ["c", "#a994f2", "#ffc2ae", { units: 2.95, y: 1.98 }],
};

/** A picture for the Booth: Object.assign(NAMES, { [id]: portrait }), then paint(id, ...). */
export function portrait(id) {
  const [kind, skin, , frame] = FACES[id], { units, y, x = 0 } = { ...view[kind], ...frame };
  return { units, at: [x, y, 0], eye: [x, y + .5, 12], light: { ground: [.6, .56, .54] }, make() {
    const me = agent(kind, 0), [torso, left, right] = me.body.kids, tone = skin ? hex(skin) : torso.color;
    Object.assign(torso, { mesh: bust[kind], color: tone, p: kind === "b" ? [0, -.1, 0] : [0, 0, 0] });
    if (skin) { me.body.kids = [torso, left, right, ...wear[id]()]; for (const e of me.eyes) { Object.assign(e.kids[0], { color: c.INK, glow: 0 }); e.kids[1].on = true; } }
    for (const n of [...me.hands, ...me.arms]) n.on = false;
    me.r = [0, { a: -.1, b: .14, c: -.1 }[kind], 0];
    return { root: node({}, me), crew: [], step() {
      me.gaze = [0, 0]; settle(me);
      for (const e of me.eyes) { e.s = [1.15, 1.15, .6]; if (id === "diver") e.p[2] += .13; if (skin && kind === "b") e.p[1] += .24; }
    } };
  } };
}
