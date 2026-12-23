// Runs before the page is painted, so whoever chose a theme never sees a flash of the other one.
try { const theme = localStorage.getItem("tebalu:theme"); if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme; } catch { /* private window */ }
