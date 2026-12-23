import { mount } from "svelte";
import App from "./App.svelte";

const target = document.getElementById("app");
target.replaceChildren();
mount(App, { target, props: { lang: document.documentElement.lang === "es" ? "es" : "en", base: location.pathname.replace(/\/+$/, "") } });
