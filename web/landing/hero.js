// Puts the live room behind the first screen and keeps the bubbles, the people and the button in step with it.
import { attention } from "./moves.js";

import { darkness } from "../shared/theme.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)"), dark = darkness;

export async function hero() {
  const section = document.querySelector(".room"), scene = section?.querySelector(".scene");
  if (!scene) return;
  const canvas = document.createElement("canvas"); canvas.className = "view"; canvas.setAttribute("aria-hidden", "true");
  // Without WebGL, or if the phone takes it away, the drawn picture and the three messages tell the same story.
  const photo = () => { section.classList.remove("live"); section.classList.add("drawn"); canvas.remove(); const spare = scene.querySelector("noscript"); if (spare) spare.outerHTML = spare.textContent; };
  let room, END, SPEAK, RAISE, DONE;
  try {
    const live = await import("./room.js"); ({ END, SPEAK, RAISE, DONE } = live);
    await Promise.race([Promise.all([document.fonts.load("850 90px Inter"), document.fonts.load("560 60px Inter")]), new Promise((go) => setTimeout(go, 1500))]);
    room = new live.Room(canvas, JSON.parse(scene.dataset.words));
    await room.gl.ready();
  } catch { return photo(); }
  const lines = [...scene.querySelectorAll(".line")], people = [...scene.querySelectorAll(".person")], done = scene.querySelector(".done"), button = scene.querySelector(".play"), crowd = scene.querySelector(".crowd");
  section.classList.add("live"); section.prepend(canvas);
  canvas.addEventListener("webglcontextlost", () => { playing = false; gone = true; photo(); });

  let story = calm.matches ? END : -1.2, now = 0, last = 0, playing = !calm.matches, visible = true, quality = Math.min(devicePixelRatio || 1, 2), slow = 0, frame = 0, gone = false;
  const aim = [0, 0];

  const layout = () => {
    const all = section.getBoundingClientRect(), box = scene.getBoundingClientRect(), wide = innerWidth >= 1000;
    const top = wide ? 216 : innerWidth <= 720 ? 100 : scene.classList.contains("still") ? scene.querySelector(".talk").offsetHeight + 14 : 150, span = wide ? 6.07 : 5.72;
    const unit = Math.min(box.width / (wide ? 7.75 : 5.35), (box.height - top) / span);
    const y = box.height - unit * (wide ? 2.05 : 1.74);
    scene.style.setProperty("--u", `${unit}px`); scene.style.setProperty("--y", `${y}px`);
    room.size(all.width, all.height, { x: box.left - all.left + box.width / 2, y: box.top - all.top + y - unit * .95, w: box.width }, box.width / unit, quality);
  };
  const cues = () => {
    lines.forEach((line, i) => { line.classList.toggle("on", story > SPEAK[i]); line.classList.toggle("past", story > (SPEAK[i + 1] ?? DONE)); });
    people.forEach((p, i) => p.classList.toggle("up", story > RAISE[i]));
    done.classList.toggle("on", story > DONE); section.classList.toggle("signed", story > DONE);
    section.classList.toggle("ended", story >= END);
  };
  const draw = () => { room.night = dark.matches; room.motion = calm.matches ? 0 : 1; room.render(story, now); };
  const tick = (time) => {
    frame = 0;
    const step = last ? Math.min(.5, (time - last) / 1000) : 0;
    // Phones that cannot keep up get fewer pixels, never a slower story.
    if (last && step > .024) slow++; else slow = Math.max(0, slow - .5);
    if (slow > 24 && quality > 1) { quality = Math.max(1, quality * .78); slow = 0; layout(); }
    if (slow > 90 && story >= END) playing = false;
    last = time;
    if (playing) { now += step; if (story < END) story = Math.min(END, story + step); }
    room.pointer = room.pointer.map((v, k) => v + (aim[k] - v) * .09);
    room.push = Math.min(1, scrollY / (section.offsetHeight || 1));
    crowd.style.transform = `translate(${(-room.pointer[0] * 10).toFixed(1)}px, ${(room.push * 60).toFixed(1)}px)`;
    cues(); draw(); label();
    // With no graphics chip every frame is heavy: leave a gap after each so the page keeps answering.
    if (step > .12) setTimeout(run, 120); else run();
  };
  const run = () => { if (!frame && !gone && visible && playing && !document.hidden) frame = requestAnimationFrame(tick); };
  const label = () => { const state = story >= END ? "again" : playing ? "pause" : "go"; if (button.dataset.state !== state) { button.dataset.state = state; button.lastElementChild.textContent = button.dataset[state]; } };

  addEventListener("resize", () => { if (gone) return; layout(); draw(); });
  dark.addEventListener("change", () => gone || draw());
  document.addEventListener("visibilitychange", () => { last = 0; run(); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; last = 0; run(); }).observe(section);
  button.addEventListener("click", () => {
    if (story >= END) { story = 0; playing = true; } else playing = !playing;
    attention.paused = !playing;
    last = 0; label(); run();
  });

  // They look at the pointer, and at the sentence when the visitor is about to copy it.
  const box = section.querySelector(".copybox");
  const aimAt = (x, y) => { const r = scene.getBoundingClientRect(); aim[0] = Math.max(-1.2, Math.min(1.2, (x - r.left - r.width / 2) / (r.width * .6))); aim[1] = Math.max(-1, Math.min(1, (r.top + r.height * .55 - y) / (r.height * .5))); };
  addEventListener("pointermove", (e) => visible && aimAt(e.clientX, e.clientY), { passive: true });
  const attend = (on) => () => { if (!on) { room.eyes = null; return; } const r = box.getBoundingClientRect(); aimAt(r.left + r.width / 2, r.top + r.height / 2); room.eyes = [...aim]; };
  for (const [name, on] of [["pointerenter", true], ["focusin", true], ["pointerleave", false], ["focusout", false]]) box.addEventListener(name, attend(on));
  addEventListener("copied", () => [0, 1, 2].forEach((i) => (room.taps[i] = now + i * .08)));
  section.addEventListener("click", (e) => { if (e.target.closest("a, button, .copybox")) return; const r = section.getBoundingClientRect(), i = room.hit(e.clientX - r.left, e.clientY - r.top); if (i >= 0) room.taps[i] = now; });

  if (calm.matches) scene.classList.add("still");
  layout(); cues(); draw(); label(); run();
}
