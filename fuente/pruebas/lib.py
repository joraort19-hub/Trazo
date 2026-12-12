"""Utilidades comunes de la batería de comprobaciones de Trazo v0.3."""
import sys, os, json, math, base64, io, time
HERE=os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0,HERE)
from playwright.sync_api import sync_playwright
ARGS=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-gpu-sandbox']
OUT=os.path.join(HERE,'out')+'/'
os.makedirs(OUT,exist_ok=True)
HTML=os.environ.get('TRAZO_HTML',os.path.abspath(os.path.join(HERE,'..','..','index.html')))   # la app publicada en la raíz del repositorio
RES=[]            # (grupo, nombre, ok, detalle)
ERRS=[]
def check(group, name, cond, detail=''):
    RES.append((group, name, bool(cond), str(detail)[:200]))
    if not cond: print('  FALLA [%s] %s  %s' % (group, name, str(detail)[:300]))
    return bool(cond)
HELP = r'''
(()=>{
const t=__trazo, A=t.App;
window.T={
  P(){return A.painter},
  comp(relief){const e=A.painter.exportPixels(1,!!relief,false);return e},
  hash(relief,fx){const e=A.painter.exportPixels(0.25,!!relief,!!fx);let s=0;for(let i=0;i<e.px.length;i+=4)s=(s+e.px[i]+e.px[i+1]*3+e.px[i+2]*7+(i&1023))%2147483647;return s},
  px(x,y){const P=A.painter;const e=P.exportPixels(1,false,false);const i=(Math.round(y)*P.w+Math.round(x))*4;return [e.px[i],e.px[i+1],e.px[i+2],e.px[i+3]]},
  lpx(li,x,y,kind){const P=A.painter;P._settleAll();const d=P.readLayer(P.layers[li],kind||'c');const i=(Math.round(y)*P.w+Math.round(x))*4;const r=[d[i],d[i+1],d[i+2],d[i+3]];P.freeTemp();return r},
  // estadísticas de los píxeles pintados (alfa>thr) de una capa: caja, centroide y cuenta
  stats(li,thr,box){const P=A.painter;P._settleAll();const d=P.readLayer(P.layers[li==null?P.active:li],'c');thr=thr==null?8:thr;let n=0,sx=0,sy=0,sw=0,x0=1e9,y0=1e9,x1=-1,y1=-1;
    const bx=box||[0,0,P.w,P.h];
    for(let y=bx[1];y<bx[3];y++)for(let x=bx[0];x<bx[2];x++){const a=d[(y*P.w+x)*4+3];if(a>thr){n++;sx+=x*a;sy+=y*a;sw+=a;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}}
    P.freeTemp();return {n,cx:sw?sx/sw+0.5:0,cy:sw?sy/sw+0.5:0,x0,y0,x1:x1+1,y1:y1+1}},
  cols(li,x0,x1,thr){const P=A.painter;P._settleAll();const d=P.readLayer(P.layers[li==null?P.active:li],'c');thr=thr==null?8:thr;const out=[];
    for(let x=x0;x<x1;x++){let c=0,sy=0;for(let y=0;y<P.h;y++){if(d[(y*P.w+x)*4+3]>thr){c++;sy+=y;}}out.push([c,c?sy/c+0.5:0]);}P.freeTemp();return out},
  d2s(x,y){const q=t.d2s(x,y);const r=A.cv.getBoundingClientRect();return [q.x+r.left,q.y+r.top]},
  clear(){const P=A.painter;P._settleAll();while(P.layers.length>1)P.deleteLayer(P.layers.length-1);P.clearLayer(0);P.deselect();if(P.xf)P.cancelXf();
    const L=P.layers[0];L.opacity=1;L.blend=0;L.visible=true;L.lock=false;L.clip=false;if(L.maskL)P.removeMask(0,false);P.maskEdit=false;P.setActive(0);P.sym=null;P.dry=false;A.sym.mode='';
    A.view.flipX=false;A.setTool('paint');t.fitView();t.requestFrame();},
  gl(){return A.G.gl.getError()},
  snap(relief,fx){T._snap=A.painter.exportPixels(0.5,!!relief,!!fx).px.slice();return T._snap.length},
  cmp(relief,fx){const e=A.painter.exportPixels(0.5,!!relief,!!fx).px,s=T._snap;if(!s||s.length!==e.length)return 999;let m=0;for(let i=0;i<e.length;i++){const d=Math.abs(e[i]-s[i]);if(d>m)m=d;}return m},
  st(){const P=A.painter;return {undo:P.undo.length,redo:P.redo.length,n:P.layers.length,active:P.active,tool:A.tool,w:P.w,h:P.h,gl:A.G.gl.getError()}},
  async b64(blob){const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)},
  pen(type,x,y,p,o){o=o||{};const cv=document.getElementById('view');const ev=new PointerEvent(type,Object.assign({bubbles:true,cancelable:true,pointerId:o.id||7,pointerType:o.ptype||'pen',isPrimary:true,clientX:x,clientY:y,pressure:type==='pointerup'?0:p,button:0,buttons:type==='pointerup'?0:(type==='pointermove'&&o.hover?0:1)},o.init||{}));
    if(o.t!=null)Object.defineProperty(ev,'timeStamp',{value:o.t});
    if(o.coal){ev.getCoalescedEvents=()=>o.coal.map((c,j)=>{const ce=new PointerEvent('pointermove',{pointerId:o.id||7,pointerType:'pen',clientX:c[0],clientY:c[1],pressure:c[2],buttons:1});if(o.t!=null&&!o.sameT)Object.defineProperty(ce,'timeStamp',{value:o.t-(o.coal.length-1-j)*4.17});else if(o.sameT)Object.defineProperty(ce,'timeStamp',{value:o.t});return ce})}
    if(o.pred){ev.getPredictedEvents=()=>o.pred.map(c=>new PointerEvent('pointermove',{pointerId:o.id||7,pointerType:'pen',clientX:c[0],clientY:c[1],pressure:c[2],buttons:1}))}
    cv.dispatchEvent(ev);},
  // dt: milisegundos entre muestras (4.17 = 240 Hz, como el Apple Pencil)
  stroke(pts,o){o=Object.assign({},o||{});const dt=o.dt||4.17,t0=Math.max(performance.now(),T._t||0)+20;const at=i=>Object.assign({},o,{t:t0+i*dt});
    T.pen('pointerdown',pts[0][0],pts[0][1],pts[0][2],at(0));for(let i=1;i<pts.length;i++)T.pen('pointermove',pts[i][0],pts[i][1],pts[i][2],at(i));
    if(!o.noup){const l=o.upAt||pts[pts.length-1];T.pen('pointerup',l[0],l[1],0,at(pts.length));}T._t=t0+(pts.length+1)*dt;},
  // trazo en coordenadas del documento
  dstroke(pts,o){T.stroke(pts.map(p=>{const q=T.d2s(p[0],p[1]);return [q[0],q[1],p[2]==null?0.6:p[2]]}),o)},
  touch(type,id,x,y,w){const cv=document.getElementById('view');cv.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:id,pointerType:'touch',clientX:x,clientY:y,width:w||24,height:w||24,pressure:type==='pointerup'?0:0.5,button:0,buttons:type==='pointerup'?0:1}))},
  view1(){A.view.s=1;A.view.r=0;A.view.tx=0;A.view.ty=70;A.view.flipX=false;t.requestFrame();},
  brush(id,color,ov){A.setBrush(id);if(color)A.setColor(t.hex2rgb(color));if(ov){for(const k in ov)A.setOv(k,ov[k]);}},
  resetOv(){A.ov={};},
  // imagen del lienzo recién pintado (sin depender de cuándo presenta la pantalla el navegador)
  grab(){t.frame();const cv=A.cv,c=document.createElement('canvas');c.width=cv.width;c.height=cv.height;c.getContext('2d').drawImage(cv,0,0);return [c.toDataURL('image/png'),cv.width/cv.clientWidth];},
};
})()
'''
class Sess:
    def __init__(self, w=1180, h=820, dpr=1, html=HTML, touch=True, engine=None):
        self.pw = sync_playwright().start()
        self.engine = engine or os.environ.get('TRAZO_ENGINE', 'chrome')
        self.b = self.pw.webkit.launch() if self.engine == 'webkit' else self.pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        self.ctx = self.b.new_context(viewport={'width':w,'height':h}, device_scale_factor=dpr, has_touch=touch, accept_downloads=True)
        self.pg = self.ctx.new_page(); self.logs=[]
        # se ignoran dos avisos que no son de la app: uno de rendimiento del controlador gráfico y el que da el motor de Safari
        # al abrir el archivo directamente (file://), porque así no puede leer el manifiesto; servida por https no aparece
        skip = ('ReadPixels', 'Origin null is not allowed')
        self.pg.on('console', lambda m: self.logs.append(m.type+': '+m.text) if m.type in ('error',) and not any(k in m.text for k in skip) else None)
        self.pg.on('pageerror', lambda e: self.logs.append('PAGEERROR: '+str(e)))
        self.html=html; self.load()
    def load(self):
        self.pg.goto('file://'+self.html)
        self.pg.wait_for_function('!document.querySelector("#boot")', timeout=90000)
        self.pg.evaluate(HELP); self.pg.wait_for_timeout(200)
    def ev(self, js, arg=None): return self.pg.evaluate(js, arg)
    def wait(self, ms): self.pg.wait_for_timeout(ms)
    def grab(self):
        """Imagen del lienzo (solo la pintura y sus guías, sin paneles) pintada en el momento; devuelve (imagen, píxeles por punto de pantalla)."""
        from PIL import Image
        d,k=self.pg.evaluate('()=>T.grab()'); return Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGB'), k
    def snap(self):
        """Captura de pantalla con el último cuadro ya pintado (el motor de Safari presenta el lienzo un cuadro más tarde)."""
        self.pg.evaluate('async()=>{if(window.__trazo)__trazo.requestFrame();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,90))));}')
        return self.pg.screenshot()
    def errs(self):
        e=self.logs[:]; self.logs.clear(); return e
    def close(self):
        try: self.b.close()
        finally: self.pw.stop()
def line(x0,y0,x1,y1,n=40,p=0.6): return [[x0+(x1-x0)*i/n, y0+(y1-y0)*i/n, p] for i in range(n+1)]
def report(path):
    tot=len(RES); bad=[r for r in RES if not r[2]]
    by={}
    for g,n,ok,d in RES: by.setdefault(g,[0,0]); by[g][0]+=1; by[g][1]+= (1 if ok else 0)
    lines=['Comprobaciones: %d · correctas: %d · fallos: %d' % (tot, tot-len(bad), len(bad)),'']
    for g,(a,b) in by.items(): lines.append('%-34s %3d / %3d' % (g,b,a))
    if bad:
        lines.append(''); lines.append('FALLOS:')
        for g,n,ok,d in bad: lines.append(' - [%s] %s  %s' % (g,n,d))
    open(path,'w',encoding='utf-8').write('\n'.join(lines)+'\n')
    json.dump(RES, open(path.replace('.txt','.json'),'w'), ensure_ascii=False)
    print('\n'.join(lines))
