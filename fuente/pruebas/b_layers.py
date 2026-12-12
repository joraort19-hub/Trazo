"""Capas, máscaras, fusiones, simetría, guías, luz, acabado y comportamiento de la pintura."""
from lib import *
G='Capas y efectos'
def near(a,b,t=4): return all(abs(a[i]-b[i])<=t for i in range(len(b)))
def run(S):
    ev=S.ev
    def reset(): ev('()=>{T.clear();T.view1();T.resetOv();const P=T.P();P.guide.grid=0;P.guide.vp=0;P.guide.on=true;Object.assign(P.fx,{vig:0,grain:0,aged:0,crack:0,frame:0});Object.assign(P.light,{az:231,el:37,gain:1,gloss:.09,warm:0});__trazo.App.set.dry=false;__trazo.App.applySym();const o=__trazo.App.opt;o.add=false;}')
    def rect(x0,y0,x1,y1,col,layer=None):
        ev('([x0,y0,x1,y1,c,l])=>{const P=T.P();if(l!=null)P.setActive(l);const g=__trazo.docCanvas();g.fillStyle="#fff";g.fillRect(x0,y0,x1-x0,y1-y0);P.setSelection(g.canvas,[x0,y0,x1,y1],false);P.fillArea(c,false);P.deselect();}',[x0,y0,x1,y1,col,layer])
    A=[0.6,0.4,0.2]; B=[0.3,0.5,0.8]
    # ---- bloqueo de transparencia ----
    reset(); rect(300,200,500,400,[0.8,0.1,0.1])
    ev('()=>{T.P().setLayerProp(0,"lock",true);T.brush("aerografo-duro","#1030d0",{size:140});T.dstroke(%s)}'%json.dumps(line(200,300,700,300,60,0.9))); S.wait(60)
    i=ev('()=>T.lpx(0,400,300)'); o=ev('()=>T.lpx(0,600,300)'); st=ev('()=>T.stats(0,1)')
    check(G,'bloquear transparencia: se pinta solo sobre lo ya pintado', i[2]>i[0] and i[3]==255 and o[3]==0 and near([st['x0'],st['y0'],st['x1'],st['y1']],[300,200,500,400],0), [i,o,st])
    ev('()=>{T.brush("oleo-redondo","#10c040",{size:120});T.dstroke(%s)}'%json.dumps(line(200,330,700,330,60,0.9))); S.wait(60)
    o=ev('()=>T.lpx(0,600,330)'); i=ev('()=>T.lpx(0,400,330)')
    check(G,'bloquear transparencia también con óleo', o[3]==0 and i[1]>i[0], [i,o])
    ev('()=>{T.brush("goma-dura",null,{size:80});T.dstroke(%s)}'%json.dumps(line(350,250,450,250,30,0.9))); S.wait(60)
    check(G,'con la transparencia bloqueada, la goma no borra', ev('()=>T.lpx(0,400,250)')[3]==255)
    # ---- recorte a la capa de abajo ----
    reset(); rect(300,200,500,400,A); paper=ev('()=>T.px(700,300)')
    ev('()=>{const P=T.P();P.addLayer();}'); rect(100,100,900,700,B,1)
    a=ev('()=>T.px(700,300)'); ev('()=>T.P().setLayerProp(1,"clip",true)'); b=ev('()=>T.px(700,300)'); c=ev('()=>T.px(400,300)')
    check(G,'recortar a la capa de abajo: la capa solo se ve sobre la de abajo', near(a,[77,128,204,255]) and near(b,paper,1) and near(c,[77,128,204,255]), [a,b,c,paper])
    # ---- máscara ----
    reset(); rect(200,200,800,600,A); base=ev('()=>T.px(500,400)'); paper=ev('()=>T.px(100,100)')
    ev('()=>{const P=T.P();P.addMask(0);P.maskEdit=true;T.brush("aerografo-duro","#000000",{size:100});T.dstroke(%s)}'%json.dumps(line(300,400,700,400,60,0.9))); S.wait(60)
    hid=ev('()=>T.px(500,400)'); keep=ev('()=>T.px(500,250)'); lay=ev('()=>T.lpx(0,500,400)')
    check(G,'máscara: pintar en ella oculta esa parte de la capa', near(hid,paper,6) and near(keep,base,1), [hid,keep,paper,base])
    check(G,'máscara: la pintura de la capa sigue intacta', lay[3]==255, lay)
    ev('()=>{T.P().setLayerProp(0,"maskOn",false)}'); check(G,'máscara desactivada: se ve la capa completa', near(ev('()=>T.px(500,400)'),base,1))
    ev('()=>{T.P().setLayerProp(0,"maskOn",true);T.brush("goma-dura",null,{size:60});T.dstroke(%s)}'%json.dumps(line(450,400,550,400,30,0.9))); S.wait(60)
    rv=ev('()=>T.px(500,400)'); still=ev('()=>T.px(330,400)')
    check(G,'máscara: borrar en ella vuelve a mostrar', near(rv,base,6) and near(still,paper,8), [rv,still])
    ev('()=>T.snap()'); ev('()=>{T.P().removeMask(0,true)}'); l1=ev('()=>T.lpx(0,330,400)'); l2=ev('()=>T.lpx(0,500,250)'); df=ev('()=>T.cmp()')
    check(G,'aplicar la máscara: lo oculto se borra de verdad', l1[3]<12 and l2[3]==255 and ev('()=>!T.P().layers[0].maskL'), [l1,l2])
    check(G,'aplicar la máscara: la imagen se ve igual que antes (dif. máx. %d/255)'%df, df<=2, df)
    reset(); rect(200,200,800,600,A); h=ev('()=>T.hash()')
    ev('()=>{const P=T.P();P.addMask(0);P.maskEdit=true;T.brush("aerografo-duro","#000000",{size:100});T.dstroke(%s)}'%json.dumps(line(300,400,700,400,60,0.9))); S.wait(60)
    ev('()=>{T.P().removeMask(0,false)}'); check(G,'quitar la máscara sin aplicar recupera la capa entera', ev('()=>T.hash()')==h)
    # ---- 14 modos de fusión ----
    names=ev('()=>__trazo.BLEND_NAMES'); check(G,'hay 14 modos de fusión', len(names)==14, names)
    reset(); rect(200,200,800,600,A); ev('()=>T.P().addLayer()'); rect(200,200,800,600,B,1)
    exp={0:[77,128,204],1:[46,51,41],2:[184,179,214],5:[77,102,51],6:[153,128,204],7:[230,230,255],8:[219,204,255],9:[0,0,0],11:[77,26,153]}
    seen={}
    for i,nm in enumerate(names):
        ev('(i)=>T.P().setLayerProp(1,"blend",i)',i); p=ev('()=>T.px(500,400)'); seen[i]=tuple(p[:3])
        if i in exp: check(G,'fusión «%s»: resultado exacto'%nm, near(p,exp[i],3), [p,exp[i]])
        else: check(G,'fusión «%s»: resultado válido y distinto de Normal'%nm, p[3]==255 and (i==0 or not near(p,exp[0],6)), p)
    check(G,'los 14 modos dan resultados distintos entre sí', len(set(seen.values()))>=13, seen)
    ev('()=>{T.P().setLayerProp(1,"blend",1);T.P().setLayerProp(1,"opacity",0.5)}'); p=ev('()=>T.px(500,400)')
    check(G,'la opacidad de capa se combina con la fusión', near(p,[(153+46)//2,(102+51)//2,(51+41)//2],4), p)
    # ---- simetría ----
    def dots(mode,n=6):
        reset(); ev('([m,n])=>{__trazo.App.sym.mode=m;__trazo.App.sym.n=n;__trazo.App.applySym();T.brush("estilografo-0-8","#000000");const q=T.d2s(300,250);T.pen("pointerdown",q[0],q[1],.6);T.pen("pointerup",q[0],q[1],0);}',[mode,n]); S.wait(50)
        return lambda x,y: ev('([x,y])=>T.stats(0,60,[x-8,y-8,x+8,y+8]).n',[int(round(x)),int(round(y))])
    f=dots('v'); check(G,'simetría vertical: el trazo se refleja al otro lado', f(300,250)>10 and f(900,250)>10 and f(300,650)==0, [f(300,250),f(900,250)])
    f=dots('h'); check(G,'simetría horizontal: se refleja arriba y abajo', f(300,250)>10 and f(300,650)>10 and f(900,250)==0)
    f=dots('q'); check(G,'simetría en cuatro: se repite en los cuatro cuadrantes', all(f(x,y)>10 for x,y in [(300,250),(900,250),(300,650),(900,650)]))
    f=dots('r',6); pts=[(600+math.cos(k*math.pi/3)*(-300)-math.sin(k*math.pi/3)*(-200), 450+math.sin(k*math.pi/3)*(-300)+math.cos(k*math.pi/3)*(-200)) for k in range(6)]
    check(G,'simetría radial: 6 copias giradas alrededor del centro', all(f(x,y)>10 for x,y in pts), [f(x,y) for x,y in pts])
    f=dots('r',8); n=ev('()=>T.stats(0,60).n'); f1=dots(''); n1=ev('()=>T.stats(0,60).n')
    check(G,'simetría radial de 8 sectores pinta 8 veces', abs(n-8*n1)<=n1, [n,n1])
    reset(); ev('()=>{__trazo.App.sym.mode="v";__trazo.App.applySym();T.brush("oleo-redondo","#b02020");T.dstroke(%s)}'%json.dumps(line(200,300,400,350,40,0.8))); S.wait(80)
    a=ev('()=>T.lpx(0,300,325)'); b=ev('()=>T.lpx(0,900,325)'); check(G,'la simetría también funciona con óleo', a[3]>150 and b[3]>150 and abs(a[0]-b[0])<30, [a,b])
    # ---- guías y vista en espejo ----
    ev('()=>{const A=__trazo.App;A.set.adapt=false;if(A.q&&A.q.scale!==1){A.q.scale=1;__trazo.resize();}}')      # la calidad adaptable cambiaría la resolución entre dos capturas
    reset(); rect(300,200,500,400,A); h0=ev('()=>T.hash(true)'); s0=S.grab()[0].tobytes()
    ev('()=>{const P=T.P();P.guide.grid=60;P.guide.vp=2;__trazo.requestFrame()}'); S.wait(120); s1=S.grab()[0].tobytes()
    check(G,'cuadrícula y perspectiva: se ven en pantalla', s0!=s1)
    check(G,'las guías no salen en la imagen exportada', ev('()=>T.hash(true)')==h0)
    ev('()=>{T.P().guide.on=false;__trazo.requestFrame()}'); S.wait(120); s2=S.grab()[0].tobytes()
    check(G,'las guías se pueden ocultar', s2==s0, len(s2))
    ev('()=>{T.P().guide.grid=0;T.P().guide.vp=0;T.P().guide.on=true;__trazo.App.view.flipX=true;__trazo.requestFrame()}'); S.wait(120); s3=S.grab()[0].tobytes()
    check(G,'ver en espejo cambia solo la vista, no el dibujo', s3!=s0 and ev('()=>T.hash(true)')==h0)
    ev('()=>{__trazo.App.view.flipX=false}')
    # ---- luz ----
    reset(); ev('()=>{T.brush("oleo-empaste","#c04020");T.dstroke(%s)}'%json.dumps(line(200,300,900,500,80,0.9))); S.wait(100)
    if ev('()=>!__trazo.BRUSH_BY_ID["oleo-empaste"]'): ev('()=>{T.brush("oleo-plano","#c04020");T.dstroke(%s)}'%json.dumps(line(200,300,900,500,80,0.9))); S.wait(100)
    f0=ev('()=>T.hash(false)'); r0=ev('()=>T.hash(true)')
    for k,v,nm in [('az',40,'dirección de la luz'),('el',75,'altura de la luz'),('gain',2.2,'fuerza del relieve'),('gloss',0.45,'barniz brillante'),('warm',0.8,'luz cálida')]:
        ev('([k,v])=>{T.P().light[k]=v;T.P().dirty=T.P().full();}',[k,v]); r=ev('()=>T.hash(true)'); fl=ev('()=>T.hash(false)')
        check(G,'luz: «%s» cambia el relieve y no los colores planos'%nm, r!=r0 and fl==f0, [r,r0])
        ev('()=>{Object.assign(T.P().light,{az:231,el:37,gain:1,gloss:.09,warm:0})}')
    check(G,'luz: al restablecer vuelve al aspecto original', ev('()=>T.hash(true)')==r0)
    # ---- acabado ----
    x0=ev('()=>T.hash(true,true)'); t0=ev('()=>{const e=T.P().exportTransparent();let s=0;for(let i=0;i<e.px.length;i+=97)s=(s+e.px[i])%1000003;return s}')
    for k,v,nm in [('vig',0.8,'viñeta'),('grain',0.8,'grano'),('aged',0.8,'envejecido'),('crack',0.9,'craquelado'),('frame',40,'marco')]:
        ev('([k,v])=>{T.P().fx[k]=v;T.P().dirty=T.P().full();}',[k,v]); a=ev('()=>T.hash(true,true)'); b=ev('()=>T.hash(true,false)')
        check(G,'acabado «%s»: sale en la imagen exportada'%nm, a!=x0 and b==r0, [a,x0])
        if k=='frame':
            c=ev('()=>{const e=T.P().exportPixels(1,true,true);return [e.px[(5*e.w+5)*4],e.px[(5*e.w+5)*4+1],e.px[(5*e.w+5)*4+2]]}')
            check(G,'acabado «marco»: el borde lleva el color del marco', near(c,[66,43,23],28), c)
        ev('()=>{Object.assign(T.P().fx,{vig:0,grain:0,aged:0,crack:0,frame:0})}')
    ev('()=>{Object.assign(T.P().fx,{vig:0.8,crack:0.8});}')
    t1=ev('()=>{const e=T.P().exportTransparent();let s=0;for(let i=0;i<e.px.length;i+=97)s=(s+e.px[i])%1000003;return s}')
    check(G,'el acabado no toca las capas (PNG transparente igual)', t1==t0); ev('()=>{Object.assign(T.P().fx,{vig:0,crack:0});}')
    check(G,'acabado: al quitarlo vuelve la imagen original', ev('()=>T.hash(true,true)')==x0)
    # ---- pintura húmeda o seca ----
    def cross(dry):
        reset(); ev('(d)=>{__trazo.App.set.dry=d;__trazo.App.applySym();T.brush("oleo-plano","#1030c0",{size:90});T.dstroke(%s);T.brush("oleo-plano","#f0d010",{size:60});T.dstroke(%s)}'%(json.dumps(line(500,150,500,650,60,0.9)),json.dumps(line(200,400,800,400,80,0.9))),dry); S.wait(120)
        return [ev('()=>T.lpx(0,500,400)'), ev('()=>T.lpx(0,556,400)')]
    w=cross(False); d=cross(True)
    check(G,'pintura húmeda: el amarillo se mezcla con el azul y da verde', w[0][0]<160 and w[0][1]>w[0][0]+25, [w,d])
    check(G,'pintura húmeda: el pincel arrastra color más allá del cruce', w[1][0]<d[1][0]-8, [w[1],d[1]])
    check(G,'pintar sobre seco: el amarillo cubre sin volverse verde', d[0][0]>205 and d[0][0]>w[0][0]+50 and d[1][0]>232, d)
    ev('()=>{__trazo.App.set.dry=false;__trazo.App.applySym();}')
    # ---- dos colores y goteo ----
    reset(); ev('()=>{__trazo.App.color2=[0,0,1];T.brush("aerografo-salpicado","#ff0000",{duo:1});}')
    if ev('()=>!__trazo.BRUSH_BY_ID["aerografo-salpicado"]'): ev('()=>{T.brush("lapiz-de-color","#ff0000",{duo:1,size:30})}')
    ev('()=>{if(__trazo.App.curBrush().duo!==1){__trazo.App.setOv("duo",1)}T.dstroke(%s)}'%json.dumps(line(200,300,900,300,120,0.9))); S.wait(80)
    r=ev('''()=>{const P=T.P();P._settleAll();const d=P.readLayer(P.layers[0],'c');let red=0,blue=0,mid=0;for(let i=0;i<d.length;i+=4){if(d[i+3]>120){const r=d[i]/d[i+3],b=d[i+2]/d[i+3];if(r>b*2.5)red++;else if(b>r*2.5)blue++;else mid++;}}P.freeTemp();return [red,blue,mid]}''')
    check(G,'pincel de dos colores: mezcla el color principal y el segundo', r[0]>20 and (r[1]>20 or r[2]>60), r)
    def drip(v):
        reset(); ev('(v)=>{T.brush("spray-de-grafiti","#202020",{drip:v});T.dstroke(%s)}'%json.dumps(line(200,300,900,300,160,0.95)),v); S.wait(80); return ev('()=>T.stats(0,60)')
    if ev('()=>!!__trazo.BRUSH_BY_ID["spray-de-grafiti"]'):
        a=drip(0); b=drip(1); check(G,'goteo: la pintura cargada escurre hacia abajo', b['y1']>a['y1']+15, [a['y1'],b['y1']])
    else: check(G,'goteo: pincel de spray disponible', False, 'no existe spray-de-grafiti')
    # ---- acuarela sobre papel húmedo ----
    reset(); ev('()=>{T.brush("acuarela-humeda","#2050c0");T.dstroke(%s)}'%json.dumps(line(200,300,800,300,80,0.8))); S.wait(900)
    wet=ev('()=>!!T.P().wetT'); ev('()=>{T.brush("acuarela-humeda","#c02040");T.dstroke(%s)}'%json.dumps(line(500,150,500,550,60,0.8))); S.wait(900); hw=ev('()=>T.hash()')
    ev('()=>{const P=T.P();P.doUndo();P.dryPaper();T.dstroke(%s)}'%json.dumps(line(500,150,500,550,60,0.8))); S.wait(900); hd=ev('()=>T.hash()')
    check(G,'acuarela: el papel recuerda dónde está húmedo', wet)
    check(G,'acuarela: sobre papel húmedo el color se corre distinto que sobre seco', hw!=hd, [hw,hd])
    reset(); check(G,'sin errores de WebGL ni de JavaScript en capas y efectos', ev('()=>T.gl()')==0 and not S.errs(), S.errs())
if __name__=='__main__':
    S=Sess()
    try: run(S)
    finally:
        print(S.errs()); S.close()
    report(OUT+'r_layers.txt')
