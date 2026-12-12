"""Exportar, copias, vídeo del proceso, animación, contenido propio y guardado."""
from lib import *
import zipfile, struct
from PIL import Image
G='Archivos y contenido propio'
def run(S):
    ev=S.ev
    def reset(): ev('()=>{T.clear();T.view1();T.resetOv();}')
    def blob(kind):
        b=ev('''async (k)=>{const b=await __trazo.exportAs(k);document.getElementById('overlay').hidden=true;document.getElementById('overlay').replaceChildren();return b?[b.type,await T.b64(b)]:null}''',kind)
        return (b[0], base64.b64decode(b[1])) if b else (None,b'')
    def paint():
        reset(); ev('()=>{T.brush("oleo-plano","#1d4e9e");T.dstroke(%s);const P=T.P();P.addLayer();P.layers[1].name="Tinta";T.brush("plumilla-flexible","#111111");T.dstroke(%s);P.setLayerProp(1,"opacity",0.8);P.setLayerProp(1,"blend",1);}'%(json.dumps(line(200,300,900,400,70,0.8)),json.dumps(line(250,500,950,600,90,0.7)))); S.wait(150)
    paint()
    # ---- imágenes ----
    t,d=blob('png'); im=Image.open(io.BytesIO(d)); check(G,'PNG con relieve: archivo válido de 1200 × 900', t=='image/png' and im.size==(1200,900) and im.format=='PNG', [t,im.size])
    t,d2=blob('flat'); im2=Image.open(io.BytesIO(d2)); check(G,'PNG plano: válido y distinto del que lleva relieve', im2.size==(1200,900) and d2!=d)
    t,d3=blob('jpg'); im3=Image.open(io.BytesIO(d3)); check(G,'JPG: archivo válido y más ligero', t=='image/jpeg' and im3.format=='JPEG' and im3.size==(1200,900) and len(d3)<len(d), [t,len(d3),len(d)])
    t,d4=blob('transp'); im4=Image.open(io.BytesIO(d4)).convert('RGBA'); a=im4.getpixel((50,50)); b=im4.getpixel((550,350))
    check(G,'PNG transparente: sin papel fuera de la pintura', im4.size==(1200,900) and a[3]==0 and b[3]>150, [a,b])
    # ---- PSD ----
    t,d=blob('psd'); ok=d[:4]==b'8BPS' and struct.unpack('>H',d[4:6])[0]==1
    ch,h,w,depth,mode=struct.unpack('>HIIHH',d[12:26])
    check(G,'PSD: cabecera correcta (RGB de 8 bits, 1200 × 900)', ok and (w,h)==(1200,900) and depth==8 and mode==3, [ch,h,w,depth,mode])
    try:
        ps=Image.open(io.BytesIO(d)); ps.load(); lay=[l[0] for l in ps.layers] if hasattr(ps,'layers') else []
        check(G,'PSD: se abre y conserva las 2 capas con su nombre', ps.size==(1200,900) and len(lay)==2 and 'Tinta' in lay, lay)
        px=ps.convert('RGB').getpixel((550,350)); check(G,'PSD: la imagen combinada lleva la pintura', px[2]>px[0]+30, px)
        from psd_tools import PSDImage
        pt=PSDImage.open(io.BytesIO(d)); L=list(pt); tin=[l for l in L if l.name=='Tinta'][0]; lp=tin.topil().convert('RGBA')
        check(G,'PSD (lector estricto): capas con opacidad, fusión y píxeles', len(L)==2 and tin.opacity==204 and str(tin.blend_mode).lower().endswith('multiply') and tin.bbox[0]>=0 and tin.bbox[2]<=1200 and tin.width>600 and max(lp.getchannel('A').getextrema())>200, [len(L),tin.opacity,str(tin.blend_mode)])
    except Exception as e:
        check(G,'PSD: se abre y conserva las 2 capas con su nombre', False, repr(e)); check(G,'PSD: la imagen combinada lleva la pintura', False, repr(e))
    # ---- capas en ZIP ----
    t,d=blob('layers'); z=zipfile.ZipFile(io.BytesIO(d)); names=z.namelist(); bad=z.testzip()
    check(G,'ZIP de capas: un PNG por capa, sin errores', len(names)==2 and bad is None and all(n.endswith('.png') for n in names), names)
    li=Image.open(io.BytesIO(z.read(names[1]))).convert('RGBA'); check(G,'ZIP de capas: cada PNG tiene su capa con transparencia', li.size==(1200,900) and li.getpixel((50,50))[3]==0 and li.getpixel((600,550))[3]>100)
    # ---- copia de seguridad ----
    ev('()=>{const P=T.P();P.setLayerProp(1,"lock",true);P.addMask(0);P.maskEdit=true;T.brush("aerografo-duro","#000000",{size:80});T.dstroke(%s);P.maskEdit=false;P.fx.vig=0.5;P.light.az=100;P.guide.grid=40;__trazo.App.doc.name="Copia de prueba";}'%json.dumps(line(300,320,500,345,30,0.9))); S.wait(120)
    ev('()=>T.snap(true,true)'); t,d=blob('project'); z=zipfile.ZipFile(io.BytesIO(d)); names=z.namelist(); meta=json.loads(z.read('trazo.json'))
    check(G,'copia de seguridad: ZIP con datos, capas, relieve y máscara', z.testzip() is None and 'trazo.json' in names and sum(n.endswith('-c.png') for n in names)==2 and any(n.endswith('-m.png') for n in names) and any(n.endswith('-h.png') for n in names), names)
    check(G,'copia de seguridad: guarda nombre, medidas y ajustes', meta['name']=='Copia de prueba' and meta['w']==1200 and meta['fx']['vig']==0.5 and meta['layers'][1]['lock']==True, {k:meta[k] for k in ('name','w','h')})
    open(OUT+'copia.trazo.zip','wb').write(d)
    n0=ev('async()=>(await __trazo.Store.list()).length')
    ev('()=>{T.clear();}')
    nm=ev('''async (b64)=>{const u=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));return await __trazo.importProject(new File([u],"copia.trazo.zip",{type:"application/zip"}))}''',base64.b64encode(d).decode()); S.wait(300)
    r=ev('()=>{const P=T.P();return {name:__trazo.App.doc.name,n:P.layers.length,lock:P.layers[1].lock,mask:!!P.layers[0].maskL,blend:P.layers[1].blend,op:P.layers[1].opacity,vig:P.fx.vig,az:P.light.az,grid:P.guide.grid,h:!!P.layers[0].h}}'); df=ev('()=>T.cmp(true,true)')
    check(G,'restaurar copia: abre un dibujo nuevo con todo', nm=='Copia de prueba' and r['n']==2 and r['lock'] and r['mask'] and r['blend']==1 and abs(r['op']-0.8)<1e-6 and r['vig']==0.5 and r['az']==100 and r['grid']==40 and r['h'], r)
    check(G,'restaurar copia: la imagen es la misma (dif. máx. %d/255)'%df, df<=3, df)
    check(G,'restaurar copia: no pisa el dibujo anterior', ev('async()=>(await __trazo.Store.list()).length')>=n0+1)
    bad=ev('''async ()=>{try{await __trazo.importProject(new File([new Uint8Array([80,75,5,6,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0])],"x.zip"));return "sin error"}catch(e){return e.message}}''')
    check(G,'restaurar: un ZIP que no es de Trazo se rechaza con aviso', 'no es una copia' in bad, bad)
    # ---- guardado automático y recarga ----
    ev('()=>{const P=T.P();P.setLayerProp(1,"clip",true);P.anim=null;}'); ev('()=>T.snap(true,true)'); ev('async()=>{__trazo.App.doc.touched=true;await __trazo.flushSave()}'); did=ev('()=>__trazo.App.doc.id')
    S.load(); S.wait(300)
    r=ev('()=>{const P=T.P();return {id:__trazo.App.doc.id,n:P.layers.length,lock:P.layers[1].lock,clip:P.layers[1].clip,mask:!!P.layers[0].maskL,vig:P.fx.vig,az:P.light.az,grid:P.guide.grid}}'); df=ev('()=>999')
    check(G,'al reabrir la app vuelve el mismo dibujo con capas, máscara y ajustes', r['id']==did and r['n']==2 and r['lock'] and r['clip'] and r['mask'] and r['vig']==0.5 and r['az']==100 and r['grid']==40, r)
    ev('()=>{const P=T.P();P.fx.vig=0;P.light.az=231;P.guide.grid=0;}')
    # ---- vídeo del proceso ----
    reset(); ev('()=>{window.Lapse.frames=[];window.Lapse.t=0;__trazo.App.set.lapse=true;}')
    for k in range(3):
        ev('()=>{T.brush("oleo-redondo","#%s");T.dstroke(%s)}'%(['c02020','20a040','2040c0'][k], json.dumps(line(200,250+k*150,900,300+k*150,50,0.8)))); S.wait(900)
        ev('()=>{window.Lapse.t=0;window.Lapse.capture()}'); S.wait(350)
    nf=ev('()=>window.Lapse.frames.length'); check(G,'proceso: se graba una imagen tras cada tanda de trazos', nf>=3, nf)
    g=ev('''async ()=>{const o=await window.Lapse.export(true);return o?[o.ext,await T.b64(o.blob)]:null}''')
    gd=base64.b64decode(g[1]) if g else b''
    try:
        gi=Image.open(io.BytesIO(gd)); fr=getattr(gi,'n_frames',1); gi.seek(fr-1); px=gi.convert('RGB').getpixel((gi.size[0]//2, gi.size[1]//2))
        check(G,'proceso: el GIF es válido y tiene un cuadro por imagen', g[0]=='gif' and fr==nf and gi.size[0]<=480, [fr,gi.size])
    except Exception as e: check(G,'proceso: el GIF es válido y tiene un cuadro por imagen', False, repr(e))
    v=ev('''async ()=>{try{const o=await window.Lapse.export(false);return o?[o.ext,o.blob.size]:null}catch(e){return ['err',String(e)]}}''')
    mr=ev('()=>typeof MediaRecorder!=="undefined"')
    check(G,'proceso: genera el vídeo acelerado' if mr else 'proceso: si el navegador no graba vídeo, lo entrega como GIF', v and v[0] in (('webm','mp4') if mr else ('gif',)) and v[1]>2000, v)
    ev('()=>{__trazo.App.set.lapse=false;}'); n1=ev('()=>window.Lapse.frames.length'); ev('()=>{T.dstroke(%s)}'%json.dumps(line(300,300,500,300,20,0.8))); S.wait(1100)
    check(G,'proceso: con la grabación apagada no guarda imágenes', ev('()=>window.Lapse.frames.length')==n1); ev('()=>{__trazo.App.set.lapse=true;}')
    # ---- animación ----
    reset(); ev('()=>window.Anim.toggle(true)'); S.wait(60)
    check(G,'animación: se activa y muestra la línea de tiempo', ev('()=>window.Anim.on()') and ev('()=>!document.getElementById("ctx").hidden&&document.getElementById("ctx").textContent.includes("Cuadro")'))
    for k in range(3):
        if k: ev('()=>window.Anim.add(false)')
        ev('()=>{T.brush("estilografo-0-8","#000000");const q=T.d2s(%d,400);T.pen("pointerdown",q[0],q[1],.7);T.pen("pointerup",q[0],q[1],0);}'%(300+k*200)); S.wait(60)
    st=ev('()=>({n:T.P().layers.length,a:T.P().active,f0:window.Anim.f0()})'); check(G,'animación: cada cuadro nuevo es una capa', st['n']-st['f0']==3 and st['a']==st['n']-1, st)
    vis=lambda x: ev('([x])=>{const p=T.px(x,400);return p[0]+p[1]+p[2]}',[x])
    ev('()=>{T.P().anim.onion=false;T.P().dirty=T.P().full();}'); a=vis(700); b=vis(300); pp=ev('()=>{const p=T.px(1000,700);return p[0]+p[1]+p[2]}')
    check(G,'animación: solo se ve el cuadro actual', a<120 and b>pp-12, [a,b,pp])
    ev('()=>{T.P().anim.onion=true;T.P().dirty=T.P().full();}'); c=vis(500); d=vis(300)
    check(G,'animación: el papel cebolla deja ver tenue el cuadro anterior', 120<c<pp-12 and d>pp-12, [c,d,pp])
    ev('()=>window.Anim.step(-1)'); check(G,'animación: avanzar y retroceder cambia de cuadro', ev('()=>T.P().active')==st['n']-2)
    ev('()=>window.Anim.add(true)'); r=ev('()=>({n:T.P().layers.length,px:T.stats(T.P().active,60).n})'); check(G,'animación: duplicar cuadro copia el dibujo', r['n']==st['n']+1 and r['px']>10, r)
    g=ev('''async ()=>{const o=await window.Anim.export(true);return o?[o.ext,await T.b64(o.blob)]:null}''')
    try:
        gi=Image.open(io.BytesIO(base64.b64decode(g[1]))); fr=getattr(gi,'n_frames',1)
        check(G,'animación: el GIF tiene un cuadro por capa', fr==4, [fr,gi.size])
    except Exception as e: check(G,'animación: el GIF tiene un cuadro por capa', False, repr(e))
    ev('()=>{window.Anim.play()}'); S.wait(500); pl=ev('()=>T.P().anim.playing'); ev('()=>{window.Anim.stop()}')
    check(G,'animación: reproducir y parar', pl and not ev('()=>T.P().anim.playing'))
    ev('()=>window.Anim.toggle(false)'); S.wait(50); check(G,'animación: al salir vuelven a verse todas las capas', not ev('()=>window.Anim.on()') and ev('()=>document.getElementById("ctx").hidden'))
    # ---- contenido propio ----
    reset(); n0=ev('()=>__trazo.BRUSHES.length')
    ev('()=>{T.brush("oleo-redondo","#804020",{size:77,flow:0.5});}'); nid=ev('()=>window.Mine.saveBrush("Mi pincel de prueba").id')
    r=ev('(id)=>{const b=__trazo.BRUSH_BY_ID[id];return {n:__trazo.BRUSHES.length,size:b.size,flow:b.flow,cat:b.cat,cats:__trazo.BRUSH_CATS[0]}}',nid)
    check(G,'pincel propio: se guarda con sus ajustes en «Mis pinceles»', r['n']==n0+1 and r['size']==77 and r['flow']==0.5 and r['cat']=='mio' and r['cats'][0]=='mio', r)
    ev('(id)=>{T.resetOv();__trazo.App.setBrush(id);T.dstroke(%s)}'%json.dumps(line(200,300,800,300,50,0.8)),nid); S.wait(100)
    check(G,'pincel propio: pinta', ev('()=>T.stats(0,40).n')>8000)
    S.load(); S.wait(200); check(G,'pincel propio: sigue ahí al reabrir la app', ev('(id)=>!!__trazo.BRUSH_BY_ID[id]&&__trazo.BRUSH_BY_ID[id].name==="Mi pincel de prueba"',nid))
    ev('(id)=>window.Mine.delBrush(id)',nid); check(G,'pincel propio: se puede borrar', ev('(id)=>!__trazo.BRUSH_BY_ID[id]',nid) and ev('()=>__trazo.BRUSHES.length')==n0 and ev('()=>__trazo.BRUSH_CATS[0][0]')!='mio')
    # punta desde una imagen (estrella)
    star=Image.new('RGB',(200,200),'white'); 
    from PIL import ImageDraw
    dr=ImageDraw.Draw(star); pts=[(100+ (90 if i%2==0 else 38)*math.sin(i*math.pi/5), 100-(90 if i%2==0 else 38)*math.cos(i*math.pi/5)) for i in range(10)]; dr.polygon(pts,fill='black')
    bio=io.BytesIO(); star.save(bio,'PNG'); sb=base64.b64encode(bio.getvalue()).decode()
    reset(); tip=ev('''async (b64)=>{const u=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));return await window.Mine.tipFromImage(new File([u],"estrella.png",{type:"image/png"}))}''',sb)
    ev('(t)=>{T.brush("aerografo-duro","#000000",{size:160,tip:t,sp:3,flow:1});const q=T.d2s(500,400);T.pen("pointerdown",q[0],q[1],.9);T.pen("pointerup",q[0],q[1],0);}',tip); S.wait(100)
    c=ev('()=>T.lpx(0,500,400)'); corner=ev('()=>T.lpx(0,500-68,400-68)'); top=ev('()=>T.lpx(0,500,400-60)')
    check(G,'punta desde imagen: la estrella queda como punta del pincel', tip>=21 and c[3]>150 and top[3]>100 and corner[3]<40, [tip,c,top,corner])
    ev('()=>{T.resetOv();window.Mine.tips=[];localStorage.removeItem("trazo.myTips");}')
    # superficie desde una foto
    tex=Image.new('L',(256,256)); tex.putdata([ (128+int(90*math.sin(x/5.0)*math.cos(y/7.0))) for y in range(256) for x in range(256)]); tex=Image.merge('RGB',(tex,tex.point(lambda v:int(v*0.9)),tex.point(lambda v:int(v*0.7))))
    bio=io.BytesIO(); tex.save(bio,'PNG'); tb=base64.b64encode(bio.getvalue()).decode(); ns=ev('()=>__trazo.SURFACES.length')
    sid=ev('''async (b64)=>{const u=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const s=await window.Mine.surfFromImage(new File([u],"tela.png",{type:"image/png"}),"Mi tela");T.P().setSurface(s);T.P()._changed();return s.id}''',tb); S.wait(200)
    r=ev('(id)=>({n:__trazo.SURFACES.length,cur:T.P().paper.id,grp:__trazo.SURFACE_GROUPS[0][0],gl:T.gl()})',sid)
    check(G,'superficie desde foto: se crea y se aplica al lienzo', r['n']==ns+1 and r['cur']==sid and r['grp']=='mio' and r['gl']==0, r)
    ev('()=>{T.brush("carboncillo","#202020");if(!__trazo.BRUSH_BY_ID["carboncillo"])T.brush("lapiz-6b","#202020");T.dstroke(%s)}'%json.dumps(line(200,300,900,300,60,0.6))); S.wait(100)
    check(G,'superficie desde foto: los pinceles agarran su grano', ev('()=>T.stats(0,20).n')>500)
    ev('async()=>{__trazo.App.doc.touched=true;await __trazo.flushSave()}'); S.load(); S.wait(300)
    check(G,'superficie desde foto: sigue ahí al reabrir la app', ev('(id)=>!!__trazo.SURFACE_BY_ID[id]&&T.P().paper.id===id',sid), ev('()=>T.P().paper.id'))
    ev('async(id)=>{T.P().setSurface(__trazo.SURFACE_BY_ID["lino-medio"]);await window.Mine.delSurf(id)}',sid); check(G,'superficie propia: se puede borrar', ev('(id)=>!__trazo.SURFACE_BY_ID[id]',sid) and ev('()=>__trazo.SURFACES.length')==ns)
    # paletas
    pal=Image.new('RGB',(120,60)); dr=ImageDraw.Draw(pal); dr.rectangle([0,0,39,59],fill=(220,30,30)); dr.rectangle([40,0,79,59],fill=(30,160,60)); dr.rectangle([80,0,119,59],fill=(30,60,200))
    bio=io.BytesIO(); pal.save(bio,'PNG'); cols=ev('''async (b64)=>{const u=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));return await window.Mine.paletteFromImage(new File([u],"p.png",{type:"image/png"}),6)}''',base64.b64encode(bio.getvalue()).decode())
    def has(c): return any(abs(int(h[1:3],16)-c[0])<30 and abs(int(h[3:5],16)-c[1])<30 and abs(int(h[5:7],16)-c[2])<30 for h in cols)
    check(G,'paleta desde foto: saca los colores principales', has((220,30,30)) and has((30,160,60)) and has((30,60,200)), cols)
    ev('()=>{window.Mine.palettes=[];window.Mine.savePalette("Prueba",["#ff0000","#00ff00"]);}'); S.load(); S.wait(200)
    check(G,'paletas: se guardan y siguen al reabrir', ev('()=>window.Mine.palettes.length===1&&window.Mine.palettes[0].name==="Prueba"'))
    ev('()=>window.Mine.delPalette(0)'); check(G,'paletas: se pueden borrar', ev('()=>window.Mine.palettes.length')==0)
    # tamaños de impresión
    r=ev('''async ()=>{await __trazo.newDoc({w:2480,h:3508,surface:"lino-medio",name:"A4"});const P=T.P();T.brush("oleo-plano","#204080",{size:200});T.dstroke([[400,500,.8],[1200,1500,.8],[2000,3000,.8]]);await new Promise(r=>setTimeout(r,200));const e=P.exportPixels(0.1,true,true);return {w:P.w,h:P.h,max:P.maxLayers,gl:T.gl(),ew:e.w,n:T.stats(0,60).n}}''')
    check(G,'lienzo A4 a 300 ppp (2480 × 3508): se crea, pinta y exporta', r['w']==2480 and r['h']==3508 and r['gl']==0 and r['n']>100000 and r['max']>=4, r)
    ev('''async ()=>{await __trazo.newDoc({w:1200,h:900,surface:"lino-medio",name:"Prueba"});T.resetOv();}'''); S.wait(200)
    check(G,'sin errores de WebGL ni de JavaScript en archivos y contenido propio', ev('()=>T.gl()')==0 and not S.errs(), S.errs())
if __name__=='__main__':
    S=Sess()
    try: run(S)
    finally:
        print(S.errs()); S.close()
    report(OUT+'r_io.txt')
