import { paintGlass } from "./orb.js";
import { particles } from "./particles.js";

/** @typedef {{size:number,time:number,x:number,y:number,spin:number,px:number,py:number,weights:Float32Array,day:number,level:number}} Scene */

// The 2D path draws a small family of parametric streams, independent of WebGL.
/** @param {HTMLCanvasElement} surface */
function streams(surface) {
  const points = new Float32Array(18);
  const ctx = surface.getContext("2d");
  return {
    dispose() {
      ctx?.clearRect(0, 0, surface.width, surface.height);
    },
    /** @param {Scene} state */
    draw(state) {
      const { size, time, spin, x, y, weights, day } = state;
      if (!ctx) return;
      const [a, b, c, d] = weights;
      ctx.clearRect(0, 0, size, size);
      if (weights[4] > 0.5) {
        paintGlass(ctx, state, points);
        return;
      }
      ctx.save();
      ctx.translate(size / 2, size / 2);
      ctx.rotate(spin + 0.52 + x);
      ctx.scale(size * 0.133, size * 0.133);
      ctx.lineWidth = 7.5 / size;
      ctx.setLineDash([0.019, 0.036]);
      for (let i = 0; i < 26; i++) {
        const v = i * 0.24 + time * 0.3;
        ctx.strokeStyle =
          "hsl(" +
          (210 + day * 13 + i * 0.35) +
          " 96% " +
          (63 - day * 20 + 12 * Math.sin(v)) +
          "% / .69)";
        ctx.beginPath();
        for (let j = 0; j <= 128; j++) {
          const t = (j * Math.PI) / 64;
          const r =
            2.08 + 0.74 * Math.cos(v) + 0.59 * Math.cos(3 * t + time * 0.28);
          const tx = r * (a * Math.cos(2 * t) + (1 - a) * Math.cos(t));
          const ty = r * ((a + d) * Math.sin(2 * t) + (b + c) * Math.sin(t));
          ctx.lineTo(
            tx,
            ty * 0.78 +
              (0.25 + y) * Math.sin(v + t) +
              c * 0.55 * Math.cos(3 * t),
          );
        }
        ctx.stroke();
      }
      ctx.restore();
    },
  };
}

/** @param {HTMLElement} stage */
export function mount(stage) {
  const controls = stage.nextElementSibling;
  if (!(controls instanceof HTMLElement)) return () => {};
  const [pause, prev, next] = controls.querySelectorAll("button");
  const label = controls.querySelector("output");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = matchMedia("(pointer:coarse)").matches;
  const cores = navigator.hardwareConcurrency || 4;
  const ceiling = cores <= 2 ? 0 : mobile || cores <= 6 ? 1 : 2;
  const events = new AbortController(),
    opts = { signal: events.signal };
  const canvas = document.createElement("canvas");
  const backup = document.createElement("canvas");
  /** @type {Worker|undefined} */
  let worker;
  let busy = false;
  if (
    typeof Worker !== "undefined" &&
    typeof canvas.transferControlToOffscreen === "function"
  ) {
    try {
      worker = new Worker(new URL("./particle-worker.js", import.meta.url), {
        type: "module",
      });
    } catch {
      /* use main-thread rendering */
    }
  }
  const gl = worker
    ? null
    : canvas.getContext("webgl2", {
        alpha: true,
        depth: false,
        antialias: false,
        powerPreference: "low-power",
      });
  const forms = ["Trefoil", "Orbit", "Interlock", "Helix", "Aurelia"];
  const theme = () =>
    Number(document.documentElement.dataset.theme === "light");
  /** @type {Scene} */
  const state = {
    size: 0,
    time: 0,
    x: 0,
    y: 0,
    spin: 0,
    px: 3,
    py: 3,
    weights: new Float32Array([0, 0, 0, 0, 1]),
    day: theme(),
    level: ceiling,
  };
  let index = 4,
    frame = 0,
    last = 0,
    due = 0,
    visible = false,
    paused = false,
    dirty = true;
  let ax = 3,
    ay = 3,
    angle = 0,
    drag = 0,
    samples = 0,
    elapsed = 0,
    slow = 0,
    fast = 0;
  let surface = backup;
  let renderer = streams(backup);
  function resize() {
    const scale = surface === backup ? 1 : [0.86, 1.25, 1.75][state.level];
    const size = Math.max(
      1,
      Math.round(
        Math.min(
          [420, 740, 1150][state.level],
          stage.clientWidth * Math.min(devicePixelRatio, scale),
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
        : ["low", "balanced", "high"][state.level];
    invalidate();
  }
  function connect(forceFallback = false) {
    renderer.dispose();
    surface = backup;
    renderer = streams(backup);
    if (worker && !forceFallback) {
      surface = canvas;
      renderer = {
        dispose() {},
        draw(scene) {
          busy = true;
          worker?.postMessage(scene);
        },
      };
    } else if (gl && !forceFallback) {
      try {
        renderer = particles(gl);
        surface = canvas;
      } catch (error) {
        console.warn(error);
      }
    }
    stage.replaceChildren(surface);
    resize();
  }
  function reset() {
    last = due = elapsed = samples = slow = fast = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    invalidate();
  }
  function invalidate() {
    dirty = true;
    if (visible && !document.hidden && !frame)
      frame = requestAnimationFrame(draw);
  }
  /** @param {number} delta */
  function measure(delta) {
    if (surface === backup || !delta || delta > 250) return;
    elapsed += delta;
    samples++;
    if (elapsed < 1100) return;
    const average = elapsed / samples;
    slow = average > 23 ? slow + 1 : 0;
    fast = average < 18.8 ? fast + 1 : 0;
    samples = elapsed = 0;
    if (slow >= 2 && state.level > 0) {
      state.level--;
      resize();
      slow = 0;
    } else if (slow >= 3 && state.level === 0 && average > 42) {
      connect(true);
      slow = 0;
    } else if (fast >= 7 && state.level < ceiling) {
      state.level++;
      resize();
      fast = 0;
    }
  }
  /** @param {number} now */
  function draw(now) {
    frame = 0;
    if (!visible || document.hidden) return;
    const still = paused || reduced.matches;
    const delta = last ? now - last : 0;
    if (!still) frame = requestAnimationFrame(draw);
    if (worker && !surface.isConnected) return;
    const interval =
      1000 / (surface === backup ? 30 : state.level === 2 ? 120 : 60);
    if (surface === canvas && busy) return;
    if (!dirty && now < due - 1) return;
    due = due && now - due < interval ? due + interval : now + interval;
    if (!still && !dirty) measure(delta);
    last = now;
    dirty = false;
    const dt = Math.min(delta, 75) * 0.001;
    const ease = still ? 1 : 1 - Math.exp(-dt * 8);
    if (!still) state.time += dt;
    const hover = ax < 2;
    state.x += ((hover ? ax * 0.37 : 0) - state.x) * ease;
    state.y += ((hover ? -ay * 0.35 : 0) - state.y) * ease;
    state.px = ax;
    state.py = ay;
    state.spin +=
      (angle + Math.min(0.62, scrollY * 0.00086) - state.spin) * ease;
    state.day += (theme() - state.day) * ease;
    for (let i = 0; i < 5; i++)
      state.weights[i] += (Number(i === index) - state.weights[i]) * ease;
    renderer.draw(state);
  }
  /** @param {number} value */
  function select(value) {
    index = (value + forms.length) % forms.length;
    if (label)
      label.textContent =
        "0" + (((index + 1) % forms.length) + 1) + " / " + forms[index];
    stage.setAttribute("aria-label", forms[index] + " sculpture");
    invalidate();
  }
  function sync() {
    pause.hidden = reduced.matches;
    pause.dataset.paused = String(paused);
    pause.setAttribute(
      "aria-label",
      paused ? "Play animation" : "Pause animation",
    );
    reset();
  }
  pause.addEventListener(
    "click",
    () => {
      paused = !paused;
      sync();
    },
    opts,
  );
  prev.addEventListener("click", () => select(index - 1), opts);
  next.addEventListener("click", () => select(index + 1), opts);
  document.querySelectorAll(".row").forEach((el, i) => {
    for (const key of ["focus", "pointerenter"])
      el.addEventListener(
        key,
        () => {
          if (!paused && !reduced.matches) select(i);
        },
        opts,
      );
  });
  stage.addEventListener(
    "pointerdown",
    (e) => {
      drag = e.clientX;
      stage.setPointerCapture(e.pointerId);
    },
    opts,
  );
  stage.addEventListener(
    "pointermove",
    (e) => {
      if (paused || reduced.matches) return;
      if (stage.hasPointerCapture(e.pointerId)) {
        angle += (e.clientX - drag) * 0.009;
        drag = e.clientX;
      }
      ax = (e.offsetX / stage.clientWidth) * 2 - 1;
      ay = 1 - (e.offsetY / stage.clientHeight) * 2;
    },
    opts,
  );
  stage.addEventListener(
    "pointerleave",
    () => {
      ax = ay = 3;
    },
    opts,
  );
  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      connect(true);
    },
    opts,
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      connect();
      reset();
    },
    opts,
  );
  reduced.addEventListener("change", sync, opts);
  document.addEventListener("visibilitychange", reset, opts);
  window.addEventListener("themechange", invalidate, opts);
  const bounds = new ResizeObserver(resize);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    reset();
  });
  controls.hidden = false;
  if (worker) {
    const fail = () => {
      worker?.terminate();
      worker = undefined;
      busy = false;
      connect(true);
    };
    worker.onerror = fail;
    worker.onmessage = ({ data }) => {
      busy = false;
      if (data === "ready") {
        connect();
        reset();
      } else if (data === "lost") connect(true);
      else if (data === "failed") fail();
      else if (dirty) invalidate();
    };
    try {
      const transfer = canvas.transferControlToOffscreen();
      worker.postMessage(transfer, [transfer]);
    } catch {
      fail();
    }
  } else connect();
  select(4);
  sync();
  bounds.observe(stage);
  visibility.observe(stage);
  return () => {
    events.abort();
    worker?.terminate();
    cancelAnimationFrame(frame);
    bounds.disconnect();
    visibility.disconnect();
    renderer.dispose();
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    stage.replaceChildren();
    controls.hidden = true;
  };
}
