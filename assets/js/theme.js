(() => {
  try {
    const saved = localStorage.getItem("hs-theme");
    const theme = saved || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    document.documentElement.setAttribute("data-theme", theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0b1020" : "#f6f7fb");
  } catch {
    // Keep the default theme when storage or media queries are unavailable.
  }
})();
