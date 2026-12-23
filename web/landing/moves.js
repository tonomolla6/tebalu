// Small movements of the plain-HTML parts: the copies that pile up, the departures board, the eyes in the dark.
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/** The same two messages, copied and pasted again and again as the visitor scrolls. */
export function tangle() {
  const pile = document.querySelector(".pile");
  if (!pile || calm.matches) return;
  let frame = 0;
  const set = () => { frame = 0; const r = pile.getBoundingClientRect(), p = Math.max(0, Math.min(1, (innerHeight * .95 - r.top) / (innerHeight * .75))); pile.style.setProperty("--p", p.toFixed(3)); };
  const ask = () => { frame ||= requestAnimationFrame(set); };
  new IntersectionObserver(([e]) => { if (e.isIntersecting) { addEventListener("scroll", ask, { passive: true }); set(); } else removeEventListener("scroll", ask); }).observe(pile);
}

/** On a phone, a card of a strip that gets the focus (keyboard, or a tap on the one peeking in) comes fully into view. */
export function strips() {
  for (const strip of document.querySelectorAll(".strip")) strip.addEventListener("focusin", (e) => {
    const card = e.target.closest("li");
    if (card && strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: card.offsetLeft - strip.firstElementChild.offsetLeft, behavior: calm.matches ? "instant" : "smooth" });
  });
}

/** What the crew on the board is looking at: the ticket that moves, while it moves. */
export const attention = { until: 0, el: null, paused: false, point() { const r = this.el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; } };

/** The task board starts a few moves earlier and plays them until it matches what the page says. */
export function kanban() {
  const board = document.querySelector(".lanes");
  if (!board || calm.matches) return;
  const lanes = [...board.querySelectorAll(".lane ul")], ticket = (id) => board.querySelector(`[data-id=${id}]`);
  const place = (id, lane) => lanes[lane].prepend(ticket(id));
  const move = (id, lane) => {
    const all = [...board.querySelectorAll(".ticket")], before = new Map(all.map((el) => [el, el.getBoundingClientRect()])), moved = ticket(id);
    place(id, lane); moved.classList.add("held"); attention.el = moved; attention.until = performance.now() + 1700;
    for (const el of all) {
      const a = before.get(el), b = el.getBoundingClientRect(), x = a.left - b.left, y = a.top - b.top; if (!x && !y) continue;
      const run = el.animate(el === moved ? [{ transform: `translate(${x}px, ${y}px)` }, { transform: `translate(${x * .9}px, ${y - 26}px) rotate(-4deg) scale(1.06)`, offset: .18 }, { transform: `translate(${x * .08}px, -18px) rotate(3deg) scale(1.06)`, offset: .78 }, { transform: "none" }] : [{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], { duration: el === moved ? 1150 : 500, easing: "cubic-bezier(.45, 0, .2, 1)" });
      if (el === moved) run.onfinish = () => el.classList.remove("held");
    }
  };
  // Room for both states from the start, so nothing below the board jumps while it plays.
  const heights = () => lanes.map((el) => el.parentElement.offsetHeight), end = heights();
  place("annex", 2); place("clause", 0); place("bank", 1);
  heights().forEach((h, i) => (lanes[i].parentElement.style.minHeight = `${Math.max(h, end[i])}px`));
  let width = innerWidth; // Phones also fire "resize" when the address bar hides; that must not move the page.
  addEventListener("resize", () => { if (width !== innerWidth) { width = innerWidth; lanes.forEach((el) => (el.parentElement.style.minHeight = "")); } });
  const seen = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; seen.disconnect(); [["annex", 3, 900], ["bank", 2, 2700], ["clause", 1, 4500]].forEach(([id, lane, wait]) => setTimeout(() => move(id, lane), wait)); }, { threshold: .4 });
  seen.observe(board);
}

/** Marks each block the first time it is seen, for the movements that CSS does on its own. */
export function arrivals() {
  const seen = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); } }, { threshold: .35 });
  for (const el of document.querySelectorAll(".sign, .card, .answer")) seen.observe(el);
}

/** Split-flap board: each name turns through a few letters and stops. The real text never leaves the page. */
export function board() {
  const table = document.querySelector(".gate table");
  if (!table || calm.matches) return;
  const letters = "ABCDEFGHIKLMNOPRSTUVWXYZ", rows = [...table.querySelectorAll(".flap")].map((el) => {
    const text = el.textContent, show = document.createElement("span"), hidden = document.createElement("span");
    hidden.className = "said"; hidden.textContent = text; show.setAttribute("aria-hidden", "true");
    for (const word of text.split(" ")) { const w = document.createElement("b"); for (const ch of word) { const c = document.createElement("i"); c.textContent = c.dataset.is = ch; w.append(c); } show.append(w, " "); }
    el.replaceChildren(hidden, show);
    return [...show.querySelectorAll("i")];
  });
  const flip = (cells, wait) => cells.forEach((cell, i) => {
    let left = 3 + (i * 7) % 5 + Math.floor(i / 3);
    const turn = () => { cell.textContent = left-- > 0 ? letters[(i * 5 + left * 11) % letters.length] : cell.dataset.is; cell.classList.remove("turn"); void cell.offsetWidth; cell.classList.add("turn"); if (left >= 0) setTimeout(turn, 58); };
    setTimeout(turn, wait + i * 14);
  });
  const seen = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { seen.unobserve(e.target); const k = [...table.tBodies[0].rows].indexOf(e.target); flip(rows[k], (k % 6) * 110); } }, { threshold: .6 });
  for (const row of table.tBodies[0].rows) seen.observe(row);
}

/** Lights out in the footer: only their eyes are left, and they follow the pointer. */
export function eyes() {
  const dark = document.querySelector(".dark");
  if (!dark || calm.matches) return;
  addEventListener("pointermove", (e) => { for (const pair of dark.children) { const r = pair.getBoundingClientRect(); if (r.top > innerHeight + 200) return; const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, d = Math.hypot(x, y) || 1, k = Math.min(1, d / 260); pair.style.transform = `translate(${(x / d * 16 * k).toFixed(1)}px, ${(y / d * 12 * k).toFixed(1)}px)`; } }, { passive: true });
}
