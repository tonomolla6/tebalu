/** Runs inside the page. Lists cards whose content sticks out, text squeezed into a sliver, and words glued to a full stop. */
export function untidy() {
  const found = [];
  const seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getClientRects().length > 0;
  const label = (e) => `${e.tagName.toLowerCase()}.${(e.getAttribute("class") ?? "").replace(/\s+/g, ".")}`;
  const painted = (e) => !/^(transparent|rgba\(.*, 0\))$/.test(getComputedStyle(e).backgroundColor);
  const hidden = (e) => /hidden|clip/.test(getComputedStyle(e).overflowX) || getComputedStyle(e).position === "absolute";
  const root = document.querySelector("dialog[open]") ?? document.querySelector("main") ?? document.body;
  for (const card of root.querySelectorAll("a, li, article, section, figure, blockquote, button, div")) {
    if (!seen(card) || !painted(card)) continue;
    const box = card.getBoundingClientRect();
    for (const part of card.querySelectorAll("*")) {
      if (!seen(part) || part.closest("svg") !== null && part.tagName !== "svg") continue;
      let up = part, clipped = false;
      while (up !== card) { if (hidden(up) || /auto|scroll/.test(getComputedStyle(up.parentElement).overflowX)) clipped = true; up = up.parentElement; }
      const r = part.getBoundingClientRect();
      if (!clipped && (r.right > box.right + 2 || r.left < box.left - 2)) { found.push(`${label(part)} sticks out of ${label(card)}`); break; }
    }
  }
  const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node; (node = texts.nextNode()); ) {
    const text = node.data.trim(), e = node.parentElement;
    if (text.length < 6 || !seen(e) || hidden(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.width > 2 && r.width < 48 && r.height > 90) found.push(`"${text.slice(0, 30)}" is squeezed into ${Math.round(r.width)} px`);
  }
  for (const e of root.querySelectorAll("p, span")) {
    const glued = seen(e) && !e.querySelector("p, ul, dl") && /.{0,14}[a-záéíóú]\.[A-ZÁÉÍÓÚ][a-z].{0,8}/.exec(e.innerText);
    if (glued) found.push(`missing space: "${glued[0]}"`);
  }
  return [...new Set(found)].slice(0, 12);
}

/** Pixels left empty on the right of a section, beyond the normal margin. */
export function unusedWidth() {
  const main = document.querySelector(".shell > main");
  const cards = [...main.querySelectorAll(".ballot, .column, .files a, .mini, .chart, .folder, .desk, .memory, .poster, .thread, .rights div, .areas li, .tiles div, .profile > header")].map((e) => e.getBoundingClientRect().right);
  return cards.length ? Math.round(innerWidth - parseFloat(getComputedStyle(main).paddingRight) - Math.max(...cards)) : 0;
}
