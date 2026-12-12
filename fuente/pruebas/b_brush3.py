"""Versión 0.3, tanda C: cerdas, sellos, tramas, punta doble, color variable, secado, reserva, materiales, clonar y licuar."""
from lib import *
import numpy as np
from scipy import ndimage
G='Pinceles y pintura (0.3)'
def run(S):
    ev=S.ev; g=G+(' (motor de Safari)' if S.engine=='webkit' else '')
    def layer(li=0):
        b=ev('(li)=>{const P=T.P();P._settleAll();const d=P.readLayer(P.layers[li],"c");P.freeTemp();let s="";const u=new Uint8Array(d.buffer,d.byteOffset,d.length);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)}',li)
        return np.frombuffer(base64.b64decode(b),dtype=np.uint8).reshape(900,1200,4)
    def reset(): ev('()=>{T.clear();T.view1();T.resetOv();__trazo.In.penT=-1e9;T._t=0;__trazo.App.set.dry=false;__trazo.App.set.dryMin=0;__trazo.App.applySym();if(__trazo.App.reserve)__trazo.App.setReserve(false);}')
    def stroke(bid,col,pts,ov=None): ev('([b,c,pts,ov])=>{T.brush(b,c,ov||undefined);T.dstroke(pts);__trazo.In.penT=-1e9;T._t=0;}',[bid,col,pts,ov]); S.wait(60)
    ev('async()=>{await __trazo.newDoc({w:1200,h:900,surface:"lino-medio",name:"Pinceles3"});__trazo.App.set.lapse=false;__trazo.App.set.quick=false;}'); S.wait(200); reset()
    r=ev('()=>({n:__trazo.BRUSHES.filter(b=>!b.mine).length,cats:__trazo.BRUSH_CATS.filter(c=>c[0]!=="mio").map(c=>c[0]),cer:__trazo.BRUSHES.filter(b=>b.cat==="cer").length,est:__trazo.BRUSHES.filter(b=>b.cat==="est").length})')
    check(g,'186 pinceles en 12 familias: 6 de cerdas y 20 de estampados y tramas', r['n']==186 and len(r['cats'])==12 and r['cer']==6 and r['est']==20, r)
    H=line(200,400,1000,400,160,0.85)
    # ---- cerdas ----
    def streak(a):      # cuánto cambia la cobertura de un píxel al siguiente al cortar el trazo de lado a lado
        cols=[a[340:460,x,3].astype(int) for x in (500,600,700)]; out=[]
        for c in cols:
            idx=np.nonzero(c>30)[0]
            if len(idx)<8: continue
            core=c[idx[0]+3:idx[-1]-2]; out.append(float(np.abs(np.diff(core)).mean()))
        return sum(out)/max(1,len(out))
    reset(); stroke('brocha-de-cerdas','#1d4e9e',H); sb=streak(layer())
    reset(); stroke('aerografo-duro','#1d4e9e',H,{'size':60,'flow':0.9}); sn=streak(layer())
    check(g,'cerdas: el trazo deja hilos separados (variación %.1f frente a %.1f de un pincel liso)'%(sb,sn), sb>12 and sb>sn*3, [sb,sn])
    reset(); stroke('pincel-gastado','#a03020',line(150,400,1050,400,200,0.85)); a=layer(); c0=int((a[330:470,200:350,3]>60).sum()); c1=int((a[330:470,850:1000,3]>60).sum())
    check(g,'cerdas: el pincel gastado se queda sin pintura al avanzar (%d → %d px)'%(c0,c1), c1<c0*0.6 and c0>1500, [c0,c1])
    reset(); stroke('brocha-de-cerdas','#1d4e9e',line(200,300,1000,300,160,0.25)); wl=int((layer()[200:400,600,3]>60).sum()); stroke('brocha-de-cerdas','#1d4e9e',line(200,600,1000,600,160,0.95)); wh=int((layer()[500:700,600,3]>60).sum())
    check(g,'cerdas: con más presión se abren y cubren más (%d → %d px)'%(wl,wh), wh>wl*1.3, [wl,wh])
    # ---- sellos ----
    def comps(a,thr=120): lab,n=ndimage.label(a[:,:,3]>thr); return lab,n
    reset(); stroke('sello-de-estrellas','#203080',H,{'sizeJ':0,'angJ':0}); a=layer(); lab,n=comps(a)
    check(g,'sellos: el trazo deja figuras sueltas (%d estrellas)'%n, 6<=n<=14, n)
    sl=ndimage.find_objects(lab)[0]; box=a[sl][:,:,3]>120; fill=box.mean(); hh,ww=box.shape
    check(g,'sellos: la figura es una estrella, no un disco (ocupa el %d %% de su caja)'%round(fill*100), 0.25<fill<0.55 and 40<ww<90 and 40<hh<90, [fill,ww,hh])
    seen={}
    for bid in ['sello-de-corazones','sello-de-hojas','sello-de-flores','sello-de-copos','costura','cadena','burbujas']:
        reset(); stroke(bid,'#202020',H,{'sizeJ':0}); a=layer(); lab,n=comps(a); cov=float((a[:,:,3]>120).mean()); seen[bid]=(n,round(cov,4))
    check(g,'sellos: corazones, hojas, flores, copos, costura, cadena y burbujas dejan cada uno su figura', all(v[0]>=1 and v[1]>0.0005 for v in seen.values()) and len(set(v[1] for v in seen.values()))>=6, seen)
    check(g,'sellos: la costura deja puntadas separadas', seen['costura'][0]>=8, seen['costura'])
    # ---- tramas ----
    reset(); stroke('semitono-de-puntos-medio','#000000',H); a=layer(); reg=a[385:415,300:900,3]; mid=float(((reg>40)&(reg<215)).mean()); cov=float((reg>128).mean())
    check(g,'trama: puntos nítidos, sin grises (%.0f %% de píxeles intermedios)'%(mid*100), mid<0.3 and 0.2<cov<0.98, [mid,cov])
    lab,n=ndimage.label(reg>128)
    reset(); stroke('semitono-de-puntos-medio','#000000',line(200,400,1000,400,160,0.3)); a2=layer(); cov2=float((a2[385:415,300:900,3]>128).mean())
    check(g,'trama: con menos presión los puntos son más pequeños (cubre %d %% → %d %%)'%(round(cov2*100),round(cov*100)), cov2<cov-0.1, [cov2,cov])
    reset(); stroke('semitono-de-lineas','#000000',H); a=layer(); reg=a[330:470,600,3]>128; tr=int(np.abs(np.diff(reg.astype(int))).sum())
    check(g,'trama de líneas: el corte alterna tinta y papel (%d cambios)'%tr, tr>=8, tr)
    reset(); stroke('semitono-de-puntos-fino','#000000',H); f=layer(); reset(); stroke('semitono-de-puntos-grueso','#000000',H); c=layer()
    reset(); stroke('semitono-de-puntos-fino','#000000',line(200,400,1000,400,160,0.3)); f=layer(); reset(); stroke('semitono-de-puntos-grueso','#000000',line(200,400,1000,400,160,0.3)); c=layer()
    nf=ndimage.label(f[370:430,300:900,3]>128)[1]; nc=ndimage.label(c[370:430,300:900,3]>128)[1]
    check(g,'trama fina y gruesa: la fina tiene muchos más puntos (%d frente a %d)'%(nf,nc), nf>nc*2 and nc>=8, [nf,nc])
    # ---- punta doble ----
    reset(); stroke('rodillo-con-textura','#602090',H); d=layer(); cd=float((d[340:460,300:900,3]>100).mean())
    reset(); stroke('rodillo-con-textura','#602090',H,{'dual':0}); s=layer(); cs=float((s[340:460,300:900,3]>100).mean())
    check(g,'punta doble: la segunda punta abre huecos en la primera (cubre %d %% frente a %d %%)'%(round(cd*100),round(cs*100)), 0.1<cd<cs-0.15, [cd,cs])
    # ---- color variable ----
    reset(); stroke('confeti-de-colores','#d03030',H); a=layer(); m=a[:,:,3]>200; rgb=a[m][:,:3].astype(float); hue=np.arctan2(1.732*(rgb[:,1]-rgb[:,2]),2*rgb[:,0]-rgb[:,1]-rgb[:,2]); nb=len(set(np.round(hue/1.05).astype(int)))
    check(g,'color variable: el confeti sale de varios colores (%d familias de tono)'%nb, nb>=4, nb)
    reset(); stroke('estilografo-0-8','#d03030',H,{'valJ':0.4,'sp':1.4,'size':24}); a=layer(); m=a[:,:,3]>200; v=a[m][:,0]; check(g,'color variable: «Variar el brillo» cambia cada toque del pincel', int(v.max())-int(v.min())>60, [int(v.min()),int(v.max())])
    # ---- secado gradual ----
    V=line(500,150,500,650,60,0.9); X=line(200,400,800,400,80,0.9)
    def cross(age_ms):
        reset(); ev('()=>{__trazo.App.set.dryMin=1;__trazo.App.applySym();}'); stroke('oleo-plano','#1030c0',V,{'size':90})
        ev('(ms)=>{T.P().layers[0].wetAt=performance.now()-ms}',age_ms); stroke('oleo-plano','#f0d010',X,{'size':60}); return ev('()=>T.lpx(0,500,400)')
    w=cross(1000); d=cross(120000); h=cross(30000)
    check(g,'secado: recién pintado, el amarillo se mezcla con el azul', w[0]<170 and w[1]>w[0]+15, w)
    check(g,'secado: pasado el tiempo, la capa está seca y el amarillo cubre', d[0]>205 and d[0]>w[0]+40, [w,d])
    check(g,'secado: a medio secar se mezcla menos', w[0]<=h[0]<=d[0]+6, [w,h,d])
    ev('()=>{T.P().layers[0].wetAt=performance.now()-120000;}'); k0=ev('()=>T.P().wetness(T.P().layers[0])'); ev('()=>T.P().rewet(T.P().layers[0])'); k1=ev('()=>T.P().wetness(T.P().layers[0])')
    check(g,'secado: «Rehumedecer» vuelve a dejar la capa fresca', k0==0 and k1>0.99, [k0,k1])
    ev('()=>{__trazo.App.set.dryMin=0;__trazo.App.applySym();}'); check(g,'secado: en «Nunca» la pintura sigue siempre fresca', ev('()=>{T.P().layers[0].wetAt=0;return T.P().wetness(T.P().layers[0])}')==1)
    # ---- reserva ----
    reset(); u0=ev('()=>T.P().undo.length'); ev('()=>__trazo.App.setReserve(true)')
    stroke('aerografo-duro','#000000',line(300,450,900,450,60,0.9),{'size':60}); st=ev('()=>({sel:T.P().selOn,undo:T.P().undo.length,res:__trazo.App.reserve,n:T.stats(0,4).n})')
    check(g,'reserva: pintar la reserva no mancha la capa ni gasta pasos de deshacer', st['sel'] and st['undo']==u0 and st['res'] and st['n']==0, st)
    ev('()=>__trazo.App.setReserve(false)'); stroke('aerografo-duro','#1d4e9e',line(600,200,600,700,60,0.95),{'size':200})
    a=layer(); inside=int(a[450,600,3]); above=int(a[330,600,3]); below=int(a[570,600,3])
    check(g,'reserva: el color no entra en la zona protegida y sí alrededor', inside<25 and above>150 and below>150, [inside,above,below])
    ev('()=>{__trazo.App.setReserve(true);__trazo.UI.syncCtx();}'); r=ev('()=>({t:document.querySelector("#ctx .cttl").textContent,b:[...document.querySelectorAll("#ctx button")].map(b=>b.textContent)})')
    check(g,'reserva: su barra ofrece «Quitar las reservas» y «Listo»', r['t']=='Reserva' and r['b']==['Quitar las reservas','Listo'], r)
    ev('()=>{[...document.querySelectorAll("#ctx button")][0].click()}'); S.wait(60); ev('()=>__trazo.App.setReserve(false)'); stroke('aerografo-duro','#c02020',line(300,450,900,450,60,0.95),{'size':40})
    check(g,'reserva: al quitarlas se vuelve a pintar en cualquier parte', ev('()=>T.P().selOn')==False and ev('()=>T.lpx(0,450,450)')[0]>120, ev('()=>T.lpx(0,450,450)'))
    ev('()=>{__trazo.App.setReserve(true);__trazo.App.setTool("erase");}'); check(g,'reserva: se apaga al cambiar de herramienta', ev('()=>__trazo.App.reserve')==False); ev('()=>{__trazo.App.setTool("paint");T.P().deselect();}')
    # ---- clonar ----
    reset(); ev('()=>{const P=T.P();const c=__trazo.docCanvas();c.fillStyle="#fff";c.fillRect(200,200,100,100);P.setSelection(c.canvas,[200,200,300,300],false);P.fillArea([0.85,0.1,0.1],false);P.deselect();__trazo.App.clone.pick=true;__trazo.App.setTool("clone");Object.assign(__trazo.App.opt,{cloneSize:80,cloneHard:0.8,cloneFlow:1});}'); h0=ev('()=>T.hash()'); u0=ev('()=>T.P().undo.length')
    ev('()=>{const q=T.d2s(250,250);T.pen("pointerdown",q[0],q[1],.5);T.pen("pointerup",q[0],q[1],0);__trazo.requestFrame();}'); S.wait(120)
    st=ev('()=>({src:__trazo.App.clone.src,undo:T.P().undo.length,ov:document.getElementById("gov").style.display,info:document.querySelector("#ctx .cinfo").textContent})')
    check(g,'clonar: el primer toque fija el origen y lo marca en pantalla', st['src'] and abs(st['src'][0]-250)<1 and st['undo']==u0 and st['ov']=='block' and st['info']=='Origen fijado', st)
    ev('()=>{T.dstroke(%s);__trazo.In.penT=-1e9;}'%json.dumps(line(630,450,670,450,20,0.6))); S.wait(80); a=layer()
    c=a[450,650]; far=a[450,760]; src=a[250,250]
    check(g,'clonar: pintar en otra zona copia allí lo del origen', c[0]>190 and c[1]<60 and c[3]>220 and far[3]==0 and src[3]==255 and ev('()=>T.P().undo.length')==u0+1, [list(map(int,c)),list(map(int,far))])
    ev('()=>T.P().doUndo()'); check(g,'clonar: se deshace de un paso', ev('()=>T.hash()')==h0)
    # ---- licuar ----
    reset(); stroke('estilografo-0-8','#000000',line(600,100,600,800,140,0.8),{'size':8}); h0=ev('()=>T.hash()'); u0=ev('()=>T.P().undo.length')
    ev('()=>{__trazo.App.setTool("liq");Object.assign(__trazo.App.opt,{liqSize:200,liqStr:0.9,liqMode:0});T.dstroke(%s);__trazo.In.penT=-1e9;}'%json.dumps(line(560,450,700,450,40,0.6))); S.wait(80); a=layer()
    xm=lambda y: float(np.average(np.arange(1200),weights=a[y,:,3].astype(float)+1e-9))
    check(g,'licuar «Empujar»: arrastra la línea hacia donde va el lápiz (%.0f px) y no toca lo lejano'%(xm(450)-600), xm(450)>625 and abs(xm(150)-600)<1.5 and ev('()=>T.P().undo.length')==u0+1, [xm(450),xm(150)])
    ev('()=>T.P().doUndo()'); check(g,'licuar: se deshace de un paso, idéntico', ev('()=>T.hash()')==h0)
    def blob(mode):
        reset(); ev('()=>{T.brush("estilografo-0-8","#000000",{size:80});const q=T.d2s(600,450);T.pen("pointerdown",q[0],q[1],.9);T.pen("pointerup",q[0],q[1],0);__trazo.In.penT=-1e9;}'); S.wait(60); n0=int((layer()[:,:,3]>128).sum())
        ev('(m)=>{__trazo.App.setTool("liq");Object.assign(__trazo.App.opt,{liqSize:240,liqStr:1,liqMode:m});const q=T.d2s(600,450);T.pen("pointerdown",q[0],q[1],.6);for(let k=0;k<14;k++)T.pen("pointermove",q[0]+(k%2),q[1],.6);T.pen("pointerup",q[0],q[1],0);__trazo.In.penT=-1e9;}',mode); S.wait(80)
        return n0,int((layer()[:,:,3]>128).sum())
    n0,n1=blob(1); check(g,'licuar «Inflar»: agranda lo que hay bajo el pincel (%d → %d px)'%(n0,n1), n1>n0*1.25, [n0,n1])
    n0,n2=blob(2); check(g,'licuar «Pellizcar»: lo encoge (%d → %d px)'%(n0,n2), n2<n0*0.8, [n0,n2])
    reset(); stroke('estilografo-0-8','#000000',line(450,450,750,450,60,0.8),{'size':10}); ev('()=>T.snap()')
    ev('()=>{__trazo.App.setTool("liq");Object.assign(__trazo.App.opt,{liqSize:260,liqStr:1,liqMode:3});const q=T.d2s(600,450);T.pen("pointerdown",q[0],q[1],.6);for(let k=0;k<10;k++)T.pen("pointermove",q[0]+(k%2),q[1],.6);T.pen("pointerup",q[0],q[1],0);__trazo.In.penT=-1e9;}'); S.wait(80); a=layer()
    ys=np.nonzero(a[:,560:640,3]>128)[0]; check(g,'licuar «Torcer»: gira la línea alrededor del pincel (alto %d px)'%(ys.max()-ys.min()), ys.max()-ys.min()>40, int(ys.max()-ys.min()))
    r=ev('()=>({t:document.querySelector("#ctx .cttl").textContent,seg:[...document.querySelectorAll("#ctx .seg button")].map(b=>b.textContent),sl:document.querySelectorAll("#ctx input[type=range]").length})')
    check(g,'licuar: su barra tiene los cuatro modos, tamaño y fuerza', r['t']=='Licuar' and r['seg']==['Empujar','Inflar','Pellizcar','Torcer'] and r['sl']==2, r)
    ev('()=>{[...document.querySelectorAll("#ctx button")].find(b=>b.textContent==="Listo").click()}'); check(g,'licuar: «Listo» vuelve al pincel', ev('()=>__trazo.App.tool')=='paint')
    # ---- materiales ----
    reset(); ev('()=>{const P=T.P();const c=__trazo.docCanvas();c.fillStyle="#fff";c.fillRect(300,200,600,500);P.setSelection(c.canvas,[300,200,900,700],false);P.fillArea([0.8,0.15,0.15],false);P.deselect();}'); red=ev('()=>T.px(600,450)')
    ev('()=>T.P().setLayerProp(0,"mat",1)'); a=np.array(ev('()=>{const e=T.P().exportPixels(1,false,false);const o=[];for(let y=250;y<650;y+=7)for(let x=350;x<850;x+=7){const i=(y*e.w+x)*4;o.push([e.px[i],e.px[i+1],e.px[i+2]]);}return o}'))
    check(g,'material «Oro»: la capa se ve dorada, con brillos que cambian de un punto a otro', (a[:,0]>=a[:,1]).mean()>0.95 and (a[:,1]>=a[:,2]+10).mean()>0.9 and a[:,0].max()-a[:,0].min()>50, [a.mean(0).tolist(),int(a[:,0].min()),int(a[:,0].max())])
    h1=ev('()=>T.hash()'); ev('()=>{T.P().light.az=40;T.P().dirty=T.P().full();}'); h2=ev('()=>T.hash()'); ev('()=>{T.P().light.az=231;T.P().dirty=T.P().full();}')
    check(g,'material: el reflejo se mueve al cambiar la dirección de la luz', h1!=h2)
    outs={}
    for k,nm in [(2,'plata'),(3,'nácar'),(4,'purpurina')]:
        ev('(k)=>T.P().setLayerProp(0,"mat",k)',k); outs[nm]=ev('()=>T.hash()')
    check(g,'material: plata, nácar y purpurina dan cada uno un aspecto distinto', len(set(outs.values()))==3 and h1 not in outs.values(), outs)
    ev('()=>T.P().setLayerProp(0,"mat",2)'); a=np.array(ev('()=>{const e=T.P().exportPixels(1,false,false);const o=[];for(let y=250;y<650;y+=9)for(let x=350;x<850;x+=9){const i=(y*e.w+x)*4;o.push([e.px[i],e.px[i+1],e.px[i+2]]);}return o}')).astype(int)
    check(g,'material «Plata»: gris metálico sin el rojo original', (np.abs(a[:,0]-a[:,2])<25).mean()>0.95, a.mean(0).tolist())
    lay=ev('()=>T.lpx(0,600,450)'); check(g,'material: la pintura de la capa no cambia, solo cómo se ve', lay[0]>190 and lay[1]<60, lay)
    ev('async()=>{__trazo.App.doc.touched=true;await __trazo.flushSave()}'); S.load(); S.wait(300)
    check(g,'material: se conserva al reabrir la app', ev('()=>T.P().layers[0].mat')==2)
    ev('()=>{T.view1();__trazo.UI.openPanel("layers")}'); S.wait(200); r=ev('()=>({v:document.querySelector("#lmat").value,n:document.querySelector("#lmat").options.length})')
    check(g,'material: se elige en el panel de capas', r=={'v':'2','n':5}, r)
    ev('()=>{const s=document.querySelector("#lmat");s.value="0";s.dispatchEvent(new Event("change"));__trazo.UI.closePanel();}'); p=ev('()=>T.px(600,450)')
    check(g,'material «Normal»: vuelve el color original', abs(p[0]-red[0])<=2 and abs(p[1]-red[1])<=2, [p,red])
    # ---- interfaz ----
    ev('()=>{__trazo.App.setBrush("brocha-de-cerdas");__trazo.App.brushCat=null;__trazo.UI._bq="";__trazo.UI.openPanel("brushes");document.querySelector("#panel details").open=true;}'); S.wait(400)
    lab=ev('()=>[...document.querySelectorAll("#panel details .row label")].map(l=>l.textContent)'); chips=ev('()=>[...document.querySelectorAll("#panel .chip")].map(c=>c.textContent)')
    check(g,'ajustes de pincel: cerdas, variación de color y segunda punta', all(x in lab for x in ['Número de cerdas','Se queda sin pintura al avanzar','Variar el tono','Variar el brillo','Segunda punta']), lab)
    check(g,'panel de pinceles: aparecen «Cerdas» y «Estampados y tramas»', 'Cerdas' in chips and 'Estampados y tramas' in chips, chips)
    ev('()=>{__trazo.App.setBrush("semitono-de-puntos-medio");__trazo.UI.refreshPanel();document.querySelector("#panel details").open=true;}'); S.wait(300); lab=ev('()=>[...document.querySelectorAll("#panel details .row label")].map(l=>l.textContent)')
    check(g,'ajustes de pincel: tamaño y ángulo de la trama', 'Tamaño de la trama' in lab and 'Ángulo de la trama' in lab, lab)
    ev('()=>{__trazo.UI.openPanel("menu")}'); S.wait(120); sg=ev('()=>[...document.querySelectorAll("#panel .mitem .seg button")].map(b=>b.textContent)')
    check(g,'menú: «La pintura se seca sola» con Nunca, 1, 5 y 15 minutos', sg[:4]==['Nunca','1 min','5 min','15 min'], sg)
    ev('()=>{[...document.querySelectorAll("#panel .mitem .seg button")][2].click()}'); S.wait(120); check(g,'menú: elegir 5 minutos activa el secado y ofrece rehumedecer', ev('()=>__trazo.App.set.dryMin')==5 and ev('()=>T.P().dryMin')==5 and ev('()=>[...document.querySelectorAll("#panel .mitem")].some(m=>m.textContent.startsWith("Rehumedecer"))'))
    ev('()=>{[...document.querySelectorAll("#panel .mitem .seg button")][0].click();__trazo.UI.closePanel();T.resetOv();T.clear();}')
    er=S.errs(); check(g,'sin errores de WebGL ni de JavaScript', ev('()=>T.gl()')==0 and not er, er)
if __name__=='__main__':
    for e in (['chrome'] if len(sys.argv)<2 else sys.argv[1:]):
        S=Sess(engine=e)
        try: run(S)
        finally:
            print(e, S.errs()); S.close()
    report(OUT+'r_brush3.txt')
