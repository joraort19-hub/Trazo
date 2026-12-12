// ---------- 0.3: distorsión libre, alinear y guías inteligentes, copiar y pegar, texto editable ----------
// homografía: matriz 3x3 (por filas) que lleva los cuatro puntos «src» a «dst»
// Se resuelve con el origen en el centro de «src»: así nunca cae sobre la línea de fuga (donde la solución directa no existe).
function homography(src, dst) {
  const cx = (src[0][0] + src[1][0] + src[2][0] + src[3][0]) / 4, cy = (src[0][1] + src[1][1] + src[2][1] + src[3][1]) / 4;
  const A = [], b = [], n = 8;
  for (let i = 0; i < 4; i++) { const x = src[i][0] - cx, y = src[i][1] - cy, u = dst[i][0], v = dst[i][1]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    if (Math.abs(A[p][i]) < 1e-9) return null;
    const ta = A[i]; A[i] = A[p]; A[p] = ta; const tb = b[i]; b[i] = b[p]; b[p] = tb;
    for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; }
  }
  const x = new Array(n);
  for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; }
  if (!x.every(isFinite)) return null;
  // deshace el traslado del origen: H = H' · T(-c)
  return [x[0], x[1], x[2] - x[0] * cx - x[1] * cy, x[3], x[4], x[5] - x[3] * cx - x[4] * cy, x[6], x[7], 1 - x[6] * cx - x[7] * cy];
}
// caja con pintura de una capa (lee la capa una vez)
function layerBox(P, L) {
  const d = P.readLayer(L, 'c'), w = P.w, h = P.h; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) { const row = y * w * 4; for (let x = 0; x < w; x++) if (d[row + x * 4 + 3] > 6) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  P.freeTemp();
  return x1 < 0 ? null : { x0, y0, x1: x1 + 1, y1: y1 + 1, cx: (x0 + x1 + 1) / 2, cy: (y0 + y1 + 1) / 2 };
}
{
  // --- transformar: caja del contenido, centrar, guías inteligentes y distorsión por las cuatro esquinas ---
  const upd0 = Xf.upd, apply0 = Xf.apply, begin0 = Xf.begin, mv = Tools.move;
  Xf.begin = function () { const ok = begin0.call(this); if (ok) { this.bb = undefined; this.gv = this.gh = false; this.corner = -1; } return ok; };
  Xf.box = function () { const P = App.painter; if (this.bb === undefined && P.xf) this.bb = layerBox(P, P.xf.L); return this.bb; };
  // centro del contenido tal como queda con la transformación actual
  Xf.center = function () {
    const P = App.painter, s = this.s, bb = this.box(); if (!bb || !s) return null;
    const cx = P.w / 2, cy = P.h / 2, co = Math.cos(s.rot), si = Math.sin(s.rot), sx = s.sc * s.fx, sy = s.sc * s.fy, dx = bb.cx - cx, dy = bb.cy - cy;
    return [cx + s.tx + co * sx * dx - si * sy * dy, cy + s.ty + si * sx * dx + co * sy * dy];
  };
  Xf.align = function (axis) { const P = App.painter, c = this.center(); if (!c) return; if (axis === 'h') this.s.tx += P.w / 2 - c[0]; else this.s.ty += P.h / 2 - c[1]; this.upd(); };
  Xf.distort = function (on) {
    const P = App.painter, s = this.s; if (!s) return;
    if (!on) { s.quad = null; P.setXfH(null); this.upd(); UI.syncCtx(); return; }
    const bb = this.box() || { x0: 0, y0: 0, x1: P.w, y1: P.h };
    Object.assign(s, { tx: 0, ty: 0, sc: 1, rot: 0, fx: 1, fy: 1 });
    s.src = [[bb.x0, bb.y0], [bb.x1, bb.y0], [bb.x1, bb.y1], [bb.x0, bb.y1]]; s.quad = s.src.map(p => p.slice()); this.upd(); UI.syncCtx();
  };
  Xf.upd = function () {
    const P = App.painter, s = this.s; if (!s || !P.xf) return;
    if (s.quad) { const H = homography(s.quad, s.src); if (H) P.setXfH([H[0], H[3], H[6], H[1], H[4], H[7], H[2], H[5], H[8]]); requestFrame(); return; }
    upd0.call(this);
  };
  Xf.apply = function () {
    const P = App.painter, s = this.s, L = P.xf && P.xf.L;
    const last0 = P.undo[P.undo.length - 1], old = L && L.text;
    let nt = null;                                // el texto recuerda dónde quedó, para poder editarlo después
    if (old && s && !s.quad && s.fx > 0 && s.fy > 0) {
      const cx = P.w / 2, cy = P.h / 2, co = Math.cos(s.rot), si = Math.sin(s.rot), dx = old.cx - cx, dy = old.cy - cy;
      nt = Object.assign({}, old, { cx: cx + s.tx + (co * dx - si * dy) * s.sc, cy: cy + s.ty + (si * dx + co * dy) * s.sc, sc: (old.sc || 1) * s.sc, rot: (old.rot || 0) + s.rot });
    }
    if (s && s.quad) { if (P.xf) P.applyXf(); this.s = null; App.setTool(App.prevTool); }
    else apply0.call(this);
    if (old) { const e = P.undo[P.undo.length - 1]; if (e && e !== last0 && e.L === L) { e.meta = Object.assign(e.meta || {}, { text: old }); L.text = nt || undefined; } }
  };
  Tools.move = {
    down(d) {
      const s = Xf.s; Xf.corner = -1;
      if (s && s.quad) { const r = 30 / App.view.s; let bd = r; s.quad.forEach((p, i) => { const k = Math.hypot(p[0] - d.x, p[1] - d.y); if (k < bd) { bd = k; Xf.corner = i; } }); }
      mv.down.call(mv, d); this.l = d; this.raw = s ? { tx: s.tx, ty: s.ty } : null;
    },
    move(d) {
      const s = Xf.s; if (!s) return;
      if (s.quad) { if (Xf.corner >= 0) s.quad[Xf.corner] = [d.x, d.y]; else { const dx = d.x - this.l.x, dy = d.y - this.l.y; s.quad.forEach(p => { p[0] += dx; p[1] += dy; }); } this.l = d; Xf.upd(); return; }
      const P = App.painter, R = this.raw || (this.raw = { tx: s.tx, ty: s.ty }), tol = 8 / App.view.s;
      R.tx += d.x - this.l.x; R.ty += d.y - this.l.y; this.l = d; s.tx = R.tx; s.ty = R.ty;
      const c = Xf.center(); Xf.gv = Xf.gh = false;                                                // guías inteligentes: se pega al centro del lienzo
      if (c) { if (Math.abs(c[0] - P.w / 2) < tol) { s.tx += P.w / 2 - c[0]; Xf.gv = true; } if (Math.abs(c[1] - P.h / 2) < tol) { s.ty += P.h / 2 - c[1]; Xf.gh = true; } }
      Xf.upd();
    },
    up() { Xf.gv = Xf.gh = false; Xf.corner = -1; requestFrame(); },
    cancel() { this.up(); }
  };
  Ov.items.push({
    on: () => App.tool === 'move' && !!Xf.s && (!!Xf.s.quad || Xf.gv || Xf.gh),
    draw(g, w, h) {
      const P = App.painter, s = Xf.s;
      if (s.quad) { const q = s.quad.map(p => d2s(p[0], p[1])); Ov.line(g, q.concat([q[0]]), '#ffd27a', 1.5, [8, 6]); q.forEach(p => Ov.knob(g, p)); }
      if (Xf.gv) { const a = d2s(P.w / 2, 0), b = d2s(P.w / 2, P.h); Ov.line(g, [a, b], '#ff5fa2', 1.5); }
      if (Xf.gh) { const a = d2s(0, P.h / 2), b = d2s(P.w, P.h / 2); Ov.line(g, [a, b], '#ff5fa2', 1.5); }
    }
  });
}

// ----- copiar y pegar, dentro de Trazo y con otras apps; arrastrar imágenes al lienzo -----
function placeImage(im, name) {
  const P = App.painter, g = docCanvas(), iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
  const k = Math.min(1, P.w / iw, P.h / ih), w = iw * k, h = ih * k;
  g.drawImage(im, (P.w - w) / 2, (P.h - h) / 2, w, h);
  if (!canvasToLayer(String(name || 'Imagen').slice(0, 30))) return false;
  App.startMove(); return true;
}
const Clip = {
  data: null,
  async copy(cut) {
    const P = App.painter, r = P.readSelected();
    if (!r) { UI.toast('No hay nada que copiar en esta capa.'); return false; }
    const c = pxToCanvas(r.px, r.w, r.h); this.data = { c, x: r.x, y: r.y };
    try { if (navigator.clipboard && window.ClipboardItem) { const b = await new Promise(res => c.toBlob(res, 'image/png')); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); } } catch (_) { }
    if (cut) { if (P.selOn) P.fillArea([0, 0, 0], true); else P.clearLayer(P.active); requestFrame(); }
    UI.toast(cut ? 'Cortado' : 'Copiado'); return true;
  },
  // pega lo copiado en Trazo, en su mismo sitio
  paste() {
    const d = this.data; if (!d) return false;
    const P = App.painter, g = docCanvas(); g.drawImage(d.c, clamp(d.x, 0, Math.max(0, P.w - d.c.width)), clamp(d.y, 0, Math.max(0, P.h - d.c.height)));
    if (!canvasToLayer('Pegado')) return false;
    App.startMove(); return true;
  },
  // pega una imagen copiada en otra app (el sistema pide confirmación)
  async pasteSystem() {
    try {
      if (!navigator.clipboard || !navigator.clipboard.read) throw new Error('no');
      const items = await navigator.clipboard.read();
      for (const it of items) { const t = it.types.find(x => x.indexOf('image/') === 0); if (t) return placeImage(await blobToImg(await it.getType(t)), 'Pegado'); }
      UI.toast('En el portapapeles no hay ninguna imagen.', 3000); return false;
    } catch (_) { UI.toast('El navegador no dio permiso para leer el portapapeles.', 3200); return false; }
  }
};
async function placeFile(f, name) {
  try { return placeImage(await blobToImg(f), name || (f.name || 'Imagen').replace(/\.[^.]+$/, '')); }
  catch (_) { UI.toast('No se pudo abrir la imagen.', 3000); return false; }
}
document.addEventListener('paste', e => {
  if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const fs = e.clipboardData && e.clipboardData.files, f = fs && Array.prototype.find.call(fs, x => x.type.indexOf('image/') === 0);
  if (f) { e.preventDefault(); placeFile(f, 'Pegado'); } else if (Clip.data) { e.preventDefault(); Clip.paste(); }
});
window.addEventListener('keydown', e => {
  if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase(), mod = e.metaKey || e.ctrlKey;
  if (mod && (k === 'c' || k === 'x') && App.painter) { e.preventDefault(); Clip.copy(k === 'x'); }
});
document.addEventListener('dragover', e => { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0) e.preventDefault(); });
document.addEventListener('drop', e => {
  const fs = e.dataTransfer && e.dataTransfer.files, f = fs && Array.prototype.find.call(fs, x => x.type.indexOf('image/') === 0);
  if (f) { e.preventDefault(); placeFile(f); }
});

// ----- texto editable: se puede volver a escribir, curvar y contornear -----
// o: { text, font, size, bold, italic, align, color, arc (grados), stroke (px), strokeCol, cx, cy, sc, rot }
function drawText(g, o) {
  const lines = String(o.text).split('\n'), size = o.size, lh = size * 1.2;
  g.save(); g.translate(o.cx, o.cy); g.rotate(o.rot || 0); g.scale(o.sc || 1, o.sc || 1);
  g.font = (o.italic ? 'italic ' : '') + (o.bold ? 'bold ' : '') + size + 'px "' + o.font + '", sans-serif';
  g.fillStyle = o.color; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = o.strokeCol || '#000'; g.lineWidth = (o.stroke || 0) * 2;
  const put = (t, x, y) => { if (o.stroke > 0) g.strokeText(t, x, y); g.fillText(t, x, y); };
  const maxW = Math.max(1, ...lines.map(t => g.measureText(t).width)), arc = (o.arc || 0) * Math.PI / 180;
  if (Math.abs(arc) < 0.02) {
    g.textAlign = o.align || 'center';
    const x = o.align === 'left' ? -maxW / 2 : o.align === 'right' ? maxW / 2 : 0, y0 = -lh * (lines.length - 1) / 2;
    lines.forEach((t, i) => put(t, x, y0 + i * lh));
  } else {
    // sobre un arco: el radio sale del ancho de la línea más larga; arco positivo = letras hacia arriba
    g.textAlign = 'center';
    const R = maxW / Math.abs(arc), sgn = arc > 0 ? 1 : -1;
    lines.forEach((t, i) => {
      const r = R - sgn * (i - (lines.length - 1) / 2) * lh, ws = Array.from(t).map(ch => g.measureText(ch).width), tw = ws.reduce((a, b) => a + b, 0);
      let acc = -tw / 2;
      Array.from(t).forEach((ch, k) => { const a = (acc + ws[k] / 2) / R; acc += ws[k]; g.save(); g.translate(Math.sin(a) * r, sgn * (R - Math.cos(a) * r)); g.rotate(sgn * a); put(ch, 0, 0); g.restore(); });
    });
  }
  g.restore();
}
function textDefaults(o) {
  const P = App.painter;
  return Object.assign({ font: 'Georgia', size: Math.round(P.h / 10), bold: false, italic: false, align: 'center', color: rgb2hex(App.color), arc: 0, stroke: 0, strokeCol: rgb2hex(App.color2 || [0, 0, 0]), cx: P.w / 2, cy: P.h / 2, sc: 1, rot: 0 }, o);
}
// añade texto y guarda en la capa lo necesario para editarlo después
function addTextNew(o) {
  const P = App.painter, t = textDefaults(o), g = docCanvas();
  drawText(g, t);
  if (!canvasToLayer('Texto: ' + String(t.text).split('\n')[0].slice(0, 18))) return false;
  P.layers[P.active].text = t; App.remember(); App.startMove(); return true;
}
function editText(i, o) {
  const P = App.painter, L = P.layers[i]; if (!L || !L.text) return false;
  P._settleAll(); if (P.xf) return false;
  const t = Object.assign({}, L.text, o), full = P.full(), snap = P._patch(L.tex, full, P.G.COL), g = docCanvas();
  drawText(g, t); P.writeLayer(L, App._dc, 'c'); freeDocCanvas();
  P.label = 'Editar texto'; P._push({ type: 'px', L, r: full, patch: snap, hpatch: null, meta: { text: L.text, name: L.name } });
  L.text = t; L.name = 'Texto: ' + String(t.text).split('\n')[0].slice(0, 18); L.dirty = true; P.dirty = full; P._changed(); requestFrame(); return true;
}
