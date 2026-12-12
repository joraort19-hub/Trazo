"""Versión 0.3, tanda A: historial visible, versiones, calidad adaptable y guardado continuo."""
from lib import *
G='Fiabilidad'
def run(S):
    ev=S.ev; g=G+(' (motor de Safari)' if S.engine=='webkit' else '')
    ev('async()=>{await __trazo.newDoc({w:1200,h:900,surface:"lino-medio",name:"Historial"});T.view1();T.resetOv();}'); S.wait(200)
    lab=lambda: ev('()=>T.P().undo.map(e=>e.label)')
    ev('()=>{T.brush("oleo-plano","#1d4e9e");T.dstroke(%s)}'%json.dumps(line(200,300,700,340,40,0.8))); S.wait(80)
    check(g,'historial: el trazo lleva el nombre del pincel', lab()[-1]=='Óleo plano', lab())
    ev('()=>{__trazo.App.setColor([0.9,0.2,0.1]);__trazo.App.setTool("fill");const q=T.d2s(900,700);T.pen("pointerdown",q[0],q[1],.5);T.pen("pointerup",q[0],q[1],0);__trazo.App.setTool("paint")}'); S.wait(60)
    check(g,'historial: el relleno se llama «Relleno»', lab()[-1]=='Relleno', lab())
    ev('()=>{T.P().addLayer()}'); check(g,'historial: «Capa nueva»', lab()[-1]=='Capa nueva', lab())
    ev('()=>{T.brush("lapiz-hb","#222222");T.dstroke(%s)}'%json.dumps(line(200,500,700,540,40,0.6))); S.wait(60)
    ev('()=>{__trazo.App.startMove();__trazo.Xf.s.tx=40;__trazo.Xf.upd();__trazo.Xf.apply()}'); check(g,'historial: «Transformar»', lab()[-1]=='Transformar', lab())
    ev('()=>{const P=T.P();P.beginXf("filter");P.setFilter({hue:0.3});P.applyXf()}'); check(g,'historial: «Ajustes de imagen»', lab()[-1]=='Ajustes de imagen', lab())
    ev('()=>{__trazo.App.setTool("grad");T.dstroke([[200,700,.5],[400,700,.5],[600,700,.5]]);__trazo.App.setTool("paint")}'); S.wait(60); check(g,'historial: «Degradado»', lab()[-1]=='Degradado', lab())
    ev('()=>{__trazo.addText({text:"Hola",font:"Georgia",size:80,bold:false,italic:false,align:"center"});__trazo.Xf.apply()}'); S.wait(60); check(g,'historial: el texto lleva su nombre', lab()[-1].startswith('Texto'), lab())
    ev('()=>{T.P().mergeDown(T.P().active)}'); check(g,'historial: «Fusionar capas»', lab()[-1]=='Fusionar capas', lab())
    n=len(lab()); ev('()=>T.snap()'); h=ev('()=>T.hash()')
    ev('()=>T.P().jump(1)'); st=ev('()=>({u:T.P().undo.length,r:T.P().redo.length,n:T.P().layers.length})')
    check(g,'historial: saltar al primer paso deshace todo lo posterior', st['u']==1 and st['r']==n-1 and st['n']==1, st)
    ev('(n)=>T.P().jump(n)',n); check(g,'historial: saltar al último paso lo rehace todo, idéntico', ev('()=>T.hash()')==h and ev('()=>T.P().undo.length')==n)
    ev('()=>T.P().jump(0)'); check(g,'historial: «Inicio» deja el lienzo como al abrir', ev('()=>T.P().undo.length')==0 and ev('()=>T.stats(0,4).n')==0); ev('(n)=>T.P().jump(n)',n)
    # panel
    ev('()=>__trazo.UI.openPanel("history")'); S.wait(150); rows=ev('()=>[...document.querySelectorAll("#panel .hrow")].map(r=>[r.querySelector(".hl").textContent,r.classList.contains("on"),r.classList.contains("fut")])')
    check(g,'panel de historial: un renglón por paso, con el actual marcado', len(rows)==n+1 and rows[0][0]=='Fusionar capas' and rows[0][1] and rows[-1][0]=='Inicio', rows[:3])
    ev('()=>{[...document.querySelectorAll("#panel .hrow")][3].click()}'); S.wait(150)
    st=ev('()=>({u:T.P().undo.length,r:T.P().redo.length,fut:document.querySelectorAll("#panel .hrow.fut").length,on:document.querySelector("#panel .hrow.on .hn").textContent})')
    check(g,'panel de historial: tocar un paso vuelve a ese momento y deja en gris lo posterior', st['u']==n-3 and st['r']==3 and st['fut']==3 and st['on']==str(n-3), st)
    ev('()=>{T.brush("lapiz-hb","#222222");T.dstroke(%s)}'%json.dumps(line(300,200,500,220,20,0.6))); S.wait(350)
    st=ev('()=>({open:__trazo.UI.panelName,fut:document.querySelectorAll("#panel .hrow.fut").length,top:document.querySelector("#panel .hrow .hl").textContent})')
    check(g,'panel de historial: sigue abierto al pintar y se actualiza solo', st['open']=='history' and st['fut']==0 and st['top']=='Lápiz HB', st)
    ev('()=>__trazo.UI.closePanel()')
    ev('()=>{for(let k=0;k<70;k++){const q=T.d2s(100+k*14,800);T.pen("pointerdown",q[0],q[1],.6);T.pen("pointerup",q[0],q[1],0);}}'); S.wait(100)
    check(g,'historial: guarda más de 40 pasos (ahora %d)'%ev('()=>T.P().undo.length'), ev('()=>T.P().undo.length')>=70)
    # guardado continuo
    S.wait(2700); check(g,'guardado continuo: a los pocos segundos de pintar ya está guardado', ev('()=>T.P().layers.every(L=>!L.dirty&&L.saved)') and ev('()=>!!__trazo.App.lastSave'))
    # versiones
    ev('()=>T.snap(true,true)'); did=ev('()=>__trazo.App.doc.id'); n0=ev('async()=>(await __trazo.Store.list()).length')
    key=ev('async()=>await window.Versions.save("Antes de cambiar")'); vs=ev('async()=>await window.Versions.list()')
    check(g,'versiones: guardar una crea la instantánea con miniatura', len(vs)==1 and vs[0]['name']=='Antes de cambiar' and vs[0]['thumb'].startswith('data:image/jpeg') and vs[0]['bytes']>1000, [len(vs)])
    ev('()=>{T.brush("oleo-plano","#208040");T.dstroke(%s)}'%json.dumps(line(100,100,1100,800,60,0.9))); S.wait(100)
    ev('()=>__trazo.UI.openPanel("versions")'); S.wait(400); r=ev('()=>({n:document.querySelectorAll("#panel .vitem").length,btn:[...document.querySelectorAll("#panel .vitem button")].map(b=>b.textContent)})')
    check(g,'panel de versiones: lista la versión con «Abrir como copia» y «Borrar»', r['n']==1 and r['btn']==['Abrir como copia','Borrar'], r)
    ev('()=>__trazo.UI.closePanel()')
    nm=ev('async(k)=>await window.Versions.open(k)',key); S.wait(400)
    r=ev('()=>({id:__trazo.App.doc.id,name:__trazo.App.doc.name,n:T.P().layers.length})'); df=ev('()=>T.cmp(true,true)')
    check(g,'versiones: se abre como dibujo aparte, igual al momento guardado (dif. %d/255)'%df, r['id']!=did and 'Antes de cambiar' in r['name'] and df<=3, [r,df])
    check(g,'versiones: el dibujo original sigue en la galería', ev('async()=>(await __trazo.Store.list()).length')==n0+1)
    ev('async(id)=>{await __trazo.flushSave();await __trazo.openDoc(id)}',did); S.wait(300)
    ev('async(k)=>await window.Versions.del(k)',key); check(g,'versiones: se pueden borrar', len(ev('async()=>await window.Versions.list()'))==0)
    ev('async()=>await window.Versions.save("Otra")'); ev('async(id)=>{const cur=__trazo.App.doc.id;await __trazo.newDoc({w:800,h:600,surface:"lino-medio",name:"X"});await __trazo.Store.del(cur);}',did)
    check(g,'versiones: al borrar un dibujo se borran también sus versiones', ev('async(id)=>(await __trazo.Store.getAllOf("ver:"+id)).length',did)==0)
    # calidad adaptable
    ev('async()=>{await __trazo.newDoc({w:1200,h:900,surface:"lino-medio",name:"Calidad"});T.view1();__trazo.App.set.adapt=true;__trazo.App.q.scale=1;__trazo.App.q.slow=0;__trazo.resize();}'); S.wait(200)
    w0=ev('()=>document.getElementById("view").width')
    r=ev('''()=>{const real=performance.now.bind(performance);let fake=real();performance.now=()=>fake;T.brush("oleo-plano","#204080");const a=T.d2s(200,300);T.pen("pointerdown",a[0],a[1],.7);
      for(let k=1;k<60;k++){const b=T.d2s(200+k*8,300);T.pen("pointermove",b[0],b[1],.7);fake+=48;__trazo.frame();}
      const slow=__trazo.App.q.slow;const z=T.d2s(680,300);T.pen("pointerup",z[0],z[1],0);performance.now=real;return [slow,__trazo.App.q.scale,document.getElementById("view").width]}''')
    check(g,'calidad adaptable: con cuadros lentos (48 ms) baja la nitidez de la vista al soltar el lápiz', r[0]>=24 and r[1]==0.75 and abs(r[2]-w0*0.75)<=2, [r,w0])
    ev('()=>{T.clear();T.view1();T.brush("estilografo-0-5","#000000");const q=T.d2s(300,200);T.pen("pointerdown",q[0],q[1],.5);T.pen("pointerup",q[0],q[1],0);}'); S.wait(60); st=ev('()=>T.stats(0)')
    check(g,'calidad adaptable: con la vista más ligera el punto sigue cayendo bajo la punta', st['n']>3 and abs(st['cx']-300)<0.6 and abs(st['cy']-200)<0.6, st)
    r=ev('''()=>{const real=performance.now.bind(performance);let fake=real();performance.now=()=>fake;const a=T.d2s(200,400);T.pen("pointerdown",a[0],a[1],.7);
      for(let k=1;k<60;k++){const b=T.d2s(200+k*8,400);T.pen("pointermove",b[0],b[1],.7);fake+=12;__trazo.frame();}
      const z=T.d2s(680,400);T.pen("pointerup",z[0],z[1],0);performance.now=real;return [__trazo.App.q.slow,__trazo.App.q.scale]}''')
    check(g,'calidad adaptable: con cuadros rápidos (12 ms) no cambia nada', r==[0,0.75], r)
    ev('()=>{__trazo.UI.openPanel("pen");document.querySelector("#t-adapt").click();}'); S.wait(100)
    check(g,'calidad adaptable: al apagarla vuelve la nitidez completa', ev('()=>__trazo.App.q.scale')==1 and ev('()=>document.getElementById("view").width')==w0)
    ev('()=>{document.querySelector("#t-adapt").click();__trazo.UI.closePanel();T.clear();}')
    er=S.errs(); check(g,'sin errores de WebGL ni de JavaScript', ev('()=>T.gl()')==0 and not er, er)
if __name__=='__main__':
    for e in (['chrome','webkit'] if len(sys.argv)<2 else sys.argv[1:]):
        S=Sess(engine=e)
        try: run(S)
        finally:
            print(e, S.errs()); S.close()
    report(OUT+'r_core3.txt')
