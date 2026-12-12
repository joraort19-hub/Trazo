// ---------- herramientas: relleno, degradado, selección, transformar, texto, imágenes, lienzo ----------
App.opt = Object.assign({ tol: 40, gap: 0, all: true, gkind: 0, gto: 0, add: false, wtol: 40 }, LS.get('opt', {}));
App.saveOpt = () => LS.set('opt', App.opt);

// relleno por inundación con tolerancia y cierre de huecos. px: RGBA8
function floodFill(px, w, h, x, y, tol, gap) {
  x = Math.floor(x); y = Math.floor(y);
  if (x < 0 || y < 0 || x >= w || y >= h) return null;
  const n = w * h, i0 = (y * w + x) * 4, r0 = px[i0], g0 = px[i0 + 1], b0 = px[i0 + 2], a0 = px[i0 + 3], T = tol * tol * 3;
  let open = new Uint8Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const dr = px[j] - r0, dg = px[j + 1] - g0, db = px[j + 2] - b0, da = px[j + 3] - a0;
    if (dr * dr + dg * dg + db * db + da * da <= T) open[i] = 1;
  }
  const match = open;
  const morph = (src, rad, dil) => {       // dilata (dil) o erosiona con ventana cuadrada
    const tmp = new Uint8Array(n), out = new Uint8Array(n);
    for (let yy = 0; yy < h; yy++) for (let xx = 0, o = yy * w; xx < w; xx++) {
      let v = dil ? 0 : 1; const a = Math.max(0, xx - rad), b = Math.min(w - 1, xx + rad);
      for (let k = a; k <= b; k++) { const on = src[o + k] !== 0; if (dil ? on : !on) { v = dil ? 1 : 0; break; } }
      tmp[o + xx] = v;
    }
    for (let xx = 0; xx < w; xx++) for (let yy = 0; yy < h; yy++) {
      let v = dil ? 0 : 1; const a = Math.max(0, yy - rad), b = Math.min(h - 1, yy + rad);
      for (let k = a; k <= b; k++) { const on = tmp[k * w + xx] !== 0; if (dil ? on : !on) { v = dil ? 1 : 0; break; } }
      out[yy * w + xx] = v;
    }
    return out;
  };
  if (gap > 0) { open = morph(match, gap, false); if (!open[y * w + x]) open = match; }
  const mask = new Uint8Array(n), stack = [x, y];
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  while (stack.length) {
    const sy = stack.pop(), sx = stack.pop();
    let o = sy * w, xl = sx;
    while (xl >= 0 && open[o + xl] && !mask[o + xl]) xl--;
    xl++;
    let xr = sx + 1;
    if (xl > sx) continue;
    while (xr < w && open[o + xr] && !mask[o + xr]) xr++;
    for (let i = xl; i < xr; i++) mask[o + i] = 1;
    if (xl < x0) x0 = xl; if (xr > x1) x1 = xr; if (sy < y0) y0 = sy; if (sy + 1 > y1) y1 = sy + 1;
    for (let dy = -1; dy <= 1; dy += 2) {
      const ny = sy + dy; if (ny < 0 || ny >= h) continue;
      const no = ny * w; let span = false;
      for (let i = xl; i < xr; i++) {
        const ok = open[no + i] && !mask[no + i];
        if (ok && !span) { stack.push(i, ny); span = true; } else if (!ok) span = false;
      }
    }
  }
  if (x1 <= x0) return null;
  let m = mask;
  if (gap > 0 && open !== match) { m = morph(mask, gap + 1, true); for (let i = 0; i < n; i++) if (!match[i]) m[i] = 0; }
  m = morph(m, 1, true);                       // cubre el borde suavizado de la línea
  const out = new Uint8Array(n); for (let i = 0; i < n; i++) if (m[i]) out[i] = 255;
  const pad = gap + 3;
  return { mask: out, box: [Math.max(0, x0 - pad), Math.max(0, y0 - pad), Math.min(w, x1 + pad), Math.min(h, y1 + pad)] };
}
function refPixels(all) {
  const P = App.painter;
  if (all) return P.exportPixels(1, false, false).px;
  P._settleAll(); return P.readLayer(P.layers[P.active], 'c');
}

// goma elástica en pantalla para rectángulos, lazos y degradados
const Rubber = {
  show(pts, closed) { const s = $('#rubber'), pl = $('#rubber polyline'); s.style.display = 'block'; pl.setAttribute('points', pts.map(p => { const q = d2s(p[0], p[1]); return q.x.toFixed(1) + ',' + q.y.toFixed(1); }).join(' ') + (closed && pts.length ? ' ' + (() => { const q = d2s(pts[0][0], pts[0][1]); return q.x.toFixed(1) + ',' + q.y.toFixed(1); })() : '')); },
  hide() { $('#rubber').style.display = 'none'; }
};
function docCanvas() {
  const P = App.painter; let c = App._dc;
  if (!c || c.width !== P.w || c.height !== P.h) { c = App._dc = document.createElement('canvas'); c.width = P.w; c.height = P.h; }
  const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.globalAlpha = 1;
  return g;
}
function freeDocCanvas() { if (App._dc) { App._dc.width = App._dc.height = 0; App._dc = null; } }

Tools.fill = {
  down(d) {
    const P = App.painter, o = App.opt;
    if (d.x < 0 || d.y < 0 || d.x >= P.w || d.y >= P.h) return;
    if (!P._target()) { UI.toast('La capa activa está oculta.'); return; }
    const r = floodFill(refPixels(o.all), P.w, P.h, d.x, d.y, o.tol, Math.round(o.gap));
    P.freeTemp();
    if (!r) return;
    P.fillMask(r.mask, r.box, App.color, 1); App.remember();
  },
  move() { }, up() { }
};
Tools.grad = {
  down(d) { const P = App.painter; this.a = d; this.on = !!P.pseudoBegin({ op: 1 }); if (!this.on) UI.toast('La capa activa está oculta.'); },
  move(d) {
    if (!this.on) return;
    const P = App.painter, G = P.G, o = App.opt, c = App.color, c2 = o.gto ? App.color2 : c, a2 = o.gto ? 1 : 0;
    this.b = d;
    G.bind(P.stroke.fbo, P.w, P.h, null, null);
    G.P.grad.use().f2('uA', this.a.x, this.a.y).f2('uB', d.x, d.y).i('uKind', o.gkind).f4('uC1', c[0], c[1], c[2], 1).f4('uC2', c2[0] * a2, c2[1] * a2, c2[2] * a2, a2); G.quad();
    P.pseudoPreview(P.full());
    Rubber.show([[this.a.x, this.a.y], [d.x, d.y]]);
  },
  up() {
    Rubber.hide(); if (!this.on) return; this.on = false;
    const P = App.painter;
    if (!this.b || Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y) < 3) { P.cancelStroke(); return; }
    P.pseudoEnd(P.full()); this.b = null; App.remember();
  },
  cancel() { Rubber.hide(); if (this.on) App.painter.cancelStroke(); this.on = false; }
};
Tools.selrect = {
  down(d) { this.a = d; this.b = d; },
  move(d) { this.b = d; const a = this.a; Rubber.show([[a.x, a.y], [d.x, a.y], [d.x, d.y], [a.x, d.y]], true); },
  up() {
    Rubber.hide();
    const P = App.painter, a = this.a, b = this.b, x0 = clamp(Math.min(a.x, b.x), 0, P.w), y0 = clamp(Math.min(a.y, b.y), 0, P.h), x1 = clamp(Math.max(a.x, b.x), 0, P.w), y1 = clamp(Math.max(a.y, b.y), 0, P.h);
    if (x1 - x0 < 2 || y1 - y0 < 2) { if (!App.opt.add) P.deselect(); UI.syncCtx(); return; }
    const g = docCanvas(); g.fillStyle = '#fff'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    P.setSelection(g.canvas, [Math.floor(x0), Math.floor(y0), Math.ceil(x1), Math.ceil(y1)], App.opt.add); freeDocCanvas(); UI.syncCtx();
  },
  cancel() { Rubber.hide(); }
};
Tools.lasso = {
  down(d) { this.pts = [[d.x, d.y]]; },
  move(d) { const l = this.pts[this.pts.length - 1]; if (Math.hypot(d.x - l[0], d.y - l[1]) * App.view.s > 2) { this.pts.push([d.x, d.y]); Rubber.show(this.pts, false); } },
  up() {
    Rubber.hide();
    const P = App.painter, pts = this.pts;
    if (pts.length < 3) { if (!App.opt.add) P.deselect(); UI.syncCtx(); return; }
    const g = docCanvas(); g.fillStyle = '#fff'; g.beginPath();
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    pts.forEach((p, i) => { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
    g.closePath(); g.fill();
    P.setSelection(g.canvas, rInt([x0, y0, x1, y1], P.w, P.h, 1), App.opt.add); freeDocCanvas(); UI.syncCtx();
  },
  cancel() { Rubber.hide(); }
};
Tools.wand = {
  down(d) {
    const P = App.painter, o = App.opt;
    const r = floodFill(refPixels(o.all), P.w, P.h, d.x, d.y, o.wtol, 0); P.freeTemp();
    if (!r) return;
    P.setSelection(r.mask, r.box, o.add); UI.syncCtx();
  },
  move() { }, up() { }
};

// transformar la capa activa: arrastrar mueve; escala, giro y volteo en la barra
const Xf = {
  s: null,
  begin() {
    const P = App.painter;
    if (P.selOn) { if (!P.selToLayer(true)) { UI.toast('No se pudo separar la selección.'); return false; } P.deselect(); }
    if (!P.beginXf('move')) { UI.toast('La capa activa está oculta.'); return false; }
    this.s = { tx: 0, ty: 0, sc: 1, rot: 0, fx: 1, fy: 1 }; return true;
  },
  upd() {
    const P = App.painter, s = this.s; if (!s || !P.xf) return;
    const cx = P.w / 2, cy = P.h / 2, co = Math.cos(s.rot), si = Math.sin(s.rot), sx = s.sc * s.fx, sy = s.sc * s.fy;
    const a = co * sx, b = si * sx, c = -si * sy, d = co * sy;
    P.setXf([a, b, c, d, cx + s.tx - (a * cx + c * cy), cy + s.ty - (b * cx + d * cy)]); requestFrame();
  },
  apply() {
    const P = App.painter, s = this.s, same = s && !s.tx && !s.ty && s.sc === 1 && !s.rot && s.fx === 1 && s.fy === 1;
    if (P.xf) { if (same) P.cancelXf(); else P.applyXf(); }      // sin cambios no se gasta un paso de deshacer
    this.s = null; App.setTool(App.prevTool);
  },
  cancel() { const P = App.painter; if (P.xf) P.cancelXf(); this.s = null; App.setTool(App.prevTool); }
};
Tools.move = {
  down(d) { this.l = d; },
  move(d) { if (!Xf.s) return; Xf.s.tx += d.x - this.l.x; Xf.s.ty += d.y - this.l.y; this.l = d; Xf.upd(); },
  up() { }
};
Tools.filter = { down() { UI.toast('Aplica o cancela los ajustes de imagen para seguir pintando.'); }, move() { }, up() { } };

// ----- imágenes, texto y plantillas como capas nuevas -----
function pickFile(accept) {
  return new Promise(res => {
    const inp = el('input', { type: 'file', accept: accept || 'image/*', style: { display: 'none' } });
    inp.addEventListener('change', () => { const f = inp.files && inp.files[0]; inp.remove(); res(f || null); });
    document.body.appendChild(inp); inp.click();
  });
}
function loadImage(file) { return blobToImg(file); }
function canvasToLayer(name, opacity) {
  const P = App.painter;
  if (!P.addLayer()) { UI.toast('Límite de capas para este tamaño de lienzo'); freeDocCanvas(); return false; }
  const L = P.layers[P.active]; L.name = name; if (opacity != null) L.opacity = opacity;
  P.writeLayer(L, App._dc, 'c'); L.dirty = true; freeDocCanvas(); P._changed(); requestFrame(); return true;
}
async function importImage() {
  const f = await pickFile('image/*'); if (!f) return;
  try {
    const im = await loadImage(f), P = App.painter, g = docCanvas();
    const k = Math.min(P.w / im.naturalWidth, P.h / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
    g.drawImage(im, (P.w - w) / 2, (P.h - h) / 2, w, h);
    if (canvasToLayer((f.name || 'Imagen').replace(/\.[^.]+$/, '').slice(0, 30))) { App.startMove(); UI.toast('Imagen colocada. Muévela o ajústala y pulsa Aplicar.', 3200); }
  } catch (e) { UI.toast('No se pudo abrir la imagen.', 3000); }
}
const FONTS = ['Helvetica Neue', 'Avenir Next', 'Futura', 'Gill Sans', 'Georgia', 'Palatino', 'Times New Roman', 'Didot', 'American Typewriter', 'Courier New', 'Marker Felt', 'Chalkboard SE', 'Noteworthy', 'Bradley Hand', 'Snell Roundhand', 'Copperplate', 'Papyrus', 'Zapfino'];
function addText(o) {
  const P = App.painter, g = docCanvas(), size = o.size, lines = String(o.text).split('\n');
  g.font = (o.italic ? 'italic ' : '') + (o.bold ? 'bold ' : '') + size + 'px "' + o.font + '", sans-serif';
  g.fillStyle = rgb2hex(App.color); g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
  const lh = size * 1.2, x = o.align === 'left' ? P.w * 0.08 : o.align === 'right' ? P.w * 0.92 : P.w / 2, y0 = P.h / 2 - lh * (lines.length - 1) / 2;
  lines.forEach((t, i) => g.fillText(t, x, y0 + i * lh));
  if (canvasToLayer('Texto: ' + lines[0].slice(0, 18))) { App.remember(); App.startMove(); }
}
// guías para dibujar personajes
const TEMPLATES = [['prop8', 'Figura de 8 cabezas'], ['prop3', 'Personaje de 3 cabezas'], ['giro', 'Hoja de giro: frente, tres cuartos y perfil'], ['cara', 'Cabeza: frente y perfil'], ['tercios', 'Regla de tercios']];
function addTemplate(id) {
  const P = App.painter, g = docCanvas(), W = P.w, H = P.h, u = Math.max(2, Math.round(W / 900));
  g.strokeStyle = '#2f8fd0'; g.fillStyle = '#2f8fd0'; g.lineWidth = u; g.font = Math.round(H / 46) + 'px sans-serif'; g.textBaseline = 'middle';
  const line = (x0, y0, x1, y1, dash) => { g.setLineDash(dash ? [u * 6, u * 5] : []); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const oval = (cx, cy, rx, ry) => { g.setLineDash([]); g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.stroke(); };
  const figure = (cx, top, bot, heads, wide) => {
    const hu = (bot - top) / heads, hw = hu * wide;
    for (let i = 0; i <= heads; i++) { line(cx - hw * 1.6, top + i * hu, cx + hw * 1.6, top + i * hu, true); if (i < heads) g.fillText(String(i + 1), cx + hw * 1.7, top + (i + 0.5) * hu); }
    line(cx, top, cx, bot, false); oval(cx, top + hu / 2, hu * 0.38, hu * 0.5);
    if (heads >= 6) { line(cx - hw, top + hu * 1.45, cx + hw, top + hu * 1.45, false); line(cx - hw * 0.75, top + hu * (heads * 0.5), cx + hw * 0.75, top + hu * (heads * 0.5), false); }
  };
  if (id === 'prop8') figure(W / 2, H * 0.06, H * 0.94, 8, 1);
  else if (id === 'prop3') figure(W / 2, H * 0.12, H * 0.88, 3, 0.7);
  else if (id === 'giro') { [0.2, 0.5, 0.8].forEach(k => figure(W * k, H * 0.1, H * 0.9, 6, 0.8)); ['Frente', 'Tres cuartos', 'Perfil'].forEach((t, i) => { g.textAlign = 'center'; g.fillText(t, W * [0.2, 0.5, 0.8][i], H * 0.05); }); }
  else if (id === 'cara') {
    [0.3, 0.7].forEach((k, i) => {
      const cx = W * k, cy = H / 2, r = Math.min(W, H) * 0.2;
      oval(cx, cy - r * 0.15, r * (i ? 1.02 : 0.82), r); line(cx - r * 1.2, cy - r * 0.15, cx + r * 1.2, cy - r * 0.15, true);
      line(cx - r * 1.2, cy + r * 0.3, cx + r * 1.2, cy + r * 0.3, true); line(cx - r * 1.2, cy + r * 0.58, cx + r * 1.2, cy + r * 0.58, true);
      if (!i) line(cx, cy - r * 1.3, cx, cy + r * 1.1, false);
    });
    g.textAlign = 'left'; g.fillText('ojos', W * 0.04, H / 2 - Math.min(W, H) * 0.03); g.fillText('nariz', W * 0.04, H / 2 + Math.min(W, H) * 0.06); g.fillText('boca', W * 0.04, H / 2 + Math.min(W, H) * 0.116);
  } else { [1 / 3, 2 / 3].forEach(k => { line(W * k, 0, W * k, H, true); line(0, H * k, W, H * k, true); }); }
  g.setLineDash([]);
  if (canvasToLayer('Guía: ' + (TEMPLATES.find(t => t[0] === id) || ['', id])[1].slice(0, 22), 0.7)) UI.toast('Guía añadida como capa. Ocúltala o bórrala cuando termines.', 3200);
}

// ventana flotante con una imagen de referencia
async function openReference() {
  const f = await pickFile('image/*'); if (!f) return;
  const url = URL.createObjectURL(f), old = $('#refwin'); if (old) old.remove();
  const img = el('img', { src: url, alt: 'Referencia', draggable: false });
  const bar = el('div', { class: 'refbar' }, el('span', {}, 'Referencia'), el('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar referencia', html: svg('close'), onclick: () => { win.remove(); URL.revokeObjectURL(url); } }));
  const grip = el('div', { class: 'refgrip', 'aria-hidden': 'true' });
  const win = el('div', { id: 'refwin', class: 'refwin' }, bar, img, grip);
  $('#app').appendChild(win);
  let st = null;
  const drag = (node, kind) => {
    node.addEventListener('pointerdown', e => { if (e.target.closest('.x')) return; e.preventDefault(); node.setPointerCapture(e.pointerId); const r = win.getBoundingClientRect(); st = { kind, x: e.clientX, y: e.clientY, l: r.left, t: r.top, w: r.width }; });
    node.addEventListener('pointermove', e => {
      if (!st || st.kind !== kind) return;
      if (kind === 'm') { win.style.left = clamp(st.l + e.clientX - st.x, 0, innerWidth - 60) + 'px'; win.style.top = clamp(st.t + e.clientY - st.y, 0, innerHeight - 40) + 'px'; }
      else win.style.width = clamp(st.w + e.clientX - st.x, 120, innerWidth * 0.8) + 'px';
    });
    const off = () => { st = null; }; node.addEventListener('pointerup', off); node.addEventListener('pointercancel', off);
  };
  drag(bar, 'm'); drag(grip, 's');
}

// ----- operaciones sobre todo el lienzo -----
const CanvasOps = {
  run(nw, nh, m, msg) {
    const P = App.painter; P._settleAll(); if (P.xf) P.cancelXf();
    const Q = P.transformed(nw, nh, m); replacePainter(Q); UI.toast(msg);
  },
  rot(cw) { const P = App.painter; this.run(P.h, P.w, cw ? [0, 1, -1, 0, P.h, 0] : [0, -1, 1, 0, 0, P.w], 'Lienzo girado'); },
  flip(hz) { const P = App.painter; this.run(P.w, P.h, hz ? [-1, 0, 0, 1, P.w, 0] : [1, 0, 0, -1, 0, P.h], 'Lienzo volteado'); },
  resize(nw, nh) { const P = App.painter; this.run(nw, nh, [1, 0, 0, 1, Math.round((nw - P.w) / 2), Math.round((nh - P.h) / 2)], 'Lienzo de ' + nw + ' × ' + nh); },
  crop() {
    const P = App.painter, b = P.selBox; if (!P.selOn || !b) { UI.toast('Primero selecciona la zona con el rectángulo.'); return; }
    const w = b[2] - b[0], h = b[3] - b[1]; if (w < 16 || h < 16) return;
    this.run(w, h, [1, 0, 0, 1, -b[0], -b[1]], 'Lienzo recortado');
  }
};
