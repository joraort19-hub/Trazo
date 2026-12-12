// ---------- sombreadores del motor ----------
function makeShaders(mixGLSL) {
  const MIX = 'uniform sampler2D mixbox_lut;\n' + mixGLSL + GLSL_PMIX;
  const S = {};

  // hornea el trazo sobre la capa (respeta selección y bloqueo de transparencia)
  S.bake = FS_HEAD + MIX + `
in vec2 vUV; out vec4 o;
uniform sampler2D uLayer, uStroke, uPaper, uNoise, uSel;
uniform int uMode, uPig;
uniform float uOpacity, uLod, uHasSel, uLock;
uniform vec4 uWet;
void main(){
  vec4 d=texture(uLayer,vUV);
  vec4 s=texture(uStroke,vUV);
  float selv=mix(1.0,texture(uSel,vUV).r,uHasSel);
  vec2 fc=gl_FragCoord.xy;
  float hgt=textureLod(uPaper, fc*uWet.w, uLod).r;
  float n=textureLod(uNoise, fc/420.0, 0.0).r;
  float n2=textureLod(uNoise, fc/150.0+0.37, 0.0).g;
  float cov=clamp(s.a,0.0,1.0)*selv;
  if(uMode==1){ o=uLock>0.5 ? d : d*(1.0-cov*uOpacity); return; }
  if(cov<1e-4){ o=d; return; }
  vec3 sc=clamp(s.rgb/max(s.a,1e-5),0.0,1.0);
  float a=cov*uOpacity;
  if(uMode==2){
    float cloud=mix(1.0, 0.45+0.75*n+0.35*(n2-0.5), uWet.z);
    float body=smoothstep(0.0,0.5,cov)*0.52*cloud;
    float ridge=exp(-pow((cov-0.5)/0.22,2.0))*uWet.x;
    float gran=1.0+uWet.y*((1.0-hgt)-0.5)*1.7;
    a=clamp((body+ridge*0.42)*gran,0.0,1.0)*uOpacity;
    sc=mix(sc,sc*sc,clamp(ridge*0.45+uWet.y*(0.5-hgt)*0.5,0.0,1.0));
  }
  float oa=a+d.a*(1.0-a);
  vec4 r;
  if(uPig==1 && d.a>0.002){
    vec3 dc=clamp(d.rgb/d.a,0.0,1.0);
    vec3 c=mixbox_lerp(dc,sc,clamp(a/max(oa,1e-5),0.0,1.0));
    r=vec4(c*oa,oa);
  } else r=vec4(sc*a,a)+d*(1.0-a);
  if(uLock>0.5) r=r.a>1e-5 ? vec4(r.rgb/r.a*d.a,d.a) : vec4(0.0);
  o=r;
}`;

  S.herase = FS_HEAD + `
in vec2 vUV; out vec4 o;
uniform sampler2D uH, uStroke; uniform float uOpacity;
void main(){ float h=texture(uH,vUV).r; float c=clamp(texture(uStroke,vUV).a,0.0,1.0); o=vec4(h*(1.0-c*uOpacity)); }`;

  // difusión de acuarela; corre más donde el papel está mojado
  S.diffuse = FS_HEAD + `
in vec2 vUV; out vec4 o;
uniform sampler2D uSrc, uPaper, uNoise, uWetT; uniform vec2 uPx; uniform vec4 uP; uniform float uLod, uHasWet;
void main(){
  vec2 fc=gl_FragCoord.xy;
  vec4 nz=textureLod(uNoise, fc/300.0+uP.z, 0.0);
  float hgt=textureLod(uPaper, fc*uP.w, uLod).r;
  float wet=texture(uWetT,vUV).r;
  float rad=uP.x*(0.3+1.4*nz.b)*(1.2-0.6*hgt)*mix(1.0,0.45+2.4*wet,uHasWet);
  vec2 adv=(nz.rg-0.5)*uP.y;
  vec4 acc=texture(uSrc,vUV)*2.0; float w=2.0;
  for(int i=0;i<8;i++){
    float ang=float(i)*0.7853982+nz.a*6.2831853;
    vec2 off=vec2(cos(ang),sin(ang))*rad+adv;
    acc+=texture(uSrc,vUV+off*uPx); w+=1.0;
  }
  o=acc/w;
}`;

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
uniform sampler2D uLayer, uLayerH, uPick, uPaper, uNoise, uSel; uniform sampler2DArray uTips;
uniform vec2 uCenter, uRot, uDoc, uDir, uSeed;
uniform float uRadius, uRound, uTip, uTipLod, uHard, uFlow, uLoad, uLoadVar, uImp, uThick, uContact, uGinv, uHasSel, uLock, uDuo, uDry;
uniform vec3 uColor, uColor2; uniform vec4 uGrain;
void main(){
  vec2 fc=gl_FragCoord.xy; vec2 uv=fc/uDoc;
  vec4 d=texture(uLayer,uv); float dh=texture(uLayerH,uv).r;
  float selv=mix(1.0,texture(uSel,uv).r,uHasSel);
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
  a=clamp(a*uFlow,0.0,1.0)*selv;
  float L=clamp(uLoad+(vary-0.5)*uLoadVar,0.0,1.0);
  vec3 col=mix(uColor,uColor2,clamp(across*0.6+0.5,0.0,1.0)*uDuo);
  vec4 D=pmix(P,vec4(col,1.0),L);
  vec4 r=uDry>0.5 ? d*(1.0-a)+vec4(col,1.0)*a : pmix(d,D,a);   // sobre seco: cubre sin mezclar pigmento
  if(uLock>0.5) r=r.a>1e-5 ? vec4(r.rgb/r.a*d.a,d.a) : vec4(0.0);
  o=r;
  float hn=uThick*(0.45+0.55*rn)*smoothstep(0.0,0.6,shape);
  oh=vec4(mix(dh,hn,clamp(a*uImp,0.0,1.0)));
}`;

  const MASKS = `
uniform sampler2D uClip, uLMask; uniform float uHasClip, uHasLMask;
float maskv(vec2 uv){ return mix(1.0,texture(uClip,uv).a,uHasClip)*mix(1.0,texture(uLMask,uv).a,uHasLMask); }`;

  // capa normal en la composición: máscara, recorte y tinte (papel cebolla)
  S.layer = FS_HEAD + MASKS + `
in vec2 vUV; out vec4 o;
uniform sampler2D uTex; uniform float uOp, uTint; uniform vec3 uCol;
void main(){ vec4 c=texture(uTex,vUV)*uOp*maskv(vUV); c.rgb=mix(c.rgb,uCol*c.a,uTint); o=c; }`;

  S.blend = FS_HEAD + MASKS + `
in vec2 vUV; out vec4 o;
uniform sampler2D uDst, uTex; uniform float uOp; uniform int uMode;
vec3 ov(vec3 b, vec3 s){ return mix(2.0*b*s, 1.0-2.0*(1.0-b)*(1.0-s), step(0.5,b)); }
vec3 sl(vec3 b, vec3 s){ vec3 dd=mix(((16.0*b-12.0)*b+4.0)*b, sqrt(b), step(0.25,b));
  return mix(b-(1.0-2.0*s)*b*(1.0-b), b+(2.0*s-1.0)*(dd-b), step(0.5,s)); }
float lum(vec3 c){ return dot(c,vec3(0.3,0.59,0.11)); }
vec3 setLum(vec3 c, float l){ c+=l-lum(c); float lc=lum(c), n=min(c.r,min(c.g,c.b)), x=max(c.r,max(c.g,c.b));
  if(n<0.0) c=lc+(c-lc)*lc/max(lc-n,1e-5); if(x>1.0) c=lc+(c-lc)*(1.0-lc)/max(x-lc,1e-5); return c; }
void main(){
  vec4 s=texture(uTex,vUV)*uOp*maskv(vUV); vec3 d=texture(uDst,vUV).rgb;
  vec3 sc=s.a>1e-5 ? clamp(s.rgb/s.a,0.0,1.0) : vec3(0.0);
  vec3 b;
  if(uMode==1) b=d*sc; else if(uMode==2) b=1.0-(1.0-d)*(1.0-sc);
  else if(uMode==3) b=ov(d,sc); else if(uMode==4) b=sl(d,sc);
  else if(uMode==5) b=min(d,sc); else if(uMode==6) b=max(d,sc);
  else if(uMode==7) b=min(d+sc,1.0);
  else if(uMode==8) b=min(d/max(1.0-sc,1e-3),1.0);
  else if(uMode==9) b=1.0-min((1.0-d)/max(sc,1e-3),1.0);
  else if(uMode==10) b=ov(sc,d);
  else if(uMode==11) b=abs(d-sc);
  else if(uMode==12) b=setLum(sc,lum(d));
  else if(uMode==13) b=setLum(d,lum(sc));
  else b=sc;
  o=vec4(mix(d,clamp(b,0.0,1.0),s.a),1.0);
}`;

  S.util = FS_HEAD + `
in vec2 vUV; out vec4 o;
uniform sampler2D uTex; uniform int uMode; uniform float uOp; uniform vec3 uCol; uniform vec2 uPoint;
void main(){
  vec2 uv=vUV; if(uMode==5) uv=uPoint; else if(uMode==8) uv.x=1.0-uv.x; else if(uMode==9) uv.y=1.0-uv.y;
  vec4 c=texture(uTex,uv);
  if(uMode==0||uMode==8||uMode==9) o=c*uOp;
  else if(uMode==1) o=vec4(c.r*uOp);
  else if(uMode==2) o=c.a>1e-5 ? vec4(clamp(c.rgb/c.a,0.0,1.0),c.a) : vec4(0.0);
  else if(uMode==3) o=vec4(c.rgb*c.a,c.a);
  else if(uMode==4) o=vec4(uCol*(1.0-c.a)+c.rgb,1.0);
  else if(uMode==5) o=c;
  else if(uMode==6){ float v=clamp(c.r,0.0,1.0)*65535.0; float hi=floor(v/256.0); o=vec4(hi/255.0,(v-hi*256.0)/255.0,0.0,1.0); }
  else if(uMode==7) o=vec4((c.r*255.0*256.0+c.g*255.0)/65535.0);
  else if(uMode==10) o=vec4(uCol,1.0)*c.r*uOp;
  else if(uMode==11) o=vec4(c.a*uOp);
  else if(uMode==12) o=vec4(1.0-c.r);
  else o=vec4(c.r,c.r,c.r,1.0);
}`;

  // multiplica una textura por el canal rojo de otra (recortar por selección)
  S.mul = FS_HEAD + `
in vec2 vUV; out vec4 o;
uniform sampler2D uTex, uAux; uniform float uOp;
void main(){ o=texture(uTex,vUV)*texture(uAux,vUV).r*uOp; }`;

  // transformación afín (mover, escalar, girar, voltear)
  S.affine = FS_HEAD + `
in vec2 vUV; out vec4 o;
uniform sampler2D uTex; uniform mat3 uM; uniform vec2 uSrc;
void main(){ vec2 uv=(uM*vec3(gl_FragCoord.xy,1.0)).xy/uSrc; vec4 c=texture(uTex,uv);
  if(uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0) c=vec4(0.0); o=c; }`;

  S.adjust = FS_HEAD + `
in vec2 vUV; out vec4 o;
uniform sampler2D uTex; uniform vec4 uHSL; uniform float uSharp; uniform vec2 uPx;
vec3 rgb2hsv(vec3 c){ vec4 K=vec4(0.0,-1.0/3.0,2.0/3.0,-1.0); vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));
  vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r)); float d=q.x-min(q.w,q.y); float e=1e-10;
  return vec3(abs(q.z+(q.w-q.y)/(6.0*d+e)), d/(q.x+e), q.x); }
vec3 hsv2rgb(vec3 c){ vec4 K=vec4(1.0,2.0/3.0,1.0/3.0,3.0); vec3 p=abs(fract(c.xxx+K.xyz)*6.0-K.www); return c.z*mix(K.xxx,clamp(p-K.xxx,0.0,1.0),c.y); }
void main(){
  vec4 c=texture(uTex,vUV);
  vec4 b=(texture(uTex,vUV+vec2(uPx.x,0.0))+texture(uTex,vUV-vec2(uPx.x,0.0))+texture(uTex,vUV+vec2(0.0,uPx.y))+texture(uTex,vUV-vec2(0.0,uPx.y)))*0.25;
  c=max(c+(c-b)*uSharp*2.0,0.0); c.a=clamp(c.a,0.0,1.0);
  if(c.a<1e-5){ o=vec4(0.0); return; }
  vec3 rgb=clamp(c.rgb/c.a,0.0,1.0);
  vec3 h=rgb2hsv(rgb); h.x=fract(h.x+uHSL.x); h.y=clamp(h.y*uHSL.y,0.0,1.0); rgb=hsv2rgb(h);
  rgb=clamp((rgb-0.5)*uHSL.w+0.5+uHSL.z,0.0,1.0);
  o=vec4(rgb*c.a,c.a);
}`;

  S.blur = FS_HEAD + `
in vec2 vUV; out vec4 o;
uniform sampler2D uTex; uniform vec2 uDir;
void main(){ vec4 acc=vec4(0.0); float ws=0.0;
  for(int i=-10;i<=10;i++){ float w=exp(-float(i*i)/28.0); acc+=texture(uTex,vUV+uDir*float(i))*w; ws+=w; }
  o=acc/ws; }`;

  S.grad = FS_HEAD + `
in vec2 vUV; out vec4 o;
uniform vec2 uA, uB; uniform int uKind; uniform vec4 uC1, uC2;
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec2 p=gl_FragCoord.xy; vec2 ab=uB-uA; float t;
  if(uKind==0) t=dot(p-uA,ab)/max(dot(ab,ab),1e-4); else t=length(p-uA)/max(length(ab),1e-3);
  t=clamp(t+(hash(p)-0.5)/255.0,0.0,1.0); o=mix(uC1,uC2,t); }`;

  // vista: lienzo + relieve + luz + acabado + guías + selección
  S.view = FS_HEAD + `
in vec2 vUV; out vec4 o;
uniform sampler2D uComp, uH, uPaper, uSel, uWetT; uniform mat3 uInv; uniform vec2 uDoc, uVp;
uniform float uFlip, uZoom, uHasH, uHasSel, uFlipX, uHasWet;
uniform vec4 uPaperP; uniform vec3 uBg, uRel, uLight, uLightCol;
uniform vec4 uFx, uFrame, uGuide, uVP;
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
vec2 hash2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
float crack(vec2 p){ vec2 ip=floor(p), fp=fract(p); float d1=8.0, d2=8.0;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); float d=length(g+hash2(ip+g)-fp);
    if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d; }
  return d2-d1; }
float lineAA(float dpx){ return clamp(1.3-dpx,0.0,1.0); }
void main(){
  vec2 sp=gl_FragCoord.xy; if(uFlip>0.5) sp.y=uVp.y-sp.y;
  vec2 p=(uInv*vec3(sp,1.0)).xy;
  if(uFlipX>0.5) p.x=uDoc.x-p.x;
  vec2 uv=p/uDoc;
  vec3 col=texture(uComp,uv).rgb;
  vec2 pu=p*uPaperP.x;
  float h0=texture(uPaper,pu).r, hx=texture(uPaper,pu+vec2(uPaperP.x,0.0)).r, hy=texture(uPaper,pu+vec2(0.0,uPaperP.x)).r;
  vec2 px=1.0/uDoc;
  float i0=texture(uH,uv).r*uHasH, ix=texture(uH,uv+vec2(px.x,0.0)).r*uHasH, iy=texture(uH,uv+vec2(0.0,px.y)).r*uHasH;
  float wet=texture(uWetT,uv).r*uHasWet;
  float s0=texture(uSel,uv).r;
  vec2 spx=px*max(1.0,1.0/uZoom);
  float se=abs(texture(uSel,uv+vec2(spx.x,0.0)).r-texture(uSel,uv-vec2(spx.x,0.0)).r)+abs(texture(uSel,uv+vec2(0.0,spx.y)).r-texture(uSel,uv-vec2(0.0,spx.y)).r);
  float cover=clamp(i0*5.0,0.0,1.0);
  vec2 g=vec2(hx-h0,hy-h0)*uPaperP.y*(1.0-0.8*cover)+vec2(ix-i0,iy-i0)*uRel.x;
  vec3 n=normalize(vec3(-g,1.0));
  float shade=clamp(dot(n,uLight)/max(uLight.z,0.15),0.5,1.6);
  col*=shade;
  col*=1.0-uPaperP.z*(0.5-h0)*(1.0-cover);
  vec3 Hv=normalize(uLight+vec3(0.0,0.0,1.0));
  float sp1=pow(max(dot(n,Hv),0.0),70.0);
  col+=sp1*uRel.y*cover;
  col*=1.0-0.07*wet; col+=sp1*0.05*wet;
  col*=uLightCol;
  if(uFx.w>0.001){ float e=crack(p/90.0), e2=crack(p/31.0+7.3);
    col*=1.0-uFx.w*(0.55*(1.0-smoothstep(0.0,0.045,e))+0.25*(1.0-smoothstep(0.0,0.03,e2))); }
  if(uFx.z>0.001){ float l=dot(col,vec3(0.3,0.59,0.11)); col=mix(col, vec3(l)*vec3(1.05,0.92,0.7)*0.9+col*0.14, uFx.z*0.7); col*=mix(vec3(1.0),vec3(0.98,0.93,0.8),uFx.z); }
  if(uFx.x>0.001){ float v=smoothstep(0.35,0.85,length(uv-0.5)*1.25); col*=1.0-uFx.x*v*0.85; }
  if(uFx.y>0.001) col+=(hash(floor(p))-0.5)*uFx.y*0.22;
  if(uFrame.x>0.5){ vec2 e3=min(p,uDoc-p); float d0=min(e3.x,e3.y);
    if(d0<uFrame.x){ float t=d0/uFrame.x; col=uFrame.yzw*(0.72+0.38*sin(t*3.14159))*(1.0-0.3*step(0.93,t)); } }
  if(uHasSel>0.5){
    col=mix(col, col*0.55+vec3(0.05,0.08,0.16), (1.0-s0)*0.5);
    if(se>0.2) col=vec3(step(0.5,fract((sp.x+sp.y)/12.0)));
  }
  float gi=0.0; vec2 c0=uDoc*0.5;
  if(uGuide.x>0.5){ vec2 g2=abs(fract(p/uGuide.x-0.5)-0.5)*uGuide.x*uZoom; gi=max(gi,lineAA(min(g2.x,g2.y))*0.3); }
  if(uGuide.y>0.5){ float d=1e9;
    if(uGuide.y<1.5||(uGuide.y>2.5&&uGuide.y<3.5)) d=min(d,abs(p.x-c0.x));
    if(uGuide.y>1.5&&uGuide.y<3.5) d=min(d,abs(p.y-c0.y));
    if(uGuide.y>3.5){ vec2 r=p-c0; float stp=6.2831853/max(uGuide.z,2.0); float da=abs(mod(atan(r.y,r.x)+stp*0.5,stp)-stp*0.5); d=min(d,sin(min(da,1.5708))*length(r)); }
    gi=max(gi,lineAA(d*uZoom)*0.75); }
  if(uGuide.w>0.5){ float stp=0.1745329; vec2 r=p-uVP.xy; float da=abs(mod(atan(r.y,r.x)+stp*0.5,stp)-stp*0.5);
    gi=max(gi,lineAA(sin(da)*length(r)*uZoom)*0.4); gi=max(gi,lineAA(abs(p.y-uVP.y)*uZoom)*0.6);
    if(uGuide.w>1.5){ r=p-uVP.zw; da=abs(mod(atan(r.y,r.x)+stp*0.5,stp)-stp*0.5); gi=max(gi,lineAA(sin(da)*length(r)*uZoom)*0.4); } }
  col=mix(col,vec3(0.1,0.72,0.95),gi);
  vec2 d2=max(-p,p-uDoc); float dd=max(d2.x,d2.y)*uZoom;
  float inside=clamp(0.5-dd,0.0,1.0);
  vec3 bg=uBg*(1.0-exp(-max(dd,0.0)/12.0)*0.4);
  col=mix(bg,col,inside);
  col+=(hash(sp)-0.5)/255.0;
  o=vec4(col,1.0);
}`;
  return S;
}
