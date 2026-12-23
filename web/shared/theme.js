/** Light or dark: the device decides until someone presses the button. The choice stays in this browser. */
const device = matchMedia("(prefers-color-scheme: dark)");
const root = document.documentElement;

export const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : device.matches);

export function toggleTheme() {
  const theme = isDark() ? "light" : "dark";
  // Back to what the device says means following it again.
  const same = (theme === "dark") === device.matches;
  if (same) delete root.dataset.theme; else root.dataset.theme = theme;
  try { if (same) localStorage.removeItem("tebalu:theme"); else localStorage.setItem("tebalu:theme", theme); } catch { /* private window */ }
  dispatchEvent(new Event("themechange"));
}

/** Calls back on every change, whoever made it. Returns how to stop. */
export function onTheme(run) {
  const call = () => run(isDark());
  addEventListener("themechange", call);
  device.addEventListener("change", call);
  return () => { removeEventListener("themechange", call); device.removeEventListener("change", call); };
}

/** The same as a media query for dark, but it also listens to the button. */
export const darkness = { get matches() { return isDark(); }, addEventListener: (_event, run) => onTheme(run) };
