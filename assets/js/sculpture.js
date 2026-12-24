// WebGL 2 triangle strip. A radial frame follows the centreline without a seam.
const vertex = `#version 300 es
uniform vec4 shape;
uniform vec3 pose;
uniform vec2 grid;
out vec3 normal;
out vec3 tangent;
out float phase;
vec3 path(float t){
 vec3 a=vec3(sin(t)+2.*sin(2.*t),cos(t)-2.*cos(2.*t),-sin(3.*t));
 vec3 b=vec3(2.32*cos(t),2.32*sin(t),1.25*sin(3.*t));
 vec3 c=vec3(2.36*cos(2.*t),2.36*sin(2.*t),1.1*cos(3.*t))+vec3(.74*cos(t),.74*sin(t),0.);
 vec3 d=vec3(2.3*sin(t),1.65*sin(2.*t),cos(t));
 return mat4x3(a,b,c,d)*shape;
}
mat2 rot(float t){float c=cos(t),s=sin(t);return mat2(c,s,-s,c);}
void main(){
 int width=2*(int(grid.y)+1);
 float t=6.2831853*(float(gl_VertexID/width)+float(gl_VertexID%2))/grid.x;
 float angle=6.2831853*float(gl_VertexID%width/2)/grid.y;
 vec3 dir=normalize(path(t+.001)-path(t-.001));
 vec3 u=normalize(cross(dir,vec3(0,0,1)));
 vec3 n=u*cos(angle)+cross(dir,u)*sin(angle);
 vec3 p=path(t)+n*dot(shape,vec4(.755,.77,.54,.85));
 mat3 R=mat3(1.);
 for(int i=0;i<3;i++){
 R[i].yz=rot(pose.x)*R[i].yz;R[i].xz=rot(pose.y)*R[i].xz;R[i].xy=rot(pose.z)*R[i].xy;
 }
 normal=R*n;tangent=R*dir;phase=t*dot(shape,vec4(310.,210.,295.,200.));
 p=R*p;p.y+=.22*shape.x;
 gl_Position=vec4(p.xy,-p.z*.5,3.93);
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 normal;
in vec3 tangent;
in float phase;
out vec4 color;
void main(){
 float k=1.-smoothstep(1.,5.,fwidth(phase));
 float rib=cos(phase), edge=smoothstep(-.97,-.12,rib);
 vec3 n=normalize(normal+.44*sin(phase)*tangent*k);
 float top=clamp(.52+.46*n.y-.24*n.x,0.,1.);
 float rim=pow(1.-abs(n.z),2.);
 float glint=pow(max(0.,dot(n,normalize(vec3(-.55,.78,.44)))),12.);
 float strip=pow(max(0.,1.-abs(n.x+.27*n.y-.26)),10.);
 vec3 copper=mix(vec3(.13,.047,.026),vec3(1.,.415,.17),top);
 copper+=vec3(.98,.71,.49)*(glint+.75*strip+.5*rim);
 copper*=mix(.79,.15+.7*edge+.22*rib,k);
 color=vec4(copper,1.);
}`;

/** @param {HTMLElement} stage */
export function mount(stage, steps = 0) {
  const poster = stage.querySelector("img");
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  const controls = stage.nextElementSibling;
  if (!gl || !(controls instanceof HTMLElement)) throw Error("No WebGL");
  const program = gl.createProgram();
  if (!program) throw Error("Program unavailable");
  for (const [type, source] of /** @type {[number,string][]} */ ([
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ])) {
    const shader = gl.createShader(type);
    if (!shader) throw Error("Shader unavailable");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    throw Error("Shader unavailable");
  }
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const grid = gl.getUniformLocation(program, "grid"),
    pose = gl.getUniformLocation(program, "pose"),
    shape = gl.getUniformLocation(program, "shape");
  const compact =
    matchMedia("(pointer:coarse)").matches ||
    navigator.hardwareConcurrency <= 4;
  const rows = compact ? 180 : 320,
    cols = compact ? 24 : 40;
  gl.uniform2f(grid, rows, cols);
  let offset = Math.min(0.52, scrollY * 0.00085),
    index = 0,
    frame = 0,
    last = 0,
    visible = true,
    x = 0,
    y = 0,
    rx = 0,
    ry = 0,
    vx = 0,
    vy = 0,
    spin = 0,
    drag = 0;
  const weights = new Float32Array([1, 0, 0, 0]);
  const start = () => {
    if (!frame && visible && !document.hidden)
      frame = requestAnimationFrame(draw);
  };
  /** @param {number} now */
  function draw(now) {
    frame = 0;
    if (!gl || !visible || document.hidden) return;
    const dt = Math.min(32, now - last) / 1000;
    last = now;
    const prevX = rx,
      prevY = ry;
    vx += (125 * (x - rx) - 19 * vx) * dt;
    vy += (125 * (y - ry) - 19 * vy) * dt;
    rx += vx * dt;
    ry += vy * dt;
    let moving =
      Math.abs(rx - x) +
        Math.abs(ry - y) +
        Math.abs(rx - prevX) +
        Math.abs(ry - prevY) >
      0.0004;
    for (let i = 0; i < 4; i++) {
      const diff = Number(i === index) - weights[i];
      weights[i] += diff * (1 - Math.exp(-dt * 8));
      if (Math.abs(diff) > 0.0005) moving = true;
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(pose, 0.29 + ry, -0.32 + rx, 0.54 + spin + offset);
    gl.uniform4fv(shape, weights);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, rows * 2 * (cols + 1));
    if (poster && !poster.hidden) poster.hidden = true;
    if (moving) start();
  }
  const resize = new ResizeObserver(() => {
    canvas.width = canvas.height = Math.max(
      1,
      Math.min(
        compact ? 700 : 1280,
        Math.round(
          stage.clientWidth * Math.min(devicePixelRatio, compact ? 1.35 : 2),
        ),
      ),
    );
    gl.viewport(0, 0, canvas.width, canvas.height);
    start();
  });
  resize.observe(stage);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    start();
  });
  observer.observe(stage);
  const events = new AbortController(),
    opts = { signal: events.signal };
  document.addEventListener("visibilitychange", start, opts);
  window.addEventListener(
    "scroll",
    () => {
      if (!visible) return;
      offset = Math.min(0.52, scrollY * 0.00085);
      start();
    },
    { ...opts, passive: true },
  );
  const forms = ["Trefoil", "Orbit", "Interlock", "Helix"];
  /** @param {number} i */
  function select(i) {
    index = ((i % 4) + 4) % 4;
    const label = controls?.querySelector("output");
    if (label) label.textContent = "0" + (index + 1) + " / " + forms[index];
    start();
  }
  controls
    .querySelectorAll("button")
    .forEach((el, i) =>
      el.addEventListener("click", () => select(index + (i ? 1 : -1)), opts),
    );
  document.querySelectorAll(".row").forEach((el, i) => {
    for (const event of ["pointerenter", "focus"])
      el.addEventListener(event, () => select(i), opts);
  });
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      drag = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    },
    opts,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (canvas.hasPointerCapture(e.pointerId)) {
        spin += (e.clientX - drag) * 0.009;
        drag = e.clientX;
      }
      x = (e.offsetX / stage.clientWidth - 0.5) * 0.98;
      y = (e.offsetY / stage.clientHeight - 0.5) * 0.84;
      start();
    },
    opts,
  );
  canvas.addEventListener(
    "pointerleave",
    () => {
      x = y = 0;
      start();
    },
    opts,
  );
  const dispose = () => {
    events.abort();
    observer.disconnect();
    resize.disconnect();
    cancelAnimationFrame(frame);
    gl.deleteProgram(program);
    canvas.remove();
    controls.hidden = true;
    stage.querySelector("img")?.removeAttribute("hidden");
  };
  canvas.addEventListener("webglcontextlost", dispose, opts);
  select(steps);
  stage.append(canvas);
  controls.hidden = false;

  start();
  return dispose;
}
