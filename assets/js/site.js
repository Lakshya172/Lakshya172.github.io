const root = document.documentElement;
// Share one scroll sample with the material. Reading scrollY from rAF can
// flush style changes made by other callbacks in the same frame.
let scrollOffset = 0;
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
  // A cold mobile theme switch would otherwise decode the second matte
  // while handling the first tap. Never wait for it or fetch on Save-Data.
  const connection = "connection" in navigator ? navigator.connection : null;
  const saveData =
    connection &&
    typeof connection === "object" &&
    "saveData" in connection &&
    connection.saveData;
  if (
    !saveData &&
    "requestIdleCallback" in window &&
    matchMedia("(max-width:740px)").matches
  ) {
    window.addEventListener(
      "load",
      () => {
        requestIdleCallback(() => {
          const image = new Image();
          image.fetchPriority = "low";
          image.src =
            root.dataset.theme === "light"
              ? "assets/matte/slate.webp"
              : "assets/matte/mist.webp";
          void image.decode().catch(() => {
            /* CSS retries on demand. */
          });
        });
      },
      { once: true },
    );
  }
  theme.onclick = () => {
    applyTheme(root.dataset.theme !== "light");
    try {
      localStorage.setItem("portfolio-theme", root.dataset.theme || "dark");
    } catch {
      /* storage may be disabled */
    }
  };
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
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
  const header = document.querySelector("header");
  let compact = false;
  // Hysteresis keeps bounce at the top from toggling the menu repeatedly.
  function syncHeader(force = false) {
    const next = scrollOffset > (compact ? 16 : 60);
    if (next === compact && !force) return;
    compact = next;
    const collapsed = compact || query.matches;
    if (!collapsed) close();
    header?.classList.toggle("compact", compact);
    if (menu instanceof HTMLButtonElement) {
      menu.hidden = !collapsed;
      if (
        compact &&
        nav?.contains(document.activeElement) &&
        menu.getAttribute("aria-expanded") !== "true"
      )
        menu.focus({ preventScroll: true });
    }
  }
  query.addEventListener("change", () => syncHeader(true));
  const onScroll = () => {
    scrollOffset = scrollY;
    syncHeader();
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  // Initial fragment and history scrolling emit scroll events. Reading scrollY
  // from the first pageshow would force layout before fonts have settled.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) onScroll();
  });
  if (query.matches) menu.hidden = false;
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
      const version = new URL(import.meta.url).search;
      /** @type {typeof import("./sculpture.js")} */
      const { mount } = await import("./sculpture.js" + version);
      if (current === revision)
        release = mount(stage, motion, () => scrollOffset);
    } catch (error) {
      console.warn("Quantum Core could not load", error);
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

const material = document.querySelector(".material");
if (material instanceof HTMLElement) {
  if (navigator.hardwareConcurrency <= 2) material.dataset.tier = "low";
  else if (navigator.hardwareConcurrency <= 6)
    material.dataset.tier = "balanced";
  const suspend = () => material.classList.toggle("suspended", document.hidden);
  document.addEventListener("visibilitychange", suspend);
  suspend();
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
    if (
      pending ||
      motion.matches ||
      document.hidden ||
      root.classList.contains("quiet") ||
      (material instanceof HTMLElement && material.dataset.tier === "fallback")
    )
      return;
    pending = requestAnimationFrame(() => {
      const amplitude =
        material instanceof HTMLElement && material.dataset.tier === "low"
          ? 2
          : 5;
      const depth = -amplitude * Math.sin(scrollOffset / 1150);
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

// Skipped descendants can otherwise start a stale theme transition when
// first rendered. Restore their transitions just before they enter view.
if (
  "IntersectionObserver" in window &&
  CSS.supports("content-visibility", "auto")
) {
  const proximity = new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        entry.target.classList.toggle("distant", !entry.isIntersecting);
    },
    { rootMargin: "160px" },
  );
  document
    .querySelectorAll(".feature,.case,.block,footer")
    .forEach((section) => proximity.observe(section));
}
