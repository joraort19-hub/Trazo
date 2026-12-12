"""Batería completa de comprobaciones de Trazo v0.3.
Uso:  python3 test/battery.py chrome   (motor de Chrome, incluye la app instalable)
      python3 test/battery.py webkit   (motor de Safari)
      python3 test/battery.py total    (suma los dos informes)"""
import sys, subprocess, time, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
mode = sys.argv[1] if len(sys.argv) > 1 else 'chrome'
if mode == 'total':
    tot = bad = 0; by = {}; fails = []
    for e in ('chrome', 'webkit'):
        R = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'informe_%s.json' % e), encoding='utf-8'))
        for g, n, ok, d in R:
            tot += 1; by.setdefault(g, [0, 0]); by[g][0] += 1; by[g][1] += 1 if ok else 0
            if not ok: bad += 1; fails.append((g, n, d))
    print('Comprobaciones: %d · correctas: %d · fallos: %d\n' % (tot, tot - bad, bad))
    for g, (a, b) in by.items(): print('%-52s %4d / %4d' % (g, b, a))
    for f in fails: print(' - [%s] %s  %s' % f)
    sys.exit(0)
os.environ['TRAZO_ENGINE'] = mode
from lib import *
import lib, b_pen, b_tools, b_layers, b_io, b_ui, b_brushes, b_save, b_core3, b_pen3, b_brush3, b_color3, b_edit3, b_comp3, b_out3
WK = mode == 'webkit'; SUF = ' (motor de Safari)' if WK else ''
def group(fn, name=None, **kw):
    S = Sess(**kw); name = name or fn.__module__
    try: fn(S)
    except Exception as e:
        check('Ejecución' + SUF, 'el grupo %s terminó sin excepciones' % name, False, repr(e)[:300])
    finally:
        try:
            e = S.errs()
            if e: check('Ejecución' + SUF, 'sin errores pendientes en %s' % name, False, e[:3])
        finally: S.close()
    print('· %s: %d comprobaciones acumuladas (%d s)' % (name, len(RES), time.time() - t0)); sys.stdout.flush()
t0 = time.time()
if os.environ.get('TRAZO_SOLO') == 'instalable': group = lambda *a, **k: None      # para probar solo la app servida
# los archivos de la 0.2 no ponen el motor en el nombre del grupo: se añade aquí
for m in (b_pen, b_tools, b_layers, b_io, b_ui): m.G = m.G + SUF
group(b_pen.run, 'b_pen')
if not WK:
    # mismas pruebas del lápiz como en el iPad Air de 11": pantalla Retina y lienzo a resolución nativa (en el motor de Safari por software tarda demasiado)
    def pen_retina(S):
        S.ev('()=>{T.view1=()=>{const v=__trazo.App.view;v.s=0.5;v.r=0;v.tx=0;v.ty=70;v.flipX=false;__trazo.requestFrame();}}')
        g0 = b_pen.G; b_pen.G = 'Lápiz en pantalla Retina (iPad)'; b_pen.run(S); b_pen.G = g0
    group(pen_retina, 'b_pen (Retina)', w=1180, h=820, dpr=2)
group(b_tools.run, 'b_tools'); group(b_layers.run, 'b_layers'); group(b_io.run, 'b_io')
group(lambda S: b_ui.run(S), 'b_ui')
if not WK: group(lambda S: b_ui.run(S, 'vertical, pantalla Retina'), 'b_ui (vertical)', w=820, h=1180, dpr=2)
group(b_brushes.run_brushes, 'b_brushes'); group(b_brushes.run_surfaces, 'b_surfaces')
for m in (b_save, b_core3, b_pen3, b_brush3, b_color3, b_edit3, b_comp3, b_out3): group(m.run, m.__name__)
# app instalable, servida por http como en GitHub Pages: arranque, compresión en segundo plano, guardar y volver a abrir;
# en Chrome, además, service worker, manifiesto y arranque sin conexión
G = 'App instalable' + SUF
PORT = 8766 if WK else 8765
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1.0)
    pw = sync_playwright().start(); b = pw.webkit.launch() if WK else pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    ctx = b.new_context(viewport={'width': 1180, 'height': 820}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('consola: ' + m.text) if m.type == 'error' and 'ReadPixels' not in m.text else None)
    pg.goto('http://127.0.0.1:%d/' % PORT); pg.wait_for_function('!document.querySelector("#boot")', timeout=90000)
    check(G, 'servida por http, la app arranca', pg.evaluate('()=>!!__trazo.App.painter&&__trazo.App.G.gl.getError()===0'))
    check(G, 'versión v0.3 a la vista', pg.evaluate('()=>window.__VER') == 'v0.3' and pg.evaluate('()=>window.__PWA') == 1)
    m = pg.evaluate('()=>fetch("manifest.webmanifest").then(r=>r.json())')
    check(G, 'manifiesto: nombre, pantalla completa e iconos', m['short_name'] == 'Trazo' and m['display'] == 'standalone' and len(m['icons']) == 2, m)
    ic = pg.evaluate('()=>Promise.all(["icon-180.png","icon-192.png","icon-512.png"].map(u=>fetch(u).then(r=>r.ok&&r.headers.get("content-type"))))')
    check(G, 'los tres iconos existen', all(x and 'png' in x for x in ic), ic)
    z = pg.evaluate('async()=>{const t=__trazo,px=new Uint8Array(96*96*4);for(let i=0;i<px.length;i++)px[i]=(i*7)&255;const z=await t.Zip.pack(px,96,96),u=await t.Zip.unpack(z);let same=u.length===px.length;for(let i=0;same&&i<px.length;i++)if(u[i]!==px[i])same=false;return {same,worker:!!t.Zip.w,small:(z.d.byteLength||z.d.length)<px.length}}')
    check(G, 'el guardado comprime y descomprime sin perder nada', z['same'] and z['small'], z)
    check(G, 'la compresión corre en segundo plano (Worker)', z['worker'], z)
    r = pg.evaluate("async()=>{const t=__trazo,A=t.App;await t.newDoc({w:900,h:700,surface:'lino-medio',name:'servida'});const P=A.painter,g=t.docCanvas();g.fillStyle='#fff';g.fillRect(200,150,400,300);P.setSelection(g.canvas,[200,150,600,450],false);P.fillArea([0.8,0.3,0.1],false);P.deselect();"
      "const a=P.exportPixels(0.5,false,false).px.slice();A.doc.touched=true;await t.saveNow();const id=A.doc.id;await t.newDoc({w:300,h:200,surface:'lino-medio',name:'otro'});await t.openDoc(id);"
      "const b=A.painter.exportPixels(0.5,false,false).px;let m=a.length===b.length?0:999,pint=0;for(let i=0;i<a.length&&m<999;i++){const d=Math.abs(a[i]-b[i]);if(d>m)m=d;}for(let i=0;i<b.length;i+=4)if(b[i]>150&&b[i+2]<90)pint++;return {dif:m,pintados:pint,name:A.doc.name,zonas:A.lastSave&&A.lastSave.tiles}}")
    # al guardar, el color pasa de 16 a 8 bits por canal: se admite una diferencia de 2 sobre 255
    check(G, 'guardar un dibujo y volver a abrirlo lo deja igual', r['dif'] <= 2 and r['pintados'] > 5000 and r['name'] == 'servida', r)
    if not WK:
        check(G, 'el service worker queda activo', pg.evaluate('()=>navigator.serviceWorker.ready.then(r=>!!r.active)'))
        sw = pg.evaluate('()=>fetch("sw.js").then(r=>r.text())'); check(G, 'el service worker usa la caché de v0.3', 'trazo-v0.3' in sw and '__VER__' not in sw)
        pg.wait_for_timeout(900); ctx.set_offline(True); pg.reload(); pg.wait_for_function('!document.querySelector("#boot")', timeout=90000)
        r = pg.evaluate('()=>({ok:!!__trazo.App.painter,n:__trazo.BRUSHES.length+__trazo.SURFACES.length,gl:__trazo.App.G.gl.getError(),ex:__trazo.EXERCISES.length,help:__trazo.HELP_TOPICS.length,doc:__trazo.App.doc.name})')
        check(G, 'sin conexión la app arranca completa y con el último dibujo', r['ok'] and r['n'] >= 226 and r['gl'] == 0 and r['ex'] == 10 and r['help'] >= 34 and r['doc'] == 'servida', r)
    check(G, 'sin errores de JavaScript en la app servida', not errs, errs[:3])
    b.close(); pw.stop()
except Exception as e:
    check(G, 'el grupo de la app servida terminó sin excepciones', False, repr(e)[:300])
finally:
    srv.terminate()
report(OUT + 'informe_%s.txt' % mode)
print('tiempo: %d s' % (time.time() - t0))
