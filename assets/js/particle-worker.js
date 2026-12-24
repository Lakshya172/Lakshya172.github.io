import { particles } from "./particles.js";
/** @type {ReturnType<typeof particles>|undefined} */
let renderer;
/** @type {OffscreenCanvas} */
let surface;
/** @param {OffscreenCanvas} target */
function initialize(target) {
  const gl = target.getContext("webgl2", {
    alpha: true,
    depth: false,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!gl) {
    postMessage("failed");
    return;
  }
  function create() {
    if (!gl) return;
    try {
      renderer = particles(gl);
      postMessage("ready");
    } catch {
      postMessage("failed");
    }
  }
  target.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    renderer = undefined;
    postMessage("lost");
  });
  target.addEventListener("webglcontextrestored", create);
  create();
}
self.onmessage = ({ data }) => {
  if (data instanceof OffscreenCanvas) {
    surface = data;
    initialize(surface);
    return;
  }
  if (!renderer) return;
  if (surface.width !== data.size) surface.width = surface.height = data.size;
  renderer.draw(data);
  postMessage("drawn");
};
