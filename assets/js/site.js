const root=document.documentElement
const theme=document.querySelector(".theme")
function applyTheme(light=false){
 root.dataset.theme=light?"light":"dark"
 theme?.setAttribute("aria-pressed",String(light))
 document.querySelector('meta[name=theme-color]')?.setAttribute("content",light?"#f9fbff":"#040915")
 window.dispatchEvent(new Event("themechange"))
}
if(theme instanceof HTMLButtonElement){
 theme.hidden=false
 applyTheme(root.dataset.theme==="light")
 theme.onclick=()=>{
 applyTheme(root.dataset.theme!=="light")
 try{localStorage.setItem("portfolio-theme",root.dataset.theme||"dark")}catch{/* storage may be disabled */}
 }
 window.addEventListener("pageshow",()=>{try{applyTheme(localStorage.getItem("portfolio-theme")==="light")}catch{}})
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
  const controls = stage.nextElementSibling;
  let dispose = () => {};
  const setup = () => {
    dispose();
    if (
      motion.matches ||
      navigator.hardwareConcurrency <= 2 ||
      !(controls instanceof HTMLElement)
    )
      return;
    const events = new AbortController();
    const opts = { signal: events.signal };
    let pending = false,
      steps = 0;
    controls.hidden = false;
    const label = controls.querySelector("output");
    if (label) label.textContent = "01 / Trefoil";
    dispose = () => {
      events.abort();
      controls.hidden = true;
    };
    // Keep a single frame visible until the visitor interacts.
    const activate = async () => {
      if (pending) return;
      pending = true;
      try {
        const { mount } = await import("./sculpture.js");
        if (events.signal.aborted) return;
        events.abort();
        dispose = mount(stage, steps);
      } catch {
        dispose();
      }
    };
    controls.querySelectorAll("button").forEach((button, i) =>
      button.addEventListener(
        "click",
        () => {
          steps += i ? 1 : -1;
          void activate();
        },
        opts,
      ),
    );
    controls.addEventListener("focusin", activate, opts);
    stage.addEventListener("pointerdown", activate, opts);
    window.addEventListener("pointermove", activate, {
      ...opts,
      once: true,
      passive: true,
    });
    window.addEventListener("wheel", activate, {
      ...opts,
      once: true,
      passive: true,
    });
  };
  motion.addEventListener("change", setup);
  window.addEventListener("pagehide", () => dispose());
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) setup();
  });
  setup();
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
