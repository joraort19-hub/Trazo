"""Herramientas: relleno, degradado, selección, transformar, texto, guías, lienzo y ajustes de imagen."""
from lib import *
G='Herramientas'
def near(a,b,t=12): return all(abs(a[i]-b[i])<=t for i in range(len(b)))
def run(S):
    ev=S.ev
    def reset(): ev('()=>{T.clear();T.view1();T.resetOv();const o=__trazo.App.opt;o.tol=40;o.gap=0;o.all=true;o.gkind=0;o.gto=0;o.add=false;o.wtol=40;}')
    def tap(tool,x,y): ev('([t,x,y])=>{__trazo.App.setTool(t);const q=T.d2s(x,y);T.pen("pointerdown",q[0],q[1],0.5);T.pen("pointerup",q[0],q[1],0);}',[tool,x,y]); S.wait(40)
    def drag(tool,pts): ev('([t,pts])=>{__trazo.App.setTool(t);T.dstroke(pts)}',[tool,pts]); S.wait(40)
    def ring(cx,cy,r,gap=0):
        n=140; pts=[[cx+r*math.cos(2*math.pi*i/n), cy+r*math.sin(2*math.pi*i/n), 0.7] for i in range(n+1-gap)]
        ev('()=>{T.brush("estilografo-0-8","#000000");T.dstroke(%s)}'%json.dumps(pts)); S.wait(40)
    # ---- relleno ----
    reset(); ring(400,350,120)
    ev('()=>{__trazo.App.setColor([0.9,0.1,0.1]);}'); u0=ev('()=>T.st().undo'); tap('fill',400,350)
    a=ev('()=>T.lpx(0,400,350)'); b=ev('()=>T.lpx(0,700,350)'); c=ev('()=>T.lpx(0,400,231)')
    check(G,'relleno: llena el interior de una forma cerrada', near(a,[230,26,26,255],8), a)
    check(G,'relleno: no se sale de la forma', b[3]==0, b)
    check(G,'relleno: respeta la línea del contorno', c[3]>200 and c[0]<120, c)
    n1=ev('()=>T.stats(0,128).n'); check(G,'relleno: cubre el área esperada (%d px)'%n1, abs(n1-math.pi*124*124)<math.pi*124*124*0.04, n1)
    ev('()=>T.P().doUndo()'); a2=ev('()=>T.lpx(0,400,350)'); check(G,'relleno: se deshace de un solo paso', a2[3]==0 and ev('()=>T.st().undo')==u0, a2)
    # hueco en el contorno
    reset(); ring(400,350,120,gap=2)
    ev('()=>{__trazo.App.setColor([0.1,0.6,0.2]);__trazo.App.opt.gap=0;}'); tap('fill',400,350); leak=ev('()=>T.lpx(0,900,700)')
    check(G,'relleno: con el contorno abierto y sin cerrar huecos, se escapa', leak[3]>200, leak)
    ev('()=>{T.P().doUndo();__trazo.App.opt.gap=6;}'); tap('fill',400,350); a=ev('()=>T.lpx(0,400,350)'); leak=ev('()=>T.lpx(0,900,700)')
    check(G,'relleno: cerrar huecos mantiene el color dentro', a[3]>200 and leak[3]==0, [a,leak])
    # tolerancia
    reset(); ev('()=>{const P=T.P();P.selectAll();P.fillArea([0.5,0.5,0.5],false);P.deselect();__trazo.App.setTool("selrect");}')
    drag('selrect',[[300,200,.5],[500,400,.5]]); ev('()=>{const P=T.P();P.fillArea([0.56,0.56,0.56],false);P.deselect();__trazo.App.setColor([0,0,1]);__trazo.App.opt.tol=5;}')
    tap('fill',100,100); x=ev('()=>T.lpx(0,400,300)'); check(G,'relleno: tolerancia baja distingue tonos parecidos', x[2]<200, x)
    ev('()=>{T.P().doUndo();__trazo.App.opt.tol=60;}'); tap('fill',100,100); x=ev('()=>T.lpx(0,400,300)'); check(G,'relleno: tolerancia alta los une', x[2]>240 and x[0]<20, x)
    # referencia: todas las capas / solo la activa
    reset(); ring(400,350,120); ev('()=>{const P=T.P();P.addLayer(true);__trazo.App.opt.all=true;__trazo.App.setColor([1,0.8,0]);}')
    check(G,'capa de color: se crea debajo de la línea', ev('()=>T.st().active')==0 and ev('()=>T.st().n')==2)
    tap('fill',400,350); a=ev('()=>T.lpx(0,400,350)'); b=ev('()=>T.lpx(0,700,350)'); l=ev('()=>T.lpx(1,400,350)')
    check(G,'color plano bajo la línea: rellena mirando todas las capas', a[3]>200 and b[3]==0 and l[3]==0, [a,b,l])
    ev('()=>{T.P().doUndo();__trazo.App.opt.all=false;}'); tap('fill',400,350); b=ev('()=>T.lpx(0,700,350)')
    check(G,'relleno mirando solo la capa activa: llena toda la capa vacía', b[3]>200, b)
    # ---- degradado ----
    reset(); ev('()=>{__trazo.App.setColor([1,0,0]);__trazo.App.color2=[0,0,1];}')
    drag('grad',[[200,300,.5],[400,300,.5],[1000,300,.5]])
    a=ev('()=>T.lpx(0,220,300)'); m=ev('()=>T.lpx(0,600,300)'); z=ev('()=>T.lpx(0,990,300)')
    check(G,'degradado lineal a transparente: opaco al inicio y se desvanece', a[3]>235 and 90<m[3]<170 and z[3]<12, [a,m,z])
    reset(); ev('()=>{__trazo.App.opt.gto=1;__trazo.App.setColor([1,0,0]);__trazo.App.color2=[0,0,1];}'); drag('grad',[[200,300,.5],[400,300,.5],[1000,300,.5]])
    a=ev('()=>T.lpx(0,205,300)'); z=ev('()=>T.lpx(0,995,300)'); m=ev('()=>T.lpx(0,600,300)')
    check(G,'degradado al segundo color: va de rojo a azul', a[0]>235 and a[2]<25 and z[2]>235 and z[0]<25 and m[3]==255, [a,m,z])
    reset(); ev('()=>{__trazo.App.opt.gkind=1;__trazo.App.setColor([0,0.5,0]);}'); drag('grad',[[600,400,.5],[700,400,.5],[800,400,.5]])
    a=ev('()=>T.lpx(0,600,400)'); b=ev('()=>T.lpx(0,600,300)'); c=ev('()=>T.lpx(0,700,400)'); d=ev('()=>T.lpx(0,600,620)')
    check(G,'degradado radial: igual en todas direcciones', a[3]>240 and abs(b[3]-c[3])<=3 and d[3]==0, [a,b,c,d])
    u=ev('()=>T.st().undo'); ev('()=>{__trazo.App.setTool("grad");const q=T.d2s(300,300);T.pen("pointerdown",q[0],q[1],.5);T.pen("pointerup",q[0],q[1],0);}'); S.wait(30)
    check(G,'degradado: un toque sin arrastrar no cambia nada', ev('()=>T.st().undo')==u)
    # ---- selección ----
    reset(); drag('selrect',[[300,200,.5],[400,250,.5],[500,400,.5]])
    sb=ev('()=>[T.P().selOn,T.P().selBox]'); check(G,'selección de rectángulo: marca la zona arrastrada', sb[0] and near(sb[1],[300,200,500,400],1), sb)
    ev('()=>{T.brush("oleo-plano","#1040c0",{size:120});T.dstroke(%s)}'%json.dumps(line(200,300,700,300,60,0.8))); S.wait(60)
    i=ev('()=>T.lpx(0,400,300)'); o=ev('()=>T.lpx(0,250,300)'); o2=ev('()=>T.lpx(0,560,300)')
    check(G,'selección: el pincel solo pinta dentro', i[3]>100 and o[3]==0 and o2[3]==0, [i,o,o2])
    ev('()=>{T.P().invertSel();T.brush("aerografo-duro","#c02020",{size:100});T.dstroke(%s)}'%json.dumps(line(200,300,700,300,60,0.8))); S.wait(60)
    o=ev('()=>T.lpx(0,250,300)'); i=ev('()=>T.lpx(0,400,300)')
    check(G,'selección invertida: pinta solo fuera', o[3]>100 and o[0]>o[2] and i[2]>i[0], [o,i])
    ev('()=>T.resetOv()')
    reset(); drag('selrect',[[100,100,.5],[200,200,.5]]); ev('()=>{__trazo.App.opt.add=true;}'); drag('selrect',[[400,400,.5],[500,500,.5]])
    ev('()=>{T.P().fillArea([0,0,0],false);}'); a=ev('()=>T.lpx(0,150,150)'); b=ev('()=>T.lpx(0,450,450)'); c=ev('()=>T.lpx(0,300,300)')
    check(G,'selección: «Sumar» une dos zonas', a[3]==255 and b[3]==255 and c[3]==0, [a,b,c])
    ev('()=>{T.P().fillArea([0,0,0],true);}'); a=ev('()=>T.lpx(0,150,150)'); check(G,'selección: «Borrar» vacía lo seleccionado', a[3]==0, a)
    reset(); tri=[[300,200,.5],[600,220,.5],[620,500,.5],[450,560,.5],[300,200,.5]]
    lasso=[]; 
    for k in range(len(tri)-1):
        for t in range(20): lasso.append([tri[k][0]+(tri[k+1][0]-tri[k][0])*t/20, tri[k][1]+(tri[k+1][1]-tri[k][1])*t/20, .5])
    drag('lasso',lasso); ev('()=>{T.P().fillArea([0.2,0.2,0.2],false)}'); a=ev('()=>T.lpx(0,500,350)'); b=ev('()=>T.lpx(0,320,500)')
    check(G,'lazo: selecciona la forma dibujada a mano', a[3]==255 and b[3]==0, [a,b])
    reset(); ev('()=>{const P=T.P();P.selectAll();P.fillArea([0.9,0.9,0.2],false);P.deselect();}'); ring(600,400,100)
    ev('()=>{__trazo.App.opt.all=false;}'); tap('wand',600,400); sb=ev('()=>T.P().selBox'); 
    check(G,'varita: selecciona la zona del mismo color', near(sb,[503,303,697,497],5), sb)
    ev('()=>{T.P().selectAll()}'); check(G,'seleccionar todo', ev('()=>T.P().selBox')==[0,0,1200,900])
    ev('()=>{T.P().deselect()}'); check(G,'quitar la selección', ev('()=>T.P().selOn')==False)
    # copiar la selección a una capa nueva
    reset(); ev('()=>{const P=T.P();P.selectAll();P.fillArea([0.1,0.5,0.9],false);P.deselect();}'); drag('selrect',[[300,200,.5],[500,400,.5]])
    ok=ev('()=>T.P().selToLayer(false)'); a=ev('()=>T.lpx(1,400,300)'); b=ev('()=>T.lpx(1,600,300)'); c=ev('()=>T.lpx(0,400,300)')
    check(G,'selección a capa nueva: copia solo lo seleccionado', ok and a[3]==255 and b[3]==0 and c[3]==255 and ev('()=>T.st().n')==2, [a,b,c])
    # ---- transformar ----
    reset(); ev('()=>{const P=T.P();__trazo.App.setTool("selrect");}'); drag('selrect',[[300,200,.5],[500,400,.5]]); ev('()=>{const P=T.P();P.fillArea([0.8,0.1,0.1],false);P.deselect();}')
    h0=ev('()=>T.hash()'); u0=ev('()=>T.st().undo')
    ok=ev('()=>__trazo.App.startMove()'); drag('move',[[400,300,.5],[450,320,.5],[500,350,.5]])
    ev('()=>__trazo.Xf.apply()'); st=ev('()=>T.stats(0,128)')
    check(G,'mover: la capa se desplaza lo arrastrado', ok and near([st['x0'],st['y0'],st['x1'],st['y1']],[400,250,600,450],1), st)
    check(G,'mover: vuelve al pincel al aplicar', ev('()=>T.st().tool')=='paint')
    ev('()=>T.P().doUndo()'); check(G,'mover: se deshace', ev('()=>T.hash()')==h0)
    ev('()=>{__trazo.App.startMove();__trazo.Xf.s.sc=2;__trazo.Xf.upd();__trazo.Xf.apply()}'); st=ev('()=>T.stats(0,128)')
    check(G,'escalar al doble desde el centro del lienzo', near([st['x0'],st['y0'],st['x1'],st['y1']],[0,-50+0,400,350],2) or near([st['x0'],st['y0'],st['x1'],st['y1']],[0,0,400,350],2), st)
    ev('()=>T.P().doUndo()')
    ev('()=>{__trazo.App.startMove();__trazo.Xf.s.rot=Math.PI/2;__trazo.Xf.upd();__trazo.Xf.apply()}'); st=ev('()=>T.stats(0,128)')
    # (x,y) → centro + R90·(p − centro): el cuadro 300..500 × 200..400 pasa a 650..850 × 150..350
    check(G,'girar 90°', near([st['x0'],st['y0'],st['x1'],st['y1']],[650,150,850,350],2), st)
    ev('()=>T.P().doUndo()')
    ev('()=>{__trazo.App.startMove();__trazo.Xf.s.fx=-1;__trazo.Xf.upd();__trazo.Xf.apply()}'); st=ev('()=>T.stats(0,128)')
    check(G,'voltear en horizontal', near([st['x0'],st['y0'],st['x1'],st['y1']],[700,200,900,400],2), st)
    ev('()=>T.P().doUndo()')
    ev('()=>{__trazo.App.startMove();__trazo.Xf.s.tx=300;__trazo.Xf.upd();__trazo.Xf.cancel()}')
    check(G,'cancelar la transformación deja todo igual', ev('()=>T.hash()')==h0 and ev('()=>!T.P().xf'))
    drag('selrect',[[300,200,.5],[400,300,.5]]); ev('()=>{__trazo.App.startMove();__trazo.Xf.s.tx=400;__trazo.Xf.upd();__trazo.Xf.apply()}')
    a=ev('()=>T.lpx(0,350,250)'); b=ev('()=>T.lpx(1,750,250)'); c=ev('()=>T.lpx(0,450,350)')
    check(G,'mover solo lo seleccionado: lo corta y lo lleva a su capa', a[3]==0 and b[3]==255 and c[3]==255, [a,b,c])
    # ---- texto ----
    reset(); ev('()=>{__trazo.App.setColor([0,0,0]);__trazo.addText({text:"Trazo\\nprueba",font:"Georgia",size:120,bold:true,italic:false,align:"center"})}'); S.wait(60)
    st=ev('()=>({n:T.st().n,name:T.P().layers[1].name,tool:T.st().tool,xf:!!T.P().xf})'); ev('()=>__trazo.Xf.apply()'); s2=ev('()=>T.stats(1,128)')
    check(G,'texto: crea una capa con las letras', st['n']==2 and st['name'].startswith('Texto: Trazo') and s2['n']>4000 and abs(s2['cx']-600)<40 and abs(s2['cy']-450)<40, [st,s2])
    check(G,'texto: queda listo para moverlo y escalarlo', st['tool']=='move' and st['xf'], st)
    # ---- guías de personaje ----
    for tid,nm in ev('()=>__trazo.TEMPLATES'):
        reset(); ev('(t)=>__trazo.addTemplate(t)',tid); S.wait(40)
        r=ev('()=>({n:T.st().n,op:T.P().layers[1]&&T.P().layers[1].opacity,px:T.stats(1,20).n})')
        check(G,'guía «%s»: se añade como capa semitransparente'%nm, r['n']==2 and r['op']<1 and r['px']>1500, r)
    # ---- maniquí ----
    wid={}
    for i,(nm,_) in enumerate(ev('()=>__trazo.MAN_POSES')):
        reset(); ev('(i)=>{window.Man.pose.size=0.8;window.Man.pose.pitch=0;window.Man.set(i);window.Man.toLayer();}',i); S.wait(60)
        r=ev('()=>({n:T.st().n,name:T.P().layers[1]&&T.P().layers[1].name,op:T.P().layers[1]&&T.P().layers[1].opacity,xf:!!T.P().xf,tool:T.st().tool})'); ev('()=>__trazo.Xf.apply()'); st=ev('()=>T.stats(1,60)')
        hgt=st['y1']-st['y0']; wid[nm]=st['x1']-st['x0']
        check(G,'maniquí «%s»: se añade como capa guía con la figura completa'%nm, r['n']==2 and r['name']=='Maniquí' and abs(r['op']-0.75)<1e-6 and r['xf'] and r['tool']=='move' and st['n']>15000 and 380<hgt<760 and abs(st['cx']-600)<160, [r,st])
    def manw(yaw,pose=5):
        reset(); ev('([i,y])=>{window.Man.set(i);window.Man.pose.yaw=y;window.Man.toLayer();__trazo.Xf.apply();}',[pose,yaw]); S.wait(50); st=ev('()=>T.stats(1,60,[0,0,1200,470])'); return st['x1']-st['x0']
    w0=manw(0); w90=manw(90)
    check(G,'maniquí: al girarlo de perfil, los brazos en cruz se ven de canto (%d → %d px)'%(w0,w90), w90<w0*0.4, [w0,w90])
    reset(); u0=ev('()=>T.st().undo'); ev('()=>{window.Man.set(0);window.Man.pose.yaw=90;window.Man.pose.kneeL=0;window.Man.toLayer();__trazo.Xf.apply();T.snap();}'); S.wait(50)
    check(G,'maniquí: colocarlo sin moverlo gasta un solo paso de deshacer', ev('()=>T.st().undo')==u0+1 and ev('()=>T.st().n')==2)
    ev('()=>{T.P().doUndo()}'); check(G,'maniquí: se deshace y la capa desaparece', ev('()=>T.st().n')==1)
    ev('()=>{window.Man.pose.kneeL=90;window.Man.toLayer();__trazo.Xf.apply();}'); S.wait(50)
    check(G,'maniquí: doblar una rodilla cambia la figura', ev('()=>T.cmp()')>40 and ev('()=>T.st().n')==2)
    ev('()=>{window.Man.set(0);window.Man.pose.yaw=25;}')
    # ---- lienzo ----
    reset(); ev('()=>{__trazo.App.setTool("selrect");}'); drag('selrect',[[100,50,.5],[300,150,.5]]); ev('()=>{const P=T.P();P.fillArea([0,0,0],false);P.deselect();}')
    ev('()=>__trazo.CanvasOps.rot(true)'); S.wait(120); ev('()=>T.view1()'); st=ev('()=>({w:T.P().w,h:T.P().h,s:T.stats(0,128)})')
    check(G,'girar el lienzo a la derecha: cambia medidas y gira el dibujo', st['w']==900 and st['h']==1200 and near([st['s']['x0'],st['s']['y0'],st['s']['x1'],st['s']['y1']],[750,100,850,300],1), st)
    ev('()=>__trazo.CanvasOps.rot(false)'); S.wait(120); st=ev('()=>({w:T.P().w,h:T.P().h,s:T.stats(0,128)})')
    check(G,'girar a la izquierda lo devuelve a su sitio', st['w']==1200 and near([st['s']['x0'],st['s']['y0'],st['s']['x1'],st['s']['y1']],[100,50,300,150],1), st)
    ev('()=>__trazo.CanvasOps.flip(true)'); S.wait(120); st=ev('()=>T.stats(0,128)'); check(G,'voltear el lienzo en horizontal', near([st['x0'],st['y0'],st['x1'],st['y1']],[900,50,1100,150],1), st)
    ev('()=>__trazo.CanvasOps.flip(false)'); S.wait(120); st=ev('()=>T.stats(0,128)'); check(G,'voltear el lienzo en vertical', near([st['x0'],st['y0'],st['x1'],st['y1']],[900,750,1100,850],1), st)
    ev('()=>__trazo.CanvasOps.resize(1400,1000)'); S.wait(150); st=ev('()=>({w:T.P().w,h:T.P().h,s:T.stats(0,128)})')
    check(G,'ampliar el lienzo: añade margen y centra el dibujo', st['w']==1400 and st['h']==1000 and near([st['s']['x0'],st['s']['y0'],st['s']['x1'],st['s']['y1']],[1000,800,1200,900],1), st)
    ev('()=>T.view1()'); drag('selrect',[[950,750,.5],[1100,850,.5],[1250,950,.5]]); ev('()=>__trazo.CanvasOps.crop()'); S.wait(150); st=ev('()=>({w:T.P().w,h:T.P().h,s:T.stats(0,128)})')
    check(G,'recortar el lienzo a la selección', st['w']==300 and st['h']==200 and near([st['s']['x0'],st['s']['y0'],st['s']['x1'],st['s']['y1']],[50,50,250,150],1), st)
    # medidas impares: relleno, varita y exportación siguen alineados
    ev('()=>__trazo.CanvasOps.resize(1201,899)'); S.wait(150); ev('()=>{T.clear();T.view1();}'); ring(400,350,120)
    ev('()=>{__trazo.App.setColor([0.9,0.1,0.1]);__trazo.App.opt.all=true;__trazo.App.opt.gap=0;}'); tap('fill',400,350)
    a=ev('()=>T.lpx(0,400,350)'); b=ev('()=>T.lpx(0,700,350)'); n1=ev('()=>T.stats(0,128).n')
    check(G,'lienzo de medidas impares (1201 × 899): el relleno sigue exacto', a[3]==255 and b[3]==0 and abs(n1-math.pi*124*124)<math.pi*124*124*0.04, [a,b,n1])
    ev('()=>{__trazo.App.opt.all=false;}'); tap('wand',400,350); sb=ev('()=>T.P().selBox'); e=ev('()=>{const e=T.P().exportPixels(1,true,true);return [e.w,e.h,e.px.length]}')
    check(G,'lienzo de medidas impares: varita y exportación correctas', near(sb,[276,226,524,474],6) and e==[1201,899,1201*899*4], [sb,e])
    ev('()=>{T.P().deselect();__trazo.App.opt.all=true;}')
    ev('()=>__trazo.CanvasOps.resize(1200,900)'); S.wait(150); check(G,'volver a 1200 × 900', ev('()=>[T.P().w,T.P().h]')==[1200,900] and ev('()=>T.gl()')==0)
    # ---- ajustes de imagen ----
    def filt(f):
        reset(); ev('()=>{const P=T.P();P.selectAll();P.fillArea([0.8,0.2,0.2],false);P.deselect();__trazo.App.setTool("selrect");}')
        drag('selrect',[[500,300,.5],[600,400,.5],[700,500,.5]]); ev('()=>{const P=T.P();P.fillArea([0.2,0.2,0.8],false);P.deselect();}')
        ev('(f)=>{const P=T.P();P.beginXf("filter");P.setFilter(f);P.applyXf();}',f); return [ev('()=>T.lpx(0,200,200)'), ev('()=>T.lpx(0,600,400)'), ev('()=>T.lpx(0,500,400)')]
    r=filt({'hue':1/3}); check(G,'ajuste de tono: el rojo pasa a verde', r[0][1]>170 and r[0][0]<90, r)
    r=filt({'sat':0}); check(G,'saturación a cero: queda en grises', abs(r[0][0]-r[0][1])<=2 and abs(r[0][1]-r[0][2])<=2, r)
    r0=filt({}); r=filt({'bri':0.2}); check(G,'brillo: aclara la imagen', r[0][0]>r0[0][0]+20 and r[0][2]>r0[0][2]+20, [r0,r])
    r=filt({'con':1.8}); check(G,'contraste: separa claros y oscuros', r[0][0]>r0[0][0] and r[0][1]<r0[0][1], [r0,r])
    r=filt({'blur':12}); check(G,'desenfoque: funde los bordes', 40<r[2][0]<200 and 40<r[2][2]<200 and abs(r[2][0]-r0[2][0])>20, [r0,r])
    r=filt({'sharp':1.5}); check(G,'enfoque: se aplica sin alterar zonas lisas', near(r[0],r0[0],3), [r0,r])
    reset(); ev('()=>{const P=T.P();P.selectAll();P.fillArea([0.8,0.2,0.2],false);P.deselect();}'); h0=ev('()=>T.hash()')
    ev('()=>{const P=T.P();P.beginXf("filter");P.setFilter({hue:0.5,blur:8});P.cancelXf();}'); check(G,'cancelar los ajustes no cambia la capa', ev('()=>T.hash()')==h0)
    ev('()=>{const P=T.P();P.beginXf("filter");P.setFilter({hue:0.5});P.applyXf();P.doUndo();}'); check(G,'los ajustes aplicados se deshacen', ev('()=>T.hash()')==h0)
    reset(); check(G,'sin errores de WebGL ni de JavaScript en las herramientas', ev('()=>T.gl()')==0 and not S.errs(), S.errs())
if __name__=='__main__':
    S=Sess()
    try: run(S)
    finally:
        print(S.errs()); S.close()
    report(OUT+'r_tools.txt')
