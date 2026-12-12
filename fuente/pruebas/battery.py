"""Batería completa de comprobaciones de Trazo v0.2. Uso: python3 test/battery.py"""
import sys, subprocess, time, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib, b_pen, b_tools, b_layers, b_io, b_ui, b_brushes
def group(fn, **kw):
    S = Sess(**kw)
    try: fn(S)
    except Exception as e:
        check('Ejecución', 'el grupo %s terminó sin excepciones' % fn.__module__, False, repr(e))
    finally:
        e = S.errs()
        if e: check('Ejecución', 'sin errores pendientes en %s' % fn.__module__, False, e[:3])
        S.close()
t0 = time.time()
group(b_pen.run)
# mismas pruebas del lápiz como en el iPad Air de 11": pantalla Retina y lienzo a resolución nativa
def pen_retina(S):
    S.ev('()=>{T.view1=()=>{const v=__trazo.App.view;v.s=0.5;v.r=0;v.tx=0;v.ty=70;v.flipX=false;__trazo.requestFrame();}}')
    b_pen.G = 'Lápiz en pantalla Retina (iPad)'; b_pen.run(S); b_pen.G = 'Lápiz y precisión'
group(pen_retina, w=1180, h=820, dpr=2)
group(b_tools.run); group(b_layers.run); group(b_io.run)
group(lambda S: b_ui.run(S))
group(lambda S: b_ui.run(S, 'vertical, pantalla Retina'), w=820, h=1180, dpr=2)
group(b_brushes.run_brushes); group(b_brushes.run_surfaces)
# app instalable: service worker, manifiesto y arranque sin conexión
G = 'App instalable'
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765', '--bind', '127.0.0.1'], cwd=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1.0)
    pw = sync_playwright().start(); b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    ctx = b.new_context(viewport={'width': 1180, 'height': 820}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://127.0.0.1:8765/'); pg.wait_for_function('!document.querySelector("#boot")', timeout=90000)
    check(G, 'el service worker queda activo', pg.evaluate('()=>navigator.serviceWorker.ready.then(r=>!!r.active)'))
    m = pg.evaluate('()=>fetch("manifest.webmanifest").then(r=>r.json())')
    check(G, 'manifiesto: nombre, pantalla completa e iconos', m['short_name'] == 'Trazo' and m['display'] == 'standalone' and len(m['icons']) == 2, m)
    ic = pg.evaluate('()=>Promise.all(["icon-180.png","icon-192.png","icon-512.png"].map(u=>fetch(u).then(r=>r.ok&&r.headers.get("content-type"))))')
    check(G, 'los tres iconos existen', all(x and 'png' in x for x in ic), ic)
    check(G, 'versión v0.2 a la vista', pg.evaluate('()=>window.__VER') == 'v0.2' and pg.evaluate('()=>window.__PWA') == 1)
    sw = pg.evaluate('()=>fetch("sw.js").then(r=>r.text())'); check(G, 'el service worker usa la caché de v0.2', 'trazo-v0.2' in sw and '__VER__' not in sw)
    pg.wait_for_timeout(900); ctx.set_offline(True); pg.reload(); pg.wait_for_function('!document.querySelector("#boot")', timeout=90000)
    r = pg.evaluate('()=>({ok:!!__trazo.App.painter,n:__trazo.BRUSHES.length+__trazo.SURFACES.length,gl:__trazo.App.G.gl.getError()})')
    check(G, 'sin conexión la app arranca completa', r['ok'] and r['n'] >= 200 and r['gl'] == 0, r)
    check(G, 'sin errores de JavaScript en la app instalable', not errs, errs)
    b.close(); pw.stop()
finally:
    srv.terminate()
report(OUT + 'informe.txt')
print('tiempo: %d s' % (time.time() - t0))
