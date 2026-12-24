import { screen, glass, profile } from "./orb.js";
// One vertex per particle. A low-discrepancy sequence lets each prefix fill
// the entire shape, so changing the point count leaves surviving points stable.
const vertex = `#version 300 es
uniform vec4 form;
uniform vec4 motion;
uniform vec4 style;
uniform vec2 pointer;
out float light;
out float tone;
const float TAU=6.2831853;
float hash(float seed){
 vec3 p=fract(vec3(seed)*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 float id=float(gl_VertexID),time=motion.x;
 float u=fract(id*.61803399);
 float seed=hash(id+1.), j=hash(id+17.);
 float lane=floor(j*46.)/46.;
 float t=TAU*u+time*.115;
 float v=lane*TAU+time*.27+sin(3.*t+time*.33)*.65;
 float s=sin(t),c=cos(t);
 vec2 r=vec2(c,s), r2=vec2(c*c-s*s,2.*s*c);
 float wave=sin(3.*t+time*.48);
 float w=.82+.25*wave;
 float loose=pow(seed,12.);
 float width=(.55+.037*sin(12.*v+time)+.33*loose)*w;
 vec3 strand=vec3(r*cos(v),sin(v))*width;
 vec3 a=vec3(r2*(1.98+.74*cos(3.*t)),1.26*sin(3.*t)) + vec3(r2*cos(v),sin(v))*width;
 vec3 b=vec3(r*(2.22+.16*wave),sin(3.*t+time*.26)*1.12)+strand*1.35;
 vec3 d=vec3(2.53*c,1.35*r2.y,1.3*s)+strand*1.2;
 vec3 e=vec3(2.4*c,1.96*s,1.7*sin(2.*t+time*.27))+vec3(r*cos(v),sin(v))*(.38+.66*abs(cos(v)));
 vec3 p=mat4x3(a,b,e,d)*form;
 varNoise
 p+=vec3(seed-.5,hash(id+29.)-.5,hash(id+45.)-.5)*(.012+loose*.39);
 p.yz=turn(.5+motion.z+.19*sin(.23*time))*p.yz;
 p.xz=turn(-.19+motion.y+.23*cos(time*.26))*p.xz;
 p.xy=turn(.63+motion.w+.13*sin(.19*time))*p.xy;
 float depth=clamp(.48+p.z*.17,0.,1.);
 vec2 pos=p.xy*(.23+.046*depth);
 vec2 delta=pos-pointer;
 float influence=exp(-dot(delta,delta)*9.);
 pos+=influence*(.42*delta+.18*vec2(-delta.y,delta.x));
 gl_Position=vec4(pos,0.,1.);
 gl_PointSize=max(1.,style.x*(.55+depth*.85+seed*.5+loose*.45));
 tone=clamp(.12+.75*depth+.13*cos(4.*t+time)+.25*influence,0.,1.);
 light=(.45+.55*depth)*(.66+.34*j)*style.y;
}`;
const fragment = `#version 300 es
precision highp float;
uniform vec4 style;
in float light;
in float tone;
out vec4 result;
void main(){
 vec2 q=gl_PointCoord*2.-1.;
 float profile=max(0.,1.-dot(q,q));
 vec3 dusk=mix(vec3(.008,.09,.78),vec3(.56,.91,1.),tone*tone);
 vec3 day=mix(vec3(.13,.52,1.),vec3(.004,.07,.54),tone);
 float alpha=min(1.,profile*light*mix(1.42,.96,style.z));
 result=vec4(mix(dusk,day,style.z)*alpha,alpha*mix(.22,1.,style.z));
}`;
const noise = `
  float n=sin(dot(p,vec3(2.3,1.8,1.1))+time*.44);
  p+=.105*vec3(sin(2.*p.y+time*.38),cos(2.*p.z+time*.41),n);
`;
/** @param {WebGL2RenderingContext} gl */
export function particles(gl) {
  /** @param {string} vs @param {string} fs */
  function link(vs, fs) {
    const program = gl.createProgram();
    if (!program) throw Error("WebGL program unavailable");
    /** @param {number} kind @param {string} source */
    function shader(kind, source) {
      const part = gl.createShader(kind);
      if (!part) throw Error("WebGL shader unavailable");
      gl.shaderSource(part, source);
      gl.compileShader(part);
      gl.attachShader(program, part);
      gl.deleteShader(part);
    }
    try {
      shader(gl.VERTEX_SHADER, vs);
      shader(gl.FRAGMENT_SHADER, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(program) || "Shader link failed");
    } catch (error) {
      gl.deleteProgram(program);
      throw error;
    }
    return program;
  }
  const program = link(
    vertex.replace("varNoise", "if(style.w>0.){" + noise + "}"),
    fragment,
  );
  const sphere = link(screen, glass);
  const path = gl.getUniformLocation(sphere, "path[0]"),
    pose = gl.getUniformLocation(sphere, "pose"),
    look = gl.getUniformLocation(sphere, "look");
  const points = new Float32Array(18);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const [form, motion, style, pointer] = [
    "form",
    "motion",
    "style",
    "pointer",
  ].map((name) => gl.getUniformLocation(program, name));
  return {
    dispose() {
      gl.useProgram(null);
      gl.deleteProgram(program);
      gl.deleteProgram(sphere);
    },
    /** @param {import('./sculpture.js').Scene} state */
    draw(state) {
      const { size, time, x, y, spin, weights, level, day, px, py } = state;
      gl.viewport(0, 0, size, size);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const mix = weights[4];
      if (mix > 0.001) {
        gl.useProgram(sphere);
        profile(time, points);
        gl.uniform1fv(path, points);
        gl.uniform4f(pose, time % 5, spin, day, mix);
        gl.uniform2f(look, x, y);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      if (mix > 0.999) return;
      gl.useProgram(program);
      const norm = 1 / Math.max(0.001, 1 - mix);
      gl.uniform4f(
        form,
        weights[0] * norm,
        weights[1] * norm,
        weights[2] * norm,
        weights[3] * norm,
      );
      gl.uniform4f(motion, time, x, y, spin);
      gl.uniform2f(pointer, px, py);
      gl.uniform4f(
        style,
        (size / 540) * [2.8, 2.08, 1.72][level],
        [1.35, 1.12, 1][level] * (1 - mix),
        day,
        level,
      );
      gl.drawArrays(gl.POINTS, 0, [9200, 26000, 58000][level]);
    },
  };
}
