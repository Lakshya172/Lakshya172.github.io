// Two ribbon silhouettes traced at 15 phases of the five-second reference.
// Columns span the glass from left to right. Interpolate time and space
// independently so neither the display rate nor the render size is fixed.
const keys = [
  [59, 36, 31, 36, 45, 58, 71, 86, 96, 61, 64, 66, 71, 77, 85, 91, 94, 96],
  [57, 34, 34, 41, 52, 65, 78, 90, 99, 62, 65, 69, 74, 82, 90, 95, 96, 99],
  [54, 36, 39, 48, 60, 72, 83, 94, 101, 64, 67, 72, 79, 86, 94, 98, 98, 101],
  [52, 40, 46, 56, 67, 78, 88, 96, 101, 66, 71, 76, 83, 91, 97, 98, 97, 101],
  [54, 46, 53, 63, 74, 83, 90, 94, 98, 68, 75, 81, 88, 94, 99, 97, 96, 98],
  [60, 53, 60, 70, 79, 84, 87, 87, 89, 71, 78, 84, 91, 96, 99, 95, 91, 89],
  [66, 61, 69, 76, 79, 79, 76, 74, 77, 74, 81, 87, 93, 97, 98, 92, 82, 77],
  [74, 71, 75, 75, 72, 66, 61, 60, 67, 76, 83, 89, 94, 96, 93, 86, 74, 67],
  [75, 80, 75, 68, 59, 50, 46, 50, 59, 77, 84, 89, 92, 91, 86, 79, 70, 59],
  [82, 80, 67, 54, 43, 36, 38, 48, 64, 81, 83, 86, 86, 84, 79, 74, 71, 64],
  [81, 68, 55, 41, 32, 31, 39, 53, 68, 80, 78, 80, 79, 76, 73, 72, 74, 74],
  [75, 58, 45, 33, 29, 34, 44, 60, 77, 75, 73, 73, 73, 71, 71, 74, 79, 82],
  [68, 53, 38, 29, 30, 38, 51, 67, 83, 68, 68, 68, 68, 69, 72, 78, 84, 84],
  [64, 45, 33, 29, 33, 44, 58, 74, 87, 64, 65, 66, 67, 71, 76, 82, 87, 87],
  [61, 40, 30, 31, 39, 50, 65, 80, 92, 62, 64, 65, 68, 73, 80, 87, 92, 92],
];
/** @param {number} a @param {number} b @param {number} c @param {number} d @param {number} t */
function cubic(a, b, c, d, t) {
  return (
    b +
    0.5 *
      t *
      (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  );
}
/** @param {number} time @param {Float32Array} out */
export function profile(time, out) {
  const phase = (time % 5) * 3,
    k = Math.floor(phase);
  for (let i = 0; i < 18; i++) {
    const value = cubic(
      keys[(k + 14) % 15][i],
      keys[k][i],
      keys[(k + 1) % 15][i],
      keys[(k + 2) % 15][i],
      phase - k,
    );
    out[i] = (80 - value) / 80;
  }
}

export const screen = `#version 300 es
out vec2 uv;
void main(){
 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
 gl_Position=vec4(uv,0.,1.);
}`;
export const glass = `#version 300 es
precision highp float;
in vec2 uv;
uniform float path[18];
uniform vec4 pose;
uniform vec2 look;
out vec4 result;
float curve(int offset,float u){
 int i=int(floor(u));
 float t=fract(u);
 float a=path[offset+max(i-1,0)],b=path[offset+i],c=path[offset+i+1],d=path[offset+min(8,i+2)];
 return b+.5*t*(c-a+t*(2.*a-5.*b+4.*c-d+t*(3.*(b-c)+d-a)));
}
float bell(float d,float w){return exp(-d*d/(w*w));}
void main(){
 float phase=pose.x*1.25663706;
 float angle=pose.y+.28*look.x;
 vec2 p=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*uv*1.145;
 float r=length(p);
 float z=sqrt(max(0.,1.-r*r));
 float x=p.x-.17*look.x*z,y=p.y-.25*look.y*z;
 float u=clamp(x*5.+4.,0.,7.9999);
 float top=curve(0,u),bottom=curve(9,u);
 float center=(top+bottom)*.5;
 float side=smoothstep(.52,1.,abs(x));
 float blur=.025+.07*side;
 // The far side of the loop changes colour as it turns behind the ribbon.
 float roll=1.-2.*smoothstep(.52,.98,cos(phase-2.53));
 vec2 h=vec2(x/.76,(y-.17*x*roll-.04*cos(phase))/.34);
 float ring=length(h);
 vec3 cold=vec3(.52,.68,1.);
 vec3 warm=vec3(1.,.49,.12);
 vec3 gold=vec3(1.,.74,.39);
 float turn=smoothstep(-.58,.58,(h.x*h.y*1.15+.23*h.x)*roll+.12);
 vec3 diffuse=mix(warm,cold,turn);
 float rim=pow(r,3.);
 vec3 base=vec3(.012,.009,.019)+mix(warm,cold,.5+.45*sin(phase+2.*x)*y)*(.017+.08*rim);
 float arc=smoothstep(-.3,.75,(h.x*h.y+.25*h.x)*roll+.2);
 float bloom=(.51*bell(ring-1.,.74)+.31*bell(ring-1.,.38));
 vec3 col=base+diffuse*bloom*(.68+.33*arc);
 col*=1.-.74*bell(y-center,.23)*(1.-side);
 float crest=bell(y-top,blur),trough=bell(y-bottom,blur*.84);
 float body=smoothstep(bottom-.018,bottom+.06,y)*(1.-smoothstep(top-.055,top+.025,y));
 float light=bell(y-top,.14)+bell(y-bottom,.12);
 vec3 band=warm*(.14*light+.14*body)+gold*(.68*crest+.66*trough);
 float fade=1.-smoothstep(.64,.91,abs(x));
 col+=band*fade;
 float seam=center+.08*sign(x)*roll;
 col+=mix(warm,cold,smoothstep(-.10,.10,(y-seam)*x*roll))*side*.44*bell(y-center,.2);
 col+=vec3(.24,.19,.15)*body*bell(y-top,.21);
 float gap=smoothstep(-.3,.55,x*cos(phase-.67));
 float notch=side*bell(y-seam,.093+.09*side)*(.17+.83*gap);
 float alpha=(1.-smoothstep(.976,1.005,r))*(1.-notch);
 col=mix(col,col*vec3(.93,.96,1.)+vec3(.03,.045,.08)*rim,pose.z);
 float edge=pose.w*alpha;
 result=vec4(col*edge,edge);
}`;

/** @param {CanvasRenderingContext2D} ctx @param {import('./sculpture.js').Scene} state @param {Float32Array} points */
export function paintGlass(ctx, state, points) {
  const { size, x, y, time, spin } = state;
  profile(time, points);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.scale(size * 0.436, size * 0.436);
  ctx.rotate(-spin - 0.28 * x);
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, 2 * Math.PI);
  ctx.clip();
  ctx.fillStyle = "#0a0e1d";
  ctx.fillRect(-1, -1, 2, 2);
  for (const dir of [-1, 1]) {
    const gx = 0.64 * dir,
      gy = -0.2 * Math.sin(time * 1.257 + 0.76) * dir;
    const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, 0.73);
    glow.addColorStop(
      0,
      dir * Math.sin(time * 1.257 + 0.76) > 0 ? "#99bcff" : "#fb963c",
    );
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(-1, -1, 2, 2);
  }
  for (const offset of [0, 9]) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const j = offset + i;
      for (let k = 0; k < 10; k++)
        ctx.lineTo(
          -0.8 + 0.2 * (i + k / 10) + x * 0.12,
          -cubic(
            points[Math.max(offset, j - 1)],
            points[j],
            points[j + 1],
            points[Math.min(j + 2, offset + 8)],
            k / 10,
          ) -
            y * 0.16,
        );
    }
    for (const width of [0.35, 0.2, 0.1, 0.045, 0.024]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = width < 0.05 ? "#ffe3aaad" : "#ff9c402f";
      ctx.stroke();
    }
  }
  ctx.restore();
}
