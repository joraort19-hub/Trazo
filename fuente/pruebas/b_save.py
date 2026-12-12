"""Guardado por zonas en segundo plano: solo lo que cambió, sin perder nada y sin frenar el lápiz."""
from lib import *
import numpy as np
G='Guardado por zonas'
KEYS='async()=>{const id=__trazo.App.doc.id;const a=await __trazo.Store.getAllOf(id);return a.map(x=>x[0].slice(id.length+1))}'
SAVE='async()=>{__trazo.App.doc.touched=true;const ok=await __trazo.flushSave();const s=__trazo.App.lastSave||{};return {tiles:s.tiles,bytes:s.bytes,block:Math.round(s.block||0),ms:Math.round(s.ms||0),sucio:T.P().layers.map(L=>(L.dirty||!L.saved)?1:0).join("")}}'
def run(S):
    ev=S.ev; g=G+(' (motor de Safari)' if S.engine=='webkit' else '')
    # la imagen completa (con relieve y acabado) a un cuarto de tamaño, para comparar antes y después de reabrir
    def grab(): return np.frombuffer(base64.b64decode(ev('()=>{const e=T.P().exportPixels(0.25,true,true);let s="";const u=new Uint8Array(e.px.buffer,e.px.byteOffset,e.px.length);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)}')),dtype=np.uint8).astype(np.int16)
    def same(a,b,tol=2): return a.shape==b.shape and int(np.abs(a-b).max())<=tol
    ev('async()=>{await __trazo.newDoc({w:1200,h:900,surface:"lino-medio",name:"Guardado"});T.view1();T.resetOv();}'); S.wait(200)
    r=ev(SAVE); k=ev(KEYS)
    check(g,'lienzo vacío: se guarda sin ocupar espacio de capas', r['sucio']=='0' and len(k)==0 and r['tiles']==6, [r,k])
    ev('()=>{T.brush("oleo-plano","#1d4e9e");T.dstroke(%s)}'%json.dumps(line(100,100,400,160,40,0.8))); S.wait(120)
    r=ev(SAVE); k=ev(KEYS)
    check(g,'tras un trazo solo se leen los mosaicos tocados (%d de 6)'%(r['tiles']//2), r['tiles']<=4 and r['sucio']=='0', r)
    check(g,'se guardan color y relieve solo donde hay pintura', sorted(k)==['1:c:0','1:h:0'], k)
    check(g,'los mosaicos se guardan comprimidos', ev('async()=>{const id=__trazo.App.doc.id;const a=await __trazo.Store.getAllOf(id);return a.every(x=>x[1].z===1&&x[1].d.byteLength<x[1].w*x[1].h*4/3)}'))
    # dibujo completo con capas, máscara y fusión
    ev('()=>{const P=T.P();T.dstroke(%s);P.addLayer();P.layers[1].name="Tinta";T.brush("plumilla-flexible","#111111");T.dstroke(%s);P.setLayerProp(1,"blend",1);P.addMask(1);P.maskEdit=true;T.brush("aerografo-duro","#000000",{size:90});T.dstroke(%s);P.maskEdit=false;T.resetOv();}'%(json.dumps(line(200,300,1100,700,80,0.8)),json.dumps(line(150,600,1000,200,90,0.7)),json.dumps(line(500,380,700,300,30,0.9)))); S.wait(200)
    h0=grab(); r=ev(SAVE); did=ev('()=>__trazo.App.doc.id'); k=ev(KEYS)
    check(g,'dibujo con dos capas, relieve y máscara: guardado completo', r['sucio']=='00' and any(x.startswith('2:m:') for x in k) and any(x.startswith('2:c:') for x in k) and any(x.startswith('1:h:') for x in k), [r,len(k)])
    S.load(); S.wait(300)
    r2=ev('()=>({id:__trazo.App.doc.id,n:T.P().layers.length,mask:!!T.P().layers[1].maskL,blend:T.P().layers[1].blend,name:T.P().layers[1].name,gl:T.gl()})')
    check(g,'al reabrir la app el dibujo es idéntico píxel a píxel', r2['id']==did and same(grab(),h0) and r2['n']==2 and r2['mask'] and r2['blend']==1 and r2['name']=='Tinta' and r2['gl']==0, [r2])
    check(g,'recién abierto no hay nada pendiente de guardar', ev('()=>T.P().layers.map(L=>(L.dirty||!L.saved)?1:0).join("")')=='00')
    # cambio pequeño tras reabrir: se guarda solo ese trozo y el resto sigue intacto
    ev('()=>{T.view1();T.P().setActive(0);T.brush("oleo-redondo","#c03020");T.dstroke(%s)}'%json.dumps(line(900,750,1150,850,30,0.8))); S.wait(120)
    h1=grab(); r=ev(SAVE)
    check(g,'un retoque pequeño lee muy pocos mosaicos', 0<r['tiles']<=4, r)
    S.load(); S.wait(300); check(g,'el retoque se conserva al reabrir y lo demás no cambia', same(grab(),h1) and not same(h1,h0))
    # borrar todo un mosaico elimina su entrada
    n0=len(ev(KEYS)); ev('()=>{T.view1();const P=T.P();P.setActive(0);const g=__trazo.docCanvas();g.fillStyle="#fff";g.fillRect(0,0,512,512);P.setSelection(g.canvas,[0,0,512,512],false);P.fillArea([0,0,0],true);P.deselect();}')
    r=ev(SAVE); k=ev(KEYS); check(g,'borrar una zona entera libera su espacio guardado', '1:c:0' not in k and len(k)<n0, [n0,len(k)])
    # deshacer y rehacer marcan lo que tocan
    ev('()=>T.P().doUndo()'); h2=grab(); r=ev(SAVE); S.load(); S.wait(300)
    check(g,'deshacer también se guarda', same(grab(),h2) and same(h2,h1))
    # quitar la máscara borra sus mosaicos
    ev('()=>{T.view1();T.P().removeMask(1,false)}'); r=ev(SAVE); k=ev(KEYS); check(g,'quitar la máscara borra sus datos guardados', not any(':m:' in x for x in k), k[:6])
    # capa borrada y recuperada con deshacer después de guardar
    ev('()=>{T.P().deleteLayer(1)}'); ev(SAVE); k=ev(KEYS); gone=not any(x.startswith('2:') for x in k)
    ev('()=>{T.P().doUndo()}'); h3=grab(); ev(SAVE); S.load(); S.wait(300)
    check(g,'una capa borrada y recuperada con «deshacer» vuelve a guardarse entera', gone and ev('()=>T.P().layers.length')==2 and same(grab(),h3), [gone])
    # transformar, filtro y relleno (cambios de capa entera)
    ev('()=>{T.view1();T.P().setActive(0);__trazo.App.startMove();__trazo.Xf.s.tx=60;__trazo.Xf.s.rot=0.2;__trazo.Xf.upd();__trazo.Xf.apply();const P=T.P();P.beginXf("filter");P.setFilter({hue:0.2});P.applyXf();}'); S.wait(100)
    h4=grab(); r=ev(SAVE); S.load(); S.wait(300)
    check(g,'transformar y ajustar la capa se guardan completos', r['tiles']>=6 and same(grab(),h4), r)
    # guardar mientras se sigue dibujando
    ev('()=>{T.view1();T.P().setActive(0);T.brush("oleo-plano","#208040");}')
    ev('''async()=>{__trazo.App.doc.touched=true;T.P().layers[0].dirty=true;const p=__trazo.flushSave();for(let k=0;k<6;k++){T.dstroke([[100+k*150,820,.8],[160+k*150,860,.8],[220+k*150,820,.8]]);await new Promise(r=>setTimeout(r,2));}await p;}'''); S.wait(150)
    h5=grab(); r=ev(SAVE); S.load(); S.wait(300)
    check(g,'dibujar mientras se guarda no pierde ni estropea nada', same(grab(),h5), r)
    # guardar y reabrir otra vez sin tocar nada: resultado exactamente igual
    a1=grab(); ev(SAVE); S.load(); S.wait(300); a2=grab(); ev('()=>{T.P().layers.forEach(L=>{L.dirty=true})}'); ev(SAVE); S.load(); S.wait(300); a3=grab()
    d12=int(np.abs(a1-a2).max()); d23=int(np.abs(a2-a3).max()); check(g,'reabrir sin cambios da la imagen idéntica píxel a píxel', d12==0, d12)
    check(g,'volver a guardar todas las capas no degrada la imagen (dif. máx. %d de 255)'%d23, d23<=1, [d23,int((np.abs(a2-a3)>0).sum())])
    # dibujos guardados por las versiones 0.1 y 0.2 (una imagen PNG por capa)
    ev('()=>T.view1()'); h6=grab()
    ev('''async()=>{const P=T.P(),id=__trazo.App.doc.id,S=__trazo.Store;const m=await S.getDoc(id);const olds={};
      for(const L of P.layers){for(const k of ['c','h']){if(k==='h'&&!L.h)continue;const b=await __trazo.pxToBlob(P.readLayer(L,k),P.w,P.h);olds[id+':'+L.id+':'+k]=await b.arrayBuffer();}}P.freeTemp();
      delete m.fmt;m.layers.forEach(l=>{delete l.lock;delete l.clip;});
      await S._tx(['docs','blobs'],'readwrite',t=>{t.objectStore('docs').put(m);const bs=t.objectStore('blobs');bs.delete(IDBKeyRange.bound(id+':',id+':\\uffff'));for(const k in olds)bs.put(olds[k],k);});}''')
    k=ev(KEYS); S.load(); S.wait(300)
    check(g,'un dibujo guardado con la versión anterior se abre igual', all(len(x.split(':'))==2 for x in k) and same(grab(),h6), k)
    r=ev(SAVE); k=ev(KEYS); S.load(); S.wait(300)
    check(g,'y al guardarlo pasa solo al formato nuevo, sin duplicar datos', all(len(x.split(':'))==3 for x in k) and len(k)>0 and same(grab(),h6), k[:4])
    # sin Worker y sin compresión: planes B y C
    ev('()=>{T.view1();__trazo.Zip.w=null;T.brush("oleo-plano","#703090");T.dstroke(%s)}'%json.dumps(line(300,100,700,140,30,0.8))); S.wait(100); h7=grab(); ev(SAVE); S.load(); S.wait(300)
    check(g,'si el navegador no permite el trabajo en segundo plano, guarda igual', same(grab(),h7))
    ev('()=>{T.view1();__trazo.Zip.can=false;T.brush("oleo-plano","#907020");T.dstroke(%s)}'%json.dumps(line(300,200,700,240,30,0.8))); S.wait(100); h8=grab(); ev(SAVE)
    raw=ev('async()=>{const id=__trazo.App.doc.id;const a=await __trazo.Store.getAllOf(id);return a.filter(x=>x[1].z===0).length}'); S.load(); S.wait(300)
    check(g,'si no hay compresión, guarda sin comprimir y abre igual', raw>0 and same(grab(),h8), raw)
    # tiempos
    ev('()=>{T.view1();T.brush("lapiz-hb","#222222");T.dstroke(%s)}'%json.dumps(line(300,400,500,420,30,0.6))); S.wait(100); r=ev(SAVE)
    check(g,'guardar tras un trazo de lápiz bloquea muy poco la app (%d ms)'%r['block'], r['block']<(400 if S.engine=='webkit' else 120), r)
    # borrar el dibujo borra todos sus datos
    did=ev('()=>__trazo.App.doc.id'); ev('async(id)=>{await __trazo.Store.del(id)}',did)
    check(g,'borrar un dibujo borra todos sus mosaicos', ev('async(id)=>(await __trazo.Store.getAllOf(id)).length',did)==0)
    ev('async()=>{await __trazo.newDoc({w:1200,h:900,surface:"lino-medio",name:"Prueba"});T.resetOv();}'); S.wait(150)
    er=S.errs(); gle=ev('()=>T.gl()'); check(g,'sin errores de WebGL ni de JavaScript en el guardado', gle==0 and not er, [gle,er])
if __name__=='__main__':
    for e in (['chrome','webkit'] if len(sys.argv)<2 else sys.argv[1:]):
        S=Sess(engine=e)
        try: run(S)
        finally:
            print(e, S.errs()); S.close()
    report(OUT+'r_save.txt')
