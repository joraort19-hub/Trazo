// ---------- WebGL2: utilidades y sombreadores ----------
class Prog {
  constructor(gl, vs, fs, name) {
    this.gl = gl; this.locs = {};
    const mk = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw new Error('Sombreador ' + name + ': ' + gl.getShaderInfoLog(s));
      return s;
    };
    const p = this.p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw new Error('Programa ' + name + ': ' + gl.getProgramInfoLog(p));
  }
  use() { this.gl.useProgram(this.p); return this; }
  loc(n) { const l = this.locs; if (!(n in l)) l[n] = this.gl.getUniformLocation(this.p, n); return l[n]; }
  i(n, v) { this.gl.uniform1i(this.loc(n), v); return this; }
  f(n, v) { this.gl.uniform1f(this.loc(n), v); return this; }
  f2(n, a, b) { this.gl.uniform2f(this.loc(n), a, b); return this; }
  f3(n, a, b, c) { this.gl.uniform3f(this.loc(n), a, b, c); return this; }
  f4(n, a, b, c, d) { this.gl.uniform4f(this.loc(n), a, b, c, d); return this; }
  m3(n, m) { this.gl.uniformMatrix3fv(this.loc(n), false, m); return this; }
  tex(n, unit, t, target) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target || gl.TEXTURE_2D, t);
    gl.uniform1i(this.loc(n), unit); return this;
  }
}

const VS_FULL = `#version 300 es
layout(location=0) in vec2 aPos; out vec2 vUV;
void main(){ vUV=aPos; gl_Position=vec4(aPos*2.0-1.0,0.0,1.0); }`;

const VS_DAB = `#version 300 es
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 aD;
layout(location=2) in vec4 aE;
layout(location=3) in vec4 aC;
uniform vec2 uDoc;
out vec2 vL; out vec4 vA; out vec4 vC; out float vR;
void main(){
  float r=aD.z; vR=r;
  float pad=(r+1.5)/r;
  vec2 q=(aPos*2.0-1.0)*pad;
  float c=cos(aD.w), s=sin(aD.w);
  vec2 l=vec2(q.x, q.y*aE.z)*r;
  vec2 p=aD.xy+vec2(l.x*c-l.y*s, l.x*s+l.y*c);
  gl_Position=vec4(p/uDoc*2.0-1.0,0.0,1.0);
  vL=q; vA=aE; vC=aC;
}`;

const FS_HEAD = `#version 300 es
precision highp float; precision highp sampler2DArray; precision highp int;
`;

const GLSL_GRAIN = `
float grainMix(float shape, float contact, float hgt, vec4 g, float ginv){
  hgt=mix(hgt,1.0-hgt,ginv);
  float c=shape*contact;
  float t=clamp((hgt-(1.0-c))*g.z+0.5,0.0,1.0)*smoothstep(0.0,0.12,shape);
  return mix(shape,t,g.x);
}`;

const FS_DAB = FS_HEAD + `
in vec2 vL; in vec4 vA; in vec4 vC; in float vR;
uniform sampler2DArray uTips; uniform sampler2D uPaper;
uniform vec4 uGrain; uniform float uGinv; uniform vec4 uTone; uniform vec3 uDual;
out vec4 o;
` + GLSL_GRAIN + `
void main(){
  vec2 uv=vL*0.5+0.5;
  float tipA=texture(uTips, vec3(clamp(uv,0.0,1.0), max(vA.y-1.0,0.0))).r;
  float hgt=textureLod(uPaper, gl_FragCoord.xy*uGrain.y, uGrain.w).r;
  float d=length(vL);
  float shape;
  if(vA.y<0.5){
    // borde por cobertura real de píxel: una línea de 1 px se ve entera, caiga donde caiga
    float rd=max(vA.z,0.05);
    float g=d<1e-4 ? 1.0/vR : length(vec2(vL.x, vL.y/rd))/(d*vR);
    float distPx=(1.0-d)/g;
    float softPx=(1.0-clamp(vC.a,0.0,0.99))/g;
    float w=max(1.0,softPx);
    float t=clamp((distPx+0.5*clamp(2.0-softPx,0.0,1.0))/w,0.0,1.0);
    shape=softPx>2.0 ? t*t*(3.0-2.0*t) : mix(t, t*t*(3.0-2.0*t), clamp(softPx-1.0,0.0,1.0));
  } else {
    shape=(uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0)?0.0:tipA;
  }
  float a=shape;
  if(uGrain.x>0.001) a=grainMix(shape, vA.w, hgt, uGrain, uGinv);
  a*=vA.x;
  if(uDual.x>0.5){            // segunda punta: una textura repetida que recorta la primera
    float m=textureLod(uTips, vec3(fract(gl_FragCoord.xy/uDual.y), uDual.x-1.0), 0.0).r;
    a*=mix(1.0, clamp(m*1.6,0.0,1.0), uDual.z);
  }
  if(uTone.x>0.5){            // trama de cómic: puntos, líneas o cruces cuyo grosor depende de la presión
    float cs=cos(uTone.z), sn=sin(uTone.z); vec2 q=vec2(gl_FragCoord.x*cs+gl_FragCoord.y*sn, -gl_FragCoord.x*sn+gl_FragCoord.y*cs)/uTone.y;
    float v;
    if(uTone.x<1.5) v=length(fract(q)-0.5)*1.4142; else if(uTone.x<2.5) v=abs(fract(q.y)-0.5)*2.0; else v=min(abs(fract(q.x)-0.5),abs(fract(q.y)-0.5))*2.0;
    float e=1.2/uTone.y;
    a=smoothstep(v-e, v+e, a*1.08)*step(0.004,a);
  }
  o=vec4(vC.rgb*a,a);
}`;

// mezcla de pigmentos (premultiplicado)
const GLSL_PMIX = `
vec4 pmix(vec4 a, vec4 b, float t){
  float oa=mix(a.a,b.a,t);
  if(oa<1e-5) return vec4(0.0);
  float wa=a.a*(1.0-t), wb=b.a*t;
  vec3 ca=a.a>1e-5 ? a.rgb/a.a : b.rgb/max(b.a,1e-5);
  vec3 cb=b.a>1e-5 ? b.rgb/b.a : ca;
  vec3 c=mixbox_lerp(clamp(ca,0.0,1.0), clamp(cb,0.0,1.0), clamp(wb/max(wa+wb,1e-6),0.0,1.0));
  return vec4(c*oa,oa);
}`;

function mkTarget(gl, w, h, F, opt) {
  opt = opt || {};
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  const levels = opt.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
  gl.texStorage2D(gl.TEXTURE_2D, levels, F.i, w, h);
  const filt = opt.nearest ? gl.NEAREST : gl.LINEAR;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('No se pudo crear la textura de dibujo');
  gl.disable(gl.SCISSOR_TEST);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  return { t, fbo, w, h, F, bytes: w * h * F.bpp };
}
function freeTarget(gl, T) { if (!T) return; gl.deleteFramebuffer(T.fbo); gl.deleteTexture(T.t); }

function createG(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, stencil: false,
    premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance'
  });
  if (!gl) throw new Error('Este navegador no ofrece WebGL2');
  gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('EXT_color_buffer_half_float');
  gl.getExtension('OES_texture_float_linear');
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.pixelStorei(gl.PACK_ALIGNMENT, 1);

  const probe = (i) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, i, 4, 4);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t);
    while (gl.getError() !== gl.NO_ERROR) { }
    return ok;
  };
  const G = { gl, canvas };
  G.float = probe(gl.RGBA16F);
  G.COL = G.float ? { i: gl.RGBA16F, bpp: 8 } : { i: gl.RGBA8, bpp: 4 };
  G.HGT = probe(gl.R16F) ? { i: gl.R16F, bpp: 2 } : G.COL;
  G.RGBA8 = { i: gl.RGBA8, bpp: 4 };

  // geometría
  G.quadVAO = gl.createVertexArray(); gl.bindVertexArray(G.quadVAO);
  const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  G.DAB_CAP = 2048;
  G.dabVAO = gl.createVertexArray(); gl.bindVertexArray(G.dabVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  G.dabBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, G.dabBuf);
  gl.bufferData(gl.ARRAY_BUFFER, G.DAB_CAP * 48, gl.DYNAMIC_DRAW);
  for (let k = 0; k < 3; k++) {
    gl.enableVertexAttribArray(1 + k);
    gl.vertexAttribPointer(1 + k, 4, gl.FLOAT, false, 48, k * 16);
    gl.vertexAttribDivisor(1 + k, 1);
  }
  gl.bindVertexArray(null);

  // programas
  const S = makeShaders(mixbox.glsl());
  G.P = {};
  G.P.dab = new Prog(gl, VS_DAB, FS_DAB, 'dab');
  for (const k in S) G.P[k] = new Prog(gl, VS_FULL, S[k], k);
  G.lut = mixbox.lutTexture(gl);

  // texturas compartidas
  G.tips = uploadTips(gl, genTips());
  G.noise = uploadNoise(gl);
  G.PICK = 128;
  G.pick = [mkTarget(gl, G.PICK, G.PICK, G.COL), mkTarget(gl, G.PICK, G.PICK, G.COL)];
  G.zero = mkTarget(gl, 1, 1, G.RGBA8);
  G.one8 = mkTarget(gl, 1, 1, G.RGBA8, { nearest: true });
  G.white = mkTarget(gl, 1, 1, G.RGBA8);
  gl.bindFramebuffer(gl.FRAMEBUFFER, G.white.fbo); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  G.pickSets = [G.pick];
  G.pickSet = i => G.pickSets[i] || (G.pickSets[i] = [mkTarget(gl, G.PICK, G.PICK, G.COL), mkTarget(gl, G.PICK, G.PICK, G.COL)]);

  G.bind = (fbo, w, h, rect, blend) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h);
    if (rect) { gl.enable(gl.SCISSOR_TEST); gl.scissor(rect[0], rect[1], rect[2] - rect[0], rect[3] - rect[1]); }
    else gl.disable(gl.SCISSOR_TEST);
    if (!blend) gl.disable(gl.BLEND);
    else {
      gl.enable(gl.BLEND);
      if (blend === 'max') { gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); }
      else if (blend === 'mulA') { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ZERO, gl.SRC_ALPHA); }
      else if (blend === 'add') { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); }
      else { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    }
  };
  G.quad = () => { gl.bindVertexArray(G.quadVAO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  G.blit = (src, dst, r, dx, dy) => {
    const w = r[2] - r[0], h = r[3] - r[1]; if (w <= 0 || h <= 0) return;
    if (dx === undefined) { dx = r[0]; dy = r[1]; }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst.fbo);
    gl.disable(gl.SCISSOR_TEST);
    gl.blitFramebuffer(r[0], r[1], r[2], r[3], dx, dy, dx + w, dy + h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  };
  G.clear = (T, rect, v) => {
    G.bind(T.fbo, T.w, T.h, rect, null);
    v = v || 0; gl.clearColor(v, v, v, v); gl.clear(gl.COLOR_BUFFER_BIT);
  };
  return G;
}

const CUSTOM_TIPS = 12, BASE_TIPS = 20, STAMP_TIPS = 8;
// coloca una punta propia (256×256, canales forma y variación) en el hueco indicado
function setCustomTip(gl, tex, slot, data) {
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
  gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, BASE_TIPS + slot, 256, 256, 1, gl.RG, gl.UNSIGNED_BYTE, data);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
}
function uploadTips(gl, tips) {
  const S = tips.size, N = tips.list.length;
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
  const levels = Math.floor(Math.log2(S)) + 1;
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RG8, S, S, N + CUSTOM_TIPS + STAMP_TIPS);
  const blank = new Uint8Array(S * S * 2);
  for (let i = 0; i < CUSTOM_TIPS + STAMP_TIPS; i++) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, N + i, S, S, 1, gl.RG, gl.UNSIGNED_BYTE, blank);
  for (let i = 0; i < N; i++)
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RG, gl.UNSIGNED_BYTE, tips.list[i]);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

function uploadNoise(gl) {
  const S = 256, px = new Uint8Array(S * S * 4);
  for (let c = 0; c < 4; c++) {
    const f = fbmField(S, 911 + c * 17, 6, 6, 4, 0.55);
    for (let i = 0; i < S * S; i++) px[i * 4 + c] = Math.round(f[i] * 255);
  }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  return t;
}

function uploadPaper(gl, tex, field, S) {
  const px = new Uint8Array(S * S);
  for (let i = 0; i < S * S; i++) px[i] = Math.round(clamp(field[i], 0, 1) * 255);
  if (!tex) {
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(S)) + 1, gl.R8, S, S);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  } else gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, S, S, gl.RED, gl.UNSIGNED_BYTE, px);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}
