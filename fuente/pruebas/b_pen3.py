"""Versión 0.3, tanda B: calibración, vista previa, giro del lápiz, dedo con función propia, gestos, regla y retoque."""
from lib import *
G='Lápiz y gestos (0.3)'
def run(S):
    ev=S.ev; g=G+(' (motor de Safari)' if S.engine=='webkit' else '')
    DEF='()=>{const s=__trazo.App.set;s.finger=false;s.fingerDo="";s.gest={tap2:"undo",tap3:"redo",tap4:"chrome",dbl:"none"};s.holdPick=true;s.pMax=1;s.pGamma=0.7;s.pFloor=0.03;s.palmW=100;s.fam={};s.twist=true;__trazo.App.penSeen=true;__trazo.App.penPressure=true;__trazo.App.penTwist=false;__trazo.In.penT=-1e9;T._t=0;__trazo.Ruler.set("");}'
    ev('async()=>{await __trazo.newDoc({w:1200,h:900,surface:"lino-medio",name:"Gestos"});T.view1();T.resetOv();}'); S.wait(200); ev(DEF)
    tapN='([n])=>{const ids=[61,62,63,64].slice(0,n);ids.forEach((id,i)=>T.touch("pointerdown",id,400+i*70,500));ids.forEach((id,i)=>T.touch("pointerup",id,400+i*70,500));}'
    # ---- gestos configurables ----
    ev('()=>{T.brush("oleo-plano","#1d4e9e");T.dstroke(%s);__trazo.In.penT=-1e9;}'%json.dumps(line(200,300,700,340,40,0.8))); S.wait(80); u=ev('()=>T.P().undo.length')
    ev(tapN,[2]); check(g,'gestos: dos dedos deshacen (de fábrica)', ev('()=>T.P().undo.length')==u-1)
    ev(tapN,[3]); check(g,'gestos: tres dedos rehacen (de fábrica)', ev('()=>T.P().undo.length')==u)
    ev('()=>{__trazo.App.set.gest.tap2="fit";__trazo.App.view.s=3;__trazo.App.view.tx=-500;}'); ev(tapN,[2]); v=ev('()=>__trazo.App.view')
    check(g,'gestos: dos dedos pueden ajustar a la pantalla en vez de deshacer', v['s']<1 and ev('()=>T.P().undo.length')==u, v)
    ev('()=>{__trazo.App.set.gest.tap3="flip";}'); ev(tapN,[3]); check(g,'gestos: tres dedos pueden poner la vista en espejo', ev('()=>__trazo.App.view.flipX')==True); ev(tapN,[3])
    ev('()=>{__trazo.App.set.gest.tap4="erase";}'); ev(tapN,[4]); check(g,'gestos: cuatro dedos pueden alternar la goma', ev('()=>__trazo.App.tool')=='erase'); ev(tapN,[4]); 
    ev('()=>{__trazo.App.set.gest.tap2="none";}'); ev(tapN,[2]); check(g,'gestos: un toque puede quedar sin función', ev('()=>T.P().undo.length')==u and ev('()=>__trazo.App.tool')=='paint')
    dbl='()=>{const t=performance.now();const f=(dt)=>{const d=new PointerEvent("pointerdown",{bubbles:true,cancelable:true,pointerId:71,pointerType:"touch",clientX:600,clientY:500,width:24,height:24,pressure:.5,buttons:1});Object.defineProperty(d,"timeStamp",{value:t+dt});document.getElementById("view").dispatchEvent(d);const u=new PointerEvent("pointerup",{bubbles:true,cancelable:true,pointerId:71,pointerType:"touch",clientX:600,clientY:500});Object.defineProperty(u,"timeStamp",{value:t+dt+60});document.getElementById("view").dispatchEvent(u);};f(0);f(200);}'
    ev('()=>{T.view1();__trazo.App.view.s=2.5;}'); ev(dbl); check(g,'gestos: el doble toque no hace nada si no se configura', ev('()=>__trazo.App.view.s')==2.5)
    ev('()=>{__trazo.App.set.gest.dbl="fit";}'); ev(dbl); check(g,'gestos: doble toque con un dedo ajusta a la pantalla', ev('()=>__trazo.App.view.s')<1)
    ev('()=>__trazo.UI.openPanel("gestures")'); S.wait(120); r=ev('()=>({sel:[...document.querySelectorAll("#panel select")].map(s=>s.value),opts:document.querySelector("#g-tap2").options.length,seg:[...document.querySelectorAll("#panel .seg button")].map(b=>b.textContent)})')
    check(g,'panel de gestos: muestra lo elegido para cada toque', r['sel']==['none','flip','erase','fit'] and r['opts']==8 and r['seg']==['Mueve','Pinta','Difumina','Borra'], r)
    ev('()=>{const s=document.querySelector("#g-tap2");s.value="redo";s.dispatchEvent(new Event("change"));}'); check(g,'panel de gestos: cambiar un toque se guarda', ev('()=>__trazo.App.set.gest.tap2')=='redo' and '"tap2":"redo"' in ev('()=>localStorage.getItem("trazo.set")'))
    ev('()=>{[...document.querySelectorAll("#panel .seg button")].find(b=>b.textContent==="Borra").click()}'); S.wait(100)
    check(g,'panel de gestos: elegir «Borra» para el dedo', ev('()=>[__trazo.App.set.fingerDo,__trazo.App.set.finger]')==['erase',False])
    ev('()=>{[...document.querySelectorAll("#panel button")].find(b=>b.textContent.startsWith("Volver a los gestos")).click();__trazo.UI.closePanel()}'); ev(DEF)
    # ---- dedo con función propia ----
    fing='(pts)=>{T._t=0;const q=pts.map(p=>T.d2s(p[0],p[1]));T.touch("pointerdown",81,q[0][0],q[0][1]);for(let i=1;i<q.length;i++)T.touch("pointermove",81,q[i][0],q[i][1]);T.touch("pointerup",81,q[q.length-1][0],q[q.length-1][1]);}'
    ev('()=>{T.clear();T.view1();const P=T.P();const c=__trazo.docCanvas();c.fillStyle="#fff";c.fillRect(200,200,600,400);P.setSelection(c.canvas,[200,200,800,600],false);P.fillArea([0.8,0.2,0.1],false);P.deselect();T.brush("oleo-plano","#1d4e9e");}')
    ev('()=>{__trazo.App.set.fingerDo="erase";}'); ev(fing,line(250,400,750,400,40)); S.wait(80)
    a=ev('()=>T.lpx(0,500,400)'); check(g,'dedo «Borra»: el dedo borra sin cambiar de herramienta', a[3]<60 and ev('()=>__trazo.App.tool')=='paint', a)
    ev('()=>{T.dstroke(%s);__trazo.In.penT=-1e9;}'%json.dumps(line(250,300,750,300,40,0.8))); S.wait(80); b=ev('()=>T.lpx(0,500,300)')
    check(g,'dedo «Borra»: el lápiz sigue pintando', b[0]<150 and b[3]==255, b)
    ev('()=>{T.P().doUndo();T.P().doUndo();__trazo.App.set.fingerDo="smudge";T.dstroke(%s);__trazo.In.penT=-1e9;T.snap();}'%json.dumps(line(250,250,750,250,40,0.9))); S.wait(80)
    ev(fing,[[500,220+i*4,0.5] for i in range(60)]); S.wait(100); df=ev('()=>T.cmp()'); m=ev('()=>T.lpx(0,500,320)')
    check(g,'dedo «Difumina»: el dedo arrastra y mezcla la pintura', df>15 and m[3]>200 and ev('()=>__trazo.App.tool')=='paint', [df,m])
    ev('()=>{__trazo.App.set.fingerDo="";T.view1();}'); v0=ev('()=>__trazo.App.view.tx'); ev(fing,line(600,700,700,700,10)); 
    check(g,'dedo «Mueve»: el dedo desplaza el lienzo', ev('()=>__trazo.App.view.tx')-v0>60)
    # ---- giro del lápiz (Apple Pencil Pro) ----
    def tw(deg,on=True):
        ev('([d,on])=>{T.clear();T.view1();__trazo.App.set.twist=on;__trazo.App.penTwist=false;T.brush("oleo-plano","#203060",{size:60});T.dstroke(%s,{init:{twist:d}});__trazo.In.penT=-1e9;}'%json.dumps(line(250,400,750,400,60,0.9)),[deg,on]); S.wait(80)
        st=ev('()=>T.stats(0,60,[400,300,600,500])'); return st['y1']-st['y0']
    h90=tw(90); h1=tw(1); hoff=tw(90,False); h0=tw(0)
    check(g,'giro del lápiz: girar el Pencil Pro gira la punta plana (%d → %d px de alto)'%(h1,h90), abs(h90-h1)>=20, [h1,h90])
    check(g,'giro del lápiz: apagado, la punta sigue la dirección del trazo', abs(hoff-h0)<=4 and abs(hoff-h90)>=20, [hoff,h0])
    ev(DEF)
    # ---- regla ----
    wob=[[250+i*5, 380+25*math.sin(i/6.0), 0.7] for i in range(101)]
    def ruled(mode,a,b,pts=wob):
        ev('([m,a,b,pts])=>{T.clear();T.view1();const R=__trazo.Ruler;R.set(m);R.a=a;R.b=b;T.brush("estilografo-0-8","#000000");T.dstroke(pts);__trazo.In.penT=-1e9;}',[mode,a,b,pts]); S.wait(80)
        return ev('''()=>{const P=T.P();P._settleAll();const d=P.readLayer(P.layers[0],'c');const o=[];for(let y=0;y<P.h;y+=1)for(let x=0;x<P.w;x+=1){if(d[(y*P.w+x)*4+3]>150)o.push(x+0.5,y+0.5);}P.freeTemp();return o}''')
    def devline(pts,a,b):
        ux,uy=b[0]-a[0],b[1]-a[1]; l=math.hypot(ux,uy); ux/=l; uy/=l
        return max(abs((pts[i]-a[0])*(-uy)+(pts[i+1]-a[1])*ux) for i in range(0,len(pts),2))
    ev('()=>{T.clear();T.view1();__trazo.Ruler.set("");T.brush("estilografo-0-8","#000000");T.dstroke(%s);__trazo.In.penT=-1e9;}'%json.dumps(wob)); S.wait(60); free=ev('()=>{const s=T.stats(0,150);return s.y1-s.y0}')
    p=ruled('line',[200,300],[900,400]); d=devline(p,[200,300],[900,400])
    check(g,'sin regla, el mismo trazo ondula (%d px de alto)'%free, free>45, free)
    check(g,'regla recta: un trazo tembloroso queda sobre la regla (desvío %.2f px)'%d, len(p)>800 and d<4.0, [len(p),d])
    p=ruled('par',[200,300],[900,400]); d=devline(p,[250,380],[950,480])
    check(g,'regla de paralelas: el trazo sale paralelo a la regla desde donde empieza', len(p)>800 and d<4.0, [len(p),d])
    arc=[[600+200*math.cos(i/60.0*3.0)+12*math.sin(i), 450+200*math.sin(i/60.0*3.0)+10*math.cos(i*1.7), 0.7] for i in range(61)]
    p=ruled('circ',[600,450],[750,450],arc); rr=[math.hypot(p[i]-600,p[i+1]-450) for i in range(0,len(p),2)]
    check(g,'regla de círculo: el trazo queda sobre el círculo (radio 150 ± %.2f)'%max(abs(r-150) for r in rr), len(p)>400 and max(abs(r-150) for r in rr)<4.4, len(p))
    ray=[[700+i*4, 500+i*2+15*math.sin(i/3.0), 0.7] for i in range(60)]
    p=ruled('vp',[300,300],[0,0],ray); d=devline(p,[300,300],[700,500])
    check(g,'regla de fuga: el trazo apunta al punto de fuga', len(p)>300 and d<4.0, [len(p),d])
    ev('()=>{T.clear();T.view1();const R=__trazo.Ruler;R.set("line");R.a=[300,300];R.b=[900,300];__trazo.requestFrame();}'); S.wait(120)
    check(g,'regla: se dibuja sobre el lienzo con sus dos puntos', ev('()=>document.getElementById("gov").style.display')=='block')
    u=ev('()=>T.P().undo.length'); ev('()=>{const a=T.d2s(900,300),b=T.d2s(900,600);T.pen("pointerdown",a[0],a[1],.5);T.pen("pointermove",(a[0]+b[0])/2,(a[1]+b[1])/2,.5);T.pen("pointermove",b[0],b[1],.5);T.pen("pointerup",b[0],b[1],0);__trazo.In.penT=-1e9;}')
    rb=ev('()=>__trazo.Ruler.b'); check(g,'regla: arrastrar un punto la mueve y no pinta', abs(rb[0]-900)<1 and abs(rb[1]-600)<1 and ev('()=>T.P().undo.length')==u, rb)
    ev('()=>{const a=T.d2s(300,300);T.touch("pointerdown",91,a[0],a[1]);T.touch("pointermove",91,a[0]+100,a[1]);T.touch("pointerup",91,a[0]+100,a[1]);}')
    ra=ev('()=>__trazo.Ruler.a'); check(g,'regla: los puntos también se mueven con el dedo', abs(ra[0]-400)<1.5, ra)
    ev('()=>{__trazo.UI.openPanel("guides")}'); S.wait(100); r=ev('()=>[...document.querySelectorAll("#panel .seg")][1]&&[...[...document.querySelectorAll("#panel .seg")][1].querySelectorAll("button")].map(b=>[b.textContent,b.classList.contains("on")])')
    check(g,'regla: se elige en «Simetría y guías»', r and ['Recta',True] in r and len(r)==5, r)
    ev('()=>{[...[...document.querySelectorAll("#panel .seg")][1].querySelectorAll("button")][0].click();__trazo.UI.closePanel();__trazo.requestFrame();}'); S.wait(120)
    check(g,'regla: al quitarla desaparece y el trazo vuelve a ser libre', ev('()=>__trazo.Ruler.mode')=='' and ev('()=>document.getElementById("gov").style.display')=='none')
    # ---- calibración ----
    c=ev('()=>__trazo.Calib.compute(Array(40).fill(0.12),Array(40).fill(0.7),120)')
    check(g,'calibración: calcula fuerza máxima, sensibilidad y ancho de la mano', c['pMax']==0.7 and abs(c['pGamma']-0.68)<0.02 and c['palmW']==90, c)
    c2=ev('()=>__trazo.Calib.compute([],[],0)'); check(g,'calibración: sin datos deja los valores de fábrica', c2=={'pMax':1,'pGamma':0.7,'pFloor':0.03,'palmW':100}, c2)
    ev('()=>__trazo.UI.calibrate()'); S.wait(150)
    cal='''([p,touchW])=>{const cv=document.querySelector(".calcv"),r=cv.getBoundingClientRect();const f=(type,x,y,pr,pt,w)=>cv.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:pt==="touch"?95:7,pointerType:pt,clientX:r.left+x,clientY:r.top+y,pressure:pr,buttons:type==="pointerup"?0:1,width:w||1,height:w||1}));
      if(touchW)f("pointerdown",300,150,0.5,"touch",touchW);f("pointerdown",40,60,p,"pen");for(let i=1;i<30;i++)f("pointermove",40+i*10,60+i,p+0.001*(i%3),"pen");f("pointerup",340,90,0,"pen");if(touchW)f("pointerup",300,150,0,"touch",touchW);}'''
    nxt='()=>{document.querySelector("#overlay .mact .btn.pri").click()}'
    ev(cal,[0.1,0]); ev(nxt); S.wait(60); t2=ev('()=>document.querySelector(".calstep").textContent')
    ev(cal,[0.6,0]); ev(nxt); S.wait(60); t3=ev('()=>[document.querySelector(".calstep").textContent,document.querySelector("#overlay .mact .btn.pri").textContent]')
    ev(cal,[0.3,130]); ev(nxt); S.wait(150); s=ev('()=>({pMax:__trazo.App.set.pMax,g:__trazo.App.set.pGamma,pw:__trazo.App.set.palmW,open:!document.getElementById("overlay").hidden,ls:localStorage.getItem("trazo.set")})')
    check(g,'calibración: el asistente pasa por los tres pasos', t2.startswith('Paso 2') and t3[0].startswith('Paso 3') and t3[1]=='Guardar', [t2,t3])
    check(g,'calibración: guarda la fuerza máxima, la sensibilidad y el ancho de la mano medidos', s['pMax']==0.6 and 0.6<s['g']<0.75 and s['pw']==98 and not s['open'] and '"pMax":0.6' in s['ls'], {k:s[k] for k in ('pMax','g','pw','open')})
    pm=ev('()=>[__trazo.pressureMap(0.6),__trazo.pressureMap(0.1)]'); check(g,'calibración: tu trazo fuerte ya da el 100 % y el suave un 30 %', abs(pm[0]-1)<1e-6 and abs(pm[1]-0.3)<0.03, pm)
    ev(DEF); ev('()=>__trazo.UI.calibrate()'); S.wait(100)
    ev('''()=>{const cv=document.querySelector(".calcv"),r=cv.getBoundingClientRect();const f=(type,x,y)=>cv.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:1,pointerType:"mouse",clientX:r.left+x,clientY:r.top+y,pressure:type==="pointerup"?0:0.5,buttons:type==="pointerup"?0:1}));f("pointerdown",40,60);for(let i=1;i<30;i++)f("pointermove",40+i*10,60);f("pointerup",340,60);}''')
    ev(nxt); ev(nxt); ev(nxt); S.wait(120); check(g,'calibración: sin lápiz con presión no cambia nada', ev('()=>[__trazo.App.set.pMax,__trazo.App.set.pGamma]')==[1,0.7] and ev('()=>document.getElementById("overlay").hidden'))
    ev('()=>{__trazo.App.set.fam={lap:0.5};}'); pm=ev('()=>[__trazo.pressureMap(0.2),__trazo.pressureMap(0.2,"lap"),__trazo.pressureMap(0.2,"ole")]')
    check(g,'ajuste por familia: los lápices pueden ser más sensibles que el resto', pm[1]>pm[0]+0.1 and pm[2]==pm[0], pm)
    ev(DEF); ev('()=>{__trazo.App.set.palmW=60;__trazo.In.penT=performance.now()-500;T.view1();}'); v0=ev('()=>__trazo.App.view.tx')
    ev('()=>{T.touch("pointerdown",96,700,600,70);for(let k=1;k<8;k++)T.touch("pointermove",96,700+k*9,600,70);T.touch("pointerup",96,763,600,70)}')
    check(g,'calibración: con el ancho de mano medido (60 px) se ignora un contacto de 70 px', ev('()=>__trazo.App.view.tx')==v0); ev(DEF)
    # ---- vista previa al acercar el lápiz ----
    ev('()=>{T.clear();T.view1();T.brush("oleo-plano","#c02040");const a=T.d2s(500,300);T.pen("pointermove",a[0],a[1],0,{hover:true});}')
    c=ev('()=>{const c=document.getElementById("cursor");return [c.style.display,c.style.backgroundColor,c.style.transform,parseFloat(c.style.width),__trazo.App.curBrush().size*__trazo.App.view.s]}')
    check(g,'vista previa: al acercar el lápiz se ve el color del pincel', c[0]=='block' and '192, 32, 64' in c[1] and abs(c[3]-c[4])<0.6, c)
    check(g,'vista previa: muestra la forma aplanada de la punta', 'scale(1,' in c[2] and float(c[2].split('scale(1,')[1].rstrip(')'))<0.9, c[2])
    ev('()=>{T.brush("lapiz-6b","#202020");const a=T.d2s(500,300);T.pen("pointermove",a[0],a[1],0,{hover:true,init:{tiltX:0,tiltY:0}});}'); u=ev('()=>document.getElementById("cursor").style.transform')
    ev('()=>{const a=T.d2s(500,300);T.pen("pointermove",a[0],a[1],0,{hover:true,init:{tiltX:80,tiltY:0}});}'); t=ev('()=>document.getElementById("cursor").style.transform')
    sc=lambda x: float(x.split('scale(1,')[1].rstrip(')'))
    check(g,'vista previa: al tumbar el lápiz la marca se alarga', sc(t)<sc(u)-0.2, [u,t])
    ev('()=>{__trazo.App.setTool("erase");const a=T.d2s(500,300);T.pen("pointermove",a[0],a[1],0,{hover:true});}'); check(g,'vista previa: con la goma no muestra color', ev('()=>document.getElementById("cursor").style.backgroundColor') in ('transparent','rgba(0, 0, 0, 0)')); ev('()=>__trazo.App.setTool("paint")')
    # ---- retocar el último trazo ----
    ev('()=>{T.clear();T.view1();T.brush("estilografo-0-8","#000000");T.dstroke(%s);__trazo.In.penT=-1e9;}'%json.dumps([[250+i*5, 400+14*math.sin(i/2.0), 0.7] for i in range(101)])); S.wait(80)
    def rough(): 
        c=ev('()=>T.cols(0,300,700,150)'); ys=[x[1] for x in c if x[0]]; return sum(abs(ys[i+1]-ys[i]) for i in range(len(ys)-1))/max(1,len(ys))
    r0=rough(); u=ev('()=>T.P().undo.length'); ev('()=>__trazo.UI.retouch()'); S.wait(80)
    check(g,'retocar: abre su barra con suavizar, grosor, enderezar y color', ev('()=>document.querySelector("#ctx .cttl").textContent')=='Retocar el trazo' and ev('()=>document.querySelectorAll("#ctx input[type=range]").length')==2 and ev('()=>document.querySelectorAll("#ctx button").length')==3)
    ev('()=>{const i=document.querySelectorAll("#ctx input[type=range]")[0];i.value=1;i.dispatchEvent(new Event("input"));}'); S.wait(250); r1=rough()
    check(g,'retocar: «Suavizar» calma el trazo ya hecho (%.2f → %.2f)'%(r0,r1), r1<r0*0.45 and ev('()=>T.P().undo.length')==u, [r0,r1])
    w0=ev('()=>T.stats(0,150).n'); ev('()=>{const i=document.querySelectorAll("#ctx input[type=range]")[1];i.value=2;i.dispatchEvent(new Event("input"));}'); S.wait(250); w1=ev('()=>T.stats(0,150).n')
    check(g,'retocar: «Grosor» engrosa el trazo sin rehacerlo a mano', w1>w0*1.5 and ev('()=>T.P().undo.length')==u, [w0,w1])
    ev('()=>{[...document.querySelectorAll("#ctx button")].find(b=>b.textContent==="Enderezar").click()}'); S.wait(250)
    cols=ev('()=>T.cols(0,270,730,150)'); dev=max(abs(c[1]-cols[0][1]-(cols[-1][1]-cols[0][1])*i/(len(cols)-1)) for i,c in enumerate(cols) if c[0])
    check(g,'retocar: «Enderezar» lo deja recto', dev<0.8, dev)
    ev('()=>{__trazo.App.setColor([0.9,0.1,0.1]);[...document.querySelectorAll("#ctx button")].find(b=>b.textContent.startsWith("Usar el color")).click()}'); S.wait(250); px=ev('()=>T.lpx(0,500,Math.round(%f))'%cols[230][1])
    check(g,'retocar: cambia el color del trazo', px[0]>180 and px[1]<70 and ev('()=>T.P().undo.length')==u, px)
    ev('()=>{[...document.querySelectorAll("#ctx button")].find(b=>b.textContent==="Listo").click()}'); check(g,'retocar: «Listo» cierra la barra', ev('()=>document.getElementById("ctx").hidden'))
    ev('()=>{T.P().addLayer();document.getElementById("toast").textContent="";__trazo.UI.retouch()}'); check(g,'retocar: si ya hiciste otra cosa, avisa que no se puede', 'último trazo' in ev('()=>document.getElementById("toast").textContent') and ev('()=>document.getElementById("ctx").hidden'))
    ev('()=>{T.dstroke(%s);__trazo.In.penT=-1e9;}'%json.dumps(line(300,600,600,620,30,0.7))); S.wait(60); ev('()=>__trazo.UI.retouch()'); ev('()=>{T.dstroke(%s);__trazo.In.penT=-1e9;}'%json.dumps(line(300,700,600,720,30,0.7))); S.wait(60)
    check(g,'retocar: empezar otro trazo cierra el retoque y pinta normal', ev('()=>document.getElementById("ctx").hidden') and ev('()=>T.stats(T.P().active,60,[250,680,650,740]).n')>300)
    ev(DEF); ev('()=>{T.clear();T.resetOv();}')
    er=S.errs(); check(g,'sin errores de WebGL ni de JavaScript', ev('()=>T.gl()')==0 and not er, er)
if __name__=='__main__':
    for e in (['chrome'] if len(sys.argv)<2 else sys.argv[1:]):
        S=Sess(engine=e)
        try: run(S)
        finally:
            print(e, S.errs()); S.close()
    report(OUT+'r_pen3.txt')
