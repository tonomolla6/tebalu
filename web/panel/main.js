import { mount } from "svelte";
import App from "./App.svelte";

const target = document.getElementById("app");
target.replaceChildren();
// The note for agents is for whoever reads the page without running it.
document.querySelector(".for-agents")?.remove();
mount(App, { target, props: { lang: document.documentElement.lang === "es" ? "es" : "en", base: location.pathname.replace(/\/+$/, "") } });
