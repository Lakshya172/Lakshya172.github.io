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
    } catch {
      /* Keep the in-memory preference when storage is blocked. */
    }
  });
}
const menu = document.querySelector("#menu");
const nav = document.querySelector("#nav-links");
if (menu instanceof HTMLButtonElement && nav) {
  const close = () => {
    if (menu.getAttribute("aria-expanded") === "true")
      menu.setAttribute("aria-expanded", "false");
  };
  const query = matchMedia("(max-width:740px)");
  function resizeMenu() {
    if (menu instanceof HTMLButtonElement) {
      menu.hidden = !query.matches;
      close();
    }
  }
  resizeMenu();
  query.addEventListener("change", resizeMenu);
  menu.onclick = (event) => {
    const open = menu.getAttribute("aria-expanded") !== "true";
    menu.setAttribute("aria-expanded", String(open));
    if (open && event.detail === 0)
      nav.querySelector("a")?.focus({ preventScroll: true });
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      close();
      menu.focus();
    }
  });
  document.addEventListener("click", (e) => {
    if (query.matches && e.target !== menu) close();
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
// Keep the header's layout slot stable. Ignore small direction changes from touch jitter.
const header = document.querySelector("header");
if (header) {
  let pivot = 0;
  const reveal = () => {
    header.classList.remove("away");
    pivot = Math.max(0, scrollY);
  };
  window.addEventListener(
    "scroll",
    () => {
      const top = Math.max(0, scrollY);
      if (top <= 88 || top < pivot - 9) reveal();
      else if (top > pivot + 12) {
        pivot = top;
        if (
          menu?.getAttribute("aria-expanded") !== "true" &&
          !header.matches(":has(:focus-visible)")
        )
          header.classList.add("away");
      }
    },
    { passive: true },
  );
  header.addEventListener("focusin", reveal);
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) reveal();
  });
}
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
// Cache geometry for each visit. The button hit box stays stationary.
if (matchMedia("(hover:hover) and (pointer:fine)").matches) {
  for (const button of document.querySelectorAll(".actions .btn")) {
    if (!(button instanceof HTMLElement)) continue;
    let cx = 0,
      cy = 0;
    button.addEventListener("pointerenter", (e) => {
      if (motion.matches || e.pointerType !== "mouse") return;
      const box = button.getBoundingClientRect();
      cx = box.left + box.width / 2;
      cy = box.top + box.height / 2;
    });
    button.addEventListener("pointermove", (e) => {
      if (motion.matches || e.pointerType !== "mouse") return;
      button.style.setProperty(
        "--pull",
        Math.max(-4, Math.min(4, (e.clientX - cx) * 0.055)) +
          "px " +
          Math.max(-2, Math.min(2, (e.clientY - cy) * 0.1)) +
          "px",
      );
    });
    button.addEventListener("pointerleave", () =>
      button.style.removeProperty("--pull"),
    );
  }
}

const stopSurface = document.querySelector(".still");
const surfaceLayer = document.querySelector(".material > div");
if (
  stopSurface instanceof HTMLButtonElement &&
  surfaceLayer instanceof HTMLElement
) {
  const syncSurface = () => {
    stopSurface.hidden = motion.matches;
  };
  syncSurface();
  motion.addEventListener("change", syncSurface);
  stopSurface.onclick = () => {
    const stopped = root.classList.toggle("quiet");
    stopSurface.setAttribute("aria-pressed", String(stopped));
  };
  let pending = 0,
    x = 0,
    y = 0;
  const move = () => {
    if (pending || motion.matches || root.classList.contains("quiet")) return;
    pending = requestAnimationFrame(() => {
      const depth = -5 * Math.sin(scrollY / 1150);
      surfaceLayer.style.translate = x + "% " + (y + depth) + "%";
      pending = 0;
    });
  };
  const nativeDepth = matchMedia("(max-width: 740px) and (pointer:coarse)");
  const bindDepth = () => {
    window.removeEventListener("scroll", move);
    if (nativeDepth.matches && CSS.supports("animation-timeline: scroll()")) {
      surfaceLayer.style.removeProperty("translate");
    } else window.addEventListener("scroll", move, { passive: true });
  };
  nativeDepth.addEventListener("change", bindDepth);
  bindDepth();
  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      x = (event.clientX / innerWidth - 0.5) * 4;
      y = (event.clientY / innerHeight - 0.5) * 4;
      move();
    },
    { passive: true },
  );
}
if ("IntersectionObserver" in window && !motion.matches) {
  const entrances = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entrances.unobserve(entry.target);
      if (entry.boundingClientRect.top < innerHeight * 0.6) continue;
      entry.target.classList.add("arriving");
      entry.target.addEventListener(
        "animationend",
        () => entry.target.classList.remove("arriving"),
        { once: true },
      );
    }
  });
  document
    .querySelectorAll(".feature > .lab,.case > div:last-child,.block > div")
    .forEach((node) => entrances.observe(node));
}
