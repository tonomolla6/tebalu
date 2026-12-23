import { hero } from "./hero.js";
import { pictures } from "./pictures.js";
import { arrivals, board, eyes, kanban, strips, tangle } from "./moves.js";

document.documentElement.classList.add("js");

for (const button of document.querySelectorAll("[data-copy]")) {
  const label = button.textContent;
  button.addEventListener("click", async () => {
    const source = document.getElementById(button.dataset.copy);
    try {
      await navigator.clipboard.writeText(source.textContent);
      button.textContent = button.dataset.done;
      dispatchEvent(new Event("copied"));
      setTimeout(() => (button.textContent = label), 2000);
    } catch {
      getSelection().selectAllChildren(source);
    }
  });
}

const scene = document.querySelector(".scene");
if (scene) {
  arrivals(); tangle(); strips(); kanban(); board(); eyes();
  // The first screen goes first; the rest is prepared once it is running.
  hero().finally(() => pictures(JSON.parse(scene.dataset.words)));
}
