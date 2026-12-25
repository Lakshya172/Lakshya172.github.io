// Revolve a machined profile round Y. All distances are relative to the
// outside gimbal. Static instance attributes place parts on a moving carrier.
const tau = 2 * Math.PI,
  { sin, cos } = Math;

/** @typedef {[number,number,number]} Point */
/** @typedef {[number,number,number,number,number]} Mount carrier, x, y, z, yaw */

/** @param {number} steps */
export function build(steps) {
  /** @type {number[]} */
  const vertices = [];
  /** @type {number[]} */
  const indices = [];
  /** @type {number[]} */
  const instances = [];
  /** @type {{first:number,count:number,offset:number,copies:number,openOnly:boolean,solid:boolean}[]} */
  const groups = [];
  /** @param {Point} p @param {Point} normal @param {number} tint */
  function vertex(p, normal, tint) {
    vertices.push(...p, ...normal, tint);
  }
  // Wind all solid faces outwards so the GPU can discard occluded backs.
  /** @param {number} i @param {boolean} [reverse] */
  function quad(i, reverse = false) {
    if (reverse) indices.push(i, i + 2, i + 1, i + 2, i + 3, i + 1);
    else indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  }
  /** @param {[number,number,number][]} profile @param {number} [n] @param {number} [x] @param {number} [z] */
  function turn(profile, n = steps, x = 0, z = 0) {
    for (let row = 1; row < profile.length; row++) {
      const [r, y] = profile[row - 1],
        [R, Y, tint] = profile[row];
      const len = Math.hypot(Y - y, R - r),
        radial = (Y - y) / len;
      for (let k = 0; k <= n; k++) {
        const a = (k * tau) / n,
          u = cos(a),
          v = sin(a);
        /** @type {Point} */
        const normal = [u * radial, (r - R) / len, v * radial];
        if (k < n) quad(vertices.length / 7);
        vertex([x + r * u, y, z + r * v], normal, tint);
        vertex([x + R * u, Y, z + R * v], normal, tint);
      }
    }
  }
  /** Chamfered rectangle with a narrow bevel on the upper lip.
   * @param {number} x @param {number} y @param {number} z
   * @param {number} w @param {number} h @param {number} d
   * @param {number} tint @param {number} [cut] */
  function block(x, y, z, w, h, d, tint, cut = 0) {
    const a = w / 2,
      b = d / 2,
      t = Math.min(cut * 0.48, h * 0.3);
    /** @param {number} bevel @returns {number[][]} */
    const corners = (bevel) =>
      [
        [a - bevel, b - cut],
        [a - cut, b - bevel],
        [cut - a, b - bevel],
        [bevel - a, b - cut],
        [bevel - a, cut - b],
        [cut - a, bevel - b],
        [a - cut, bevel - b],
        [a - bevel, cut - b],
      ].filter((_, i) => cut || i % 2 === 0);
    const edge = corners(0),
      top = corners(t);
    for (let i = 0; i < edge.length; i++) {
      const j = (i + 1) % edge.length,
        [u, v] = edge[i],
        [U, V] = edge[j];
      const l = Math.hypot(U - u, V - v);
      /** @type {Point} */
      const normal = [(V - v) / l, 0, (u - U) / l];
      const k = vertices.length / 7;
      quad(k, true);
      for (const [p, q] of [edge[i], edge[j]])
        vertex([x + p, y - h / 2, z + q], normal, tint);
      for (const [p, q] of [edge[i], edge[j]])
        vertex([x + p, y + h / 2 - t, z + q], normal, tint);
      if (t) {
        quad(vertices.length / 7, true);
        for (const [p, q] of [edge[i], edge[j], top[i], top[j]])
          vertex(
            [
              x + p,
              y +
                h / 2 -
                ((p === u && q === v) || (p === U && q === V) ? t : 0),
              z + q,
            ],
            [normal[0], 1, normal[2]],
            tint * 1.18,
          );
      }
    }
    for (const sign of [-1, 1]) {
      const k = vertices.length / 7;
      for (const [i, [p, q]] of (sign > 0 ? top : edge).entries()) {
        vertex([x + p, y + (sign * h) / 2, z + q], [0, sign, 0], tint);
        if (i < 2) continue;
        if (sign > 0) indices.push(k, k + i, k + i - 1);
        else indices.push(k, k + i - 1, k + i);
      }
    }
  }
  let first = 0;
  /** @param {Mount[]} mounts @param {boolean} [solid] */
  function finish(mounts, solid = true) {
    groups.push({
      first,
      count: indices.length - first,
      offset: instances.length / 5,
      copies: mounts.length,
      solid,
      openOnly: mounts[0][0] >= 6,
    });
    first = indices.length;
    for (const m of mounts) instances.push(...m);
  }
  /** @param {number[]} ids @param {number} [n] @param {number} [offset] @returns {Mount[]} */
  function repeat(ids, n = 1, offset = 0) {
    /** @type {Mount[]} */
    const mounts = [];
    for (const id of ids)
      for (let k = 0; k < n; k++)
        mounts.push([id, 0, 0, 0, (tau * (k + offset)) / n]);
    return mounts;
  }
  const rings = [0, 1, 2, 4];
  // Dark inset on the inside edge and a narrow recessed score on the face.
  turn([
    [0.91, -0.043, 1],
    [0.987, -0.043, 0.84],
    [0.996, -0.039, 1.04],
    [1, -0.031, 1.2],
    [1, 0.031, 1],
    [0.996, 0.039, 1.17],
    [0.988, 0.043, 1.28],
    [0.969, 0.043, 1],
    [0.964, 0.041, 0.55],
    [0.959, 0.043, 0.8],
    [0.911, 0.043, 1],
    [0.903, 0.039, 1.12],
    [0.9, 0.032, 0.9],
    [0.9, -0.031, 0.64],
    [0.91, -0.043, 0.76],
  ]);
  finish(repeat(rings));
  block(0.948, 0, 0, 0.158, 0.126, 0.172, 1.05, 0.021);
  turn(
    [
      [0.047, 0.063, 1],
      [0.044, 0.07, 0.63],
      [0.035, 0.07, 0.43],
      [0.034, 0.078, 1.28],
      [0.027, 0.084, 1.18],
      [0.014, 0.084, 0.92],
      [0.013, 0.072, 0.38],
      [0, 0.072, 0.25],
    ],
    12,
    0.948,
  );
  block(0.873, 0, 0, 0.036, 0.064, 0.078, 0.73, 0.011);
  block(0.856, 0, 0, 0.014, 0.085, 0.103, 1.1, 0.009);
  // The open screw seats and engraved sheets must remain visible from both sides.
  finish(repeat(rings, 4), false);
  // Recessed dial lines need only a top and side quad, never a closed box.
  // Scribed segment boundaries continue over the outside edge.
  /** @param {number} start @param {number} end @param {number} width @param {number} height */
  function etch(start, end, width, height) {
    quad(vertices.length / 7);
    for (const x of [start, end])
      for (const z of [-width, width]) vertex([x, 0.0435, z], [0, 1, 0], 0.32);
    quad(vertices.length / 7, true);
    for (const y of [height, 0.031])
      for (const z of [-width, width]) vertex([1.0004, y, z], [1, 0, 0], 0.4);
  }
  etch(0.908, 0.99, 0.0045, -0.031);
  finish(repeat(rings, 12, 0.5), false);
  if (steps >= 64) {
    etch(0.916, 0.948, 0.0035, 0.007);
    finish(repeat(rings, 72), false);
  }
  // Rotor and cog teeth. The processor stays on carrier 3 as the rotor turns.
  turn([
    [0.35, -0.066, 1],
    [0.448, -0.066, 0.6],
    [0.469, -0.045, 0.98],
    [0.469, 0.044, 0.78],
    [0.455, 0.06, 1.22],
    [0.424, 0.06, 0.95],
    [0.411, 0.046, 0.45],
    [0.388, 0.046, 0.55],
    [0.38, 0.054, 1],
    [0.349, 0.054, 0.83],
    [0.34, 0.04, 0.76],
    [0.34, -0.05, 0.54],
    [0.35, -0.066, 1],
  ]);
  finish(repeat([5]));
  block(0.483, 0, 0, 0.067, 0.098, 0.055, 1.04, 0.009);
  finish(repeat([5], 32));
  block(0.394, 0.047, 0, 0.04, 0.006, 0.016, 1.24);
  finish(repeat([5], 48));
  // Ceramic package, recessed interposer and four chiplets around a centre bus.
  block(0, -0.025, 0, 0.54, 0.105, 0.54, 0.61, 0.078);
  block(0, 0.042, 0, 0.45, 0.07, 0.45, 1.04, 0.04);
  block(0, 0.081, 0, 0.386, 0.024, 0.386, 0.36, 0.02);
  for (const x of [-0.083, 0.083])
    for (const z of [-0.083, 0.083]) {
      block(x, 0.101, z, 0.148, 0.018, 0.148, 1.15, 0.012);
      block(x, 0.113, z, 0.12, 0.007, 0.12, 0.81, 0.006);
      if (steps >= 64)
        for (let lane = -2; lane <= 2; lane++)
          block(x + lane * 0.021, 0.117, z, 0.009, 0.002, 0.097, 1.03);
    }
  block(0, 0.098, 0, 0.018, 0.009, 0.35, 1.27);
  block(0, 0.098, 0, 0.35, 0.009, 0.018, 1.27);
  turn(
    [
      [0.012, 0.077, 1],
      [0.012, 0.082, 1.18],
      [0, 0.082, 0.52],
    ],
    10,
    -0.19,
    -0.18,
  );
  finish(repeat([3]));
  for (let k = -4; k <= 4; k++) {
    block(0.264, 0.042, k * 0.041, 0.077, 0.024, 0.019, 1.32);
    block(0.306, 0.019, k * 0.041, 0.02, 0.064, 0.019, 0.92);
    block(0.327, -0.014, k * 0.041, 0.051, 0.012, 0.018, 1.06);
  }
  if (steps >= 64)
    for (let k = -3; k <= 3; k++) {
      block(0.207, 0.077, k * 0.044, 0.028, 0.002, 0.006, 1.32);
      block(0.214, 0.079, k * 0.044, 0.009, 0.004, 0.012, 1.39);
    }
  finish(repeat([3], 4));
  // Two ten-tooth pinions engage the 32-tooth rotor in the open view.
  turn(
    [
      [0.046, -0.04, 1],
      [0.135, -0.04, 0.9],
      [0.135, 0.03, 1],
      [0.122, 0.047, 1.18],
      [0.072, 0.047, 1],
      [0.055, 0.032, 0.84],
      [0.046, 0.032, 0.67],
      [0.046, -0.04, 0.67],
    ],
    24,
  );
  finish(repeat([19, 20]));
  block(0.15, 0, 0, 0.048, 0.065, 0.046, 1.16, 0.007);
  finish(repeat([19, 20], 10, 0.5));
  // Fine traces connect the four buses to the nested rings.
  block(0, 0, 0, 0.014, 1, 0.014, 1.22);
  finish(repeat([6, 7, 8, 9]));
  block(0, 0, 0, 0.04, 0.081, 0.04, 1.45, 0.009);
  finish(repeat([10, 11, 12, 13]));
  for (const id of rings) {
    const r = [0.61, 0.74, 0.87, 0, 1][id];
    block((0.4 / r + 0.92) / 2, 0, 0, 0.92 - 0.4 / r, 0.017, 0.027, 0.97);
    block(0.4 / r, 0, 0, 0.054, 0.049, 0.056, 1.22, 0.009);
    finish(repeat([14 + id], 4, 0.5));
  }
  return {
    vertices: new Float32Array(vertices),
    indices: new Uint16Array(indices),
    instances: new Float32Array(instances),
    groups,
  };
}
