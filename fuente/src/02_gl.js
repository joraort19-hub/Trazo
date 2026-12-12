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
out vec2 vL; out vec4 vA; out vec4 vC;
void main(){
  float r=aD.z;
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
in vec2 vL; in vec4 vA; in vec4 vC;
uniform sampler2DArray uTips; uniform sampler2D uPaper;
uniform vec4 uGrain; uniform float uGinv;
out vec4 o;
` + GLSL_GRAIN + `
void main(){
  vec2 uv=vL*0.5+0.5;
  float tipA=texture(uTips, vec3(clamp(uv,0.0,1.0), max(vA.y-1.0,0.0))).r;
  float hgt=textureLod(uPaper, gl_FragCoord.xy*uGrain.y, uGrain.w).r;
  float d=length(vL);
  float aa=fwidth(d)*1.1+1e-4;
  float shape;
  if(vA.y<0.5){
    float e0=min(clamp(vC.a,0.0,0.99),1.0-aa);
    float t=clamp((1.0-d)/(1.0-e0),0.0,1.0);
    shape=t*t*(3.0-2.0*t);
  } else {
    shape=(uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0)?0.0:tipA;
  }
  float a=shape;
  if(uGrain.x>0.001) a=grainMix(shape, vA.w, hgt, uGrain, uGinv);
  a*=vA.x;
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

function makeShaders(mixGLSL) {
  const MIX = 'uniform sampler2D mixbox_lut;\n' + mixGLSL + GLSL_PMIX;
  const S = {};

  // hornea el trazo sobre la capa (o lo previsualiza)
  S.bake = FS_HEAD + MIX + `
in vec2 vUV; out vec4 o;
uniform sampler2D uLayer, uStroke, uPaper, uNoise;
uniform int uMode, uPig;
uniform float uOpacity;
uniform vec4 uWet;   // borde, granulado, variación, 1/tile
uniform float uLod;
void main(){
  vec4 d=texture(uLayer,vUV);
  vec4 s=texture(uStroke,vUV);
  vec2 fc=gl_FragCoord.xy;
  float hgt=textureLod(uPaper, fc*uWet.w, uLod).r;
  float n=textureLod(uNoise, fc/420.0, 0.0).r;
  float cov=clamp(s.a,0.0,1.0);
  if(uMode==1){ o=d*(1.0-cov*uOpacity); return; }
  if(cov<1e-4){ o=d; return; }
  vec3 sc=clamp(s.rgb/max(s.a,1e-5),0.0,1.0);
  float a=cov*uOpacity;
  if(uMode==2){
    float n2=textureLod(uNoise, fc/150.0+0.37, 0.0).g;
    float cloud=mix(1.0, 0.45+0.75*n+0.35*(n2-0.5), uWet.z);
    float body=smoothstep(0.0,0.5,cov)*0.52*cloud;
    float ridge=exp(-pow((cov-0.5)/0.22,2.0))*uWet.x;
    float gran=1.0+uWet.y*((1.0-hgt)-0.5)*1.7;
    a=clamp((body+ridge*0.42)*gran,0.0,1.0)*uOpacity;
    sc=mix(sc,sc*sc,clamp(ridge*0.45+uWet.y*(0.5-hgt)*0.5,0.0,1.0));
  }
  float oa=a+d.a*(1.0-a);
  if(uPig==1 && d.a>0.002){
    vec3 dc=clamp(d.rgb/d.a,0.0,1.0);
    vec3 c=mixbox_lerp(dc,sc,clamp(a/max(oa,1e-5),0.0,1.0));
    o=vec4(c*oa,oa);
  } else {
    o=vec4(sc*a,a)+d*(1.0-a);
  }
}`;

  S.herase = FS_HEAD + `
in vec2 vUV; out vec4 o;
uniform sampler2D uH, uStroke; uniform float uOpacity;
void main(){ float h=texture(uH,vUV).r; float c=clamp(texture(uStroke,vUV).a,0.0,1.0); o=vec4(h*(1.0-c*uOpacity)); }`;

  // difusión de acuarela
  S.diffuse = FS_HEAD + `
in vec2 vUV; out vec4 o;
uniform sampler2D uSrc, uPaper, uNoise; uniform vec2 uPx; uniform vec4 uP; uniform float uLod;
void main(){
  vec2 fc=gl_FragCoord.xy;
  vec4 nz=textureLod(uNoise, fc/300.0+uP.z, 0.0);
  float hgt=textureLod(uPaper, fc*uP.w, uLod).r;
  float rad=uP.x*(0.3+1.4*nz.b)*(1.2-0.6*hgt);
  vec2 adv=(nz.rg-0.5)*uP.y;
  vec4 acc=texture(uSrc,vUV)*2.0; float w=2.0;
  for(int i=0;i<8;i++){
    float ang=float(i)*0.7853982+nz.a*6.2831853;
    vec2 off=vec2(cos(ang),sin(ang))*rad+adv;
    acc+=texture(uSrc,vUV+off*uPx); w+=1.0;
  }
  o=acc/w;
}`;

  // el pincel recoge pintura del lienzo
  S.pick = FS_HEAD + MIX + `
in vec2 vUV; out vec4 o;
uniform sampler2D uLayer, uPrev; uniform vec2 uCenter, uRot, uDoc; uniform float uRadius, uRound, uRate;
void main(){
  vec2 l=vUV*2.0-1.0;
  vec2 q=vec2(l.x,l.y*uRound)*uRadius;
  vec2 p=uCenter+vec2(q.x*uRot.x-q.y*uRot.y, q.x*uRot.y+q.y*uRot.x);
  vec2 uv=p/uDoc;
  vec4 c=texture(uLayer,uv);
  if(uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0) c=vec4(0.0);
  vec4 pv=texture(uPrev,vUV);
  if(uRate>=0.999) o=c; else o=pmix(pv,c,uRate);
}`;

  // deposita pintura mezclada (color + relieve)
  S.dep = FS_HEAD + MIX + GLSL_GRAIN + `
in vec2 vUV;
layout(location=0) out vec4 o; layout(location=1) out vec4 oh;
uniform sampler2D uLayer, uLayerH, uPick, uPaper, uNoise; uniform sampler2DArray uTips;
uniform vec2 uCenter, uRot, uDoc, uDir, uSeed;
uniform float uRadius, uRound, uTip, uTipLod, uHard, uFlow, uLoad, uLoadVar, uImp, uThick, uContact, uGinv;
uniform vec3 uColor; uniform vec4 uGrain;
void main(){
  vec2 fc=gl_FragCoord.xy; vec2 uv=fc/uDoc;
  vec4 d=texture(uLayer,uv); float dh=texture(uLayerH,uv).r;
  vec2 rel=fc-uCenter;
  vec2 l=vec2(rel.x*uRot.x+rel.y*uRot.y, -rel.x*uRot.y+rel.y*uRot.x)/uRadius;
  l.y/=uRound;
  vec2 tuv=clamp(l*0.5+0.5,0.0,1.0);
  vec4 tp=textureLod(uTips, vec3(tuv, max(uTip-1.0,0.0)), uTipLod);
  vec4 P=texture(uPick,tuv);
  float hgt=textureLod(uPaper, fc*uGrain.y, uGrain.w).r;
  float dist=length(l);
  bool inside=max(abs(l.x),abs(l.y))<=1.0;
  float shape, vary;
  if(uTip<0.5){
    float t=clamp((1.0-dist)/(1.0-min(uHard,0.97)),0.0,1.0);
    shape=t*t*(3.0-2.0*t); vary=0.5;
  } else { shape=inside?tp.r:0.0; vary=tp.g; }
  float across=(-rel.x*uDir.y+rel.y*uDir.x)/uRadius;
  float rn=textureLod(uNoise, vec2(across*0.9+uSeed.x, uSeed.y), 0.0).g;
  rn=clamp((rn-0.5)*1.4+0.5,0.0,1.0);
  vary=mix(vary,rn,0.7);
  float a=shape;
  if(uGrain.x>0.001) a=grainMix(shape,uContact,hgt,uGrain,uGinv);
  a=clamp(a*uFlow,0.0,1.0);
  float L=clamp(uLoad+(vary-0.5)*uLoadVar,0.0,1.0);
  vec4 D=pmix(P,vec4(uColor,1.0),L);
  o=pmix(d,D,a);
  float hn=uThick*(0.45+0.55*rn)*smoothstep(0.0,0.6,shape);
  oh=vec4(mix(dh,hn,clamp(a*uImp,0.0,1.0)));
}`;

  S.blend = FS_HEAD + `
in vec2 vUV; out vec4 o;
uniform sampler2D uDst, uTex; uniform float uOp; uniform int uMode;
vec3 ov(vec3 b, vec3 s){ return mix(2.0*b*s, 1.0-2.0*(1.0-b)*(1.0-s), step(0.5,b)); }
vec3 sl(vec3 b, vec3 s){ vec3 dd=mix(((16.0*b-12.0)*b+4.0)*b, sqrt(b), step(0.25,b));
  return mix(b-(1.0-2.0*s)*b*(1.0-b), b+(2.0*s-1.0)*(dd-b), step(0.5,s)); }
void main(){
  vec4 s=texture(uTex,vUV)*uOp; vec3 d=texture(uDst,vUV).rgb;
  vec3 sc=s.a>1e-5 ? clamp(s.rgb/s.a,0.0,1.0) : vec3(0.0);
  vec3 b;
  if(uMode==1) b=d*sc; else if(uMode==2) b=1.0-(1.0-d)*(1.0-sc);
  else if(uMode==3) b=ov(d,sc); else if(uMode==4) b=sl(d,sc);
  else if(uMode==5) b=min(d,sc); else if(uMode==6) b=max(d,sc);
  else if(uMode==7) b=min(d+sc,1.0); else b=sc;
  o=vec4(mix(d,b,s.a),1.0);
}`;

  S.util = FS_HEAD + `
in vec2 vUV; out vec4 o;
uniform sampler2D uTex; uniform int uMode; uniform float uOp; uniform vec3 uCol; uniform vec2 uPoint;
void main(){
  vec4 c=texture(uTex, uMode==5 ? uPoint : vUV);
  if(uMode==0) o=c*uOp;
  else if(uMode==1) o=vec4(c.r*uOp);
  else if(uMode==2) o=c.a>1e-5 ? vec4(clamp(c.rgb/c.a,0.0,1.0),c.a) : vec4(0.0);
  else if(uMode==3) o=vec4(c.rgb*c.a,c.a);
  else if(uMode==4) o=vec4(uCol*(1.0-c.a)+c.rgb,1.0);
  else if(uMode==5) o=c;
  else if(uMode==6){ float v=clamp(c.r,0.0,1.0)*65535.0; float hi=floor(v/256.0); o=vec4(hi/255.0,(v-hi*256.0)/255.0,0.0,1.0); }
  else o=vec4((c.r*255.0*256.0+c.g*255.0)/65535.0);
}`;

  // vista: lienzo + relieve + luz
  S.view = FS_HEAD + `
in vec2 vUV; out vec4 o;
uniform sampler2D uComp, uH, uPaper; uniform mat3 uInv; uniform vec2 uDoc, uVp;
uniform float uFlip, uZoom, uHasH;
uniform vec4 uPaperP; uniform vec3 uBg; uniform vec3 uRel;
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 sp=gl_FragCoord.xy; if(uFlip>0.5) sp.y=uVp.y-sp.y;
  vec2 p=(uInv*vec3(sp,1.0)).xy;
  vec2 uv=p/uDoc;
  vec3 col=texture(uComp,uv).rgb;
  vec2 pu=p*uPaperP.x;
  float h0=texture(uPaper,pu).r, hx=texture(uPaper,pu+vec2(uPaperP.x,0.0)).r, hy=texture(uPaper,pu+vec2(0.0,uPaperP.x)).r;
  vec2 px=1.0/uDoc;
  float i0=texture(uH,uv).r*uHasH, ix=texture(uH,uv+vec2(px.x,0.0)).r*uHasH, iy=texture(uH,uv+vec2(0.0,px.y)).r*uHasH;
  float cover=clamp(i0*5.0,0.0,1.0);
  vec2 g=vec2(hx-h0,hy-h0)*uPaperP.y*(1.0-0.8*cover)+vec2(ix-i0,iy-i0)*uRel.x;
  vec3 n=normalize(vec3(-g,1.0));
  vec3 L=normalize(vec3(-0.5,-0.62,0.6));
  float shade=clamp(dot(n,L)/L.z,0.5,1.6);
  col*=shade;
  col*=1.0-uPaperP.z*(0.5-h0)*(1.0-cover);
  vec3 Hv=normalize(L+vec3(0.0,0.0,1.0));
  col+=pow(max(dot(n,Hv),0.0),70.0)*uRel.y*cover;
  vec2 d2=max(-p,p-uDoc); float dd=max(d2.x,d2.y)*uZoom;
  float inside=clamp(0.5-dd,0.0,1.0);
  vec3 bg=uBg*(1.0-exp(-max(dd,0.0)/12.0)*0.4);
  col=mix(bg,col,inside);
  col+=(hash(sp)-0.5)/255.0;
  o=vec4(col,1.0);
}`;
  return S;
}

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
  G.P = {
    dab: new Prog(gl, VS_DAB, FS_DAB, 'dab'),
    bake: new Prog(gl, VS_FULL, S.bake, 'bake'),
    herase: new Prog(gl, VS_FULL, S.herase, 'herase'),
    diffuse: new Prog(gl, VS_FULL, S.diffuse, 'diffuse'),
    pick: new Prog(gl, VS_FULL, S.pick, 'pick'),
    dep: new Prog(gl, VS_FULL, S.dep, 'dep'),
    blend: new Prog(gl, VS_FULL, S.blend, 'blend'),
    util: new Prog(gl, VS_FULL, S.util, 'util'),
    view: new Prog(gl, VS_FULL, S.view, 'view')
  };
  G.lut = mixbox.lutTexture(gl);

  // texturas compartidas
  G.tips = uploadTips(gl, genTips());
  G.noise = uploadNoise(gl);
  G.PICK = 128;
  G.pick = [mkTarget(gl, G.PICK, G.PICK, G.COL), mkTarget(gl, G.PICK, G.PICK, G.COL)];
  G.zero = mkTarget(gl, 1, 1, G.RGBA8);
  G.one8 = mkTarget(gl, 1, 1, G.RGBA8, { nearest: true });

  G.bind = (fbo, w, h, rect, blend) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h);
    if (rect) { gl.enable(gl.SCISSOR_TEST); gl.scissor(rect[0], rect[1], rect[2] - rect[0], rect[3] - rect[1]); }
    else gl.disable(gl.SCISSOR_TEST);
    if (!blend) gl.disable(gl.BLEND);
    else {
      gl.enable(gl.BLEND);
      if (blend === 'max') { gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); }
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

function uploadTips(gl, tips) {
  const S = tips.size, N = tips.list.length;
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
  const levels = Math.floor(Math.log2(S)) + 1;
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RG8, S, S, N);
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
