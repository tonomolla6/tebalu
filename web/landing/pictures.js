// Draws the pictures of the page while they are on screen, a few per frame, and lets them look around.
import { attention } from "./moves.js";

import { darkness } from "../shared/theme.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)"), dark = darkness;

export async function pictures(words) {
  const all = [...document.querySelectorAll(".pic")].map((el) => ({ el, name: el.dataset.scene, near: false, painted: -1, start: null }));
  if (!all.length) return;
  const photo = () => all.forEach((p) => { const spare = p.el.querySelector("noscript"); if (spare) p.el.innerHTML = spare.textContent; });
  let booth;
  try { const { Booth } = await import("./booth.js"); booth = new Booth(words, { shadow: 1024 }); await booth.gl.ready(); } catch { return photo(); }
  const pointer = { x: innerWidth / 2, y: innerHeight / 2 }, listen = { passive: true };
  // Their own clock: it stops with the pause button and while the tab is hidden.
  let frame = 0, budget = 3, clock = 0, last = 0, gone = false;
  booth.canvas.addEventListener("webglcontextlost", () => { gone = true; photo(); });
  for (const p of all) {
    p.canvas = document.createElement("canvas"); p.canvas.setAttribute("aria-hidden", "true"); p.el.append(p.canvas);
    p.el.closest("li, div")?.addEventListener("pointerenter", () => { if (p.start !== null && clock - p.start > 2.6) p.start = clock; });
  }

  const paint = (p, finished = calm.matches) => {
    const r = p.el.getBoundingClientRect(), ratio = Math.min(devicePixelRatio || 1, 2), w = Math.round(r.width * ratio), h = Math.round(r.height * ratio);
    if (!w || !h) { p.painted = 0; return; }
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2, aim = p.name === "desk" && performance.now() < attention.until ? attention.point() : pointer;
    const look = finished ? [0, 0] : [Math.max(-1, Math.min(1, (aim.x - cx) / (innerWidth * .4))), Math.max(-1, Math.min(1, (cy - aim.y) / (innerHeight * .5)))];
    const eye = finished ? [0, .12] : [(innerWidth / 2 - cx) / innerWidth * 1.3 + look[0] * .1, Math.max(-.7, Math.min(.9, (cy - innerHeight / 2) / innerHeight * 1.1 + .1))];
    booth.night = dark.matches;
    booth.paint(p.name, w, h, finished ? 9 : p.start === null ? 0 : Math.max(0, clock - p.start), finished ? 1 : clock, look, eye);
    booth.copy(p.canvas, w, h); p.painted = performance.now();
  };
  const tick = (time) => {
    frame = 0;
    if (last && !attention.paused) clock += Math.min(.1, (time - last) / 1000);
    last = time;
    const list = all.filter((p) => p.near); if (gone || !list.length || document.hidden) { last = 0; return; }
    const from = performance.now(), fresh = (p) => p.start !== null && clock - p.start < 2.2;
    // Whatever is being shown for the first time goes first; the rest take turns.
    list.sort((a, b) => (b.painted < 0) - (a.painted < 0) || fresh(b) - fresh(a) || a.painted - b.painted);
    for (const p of list.slice(0, budget)) paint(p);
    const spent = performance.now() - from; budget = spent > 9 ? Math.max(1, budget - 1) : Math.min(6, budget + (spent < 4 ? 1 : 0));
    if (calm.matches) return;
    if (spent > 60) setTimeout(run, 150); else run();
  };
  const run = () => { if (!frame && !gone) frame = requestAnimationFrame(tick); };
  // Meanwhile every picture gets a finished version, one per quiet moment, so none is ever blank (printing, jumping to the end).
  const idle = (go) => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 400 }) : setTimeout(go, 120));
  const rest = () => { const p = all.find((q) => q.painted < 0 && !q.near); if (!p || gone) return; paint(p, true); idle(rest); };
  idle(rest);
  const close = new IntersectionObserver((list) => { for (const e of list) all.find((p) => p.el === e.target).near = e.isIntersecting; run(); }, { rootMargin: "240px 0px" });
  const shown = new IntersectionObserver((list) => { for (const e of list) if (e.intersectionRatio >= (innerWidth > 720 ? .45 : .25)) { const p = all.find((q) => q.el === e.target); p.start ??= clock + (all.indexOf(p) % 4) * .09; } }, { threshold: [.25, .45] }); // In the strips of a phone, the next one already moves while it peeks in.
  for (const p of all) { close.observe(p.el); shown.observe(p.el); }
  addEventListener("pointermove", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, listen);
  addEventListener("resize", run); document.addEventListener("visibilitychange", run); dark.addEventListener("change", run);
}
