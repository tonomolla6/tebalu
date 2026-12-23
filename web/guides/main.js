import "../shared/copy-buttons.js";

const box = document.getElementById("find");
if (box) {
  box.closest("[hidden]").hidden = false;
  const items = [...document.querySelectorAll("[data-find]")];
  const nothing = document.querySelector("[data-nothing]");
  const plain = (text) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();
  const filter = () => {
    const wanted = plain(box.value).split(/\s+/);
    for (const item of items) item.hidden = !wanted.every((word) => plain(item.dataset.find).includes(word));
    for (const group of document.querySelectorAll("[data-group]")) group.hidden = !group.querySelector("[data-find]:not([hidden])");
    nothing.hidden = items.some((item) => !item.hidden);
  };
  box.addEventListener("input", filter);
  filter();
}
