import "../shared/copy-buttons.js";

const box = document.getElementById("find");
if (box) {
  box.closest("[hidden]").hidden = false;
  const items = [...document.querySelectorAll("[data-find]")];
  const nothing = document.querySelector("[data-nothing]");
  const plain = (text) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();
  const groups = [...document.querySelectorAll("[data-group]")];
  // A phone starts with the chat apps open and the rest folded; searching opens them all.
  const folded = matchMedia("(max-width: 699px)").matches;
  if (folded) groups.forEach((group, i) => { group.open = i === 0; });
  const filter = () => {
    const wanted = plain(box.value).split(/\s+/);
    if (box.value) for (const group of groups) group.open = true;
    for (const item of items) item.hidden = !wanted.every((word) => plain(item.dataset.find).includes(word));
    for (const group of groups) group.hidden = !group.querySelector("[data-find]:not([hidden])");
    nothing.hidden = items.some((item) => !item.hidden);
  };
  box.addEventListener("input", filter);
  filter();
}
