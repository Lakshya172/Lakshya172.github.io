/** @type {ReturnType<typeof import("./core.js").core>|undefined} */
let renderer;
/** @type {OffscreenCanvas} */
let surface;
/** @param {OffscreenCanvas} target */
async function initialize(target) {
  /** @type {typeof import("./core.js")} */
  const { core } = await import("./core.js" + new URL(import.meta.url).search);
  const gl = target.getContext("webgl2", {
    alpha: true,
    depth: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!gl) {
    postMessage("failed");
    return;
  }
  function create() {
    if (!gl) return;
    try {
      renderer = core(gl);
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
    initialize(surface).catch(() => postMessage("failed"));
    return;
  }
  if (!renderer) return;
  if (surface.width !== data.size) surface.width = surface.height = data.size;
  renderer.draw(data);
  postMessage("drawn");
};
