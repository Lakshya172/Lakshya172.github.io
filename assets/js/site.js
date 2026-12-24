const root = document.documentElement;
const theme = document.querySelector(".theme");
function applyTheme(light = false) {
  root.dataset.theme = light ? "light" : "dark";
  theme?.setAttribute("aria-pressed", String(light));
  document
    .querySelector("meta[name=theme-color]")
    ?.setAttribute("content", light ? "#f9fbff" : "#040915");
  window.dispatchEvent(new Event("themechange"));
}
if (theme instanceof HTMLButtonElement) {
  theme.hidden = false;
  applyTheme(root.dataset.theme === "light");
  theme.onclick = () => {
    applyTheme(root.dataset.theme !== "light");
    try {
      localStorage.setItem("portfolio-theme", root.dataset.theme || "dark");
    } catch {
      /* storage may be disabled */
    }
  };
  window.addEventListener("pageshow", () => {
    try {
      applyTheme(localStorage.getItem("portfolio-theme") === "light");
    } catch { /* Keep the in-memory preference when storage is blocked. */ }
  });
}
const menu = document.querySelector("#menu");
const nav = document.querySelector("#nav-links");
if (menu instanceof HTMLButtonElement && nav) {
  const close = () => menu.setAttribute("aria-expanded", "false");
  const query = matchMedia("(max-width:740px)");
  function resizeMenu() {
    if (menu instanceof HTMLButtonElement) {
      menu.hidden = !query.matches;
      close();
    }
  }
  resizeMenu();
  query.addEventListener("change", resizeMenu);
  menu.onclick = () => {
    const open = menu.getAttribute("aria-expanded") !== "true";
    menu.setAttribute("aria-expanded", String(open));
    if (open) nav.querySelector("a")?.focus();
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      close();
      menu.focus();
    }
  });
  document.addEventListener("click", (e) => {
    if (e.target !== menu) close();
  });
  nav.addEventListener("focusout", (e) => {
    if (
      e instanceof FocusEvent &&
      e.relatedTarget instanceof Node &&
      !nav.contains(e.relatedTarget) &&
      e.relatedTarget !== menu
    )
      close();
  });
}
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const stage = document.querySelector(".stage");
if (stage instanceof HTMLElement) {
  let release = () => {},
    revision = 0;
  const load = async () => {
    const current = ++revision;
    try {
      const { mount } = await import("./sculpture.js");
      if (current === revision) release = mount(stage);
    } catch {
      /* Navigation and page content are independent of graphics. */
    }
  };
  const init = () => {
    if (!("IntersectionObserver" in window)) {
      void load();
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        void load();
      }
    });
    observer.observe(stage);
    release = () => observer.disconnect();
  };
  window.addEventListener("pagehide", () => {
    revision++;
    release();
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) init();
  });
  init();
}
if (matchMedia("(pointer:fine)").matches) {
  for (const el of document.querySelectorAll(".btn")) {
    if (!(el instanceof HTMLElement)) continue;
    el.addEventListener("pointermove", (e) => {
      if (motion.matches) return;
      const box = el.getBoundingClientRect();
      el.style.translate =
        (e.clientX - box.left - box.width / 2) * 0.055 +
        "px " +
        (e.clientY - box.top - box.height / 2) * 0.11 +
        "px";
    });
    el.onpointerleave = () => (el.style.translate = "");
  }
}
