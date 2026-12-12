#!/usr/bin/env python3
"""Une las fuentes en un solo index.html (y la carpeta instalable)."""
import os, sys, re, json, shutil, glob
ROOT = os.path.dirname(os.path.abspath(__file__))
def rd(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as f: return f.read()
def js_bundle(extra=()):
    parts = [rd('vendor/package/mixbox.js')]
    body = []
    for f in sorted(glob.glob(os.path.join(ROOT, 'src', '*.js'))):
        if os.path.basename(f) == 'sw.js': continue   # el service worker va en su propio archivo
        body.append('// ==== %s ====\n' % os.path.basename(f) + open(f, encoding='utf-8').read())
    for e in extra: body.append(e)
    parts.append('(function(){\n"use strict";\n' + '\n'.join(body) + '\n})();')
    js = '\n'.join(parts)
    assert '</script' not in js.lower(), 'cierre de script dentro del JS'
    return js
if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'app'
    if mode == 'test':
        js = js_bundle([rd('test/harness.js')])
        html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>t</title></head><body style="margin:0;background:#222"><canvas id="view" width="1200" height="800"></canvas><script>window.__TEST=1;\n' + js + '\n</script></body></html>'
        open(os.path.join(ROOT, 'test', 'out', 'test.html'), 'w', encoding='utf-8').write(html)
        print('test.html', len(html))
    else:
        ver = 'v0.2'
        tpl = rd('src/index.html'); css = rd('src/style.css')
        def page(flags, head_extra):
            js = 'window.__VER=%s;%s\n' % (json.dumps(ver), flags) + js_bundle()
            out = tpl.replace('/*CSS*/', css).replace('<!--HEAD_EXTRA-->', head_extra)
            i = out.index('/*JS*/'); out = out[:i] + js + out[i+6:]
            return out
        os.makedirs(os.path.join(ROOT, 'dist'), exist_ok=True)
        single = page('', '')
        open(os.path.join(ROOT, 'dist', 'index.html'), 'w', encoding='utf-8').write(single)
        pwa = os.path.join(ROOT, 'dist', 'trazo-app')
        os.makedirs(pwa, exist_ok=True)
        head = '<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icon-180.png">\n<link rel="icon" type="image/png" href="icon-192.png">'
        open(os.path.join(pwa, 'index.html'), 'w', encoding='utf-8').write(page('window.__PWA=1;', head))
        man = {"name": "Trazo, estudio de pintura", "short_name": "Trazo", "lang": "es", "start_url": "./", "scope": "./", "display": "standalone",
               "orientation": "any", "background_color": "#211f1d", "theme_color": "#211f1d",
               "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"}, {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}]}
        open(os.path.join(pwa, 'manifest.webmanifest'), 'w', encoding='utf-8').write(json.dumps(man, ensure_ascii=False, indent=1))
        sw = rd('src/sw.js').replace('__VER__', ver)
        open(os.path.join(pwa, 'sw.js'), 'w', encoding='utf-8').write(sw)
        print('index.html', len(single), 'bytes')
