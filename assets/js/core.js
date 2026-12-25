/** @type {typeof import("./gimbal.js")} */
const { build } = await import("./gimbal.js" + new URL(import.meta.url).search);
/** @typedef {{size:number,time:number,x:number,y:number,spin:number,day:number,level:number,open:number,phase:number,lights:Float32Array}} Scene */
const { cos, sin } = Math;
const radii = [0.61, 0.74, 0.87, 1, 1];
const tilt = [1.21, -0.86, 0.39, 0.62, -0.32],
  pitch = [0.76, 0.44, 0.52, 1.13, 0.67];

/** @param {Float32Array} m @param {Scene} s */
function pose(m, s) {
  const { time: t, open: o, spin } = s;
  // Settle the bearings before extending the rails. Both curves are
  // functions of the same coordinate, including on a mid-travel reversal.
  const aligned = 1 - (1 - o) * (1 - o) * (1 - o);
  const lift = o * o * (1.35 - 0.35 * o);
  const closed = 1 - aligned,
    scale = 0.91 - 0.414 * o;
  const yaw = s.x + spin * closed,
    c = cos(yaw),
    d = sin(yaw);
  const alignment = 0.37 + s.y * 0.25;
  const rise = cos(alignment),
    depth = sin(alignment);
  // Each mat4 carries an orthonormal local basis, scale and translation.
  for (let i = 0; i < 6; i++) {
    const j = i === 5 ? 3 : i,
      k = i * 16;
    const x =
      (pitch[j] + 0.32 * sin(t * (0.27 + 0.046 * j) + j * 1.7) + s.y) * closed +
      (alignment + (j === 3 ? 0.23 : 0)) * aligned;
    const z = closed * (tilt[j] + 0.41 * sin(t * (0.245 + 0.02 * j) + j * 2.7));
    const h = (2 - j) * 0.565 * lift;
    const size = scale * radii[j];
    const u = cos(x),
      v = sin(x),
      a = cos(z),
      b = sin(z);
    const angle =
      j === 3
        ? i === 5
          ? t * 0.52
          : 0
        : closed * (0.22 * sin(t * 0.37 + j) + j * 0.54) +
          t * (j % 2 ? -0.21 : 0.18);
    const f = cos(angle),
      g = sin(angle);
    // Rotate a plane around its own spindle first, then tilt it in camera space.
    const xx = a * c,
      xy = b,
      xz = -a * d;
    const zx = b * v * c + d * u,
      zy = -a * v,
      zz = u * c - b * v * d;
    m[k] = (xx * f + zx * g) * size;
    m[k + 1] = (xy * f + zy * g) * size;
    m[k + 2] = (xz * f + zz * g) * size;
    m[k + 4] = (v * d - b * u * c) * size;
    m[k + 5] = a * u * size;
    m[k + 6] = (v * c + b * u * d) * size;
    m[k + 8] = (zx * f - xx * g) * size;
    m[k + 9] = (zy * f - xy * g) * size;
    m[k + 10] = (zz * f - xz * g) * size;
    m[k + 12] = h * depth * d * scale;
    m[k + 13] = h * rise * scale;
    m[k + 14] = h * depth * c * scale;
    if (o && j !== 3) {
      const bus = (14 + j) * 16;
      m.set(m.subarray(k, k + 16), bus);
      // Fixed traces line up with the corners of the four vertical rails.
      const r = size * o;
      m[bus] = xx * r;
      m[bus + 1] = xy * r;
      m[bus + 2] = xz * r;
      m[bus + 8] = zx * r;
      m[bus + 9] = zy * r;
      m[bus + 10] = zz * r;
    }
  }
  if (!o) return;
  // Counter-rotate the two pinions in the processor plane at the tooth ratio.
  const f = cos(-t * 0.52 * 3.2),
    g = sin(-t * 0.52 * 3.2);
  for (let i = 0; i < 2; i++) {
    const k = (19 + i) * 16;
    for (let axis = 0; axis < 3; axis++) {
      const x = m[48 + axis],
        z = m[56 + axis];
      m[k + axis] = (x * f + z * g) * o;
      m[k + 4 + axis] = m[52 + axis] * o;
      m[k + 8 + axis] = (z * f - x * g) * o;
      m[k + 12 + axis] = m[60 + axis] + x * (i ? 1 : -1) * 0.649 * o;
    }
  }
  for (let j = 0; j < 4; j++) {
    const angle = ((j + 0.5) * Math.PI) / 2;
    const X = 0.4 * cos(angle),
      Z = 0.4 * sin(angle);
    for (let i = 0; i < 2; i++) {
      const k = (6 + 4 * i + j) * 16,
        w = scale * lift;
      const h = i ? (2 - Math.min(4, s.phase)) * 0.565 : 0;
      m[k] = w;
      m[k + 4] = i ? 0 : 2.26 * w * depth * d;
      m[k + 5] = i ? w : 2.26 * w * rise;
      m[k + 6] = i ? 0 : 2.26 * w * depth * c;
      m[k + 10] = w;
      m[k + 12] = (X * c + (h * depth + Z * rise) * d) * w;
      m[k + 13] = (h * rise - Z * depth) * w;
      m[k + 14] = ((h * depth + Z * rise) * c - X * d) * w;
    }
  }
}

const vertex = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in float tint;
layout(location=3) in float carrier;
layout(location=4) in vec4 placement;
uniform mat4 model[21];
uniform float light[5];
uniform float opened,clock;
out float value;
out vec3 local;
void main(){
 int id=int(carrier);
 float a=placement.w;
 mat3 turn=mat3(cos(a),0.,sin(a),0.,1.,0.,-sin(a),0.,cos(a));
 mat4 base=model[id];
 local=turn*point+placement.xyz;
 vec3 v=(base*vec4(local,1.)).xyz;
 vec3 n=normalize(mat3(base)*turn*normal);
 // Broad diffuse key, cool grazing light and depth-dependent occlusion.
 float key=max(dot(n,vec3(-.48,.71,.51)),0.);
 float edge=1.-min(1.,abs(n.z));
 float hemi=.5+.5*n.y;
 float front=clamp(.5+.57*v.z,0.,1.);
 float fill=max(dot(n,vec3(.78,.36,-.5)),0.);
 float rim=edge*edge*edge;
 float activeLight=id<5?light[id]:(id==5||id>=19)?light[3]:id<10?.31:id<14?1.35:light[id-14];
 float pulse=id==3 && point.y>.11?.12*sin(4.*clock+point.x*34.+point.z*12.):0.;
 value=tint*(.22+.16*hemi+.63*key+.28*fill+.22*rim+pulse);
 value*=mix(.69,1.11,front)+.065*opened;
 if(id<5 && id!=3) value*=.82+.18*smoothstep(.90,.945,length(point.xz));
 value*=1.+opened*(activeLight*.57-.135);
 if(id>=10 && id<14)value=1.36+point.y*3.8;
 float w=1.-.088*v.z;
 gl_Position=vec4(v.xy+opened*vec2(-.425,.157)*w,-v.z*.6,w);
}`;
const fragment = `#version 300 es
precision highp float;
in float value;
in vec3 local;
uniform float day,detail;
out vec4 pixel;
void main(){
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
 float levels=value*(1.-day*.135)+grain*.048;
 if(detail>0.){
  vec3 p=fract(local*76.)-.5;
  float dots=min(dot(p.xy,p.xy),min(dot(p.zy,p.zy),dot(p.xz,p.xz)));
  levels-=.074*(1.-smoothstep(.008,.038,dots));
 }
 vec3 blue=mix(vec3(.018,.056,.139),vec3(.19,.49,.926),clamp((levels-.15)*1.1,0.,1.));
 blue+=max(0.,levels-.88)*vec3(.75,.61,.34);
 pixel=vec4(blue,1.);
}`;

/** @param {WebGL2RenderingContext} gl */
export function core(gl) {
  const program = gl.createProgram();
  if (!program) throw Error("WebGL unavailable");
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
    const error = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw Error(error || "Core link failed");
  }
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const locations = [
    "model[0]",
    "light[0]",
    "opened",
    "clock",
    "day",
    "detail",
  ].map((name) => gl.getUniformLocation(program, name));
  const [model, light, opened, clock, day, detail] = locations;
  const buffers = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
  const transforms = new Float32Array(21 * 16);
  let steps = 0;
  let culling = false;
  /** @type {(ReturnType<typeof build>["groups"][number] & {vao:WebGLVertexArrayObject|null})[]} */
  let groups = [];
  function releaseGroups() {
    for (const group of groups) gl.deleteVertexArray(group.vao);
  }
  return {
    dispose() {
      releaseGroups();
      for (const b of buffers) gl.deleteBuffer(b);
      gl.deleteProgram(program);
    },
    /** @param {Scene} s */
    draw(s) {
      const n = [40, 64, 96, 128][s.level];
      if (n !== steps) {
        steps = n;
        const mesh = build(n);
        releaseGroups();
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[0]);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[1]);
        gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[2]);
        gl.bufferData(gl.ARRAY_BUFFER, mesh.instances, gl.STATIC_DRAW);
        // Cache the instanced offsets per batch, including after a tier change.
        groups = mesh.groups.map((group) => {
          const vao = gl.createVertexArray();
          gl.bindVertexArray(vao);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[0]);
          for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i);
          gl.bindBuffer(gl.ARRAY_BUFFER, buffers[1]);
          gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
          gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12);
          gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24);
          gl.bindBuffer(gl.ARRAY_BUFFER, buffers[2]);
          gl.vertexAttribDivisor(3, 1);
          gl.vertexAttribDivisor(4, 1);
          gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 20, group.offset * 20);
          gl.vertexAttribPointer(
            4,
            4,
            gl.FLOAT,
            false,
            20,
            group.offset * 20 + 4,
          );
          return { ...group, vao };
        });
        gl.uniform1f(detail, Number(n >= 96));
      }
      gl.viewport(0, 0, s.size, s.size);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      pose(transforms, s);
      gl.uniformMatrix4fv(model, false, transforms);
      gl.uniform1fv(light, s.lights);
      gl.uniform1f(opened, s.open);
      gl.uniform1f(clock, s.time);
      gl.uniform1f(day, s.day);
      for (const { first, count, copies, vao, openOnly, solid } of groups) {
        if (!s.open && openOnly) continue;
        if (solid !== culling) {
          if (solid) gl.enable(gl.CULL_FACE);
          else gl.disable(gl.CULL_FACE);
          culling = solid;
        }
        gl.bindVertexArray(vao);
        gl.drawElementsInstanced(
          gl.TRIANGLES,
          count,
          gl.UNSIGNED_SHORT,
          first * 2,
          copies,
        );
      }
    },
  };
}

// The lightweight 2D view shares the carriers, camera and workflow timeline.
/** @param {HTMLCanvasElement} canvas */
export function illustration(canvas) {
  const ctx = canvas.getContext("2d");
  const m = new Float32Array(21 * 16);
  return {
    dispose() {
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    },
    /** @param {Scene} s */
    draw(s) {
      if (!ctx) return;
      pose(m, s);
      ctx.clearRect(0, 0, s.size, s.size);
      ctx.save();
      ctx.translate(
        ((1 - 0.425 * s.open) * s.size) / 2,
        ((1 - 0.157 * s.open) * s.size) / 2,
      );
      ctx.scale(s.size / 2, -s.size / 2);
      if (s.open) {
        ctx.lineWidth = 0.009;
        ctx.strokeStyle = "#4481ce";
        for (let j = 6; j < 10; j++) {
          const k = j * 16;
          ctx.beginPath();
          for (const sign of [-0.5, 0.5])
            ctx.lineTo(m[k + 12], m[k + 13] + m[k + 5] * sign);
          ctx.stroke();
          ctx.fillStyle = "#85cbff";
          ctx.fillRect(m[k + 76] - 0.022, m[k + 77] - 0.022, 0.044, 0.044);
        }
      }
      // Split each orbit into two arcs on opposite sides of the die.
      for (const near of [false, true]) {
        if (near) {
          ctx.save();
          ctx.translate(m[60], m[61]);
          ctx.scale(1, 0.78);
          ctx.rotate(0.28);
          ctx.fillStyle = s.lights[3] * s.open > 0.5 ? "#67bdff" : "#2861b9";
          ctx.fillRect(-0.2, -0.2, 0.4, 0.4);
          ctx.strokeStyle = "#5ca0f9";
          ctx.lineWidth = 0.04;
          ctx.strokeRect(-0.135, -0.135, 0.27, 0.27);
          ctx.fillStyle = s.day ? "#153e82" : "#102955";
          for (const x of [-0.105, 0.012])
            for (const y of [-0.105, 0.012]) ctx.fillRect(x, y, 0.094, 0.094);
          ctx.setLineDash([0.05, 0.03]);
          ctx.beginPath();
          ctx.arc(0, 0, 0.32, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        for (const id of [4, 2, 1, 0]) {
          const k = id * 16;
          for (let i = 0; i < 48; i++) {
            const a = (i * Math.PI) / 24,
              u = cos(a),
              v = sin(a);
            if (m[k + 2] * u + m[k + 10] * v > 0 !== near) continue;
            const x = m[k + 12] + m[k] * u + m[k + 8] * v,
              y = m[k + 13] + m[k + 1] * u + m[k + 9] * v;
            ctx.strokeStyle =
              "hsl(216 78% " +
              (31 +
                Number(near) * 17 +
                v * 9 +
                s.open * s.lights[id] * 19 -
                s.day * 7) +
              "%)";
            ctx.lineWidth =
              (i % 12 ? 0.09 : 0.14) * radii[id] * (1 - 0.44 * s.open);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(
              m[k + 12] + m[k] * cos(a + 0.134) + m[k + 8] * sin(a + 0.134),
              m[k + 13] + m[k + 1] * cos(a + 0.134) + m[k + 9] * sin(a + 0.134),
            );
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    },
  };
}
