"""Lápiz: precisión del trazo, presión, inclinación, predicción y rechazo de palma."""
from lib import *
G='Lápiz y precisión'
def run(S):
    ev=S.ev
    ev('()=>{T.clear();T.view1();__trazo.App.set.finger=true;__trazo.App.penSeen=false;}')
    # 1-3: toque inmediato y punto exacto
    ev('()=>{T.brush("estilografo-0-5","#000000")}')
    p=ev('()=>T.d2s(300,200)')
    ev('([x,y])=>T.pen("pointerdown",x,y,0.5)',p)
    check(G,'la marca aparece al tocar, antes de mover', ev('()=>__trazo.In.draw&&__trazo.In.draw.st.count>=1'))
    ev('([x,y])=>T.pen("pointerup",x,y,0)',p); S.wait(60)
    st=ev('()=>T.stats(0)')
    check(G,'un toque deja un punto', st['n']>=6, st)
    check(G,'el punto cae justo bajo la punta (error < 0.6 px)', abs(st['cx']-300)<0.6 and abs(st['cy']-200)<0.6, st)
    # toque muy suave con lápiz de grafito
    ev('()=>{T.clear();T.view1();T.brush("lapiz-hb","#202020")}')
    ev('([x,y])=>{T.pen("pointerdown",x,y,0.04);T.pen("pointerup",x,y,0)}',ev('()=>T.d2s(400,260)')); S.wait(50)
    st=ev('()=>T.stats(0,2)')
    check(G,'un toque muy suave (4 % de presión) también marca', st['n']>=3 and abs(st['cx']-400)<1 and abs(st['cy']-260)<1, st)
    # 5-8: recta horizontal a 240 Hz
    ev('()=>{T.clear();T.view1();T.brush("estilografo-0-5","#000000")}')
    ev('()=>T.dstroke(%s)' % json.dumps(line(200,300,800,300,150)))
    S.wait(60); st=ev('()=>T.stats(0)'); cols=ev('()=>T.cols(0,205,795)')
    check(G,'la recta empieza donde tocó el lápiz', abs(st['x0']-198)<=1.5, st)
    check(G,'la recta termina donde se levantó el lápiz', abs(st['x1']-802)<=1.5, st)
    dev=max(abs(c[1]-300) for c in cols); gaps=sum(1 for c in cols if c[0]==0)
    check(G,'la recta no se desvía (máx %.2f px)'%dev, dev<0.6, dev)
    check(G,'la recta no tiene huecos', gaps==0, gaps)
    # 9: el final llega al punto donde se levantó aunque no hubiera evento de movimiento
    ev('()=>{T.clear();T.view1();}')
    pts=line(200,400,700,400,120); a=ev('()=>T.d2s(200,400)'); b=ev('()=>T.d2s(700,400)'); c=ev('()=>T.d2s(712,400)')
    ev('([pts,up])=>T.stroke(pts.map(p=>{const q=T.d2s(p[0],p[1]);return [q[0],q[1],0.6]}),{upAt:up})',[pts,c]); S.wait(50)
    st=ev('()=>T.stats(0)')
    check(G,'el trazo alcanza el punto exacto donde se levantó el lápiz', abs(st['x1']-714)<=1.5, st)
    # 10: trazo rápido con pocas muestras (60 Hz, 20 px entre puntos)
    ev('()=>{T.clear();T.view1();}')
    ev('()=>T.dstroke(%s,{dt:16.7})' % json.dumps(line(150,500,950,500,40)))
    S.wait(50); cols=ev('()=>T.cols(0,160,940)')
    check(G,'un trazo rápido sigue siendo continuo', sum(1 for c in cols if c[0]==0)==0)
    # 11: círculo, error radial
    ev('()=>{T.clear();T.view1();}')
    n=226; circ=[[600+150*math.cos(2*math.pi*i/n), 400+150*math.sin(2*math.pi*i/n), 0.6] for i in range(n+1)]
    ev('()=>T.dstroke(%s)' % json.dumps(circ)); S.wait(60)
    r=ev('''()=>{const P=T.P();P._settleAll();const d=P.readLayer(P.layers[0],'c');let n=0,se=0,mx=0;for(let y=200;y<600;y++)for(let x=400;x<800;x++){const a=d[(y*P.w+x)*4+3];if(a>128){const e=Math.hypot(x+0.5-600,y+0.5-400)-150;n++;se+=e;if(Math.abs(e)>mx)mx=Math.abs(e);}}P.freeTemp();return {n,mean:se/n,max:mx}}''')
    check(G,'un círculo queda centrado sobre su trazado (desvío %.2f px)'%abs(r['mean']), r['n']>2000 and abs(r['mean'])<0.3 and r['max']<2.6, r)
    # 12: esquina
    ev('()=>{T.clear();T.view1();T.brush("portaminas-0-5","#000000")}')
    L=line(300,300,500,300,50)+line(500,300,500,500,50)[1:]
    ev('()=>T.dstroke(%s)' % json.dumps(L)); S.wait(60)
    r=ev('''()=>{const P=T.P();P._settleAll();const d=P.readLayer(P.layers[0],'c');let best=1e9;for(let y=290;y<312;y++)for(let x=488;x<512;x++){if(d[(y*P.w+x)*4+3]>40){const e=Math.hypot(x+0.5-500,y+0.5-300);if(e<best)best=e;}}P.freeTemp();return best}''')
    check(G,'las esquinas no se redondean (a %.2f px del vértice)'%r, r<1.6, r)
    # 13-15: curva de presión
    pm=ev('()=>[0,0.02,0.05,0.1,0.2,0.4,0.6,0.8,1].map(__trazo.pressureMap)')
    check(G,'la curva de presión siempre crece', all(pm[i]<=pm[i+1] for i in range(len(pm)-1)) and abs(pm[-1]-1)<1e-6, pm)
    check(G,'presión mínima deja la marca mínima configurada', abs(pm[0]-ev('()=>__trazo.App.set.pFloor'))<1e-9, pm)
    ev('()=>{T.clear();T.view1();T.brush("plumilla-flexible","#000000")}')
    ev('()=>{T.dstroke(%s);T.dstroke(%s)}' % (json.dumps(line(200,200,700,200,120,0.15)), json.dumps(line(200,400,700,400,120,0.9)))); S.wait(60)
    c1=ev('()=>T.cols(0,300,600)')
    w=ev('''()=>{const P=T.P();P._settleAll();const d=P.readLayer(P.layers[0],'c');const f=(y0,y1)=>{let c=0;for(let y=y0;y<y1;y++)if(d[(y*P.w+450)*4+3]>40)c++;return c};const r=[f(150,250),f(350,450)];P.freeTemp();return r}''')
    check(G,'más presión, trazo más ancho (%d px frente a %d px)'%(w[0],w[1]), w[1]>=w[0]+4 and w[0]>=1, w)
    ev('()=>{T.clear();T.view1();const s=__trazo.App.set;s._g=s.pGamma;s.pGamma=0.35;}')
    ev('()=>T.dstroke(%s)' % json.dumps(line(200,200,700,200,120,0.15))); S.wait(50)
    w2=ev('''()=>{const P=T.P();P._settleAll();const d=P.readLayer(P.layers[0],'c');let c=0;for(let y=150;y<250;y++)if(d[(y*P.w+450)*4+3]>40)c++;P.freeTemp();const s=__trazo.App.set;s.pGamma=s._g;delete s._g;return c}''')
    check(G,'subir la sensibilidad engrosa el trazo suave (%d → %d px)'%(w[0],w2), w2>w[0], [w[0],w2])
    # 16: eventos agrupados (240 Hz dentro de cada evento)
    ev('()=>{T.clear();T.view1();T.brush("estilografo-0-5","#000000")}')
    r=ev('''()=>{const dg=__trazo.App.diag,n0=dg.n,e0=dg.ev;const q=(x,y)=>T.d2s(x,y);const a=q(300,300);let t=performance.now()+50;T.pen('pointerdown',a[0],a[1],0.6,{t});
      for(let k=0;k<20;k++){const c=[];for(let j=1;j<=4;j++){const x=300+(k*4+j)*3,y=300+((k*4+j)%8<4?-10:10);const s=q(x,y);c.push([s[0],s[1],0.6]);}const l=c[3];t+=16.7;T.pen('pointermove',l[0],l[1],0.6,{coal:c,t});}
      const z=q(540,310);T.pen('pointerup',z[0],z[1],0,{t:t+5});return [dg.n-n0,dg.ev-e0,dg.coal]}''')
    S.wait(50); st=ev('()=>T.stats(0)')
    check(G,'usa las 4 muestras de cada evento del lápiz', r[0]==80 and r[1]==20 and r[2], r)
    check(G,'el zigzag de las muestras intermedias queda dibujado', st['y0']<=292 and st['y1']>=308, st)
    ev('()=>{T.clear();T.view1();}')
    ev('''()=>{const q=(x,y)=>T.d2s(x,y);const a=q(300,300);let t=performance.now()+50;T.pen('pointerdown',a[0],a[1],0.6,{t});
      for(let k=0;k<20;k++){const c=[];for(let j=1;j<=4;j++){const x=300+(k*4+j)*3,y=300+((k*4+j)%8<4?-10:10);const s=q(x,y);c.push([s[0],s[1],0.6]);}const l=c[3];t+=16.7;T.pen('pointermove',l[0],l[1],0.6,{coal:c,t,sameT:true});}
      const z=q(540,310);T.pen('pointerup',z[0],z[1],0,{t:t+5});}''')
    S.wait(50); st=ev('()=>T.stats(0)')
    check(G,'si el navegador no da la hora de cada muestra, el trazo no se suaviza de más', st['y0']<=292 and st['y1']>=308, st)
    # 17-19: adelanto del trazo
    ev('()=>{T.clear();T.view1();__trazo.App.set.predict=true;}')
    pts=[ev('()=>T.d2s(%d,300)'%x)+[0.6] for x in range(300,500,5)]
    ev('(pts)=>T.stroke(pts,{noup:true})',pts); S.wait(80)
    on=ev('()=>{const c=document.getElementById("pred");return [c.style.display,!!c._on]}')
    check(G,'adelanta el trazo de tintas y lápices finos', on==['block',True], on)
    ev('([x,y])=>T.pen("pointerup",x,y,0)',pts[-1][:2]); S.wait(60)
    on=ev('()=>{const c=document.getElementById("pred");return [c.style.display,!!c._on]}')
    check(G,'el adelanto desaparece al levantar', on[1]==False, on)
    ev('()=>{__trazo.App.set.predict=false;}'); ev('(pts)=>T.stroke(pts,{noup:true})',pts); S.wait(80)
    on=ev('()=>{const c=document.getElementById("pred");return !!c._on}'); ev('([x,y])=>T.pen("pointerup",x,y,0)',pts[-1][:2])
    check(G,'con el adelanto apagado no se dibuja', on==False); ev('()=>{__trazo.App.set.predict=true;}')
    r=ev('''()=>{T.brush("estilografo-0-5","#000000");const a=T.d2s(300,360),b=T.d2s(330,360);let t=performance.now()+40;T.pen('pointerdown',a[0],a[1],0.6,{t});T.pen('pointermove',b[0],b[1],0.6,{t:t+8,pred:[[b[0]+12,b[1],0.6]]});const D=__trazo.In.draw;const r=[__trazo.App.diag.native,D.pred&&Math.round(D.pred.x-b[0])];T.pen('pointerup',b[0],b[1],0,{t:t+16});return r}''')
    check(G,'usa la predicción del sistema cuando existe', r==[True,12], r)
    # 20-21: inclinación
    ev('()=>{T.clear();T.view1();T.brush("lapiz-6b","#202020")}')
    ev('()=>{T.dstroke(%s,{init:{tiltX:6,tiltY:0}});T.dstroke(%s,{init:{tiltX:82,tiltY:0}})}' % (json.dumps(line(200,200,700,200,120,0.5)), json.dumps(line(200,400,700,400,120,0.5)))); S.wait(60)
    w=ev('''()=>{const P=T.P();P._settleAll();const d=P.readLayer(P.layers[0],'c');const f=(y0,y1)=>{let c=0;for(let y=y0;y<y1;y++)if(d[(y*P.w+450)*4+3]>10)c++;return c};const r=[f(140,260),f(340,460),__trazo.App.diag.tilt];P.freeTemp();return r}''')
    check(G,'lápiz tumbado sombrea más ancho (%d → %d px)'%(w[0],w[1]), w[1]>=w[0]*1.3, w)
    check(G,'lee la inclinación del lápiz', w[2]>0.6, w)
    ev('()=>{T.clear();T.view1();}')
    ev('()=>{T.dstroke(%s,{init:{tiltX:60,tiltY:0}})}' % json.dumps(line(200,300,700,300,120,0.5))); S.wait(40)
    check(G,'acepta inclinación en formato tiltX/tiltY', ev('()=>__trazo.App.diag.tilt')>0.55)
    ev('()=>{T.clear();T.view1();T.dstroke(%s)}' % json.dumps(line(200,300,700,300,60,0.5))); S.wait(40)
    check(G,'sin datos de inclinación el lápiz cuenta como vertical', ev('()=>__trazo.App.diag.tilt')<0.05, ev('()=>__trazo.App.diag.tilt'))
    # 23: estabilizador de cuerda
    jit=[[200+i*4, 300+(9 if i%2 else -9), 0.6] for i in range(126)]
    def rough(rope):
        ev('()=>{T.clear();T.view1();T.brush("estilografo-0-5","#000000",{rope:%s})}'%rope)
        ev('()=>T.dstroke(%s)'%json.dumps(jit)); S.wait(50)
        c=ev('()=>T.cols(0,260,640)'); ys=[x[1] for x in c if x[0]]
        return sum(abs(ys[i+1]-ys[i]) for i in range(len(ys)-1))/max(1,len(ys))
    r0=rough(0); r1=rough(0.6)
    check(G,'el estabilizador de cuerda calma el temblor (%.2f → %.2f)'%(r0,r1), r1<r0*0.5, [r0,r1])
    ev('()=>T.resetOv()')
    # 24: cursor al pasar el lápiz sin tocar
    ev('()=>{T.clear();T.view1();T.brush("oleo-redondo","#224488");}')
    u0=ev('()=>T.st().undo'); ev('()=>{const a=T.d2s(500,300);T.pen("pointermove",a[0],a[1],0,{hover:true})}')
    cur=ev('()=>{const c=document.getElementById("cursor");return [c.style.display,parseFloat(c.style.width),__trazo.App.curBrush().size*__trazo.App.view.s]}')
    check(G,'al acercar el lápiz se ve el tamaño del pincel', cur[0]=='block' and abs(cur[1]-cur[2])<0.6 and ev('()=>T.st().undo')==u0, cur)
    # 25-26: recuperación de trazos colgados
    ev('()=>{T.clear();T.view1();T.brush("estilografo-0-5","#000000")}'); u0=ev('()=>T.st().undo')
    ev('()=>T.dstroke(%s,{noup:true})'%json.dumps(line(200,200,400,200,30)))
    ev('()=>T.dstroke(%s)'%json.dumps(line(200,300,400,300,30))); S.wait(60)
    s2=ev('()=>[T.stats(0,8,[150,180,450,220]).n,T.stats(0,8,[150,280,450,320]).n]')
    check(G,'si se pierde el final de un trazo, el siguiente funciona igual', s2[0]>500 and s2[1]>500 and ev('()=>!__trazo.In.draw'), s2)
    ev('()=>T.dstroke(%s,{noup:true})'%json.dumps(line(200,400,400,400,30)))
    ev('()=>document.getElementById("view").dispatchEvent(new PointerEvent("lostpointercapture",{pointerId:7,pointerType:"pen"}))'); S.wait(60)
    r=[ev('()=>!__trazo.In.draw'), ev('()=>T.stats(0,8,[150,380,450,420])')]
    check(G,'perder la captura del lápiz cierra el trazo sin perderlo', r[0] and r[1]['n']>500, r)
    # 27: deshacer tras un trazo
    h0=ev('()=>T.hash()'); ev('()=>T.dstroke(%s)'%json.dumps(line(200,500,400,500,30))); S.wait(50); h1=ev('()=>T.hash()')
    ev('()=>{T.P().doUndo()}'); h2=ev('()=>T.hash()'); ev('()=>{T.P().doRedo()}'); h3=ev('()=>T.hash()')
    check(G,'deshacer y rehacer un trazo dejan el lienzo idéntico', h1!=h0 and h2==h0 and h3==h1, [h0,h1,h2,h3])
    # 28-29: vista girada, ampliada y en espejo
    ev('()=>{T.clear();const v=__trazo.App.view;v.s=2.3;v.r=0.7;v.tx=420;v.ty=-250;T.brush("estilografo-0-5","#000000")}')
    q=ev('()=>{const d=__trazo.s2d(600,430);return [d.x,d.y]}')
    ev('()=>{T.pen("pointerdown",600,430,0.6);T.pen("pointerup",600,430,0)}'); S.wait(50); st=ev('()=>T.stats(0)')
    check(G,'con el lienzo girado y ampliado, el punto cae bajo la punta', st['n']>3 and abs(st['cx']-q[0])<0.6 and abs(st['cy']-q[1])<0.6, [st,q])
    ev('()=>{T.clear();T.view1();__trazo.App.view.flipX=true;}')
    q=ev('()=>{const d=__trazo.s2d(500,400);return [d.x,d.y]}')
    ev('()=>{T.pen("pointerdown",500,400,0.6);T.pen("pointerup",500,400,0)}'); S.wait(50); st=ev('()=>T.stats(0)')
    check(G,'con la vista en espejo, el punto cae bajo la punta', st['n']>3 and abs(st['cx']-q[0])<0.6 and abs(st['cy']-q[1])<0.6 and abs(q[0]-500)>50, [st,q])
    ev('()=>{__trazo.App.view.flipX=false;}')
    # 30-36: palma y dedos
    ev('()=>{T.clear();T.view1();__trazo.App.set.finger=true;__trazo.App.penSeen=false;localStorage.removeItem("trazo.penNoted");}')
    ev('()=>T.dstroke(%s)'%json.dumps(line(200,200,300,200,20))); S.wait(40)
    check(G,'al detectar el lápiz, los dedos dejan de pintar', ev('()=>__trazo.App.penSeen&&__trazo.App.set.finger===false'))
    ev('()=>{__trazo.In.penT=performance.now()-420;T._t=0;}'); v0=ev('()=>({...__trazo.App.view})'); u0=ev('()=>T.st().undo')
    ev('()=>{T.touch("pointerdown",31,700,600,120);for(let k=1;k<8;k++)T.touch("pointermove",31,700+k*9,600,120);T.touch("pointerup",31,763,600,120)}')
    v1=ev('()=>({...__trazo.App.view})')
    check(G,'una palma ancha apoyada no mueve el lienzo', v1==v0 and ev('()=>T.st().undo')==u0, [v0,v1])
    ev('()=>{T.touch("pointerdown",32,700,600,24);for(let k=1;k<8;k++)T.touch("pointermove",32,700+k*9,600,24);T.touch("pointerup",32,763,600,24)}')
    v2=ev('()=>({...__trazo.App.view})')
    check(G,'un dedo normal sí mueve el lienzo', v2['tx']-v0['tx']>40, [v0,v2])
    ev('()=>T.view1()'); v0=ev('()=>({...__trazo.App.view})')
    ev('()=>{T.touch("pointerdown",34,700,600,70);for(let k=1;k<8;k++)T.touch("pointermove",34,700+k*9,600,70);T.touch("pointerup",34,763,600,70)}')
    check(G,'un pulgar ancho (70 px) también mueve el lienzo: no se confunde con la palma', ev('()=>__trazo.App.view.tx')-v0['tx']>40)
    ev('()=>{T.view1();__trazo.In.penT=performance.now()-20000;}'); v0=ev('()=>({...__trazo.App.view})')
    ev('()=>{T.touch("pointerdown",35,700,600,120);for(let k=1;k<8;k++)T.touch("pointermove",35,700+k*9,600,120);T.touch("pointerup",35,763,600,120)}')
    check(G,'sin lápiz reciente, hasta un contacto ancho mueve el lienzo', ev('()=>__trazo.App.view.tx')-v0['tx']>40)
    ev('()=>{T.view1();__trazo.In.penT=performance.now()-420;T._t=0;}')
    # la mano se apoya y se desliza justo antes de que llegue el lápiz
    v0=ev('()=>({...__trazo.App.view})')
    aim=ev('(pts)=>pts.map(p=>{const q=T.d2s(p[0],p[1]);return [q[0],q[1],0.6]})',line(200,300,300,300,20))   # adonde apuntaba el lápiz antes de apoyar la mano
    ev('''()=>{T.touch("pointerdown",33,800,650,30);for(let k=1;k<7;k++)T.touch("pointermove",33,800+k*8,650,30);}''')
    moved=ev('()=>__trazo.App.view.tx')-v0['tx']
    ev('(pts)=>T.stroke(pts)',aim); ev('()=>T.touch("pointerup",33,848,650,30)'); S.wait(40)
    v1=ev('()=>({...__trazo.App.view})'); st=ev('()=>T.stats(0,8,[150,280,350,320])')
    check(G,'si la mano movió el lienzo justo antes del lápiz, se corrige', moved>30 and v1==v0, [moved,v0,v1])
    check(G,'y el trazo cae donde debía', abs(st['x0']-198)<=1.5 and abs(st['cy']-300)<0.7, st)
    # dedos mientras el lápiz pinta
    v0=ev('()=>({...__trazo.App.view})')
    ev('''()=>{const a=T.d2s(200,400);T.pen('pointerdown',a[0],a[1],0.6);T.touch('pointerdown',41,700,700);T.touch('pointerdown',42,760,720);for(let k=1;k<10;k++){const b=T.d2s(200+k*10,400);T.pen('pointermove',b[0],b[1],0.6);T.touch('pointermove',41,700+k*5,700);T.touch('pointermove',42,760-k*5,720);}const z=T.d2s(290,400);T.pen('pointerup',z[0],z[1],0);T.touch('pointerup',41,745,700);T.touch('pointerup',42,715,720);}''')
    check(G,'dos contactos de la mano mientras se dibuja no hacen zoom ni giran', ev('()=>({...__trazo.App.view})')==v0)
    # mantener un dedo: cuentagotas solo si no se está usando el lápiz
    ev('()=>{T.brush("oleo-redondo","#d02020");__trazo.App.setColor([0.1,0.2,0.9]);}')
    c0=ev('()=>__trazo.App.color'); pp=ev('()=>T.d2s(250,300)')
    ev('()=>{__trazo.In.penT=performance.now()-500;T._t=0;}')
    ev('([x,y])=>T.touch("pointerdown",51,x,y)',pp); S.wait(640); ev('([x,y])=>T.touch("pointerup",51,x,y)',pp)
    check(G,'con el lápiz en uso, apoyar la mano no cambia el color', ev('()=>__trazo.App.color')==c0)
    ev('()=>{__trazo.In.penT=performance.now()-4000;}')
    ev('([x,y])=>T.touch("pointerdown",52,x,y)',pp); S.wait(640); ev('([x,y])=>T.touch("pointerup",52,x,y)',pp)
    c1=ev('()=>__trazo.App.color')
    check(G,'mantener un dedo quieto toma el color del lienzo', c1!=c0 and max(c1)<0.2, c1)
    ev('()=>{__trazo.App.set.holdPick=false;__trazo.App.setColor([0.1,0.2,0.9]);}'); c0=ev('()=>__trazo.App.color')
    ev('([x,y])=>T.touch("pointerdown",53,x,y)',pp); S.wait(640); ev('([x,y])=>T.touch("pointerup",53,x,y)',pp)
    check(G,'el gotero por pulsación se puede apagar', ev('()=>__trazo.App.color')==c0); ev('()=>{__trazo.App.set.holdPick=true;}')
    # 38-41: formas perfectas
    def shape(pts, wait=760):
        ev('()=>{T.clear();T.view1();T.brush("estilografo-0-5","#000000");__trazo.App.set.quick=true;}')
        ev('(pts)=>T.stroke(pts.map(p=>{const q=T.d2s(p[0],p[1]);return [q[0],q[1],0.6]}),{noup:true})',pts); S.wait(wait)
        t=ev('()=>document.getElementById("toast").textContent'); l=pts[-1]
        ev('([x,y])=>{const q=T.d2s(x,y);T.pen("pointerup",q[0],q[1],0)}',l[:2]); S.wait(60); return t
    wob=[[200+i*5, 300+6*math.sin(i/4.0), 0.6] for i in range(101)]
    t=shape(wob); cols=ev('()=>T.cols(0,230,670)'); dev=max(abs(c[1]-cols[0][1]-(cols[-1][1]-cols[0][1])*i/(len(cols)-1)) for i,c in enumerate(cols))
    check(G,'mantener el lápiz quieto endereza una línea', t=='Recta' and dev<0.8, [t,dev])
    n=120; ci=[[600+140*math.cos(2*math.pi*i/n)+5*math.sin(i*0.9), 400+146*math.sin(2*math.pi*i/n)+4*math.cos(i*0.7), 0.6] for i in range(n+1)]
    t=shape(ci)
    r=ev('''()=>{const P=T.P();P._settleAll();const d=P.readLayer(P.layers[0],'c');let n=0,sx=0,sy=0;const pts=[];for(let y=150;y<650;y++)for(let x=350;x<850;x++){if(d[(y*P.w+x)*4+3]>128){n++;sx+=x;sy+=y;pts.push(x,y);}}const cx=sx/n,cy=sy/n;let mn=1e9,mx=0;for(let i=0;i<pts.length;i+=2){const r=Math.hypot(pts[i]-cx,pts[i+1]-cy);if(r<mn)mn=r;if(r>mx)mx=r;}P.freeTemp();return {n,cx,cy,mn,mx}}''')
    check(G,'un círculo a mano se vuelve círculo perfecto', t=='Círculo' and r['mx']-r['mn']<6, [t,r])
    el=[[600+220*math.cos(2*math.pi*i/n)+4*math.sin(i*0.9), 400+110*math.sin(2*math.pi*i/n)+3*math.cos(i*0.7), 0.6] for i in range(n+1)]
    t=shape(el); st=ev('()=>T.stats(0)')
    check(G,'un óvalo a mano se vuelve elipse', t=='Elipse' and abs((st['x1']-st['x0'])-444)<24 and abs((st['y1']-st['y0'])-224)<24, [t,st])
    ev('()=>{__trazo.App.set.quick=false;}'); 
    ev('()=>{T.clear();T.view1();T.brush("estilografo-0-5","#000000");document.getElementById("toast").textContent="";}')
    ev('(pts)=>T.stroke(pts.map(p=>{const q=T.d2s(p[0],p[1]);return [q[0],q[1],0.6]}),{noup:true})',wob); S.wait(760)
    t=ev('()=>document.getElementById("toast").textContent'); ev('()=>{const q=T.d2s(700,300);T.pen("pointerup",q[0],q[1],0);__trazo.App.set.quick=true;}'); S.wait(40)
    check(G,'las formas perfectas se pueden apagar', t!='Recta', t)
    # 42: ratón o lápiz sin presión real → presión simulada
    ev('()=>{T.clear();T.view1();T.brush("plumilla-flexible","#000000");__trazo.App.penPressure=false;}')
    ev('()=>T.dstroke(%s,{ptype:"mouse"})'%json.dumps(line(200,300,700,300,120,0.5))); S.wait(50)
    st=ev('()=>T.stats(0)'); check(G,'sin presión real (ratón) también dibuja con trazo afinado', st['n']>800, st)
    ev('()=>{__trazo.App.penPressure=true;T.clear();}')
    check(G,'sin errores de WebGL ni de JavaScript en las pruebas del lápiz', ev('()=>T.gl()')==0 and not S.errs(), S.errs())
if __name__=='__main__':
    S=Sess()
    try: run(S)
    finally:
        print(S.errs()); S.close()
    report(OUT+'r_pen.txt')
