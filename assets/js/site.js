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
  let dispose = () => {},
    generation = 0;
  async function setup() {
    dispose();
    const ticket = ++generation;
    if (
      motion.matches ||
      !(stage instanceof HTMLElement) ||
      navigator.hardwareConcurrency <= 2
    )
      return;
    try {
      const { mount } = await import("./sculpture.js");
      if (ticket === generation) dispose = mount(stage);
    } catch {
      /* The poster remains available when graphics are unsupported. */
    }
  }
  motion.addEventListener("change", setup);
  window.addEventListener("pagehide", () => {
    generation++;
    dispose();
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) void setup();
  });
  void setup();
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
