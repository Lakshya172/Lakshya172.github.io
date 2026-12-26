const revision = new URL(import.meta.url).search;
/** @type {[typeof import("./core.js"), typeof import("./workflow.js")]} */
const [{ core, illustration }, { workflows }] = await Promise.all([
  import("./core.js" + revision),
  import("./workflow.js" + revision),
]);
/** @typedef {import("./core.js").Scene} Scene */

/** @param {HTMLElement} stage */
export function mount(
  stage,
  reduced = matchMedia("(prefers-reduced-motion: reduce)"),
  getScrollOffset = () => scrollY,
) {
  const controls = stage.nextElementSibling;
  if (!(controls instanceof HTMLElement)) return () => {};
  // Avoid a synchronous native select layout during initial HTML parsing.
  // On a back/forward cache restore the controls are already present.
  const template = controls.querySelector("template");
  template?.replaceWith(template.content);
  const [pause, explore, run, ...steps] = controls.querySelectorAll("button");
  const panel = controls.querySelector("#workflow");
  const mode = controls.querySelector("select");
  const explanation = controls.querySelector(".explanation");
  const figure = stage.parentElement;
  if (!(panel instanceof HTMLElement) || !mode || !explanation || !figure)
    return () => {};
  let open = false,
    running = false,
    travel = 0,
    speed = 0,
    phase = 0,
    index = -1;
  const mobile = matchMedia("(pointer:coarse)").matches;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = Number(
    "deviceMemory" in navigator ? navigator.deviceMemory : 8,
  );
  const ceiling =
    memory <= 2 || cores <= 2 ? 0 : mobile || memory <= 4 || cores <= 6 ? 1 : 3;
  const material = document.querySelector(".material");
  const events = new AbortController(),
    opts = { signal: events.signal };
  let canvas = document.createElement("canvas");
  const backup = document.createElement("canvas");
  /** @type {Worker|undefined} */
  let worker;
  let busy = false;
  let initializing = false,
    retries = 0,
    deadline = 0,
    watchdog = 0,
    recovery = 0;
  /** @type {WebGL2RenderingContext | null} */
  let gl = null;
  let directEvents = new AbortController();
  /** @type {WebGLContextAttributes} */
  const options = {
    alpha: true,
    depth: true,
    antialias: true,
    powerPreference: "low-power",
  };

  function reveal() {
    // Swap only after the replacement produces a frame.
    if (stage.firstChild !== surface) stage.replaceChildren(surface);
    if (!stage.hasAttribute("data-drawn")) stage.dataset.drawn = "";
  }
  function watch() {
    watchdog = 0;
    if (!worker || (!initializing && !busy)) return;
    const left = deadline - performance.now();
    if (left > 0) watchdog = window.setTimeout(watch, left);
    else if (visible && !document.hidden) retry();
  }
  /** @param {number} ms */
  function arm(ms) {
    deadline = performance.now() + ms;
    if (!watchdog) watchdog = window.setTimeout(watch, ms);
  }
  function stopWorker() {
    clearTimeout(watchdog);
    watchdog = 0;
    worker?.terminate();
    worker = undefined;
    initializing = busy = false;
  }
  function retry() {
    stopWorker();
    if (retries++ === 0) startWorker();
    else direct();
  }
  function startWorker() {
    if (typeof Worker === "undefined" || !canvas.transferControlToOffscreen)
      return direct();
    const url = new URL("./core-worker.js", import.meta.url);
    url.search = new URL(import.meta.url).search;
    try {
      const active = new Worker(url, { type: "module" });
      worker = active;
      canvas = document.createElement("canvas");
      initializing = true;
      active.onerror = (event) => {
        event.preventDefault();
        if (worker === active) retry();
      };
      active.onmessageerror = () => {
        if (worker === active) retry();
      };
      active.onmessage = ({ data }) => {
        if (worker !== active) return;
        if (data === "ready") {
          busy = initializing = false;
          clearTimeout(watchdog);
          watchdog = 0;
          connect();
        } else if (data === "lost") {
          busy = false;
          fallback("context");
        } else if (data === "failed") {
          direct();
        } else if (data === "drawn" && busy) {
          busy = false;
          reveal();
          if (dirty) invalidate();
        }
      };
      const transfer = canvas.transferControlToOffscreen();
      active.postMessage(transfer, [transfer]);
      arm(3500);
    } catch {
      direct();
    }
  }

  function direct() {
    stopWorker();
    directEvents.abort();
    directEvents = new AbortController();
    const signal = directEvents.signal;
    // Transferred canvases cannot be reused for a main-thread context.
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    canvas = document.createElement("canvas");
    canvas.addEventListener(
      "webglcontextlost",
      (e) => {
        e.preventDefault();
        fallback("context");
      },
      { signal },
    );
    canvas.addEventListener("webglcontextrestored", () => connect(), {
      signal,
    });
    gl = canvas.getContext("webgl2", options);
    if (gl) connect();
    else fallback("unsupported");
  }
  const theme = () =>
    Number(document.documentElement.dataset.theme === "light");
  /** @type {Scene} */
  const state = {
    size: 0,
    time: 0,
    x: 0,
    y: 0,
    spin: 0,
    open: 0,
    phase: 0,
    lights: new Float32Array(5),
    day: theme(),
    level: Math.min(2, ceiling),
  };
  let frame = 0,
    last = 0,
    due = 0,
    visible = false,
    paused = false,
    dirty = true;
  let ax = 0,
    ay = 0,
    angle = 0,
    drag = 0,
    startX = 0,
    startY = 0,
    pointer = -1,
    moved = false,
    tapped = false,
    samples = 0,
    missed = 0,
    elapsed = 0,
    slow = 0,
    fast = 0;
  let width = 0,
    cooldown = 0;
  let surface = backup;
  let renderer = illustration(backup);
  function resize() {
    if (!width || initializing) return;
    const scale =
      surface === backup ? 1.2 : [0.86, 1.1, 1.45, 1.75][state.level];
    const size = Math.max(
      1,
      Math.round(
        Math.min(
          [420, 640, 880, 1150][state.level],
          width * Math.min(Math.max(1.25, devicePixelRatio), scale, 1.5),
        ),
      ),
    );
    if (
      (!worker || surface === backup) &&
      (surface.width !== size || surface.height !== size)
    )
      surface.width = surface.height = size;
    state.size = size;
    stage.dataset.quality =
      surface === backup
        ? "fallback"
        : ["low", "balanced", "high", "ultra"][state.level];
    if (material instanceof HTMLElement)
      material.dataset.tier = stage.dataset.quality;
    invalidate();
  }
  /** @param {"context"|"performance"|"unsupported"} reason */
  function fallback(reason) {
    clearTimeout(recovery);
    renderer.dispose();
    surface = backup;
    renderer = illustration(backup);
    stage.dataset.fallback = reason;
    stage.dataset.renderer = "2d";
    if (reason !== "unsupported") {
      recovery = window.setTimeout(
        () => {
          recovery = 0;
          if (reason === "context") direct();
          else if (visible && !document.hidden) connect();
        },
        reason === "context" ? 4500 : 15000,
      );
    }
    resize();
    reset();
  }
  function connect() {
    clearTimeout(recovery);
    recovery = 0;
    delete stage.dataset.fallback;
    renderer.dispose();
    surface = canvas;
    if (worker) {
      renderer = {
        dispose() {},
        draw(scene) {
          busy = true;
          arm(1800);
          worker?.postMessage(scene);
        },
      };
    } else if (gl) {
      try {
        renderer = core(gl);
      } catch {
        fallback("unsupported");
        return;
      }
    }
    stage.dataset.renderer = worker ? "worker" : "direct";
    cooldown = performance.now() + 1300;
    resize();
    reset();
  }
  function reset() {
    if (visible && !document.hidden) {
      if ((busy || initializing) && !watchdog) arm(initializing ? 3500 : 1800);
      if (!recovery && stage.dataset.fallback === "performance")
        return connect();
    }
    last = due = elapsed = missed = samples = slow = fast = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    invalidate();
  }
  let settle = 0;
  function invalidate() {
    settle = 0;
    dirty = true;
    if (visible && !document.hidden && !frame)
      frame = requestAnimationFrame(draw);
  }
  /** @param {number} delta */
  function measure(delta) {
    if (!delta || delta > 250 || last < cooldown) return;
    elapsed += Math.min(250, delta);
    if (delta > 38) missed++;
    samples++;
    if (elapsed < 1100) return;
    const average = elapsed / samples;
    slow = average > 23 || missed > samples * 0.09 ? slow + 1 : 0;
    fast = average < 18.8 && !missed ? fast + 1 : 0;
    missed = samples = elapsed = 0;
    if (slow >= 2 && state.level > 0) {
      state.level--;
      cooldown = last + 3000;
      resize();
      slow = 0;
    } else if (slow >= 3 && state.level === 0 && average > 52) {
      fallback("performance");
      slow = 0;
    } else if (fast >= 7 && state.level < ceiling) {
      state.level++;
      cooldown = last + 5000;
      resize();
      fast = 0;
    }
  }
  // Reserve mobile frame time for input without slowing the simulation clock.
  let interactingUntil = 0;
  if (mobile) {
    const prioritizeInput = () => {
      interactingUntil = performance.now() + 200;
    };
    for (const event of ["pointerdown", "scroll"])
      window.addEventListener(event, prioritizeInput, {
        ...opts,
        passive: true,
      });
  }
  /** @param {number} now */
  function draw(now) {
    frame = 0;
    if (!visible || document.hidden || !width) return;
    const still = paused || reduced.matches;
    const delta = last ? now - last : 0;
    // Static inspection has no ongoing simulation. Wake on the next input.
    const resting = open && travel === 1 && !running && settle > 1.2;
    if (initializing) return;
    const moving = !reduced.matches && travel !== Number(open);
    if ((!still || moving) && !resting) frame = requestAnimationFrame(draw);
    if (resting && !dirty) {
      last = due = 0;
      return;
    }

    const interacting = now < interactingUntil;
    const interval = 1000 / (interacting || surface === backup ? 30 : 60);
    if (surface === canvas && busy) return;
    if (!dirty && now < due - 1) return;
    // An early invalidation is a redraw, not a reason to skip the next frame.
    if (!due || now - due >= interval) due = now + interval;
    else if (now >= due - 1) due += interval;
    if (surface !== backup && !still && !dirty && last >= interactingUntil) {
      measure(delta);
      // A performance fallback resets timing and schedules its own first frame.
      if (surface === backup) return;
    }
    last = now;
    dirty = false;

    const dt = Math.min(delta, 65) * 0.001;
    const ease = still ? 1 : 1 - Math.exp(-dt * 8);
    // One continuous coordinate. Reversing changes direction only, never pose.
    if (reduced.matches) {
      travel = Number(open);
      speed = 0;
    } else if (moving) {
      // Ease the velocity through zero on an interrupted reveal.
      speed += ((open ? 1 : -1) - speed) * (1 - Math.exp(-dt * 22));
      travel = Math.max(0, Math.min(1, travel + speed * dt));
      if (travel === 0 || travel === 1) speed = 0;
    }
    // Quintic easing keeps both velocity and acceleration continuous at the endpoints.
    state.open = travel * travel * travel * (10 + travel * (6 * travel - 15));
    if (travel === 1 && !running) settle += dt;
    if (open && travel >= 0.9 && !figure?.hasAttribute("data-ready"))
      figure?.setAttribute("data-ready", "");
    if (!still) state.time += dt * (1 - state.open * 0.93);
    if (travel === 1 && running && !still) {
      phase = Math.min(5, phase + dt / 1.65);
      const active = Math.min(4, Math.floor(phase));
      if (active !== index) highlight(active);
      if (phase === 5) setRunning(false);
    }
    // Packets dwell at their source, then follow the bus to the next layer.
    const part = Math.max(0, ((phase % 1) - 0.34) / 0.66);
    const packet = Math.min(
      4,
      Math.floor(phase) + part * part * (3 - 2 * part),
    );
    state.phase +=
      (packet - state.phase) * (still ? 1 : 1 - Math.exp(-dt * 20));
    for (let j = 0; j < 5; j++)
      state.lights[j] += (Number(j === index) - state.lights[j]) * ease;
    if (!still) {
      state.x += (ax * 0.21 - state.x) * ease;
      state.y += (-ay * 0.18 - state.y) * ease;
      const scrollSpin = Math.min(0.46, getScrollOffset() * 0.0007);
      state.spin += (angle + scrollSpin - state.spin) * ease;
    }
    state.day += (theme() - state.day) * ease;
    renderer.draw(state);
    if (surface === backup || !worker) reveal();
  }
  /** @param {number} value */
  function highlight(value) {
    index = value;
    const flow = workflows[mode?.selectedIndex || 0];
    steps.forEach((button, i) => {
      if (button.textContent !== flow[i][0]) button.textContent = flow[i][0];
      const pressed = String(i === index);
      if (button.getAttribute("aria-pressed") !== pressed)
        button.setAttribute("aria-pressed", pressed);
    });
    if (explanation) explanation.textContent = flow[index][1];
    invalidate();
  }
  /** @param {boolean} value */
  function setRunning(value) {
    running = value;
    const playing = running && !paused;
    run.textContent = playing
      ? "Stop"
      : paused || reduced.matches
        ? "Next"
        : "Run";
    run.setAttribute(
      "aria-label",
      playing
        ? "Stop simulation"
        : paused || reduced.matches
          ? "Next stage"
          : "Run simulation",
    );
  }
  function start() {
    phase = 0;
    highlight(0);
    setRunning(!paused && !reduced.matches);
  }
  function toggle() {
    open = !open;
    if (reduced.matches) {
      travel = Number(open);
      speed = 0;
    }
    if (panel instanceof HTMLElement) panel.hidden = !open;
    explore.setAttribute("aria-expanded", String(open));
    explore.textContent = open ? "Close" : "Explore Quantum Core";
    if (open) {
      if (index < 0 || travel === 0 || paused || reduced.matches) start();
    } else {
      figure?.removeAttribute("data-ready");
    }
    invalidate();
  }
  function sync() {
    setRunning(running && !reduced.matches);
    pause.hidden = reduced.matches;
    pause.dataset.paused = String(paused);
    pause.setAttribute(
      "aria-label",
      paused ? "Play animation" : "Pause animation",
    );
    reset();
  }
  try {
    paused = localStorage.getItem("portfolio-core-paused") === "true";
  } catch {
    /* Storage is optional. */
  }
  pause.addEventListener(
    "click",
    () => {
      paused = !paused;
      sync();
      try {
        localStorage.setItem("portfolio-core-paused", String(paused));
      } catch {
        /* Keep the in-memory preference. */
      }
    },
    opts,
  );
  explore.addEventListener("click", toggle, opts);
  steps.forEach((button, i) =>
    button.addEventListener(
      "click",
      () => {
        setRunning(false);
        phase = i;
        highlight(i);
      },
      opts,
    ),
  );
  mode.addEventListener("change", start, opts);
  run.addEventListener(
    "click",
    () => {
      if (paused || reduced.matches) {
        setRunning(false);
        phase = (index + 1) % 5;
        highlight(phase);
      } else if (running) setRunning(false);
      else start();
    },
    opts,
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (
        event.key === "Escape" &&
        open &&
        visible &&
        !document.querySelector('#menu[aria-expanded="true"]')
      ) {
        toggle();
        explore.focus({ preventScroll: true });
      }
    },
    opts,
  );
  stage.addEventListener(
    "pointerdown",
    (e) => {
      tapped = false;
      if (!e.isPrimary || e.button !== 0) {
        pointer = -1;
        return;
      }
      pointer = e.pointerId;
      startX = drag = e.clientX;
      startY = e.clientY;
      moved = false;
      stage.setPointerCapture(pointer);
    },
    opts,
  );
  stage.addEventListener(
    "pointermove",
    (e) => {
      if (pointer === e.pointerId) {
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > 7)
          moved = true;
        if (moved && !open && !paused && !reduced.matches)
          angle += (e.clientX - drag) * 0.009;
        drag = e.clientX;
      }
      if (e.pointerType === "mouse" && width) {
        ax = (e.offsetX / width) * 2 - 1;
        ay = 1 - (e.offsetY / width) * 2;
        if (open && !running && !paused && !reduced.matches) invalidate();
      }
    },
    opts,
  );
  stage.addEventListener(
    "pointerup",
    (e) => {
      tapped =
        e.pointerId === pointer &&
        !moved &&
        Math.hypot(e.clientX - startX, e.clientY - startY) < 8;
      pointer = -1;
    },
    opts,
  );
  // Let touch hit testing finish before changing the workflow layout.
  stage.addEventListener(
    "click",
    () => {
      if (tapped) toggle();
      tapped = false;
    },
    opts,
  );
  stage.addEventListener(
    "pointercancel",
    () => {
      tapped = false;
      pointer = -1;
    },
    opts,
  );
  stage.addEventListener(
    "pointerleave",
    () => {
      ax = ay = 0;
      if (open && !running && !paused && !reduced.matches) invalidate();
    },
    opts,
  );
  reduced.addEventListener("change", sync, opts);
  document.addEventListener("visibilitychange", reset, opts);
  window.addEventListener("themechange", invalidate, opts);
  // Use the size already computed by the browser, including after a tier change.
  const bounds = new ResizeObserver(([entry]) => {
    width = Math.max(1, Math.round(entry.contentRect.width));
    resize();
  });
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    reset();
  });
  controls.hidden = false;
  startWorker();
  panel.hidden = true;
  explore.textContent = "Explore Quantum Core";
  explore.setAttribute("aria-expanded", "false");
  figure.removeAttribute("data-ready");
  sync();
  bounds.observe(stage);
  visibility.observe(stage);
  return () => {
    events.abort();
    stopWorker();
    clearTimeout(recovery);
    directEvents.abort();
    cancelAnimationFrame(frame);
    bounds.disconnect();
    visibility.disconnect();
    renderer.dispose();
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    stage.replaceChildren();
    delete stage.dataset.drawn;
    controls.hidden = true;
  };
}
