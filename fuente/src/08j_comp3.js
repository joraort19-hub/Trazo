// ---------- 0.3: guías de composición, método de cuadrícula, calco, ventana de referencia y ejercicios ----------
const COMP_GUIDES = [['', 'Ninguna'], ['thirds', 'Regla de tercios'], ['golden', 'Proporción áurea'], ['spiral', 'Espiral áurea'], ['diag', 'Diagonales'], ['tri', 'Triángulos dinámicos'], ['center', 'Centro y cruz']];
const PHI = 0.6180339887498949;
// líneas de cada guía en coordenadas del documento; rot (0–3) voltea las que no son simétricas
function compLines(kind, w, h, rot) {
  const L = [], ln = (x0, y0, x1, y1) => L.push([[x0, y0], [x1, y1]]), mx = rot & 1, my = rot & 2;
  if (kind === 'thirds') { ln(w / 3, 0, w / 3, h); ln(2 * w / 3, 0, 2 * w / 3, h); ln(0, h / 3, w, h / 3); ln(0, 2 * h / 3, w, 2 * h / 3); }
  else if (kind === 'golden') { const a = 1 - PHI; ln(w * a, 0, w * a, h); ln(w * PHI, 0, w * PHI, h); ln(0, h * a, w, h * a); ln(0, h * PHI, w, h * PHI); }
  else if (kind === 'diag') { ln(0, 0, w, h); ln(w, 0, 0, h); ln(w / 2, 0, 0, h / 2); ln(w / 2, 0, w, h / 2); ln(0, h / 2, w / 2, h); ln(w, h / 2, w / 2, h); }
  else if (kind === 'center') {
    ln(w / 2, 0, w / 2, h); ln(0, h / 2, w, h / 2);
    const e = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2; e.push([w / 2 + Math.cos(a) * w * 0.25, h / 2 + Math.sin(a) * h * 0.25]); } L.push(e);
  } else if (kind === 'tri') {
    // una diagonal y las perpendiculares a ella desde las otras dos esquinas
    const A = mx ? [0, 0] : [0, h], B = mx ? [w, h] : [w, 0], C = mx ? [w, 0] : [0, 0], D = mx ? [0, h] : [w, h], dx = B[0] - A[0], dy = B[1] - A[1], n2 = dx * dx + dy * dy;
    const foot = p => { const t = ((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / n2; return [A[0] + dx * t, A[1] + dy * t]; };
    L.push([A, B]); L.push([C, foot(C)]); L.push([D, foot(D)]);
  } else if (kind === 'spiral') {
    // en un rectángulo áureo (1,618 × 1): se va quitando un cuadrado cada vez y en cada uno va un cuarto de círculo
    const W0 = 1 / PHI, T = p => [(mx ? 1 - p[0] / W0 : p[0] / W0) * w, (my ? 1 - p[1] : p[1]) * h];
    let x = 0, y = 0, rw = W0, rh = 1; const arc = [];
    for (let i = 0; i < 9; i++) {
      const d = i % 4; let cx, cy, r, a0;
      if (d === 0) { r = rh; cx = x + r; cy = y + r; a0 = Math.PI; L.push([T([x + r, y]), T([x + r, y + r])]); x += r; rw -= r; }
      else if (d === 1) { r = rw; cx = x; cy = y + r; a0 = Math.PI * 1.5; L.push([T([x, y + r]), T([x + r, y + r])]); y += r; rh -= r; }
      else if (d === 2) { r = rh; cx = x + rw - r; cy = y; a0 = 0; L.push([T([x + rw - r, y]), T([x + rw - r, y + r])]); rw -= r; }
      else { r = rw; cx = x + r; cy = y + rh - r; a0 = Math.PI * 0.5; L.push([T([x, y + rh - r]), T([x + r, y + rh - r])]); rh -= r; }
      for (let k = i ? 1 : 0; k <= 14; k++) { const a = a0 + k / 14 * Math.PI / 2; arc.push(T([cx + Math.cos(a) * r, cy + Math.sin(a) * r])); }
    }
    L.push(arc);
  }
  return L;
}
// método de cuadrícula: n columnas y las filas que salgan con casillas lo más cuadradas posible
function gridCells(n, w, h) { n = Math.round(n); return n >= 2 ? { n, m: Math.max(1, Math.round(n * h / w)) } : null; }
const cellName = (c, r) => String.fromCharCode(65 + c % 26) + (r + 1);
Ov.items.push({
  on: () => { const G = App.painter && App.painter.guide; return !!G && G.on !== false && (!!G.comp || G.cells >= 2); },
  draw(g) {
    const P = App.painter, G = P.guide, S = (x, y) => d2s(x, y);
    if (G.comp) for (const l of compLines(G.comp, P.w, P.h, G.compRot || 0)) Ov.line(g, l.map(p => S(p[0], p[1])), 'rgba(255,255,255,.9)', 1.2);
    const gc = gridCells(G.cells || 0, P.w, P.h);
    if (gc) {
      const cw = P.w / gc.n, ch = P.h / gc.m;
      for (let i = 0; i <= gc.n; i++) Ov.line(g, [S(i * cw, 0), S(i * cw, P.h)], 'rgba(120,220,255,.95)', 1);
      for (let j = 0; j <= gc.m; j++) Ov.line(g, [S(0, j * ch), S(P.w, j * ch)], 'rgba(120,220,255,.95)', 1);
      if (cw * App.view.s > 34) {
        g.font = '600 11px system-ui, sans-serif'; g.textBaseline = 'top'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.6)'; g.fillStyle = '#bfeeff';
        for (let j = 0; j < gc.m; j++) for (let i = 0; i < gc.n; i++) {
          // la etiqueta va en la esquina de la casilla que queda arriba a la izquierda en pantalla
          const q = [S(i * cw, j * ch), S((i + 1) * cw, j * ch), S(i * cw, (j + 1) * ch), S((i + 1) * cw, (j + 1) * ch)], p = { x: Math.min(...q.map(a => a.x)), y: Math.min(...q.map(a => a.y)) };
          g.strokeText(cellName(i, j), p.x + 4, p.y + 3); g.fillText(cellName(i, j), p.x + 4, p.y + 3);
        }
      }
    }
  }
});

// ----- calco: una imagen tenue para repasar encima, que no sale al exportar -----
async function addTrace(file) {
  const f = file || await pickFile('image/*'); if (!f) return false;
  let im; try { im = await blobToImg(f); } catch (_) { UI.toast('No se pudo abrir la imagen.', 3000); return false; }
  const P = App.painter, g = docCanvas(), iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, k = Math.min(P.w / iw, P.h / ih), w = iw * k, h = ih * k;
  g.drawImage(im, (P.w - w) / 2, (P.h - h) / 2, w, h);
  if (!canvasToLayer('Calco', 0.35)) return false;
  P.layers[P.active].noexp = true; P.dirty = P.full(); App.startMove();
  UI.toast('Calco añadido. Ajústalo, pulsa Aplicar y dibuja en una capa nueva encima. No sale en la imagen exportada.', 4600); return true;
}

// ----- ventana de referencia: espejo, grises, cuadrícula, acercar y tomar color -----
const Ref = {
  win: null, img: null, url: null, cv: null, vp: null, data: null, s: { flip: false, gray: false, grid: false, pick: false, zoom: 1, ox: 0, oy: 0 },
  async pick() { const f = await pickFile('image/*'); if (f) await this.open(f, true); },
  async open(file, save) {
    this.close(true);
    let im; const url = URL.createObjectURL(file);
    try { im = await blobToImg(file); } catch (_) { URL.revokeObjectURL(url); UI.toast('No se pudo abrir la imagen.', 3000); return false; }
    // copia pequeña para tomar colores
    const k = Math.min(1, 640 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    c.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0, c.width, c.height);
    this.data = c; this.url = url; this.file = file; this.docId = App.doc ? App.doc.id : null; this.s = { flip: false, gray: false, grid: false, pick: false, zoom: 1, ox: 0, oy: 0 };
    const img = this.img = el('img', { src: url, alt: 'Referencia', draggable: false }), cv = this.cv = el('canvas', { class: 'refgrid', 'aria-hidden': 'true' });
    const vp = this.vp = el('div', { class: 'refvp' }, img, cv);
    const tb = (id, label, title, fn) => el('button', { class: 'rbtn', type: 'button', id: 'ref-' + id, title, 'aria-label': title, onclick: fn }, label);
    const tools = el('div', { class: 'reftools' },
      tb('flip', 'Espejo', 'Ver la referencia en espejo', () => this.set('flip', !this.s.flip)), tb('gray', 'Grises', 'Ver solo los valores', () => this.set('gray', !this.s.gray)),
      tb('grid', 'Cuadrícula', 'Misma cuadrícula en la referencia y en el lienzo', () => this.toggleGrid()), tb('zoom', '1×', 'Acercar la referencia', () => this.set('zoom', this.s.zoom >= 3 ? 1 : this.s.zoom + 1)),
      tb('pick', 'Color', 'Tocar la referencia para tomar su color', () => this.set('pick', !this.s.pick)), tb('trace', 'Calcar', 'Poner esta imagen como calco en el lienzo', () => addTrace(this.file)));
    const bar = el('div', { class: 'refbar' }, el('span', {}, 'Referencia'), el('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar referencia', html: svg('close'), onclick: () => this.close() }));
    const grip = el('div', { class: 'refgrip', 'aria-hidden': 'true' }), win = this.win = el('div', { id: 'refwin', class: 'refwin' }, bar, tools, vp, grip);
    $('#app').appendChild(win);
    let st = null;
    const drag = (node, kind) => {
      node.addEventListener('pointerdown', e => { if (e.target.closest('.x')) return; e.preventDefault(); try { node.setPointerCapture(e.pointerId); } catch (_) { } const r = win.getBoundingClientRect(); st = { kind, x: e.clientX, y: e.clientY, l: r.left, t: r.top, w: r.width, ox: this.s.ox, oy: this.s.oy }; if (kind === 'v' && this.s.pick) this.pickAt(e.clientX, e.clientY); });
      node.addEventListener('pointermove', e => {
        if (!st || st.kind !== kind) return;
        if (kind === 'm') { win.style.left = clamp(st.l + e.clientX - st.x, 0, innerWidth - 60) + 'px'; win.style.top = clamp(st.t + e.clientY - st.y, 0, innerHeight - 40) + 'px'; }
        else if (kind === 's') { win.style.width = clamp(st.w + e.clientX - st.x, 160, innerWidth * 0.8) + 'px'; this.sync(); }
        else if (this.s.pick) this.pickAt(e.clientX, e.clientY);
        else { this.s.ox = st.ox + e.clientX - st.x; this.s.oy = st.oy + e.clientY - st.y; this.sync(); }
      });
      const off = () => { st = null; }; node.addEventListener('pointerup', off); node.addEventListener('pointercancel', off);
    };
    drag(bar, 'm'); drag(grip, 's'); drag(vp, 'v');
    this.sync();
    if (save && Store.ok && App.doc) { try { await Store.setBlob('ref:' + App.doc.id, { t: file.type || 'image/png', d: await file.arrayBuffer() }); } catch (_) { } }
    return true;
  },
  close(keep) {
    if (this.win) this.win.remove(); if (this.url) URL.revokeObjectURL(this.url);
    this.win = this.img = this.cv = this.vp = this.data = this.url = this.file = null;
    if (!keep && Store.ok && App.doc) Store.delBlob('ref:' + App.doc.id).catch(() => { });      // cerrada a propósito: no vuelve a abrirse sola
  },
  set(k, v) { this.s[k] = v; if (k === 'zoom') { this.s.ox = this.s.oy = 0; } this.sync(); },
  toggleGrid() {
    const G = App.painter.guide; this.s.grid = !this.s.grid;
    if (this.s.grid && !(G.cells >= 2)) { G.cells = 6; G.on = true; UI.toast('Cuadrícula de 6 columnas en la referencia y en el lienzo. Cámbiala en Simetría y guías.', 3800); }
    this.sync(); requestFrame(); if (UI.panelName === 'guides') UI.refreshPanel();
  },
  // zona de la imagen que se corresponde con el lienzo: misma proporción, centrada y lo más grande posible (en 0..1 de la imagen)
  area() {
    const P = App.painter, d = this.data; if (!d || !P) return [0, 0, 1, 1];
    const ia = d.width / d.height, ca = P.w / P.h;
    return ca > ia ? [0, (1 - ia / ca) / 2, 1, ia / ca] : [(1 - ca / ia) / 2, 0, ca / ia, 1];
  },
  sync() {
    const s = this.s, vp = this.vp; if (!vp) return;
    const W = vp.clientWidth, H = W * this.data.height / this.data.width, z = s.zoom;
    vp.style.height = H + 'px';
    s.ox = clamp(s.ox, W - W * z, 0); s.oy = clamp(s.oy, H - H * z, 0);
    this.img.style.transform = 'translate(' + (s.ox + (s.flip ? W * z : 0)) + 'px,' + s.oy + 'px) scale(' + (s.flip ? -z : z) + ',' + z + ')';
    this.img.style.filter = s.gray ? 'grayscale(1)' : '';
    vp.classList.toggle('picking', !!s.pick);
    for (const k of ['flip', 'gray', 'grid', 'pick']) { const b = $('#ref-' + k); if (b) { b.classList.toggle('on', !!s[k]); b.setAttribute('aria-pressed', s[k] ? 'true' : 'false'); } }
    const zb = $('#ref-zoom'); if (zb) { zb.textContent = z + '×'; zb.classList.toggle('on', z > 1); }
    // cuadrícula sobre la referencia
    const cv = this.cv, d = Math.min(window.devicePixelRatio || 1, 2), P = App.painter, gc = s.grid && P ? gridCells(P.guide.cells || 0, P.w, P.h) : null;
    cv.style.display = gc ? 'block' : 'none'; if (!gc) return;
    cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const a = this.area(), X = u => s.ox + u * W * z, Y = v => s.oy + v * H * z, cw = a[2] / gc.n, ch = a[3] / gc.m;
    g.fillStyle = 'rgba(0,0,0,.45)';                      // lo que queda fuera del encuadre del lienzo
    if (a[0] > 0) { g.fillRect(X(0), Y(0), X(a[0]) - X(0), Y(1) - Y(0)); g.fillRect(X(a[0] + a[2]), Y(0), X(1) - X(a[0] + a[2]), Y(1) - Y(0)); }
    if (a[1] > 0) { g.fillRect(X(0), Y(0), X(1) - X(0), Y(a[1]) - Y(0)); g.fillRect(X(0), Y(a[1] + a[3]), X(1) - X(0), Y(1) - Y(a[1] + a[3])); }
    const line = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3; g.stroke(); g.strokeStyle = 'rgba(120,220,255,.95)'; g.lineWidth = 1; g.stroke(); };
    for (let i = 0; i <= gc.n; i++) line(X(a[0] + i * cw), Y(a[1]), X(a[0] + i * cw), Y(a[1] + a[3]));
    for (let j = 0; j <= gc.m; j++) line(X(a[0]), Y(a[1] + j * ch), X(a[0] + a[2]), Y(a[1] + j * ch));
    if (cw * W * z > 26) {
      g.font = '600 10px system-ui, sans-serif'; g.textBaseline = 'top'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.6)'; g.fillStyle = '#bfeeff';
      for (let j = 0; j < gc.m; j++) for (let i = 0; i < gc.n; i++) { const t = cellName(i, j), x = X(a[0] + i * cw) + 3, y = Y(a[1] + j * ch) + 2; g.strokeText(t, x, y); g.fillText(t, x, y); }
    }
  },
  // color de la referencia bajo un punto de la pantalla
  colorAt(cx, cy) {
    const s = this.s, r = this.vp.getBoundingClientRect(), d = this.data;
    let u = (cx - r.left - s.ox) / (r.width * s.zoom); const v = (cy - r.top - s.oy) / (r.height * s.zoom);
    if (s.flip) u = 1 - u;
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    const p = d.getContext('2d', { willReadFrequently: true }).getImageData(clamp(Math.floor(u * d.width), 0, d.width - 1), clamp(Math.floor(v * d.height), 0, d.height - 1), 1, 1).data;
    return [p[0] / 255, p[1] / 255, p[2] / 255];
  },
  pickAt(cx, cy) { const c = this.colorAt(cx, cy); if (c) App.setColor(c); },
  // al abrir un dibujo vuelve su referencia, si la tenía
  async docChanged() {
    const id = App.doc ? App.doc.id : null;
    if (this.win && this.docId === id) { this.sync(); return; }      // mismo dibujo (p. ej. tras girar el lienzo): la ventana se queda
    this.close(true);
    if (!Store.ok || !id) return;
    try { const v = await Store.getBlob('ref:' + id); if (v && v.d && App.doc && App.doc.id === id) await this.open(new File([v.d], 'referencia', { type: v.t || 'image/png' }), false); } catch (_) { }
  }
};
function openReference() { return Ref.pick(); }

// ----- ejercicios guiados -----
// medidas de un trazo (puntos en coordenadas del documento)
const StrokeFit = {
  len(r) { let s = 0; for (let i = 1; i < r.length; i++) s += Math.hypot(r[i].x - r[i - 1].x, r[i].y - r[i - 1].y); return s; },
  // puntos repartidos cada «step» píxeles
  resample(r, step) {
    const out = [[r[0].x, r[0].y, r[0].p]]; let acc = 0;
    for (let i = 1; i < r.length; i++) {
      let ax = r[i - 1].x, ay = r[i - 1].y; const bx = r[i].x, by = r[i].y; let d = Math.hypot(bx - ax, by - ay);
      while (acc + d >= step && d > 1e-6) { const t = (step - acc) / d; ax += (bx - ax) * t; ay += (by - ay) * t; out.push([ax, ay, r[i - 1].p + (r[i].p - r[i - 1].p) * t]); d = Math.hypot(bx - ax, by - ay); acc = 0; }
      acc += d;
    }
    return out;
  },
  // rectitud: desviación media respecto a la recta entre el principio y el final (0..1 de la longitud)
  straight(r) {
    const a = r[0], b = r[r.length - 1], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy); if (L < 24) return null;
    let s = 0; for (const p of r) s += Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / L;
    return { dev: s / r.length / L, len: L, ang: Math.atan2(dy, dx) };
  },
  // ajuste a una elipse (sirve también para círculos): ejes, error de forma y cierre.
  // Se ajusta la cónica A·x² + B·xy + C·y² + D·x + E·y = 1 por mínimos cuadrados, con el origen en el centro de los puntos.
  ellipse(r) {
    const q = this.resample(r, 4), n = q.length; if (n < 12) return null;
    let mx = 0, my = 0; for (const p of q) { mx += p[0]; my += p[1]; } mx /= n; my /= n;
    let sc = 0; for (const p of q) sc += (p[0] - mx) * (p[0] - mx) + (p[1] - my) * (p[1] - my); sc = Math.sqrt(sc / n) || 1;
    const M = [0, 1, 2, 3, 4].map(() => [0, 0, 0, 0, 0, 0]);
    for (const p of q) { const x = (p[0] - mx) / sc, y = (p[1] - my) / sc, v = [x * x, x * y, y * y, x, y]; for (let a = 0; a < 5; a++) { for (let b = 0; b < 5; b++) M[a][b] += v[a] * v[b]; M[a][5] += v[a]; } }
    for (let c = 0; c < 5; c++) {
      let pv = c; for (let k = c + 1; k < 5; k++) if (Math.abs(M[k][c]) > Math.abs(M[pv][c])) pv = k;
      if (Math.abs(M[pv][c]) < 1e-12) return null;
      const t = M[c]; M[c] = M[pv]; M[pv] = t;
      for (let k = 0; k < 5; k++) if (k !== c) { const f = M[k][c] / M[c][c]; for (let b = c; b < 6; b++) M[k][b] -= f * M[c][b]; }
    }
    const A = M[0][5] / M[0][0], B = M[1][5] / M[1][1], C = M[2][5] / M[2][2], D = M[3][5] / M[3][3], E = M[4][5] / M[4][4], det = 4 * A * C - B * B;
    if (!(det > 1e-9)) return null;                                           // no es una elipse (línea, curva abierta…)
    const x0 = (B * E - 2 * C * D) / det, y0 = (B * D - 2 * A * E) / det, k = 1 - (D * x0 + E * y0) / 2;      // en el centro: A·x² + B·xy + C·y² = k
    const tr = A + C, dt = Math.sqrt(Math.max(0, (A - C) * (A - C) / 4 + B * B / 4)), l1 = tr / 2 - dt, l2 = tr / 2 + dt;
    if (!(l1 > 1e-9) || !(k > 1e-9)) return null;
    const a = Math.sqrt(k / l1), b = Math.sqrt(k / l2), th = 0.5 * Math.atan2(B, A - C) + Math.PI / 2, co = Math.cos(th), si = Math.sin(th);      // a: eje mayor, a lo largo de «th»
    let e = 0; for (const p of q) { const x = (p[0] - mx) / sc - x0, y = (p[1] - my) / sc - y0, u = (x * co + y * si) / a, v = (-x * si + y * co) / b; e += Math.abs(Math.sqrt(u * u + v * v) - 1); }
    const aa = a * sc, bb = b * sc, per = Math.PI * (3 * (aa + bb) - Math.sqrt((3 * aa + bb) * (aa + 3 * bb)));
    return { cx: mx + x0 * sc, cy: my + y0 * sc, a: aa, b: bb, err: e / n, gap: Math.hypot(q[0][0] - q[n - 1][0], q[0][1] - q[n - 1][1]) / per, turn: this.len(r) / per };
  },
  // presión: cuánto sube de principio a fin (correlación) y cuánto recorre
  pressure(r) {
    const n = r.length; if (n < 6) return null;
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, lo = 1, hi = 0;
    for (let i = 0; i < n; i++) { const x = i / (n - 1), y = r[i].p; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const cov = sxy / n - sx / n * sy / n, vx = sxx / n - (sx / n) * (sx / n), vy = syy / n - (sy / n) * (sy / n);
    return { corr: vy < 1e-9 ? 0 : cov / Math.sqrt(vx * vy), range: hi - lo };
  },
  // temblor: cuánto cambia la curvatura de un tramo al siguiente (0 = curva limpia)
  jitter(r) {
    const q = this.resample(r, 8), n = q.length; if (n < 8) return null;
    const an = []; for (let i = 1; i < n; i++) an.push(Math.atan2(q[i][1] - q[i - 1][1], q[i][0] - q[i - 1][0]));
    const dd = []; for (let i = 1; i < an.length; i++) { let d = an[i] - an[i - 1]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; dd.push(d); }
    let s = 0; for (let i = 1; i < dd.length; i++) s += Math.abs(dd[i] - dd[i - 1]);
    return s / Math.max(1, dd.length - 1);
  }
};
const pctOf = v => Math.round(100 * clamp(v, 0, 1));
const EXERCISES = [
  { id: 'lines', name: 'Líneas rectas', desc: 'Une cada pareja de puntos con una sola línea, de un tirón y sin corregir.', scored: true,
    guide(g, w, h, X) {
      X.pairs = []; const n = 8;
      for (let i = 0; i < n; i++) {
        const y = h * (0.12 + 0.76 * i / (n - 1)), k = i % 4, x0 = w * (0.1 + 0.04 * k), x1 = w * (0.9 - 0.05 * ((i + 2) % 4)), y1 = y + (i % 2 ? -1 : 1) * h * 0.035 * (k + 1) / 2;
        X.pairs.push([[x0, y], [x1, y1]]);
        for (const p of [[x0, y], [x1, y1]]) { g.beginPath(); g.arc(p[0], p[1], Math.max(5, w * 0.006), 0, 7); g.fill(); }
      }
    },
    score(st, X, P) {
      const f = StrokeFit.straight(st.rec); if (!f) return null;
      const a = st.rec[0], b = st.rec[st.rec.length - 1]; let best = 1e9;
      for (const pr of X.pairs) for (const o of [[0, 1], [1, 0]]) best = Math.min(best, (Math.hypot(a.x - pr[o[0]][0], a.y - pr[o[0]][1]) + Math.hypot(b.x - pr[o[1]][0], b.y - pr[o[1]][1])) / 2);
      const s = 1 - f.dev / 0.03, aim = 1 - best / (Math.min(P.w, P.h) * 0.05);
      return { pct: pctOf(0.7 * clamp(s, 0, 1) + 0.3 * clamp(aim, 0, 1)), msg: clamp(s, 0, 1) < 0.6 ? 'La línea se curva: muévete desde el hombro.' : clamp(aim, 0, 1) < 0.6 ? 'Recta, pero no llega a los puntos.' : 'Recta y a los puntos.' };
    } },
  { id: 'circles', name: 'Círculos', desc: 'Repasa cada círculo de un solo trazo, cerrándolo donde empezaste.', scored: true,
    guide(g, w, h) { const R = [0.16, 0.12, 0.09, 0.14, 0.1, 0.07], m = Math.min(w, h); R.forEach((r, i) => { g.beginPath(); g.arc(w * (0.2 + 0.3 * (i % 3)), h * (0.3 + 0.42 * Math.floor(i / 3)), m * r, 0, 7); g.stroke(); }); },
    score(st) {
      const f = StrokeFit.ellipse(st.rec); if (!f || f.turn < 0.6) return null;
      const shape = 1 - f.err / 0.1, round = (f.b / f.a - 0.7) / 0.3, close = 1 - f.gap / 0.12;
      return { pct: pctOf(0.5 * clamp(shape, 0, 1) + 0.3 * clamp(round, 0, 1) + 0.2 * clamp(close, 0, 1)), msg: clamp(round, 0, 1) < 0.6 ? 'Sale ovalado: iguala el ancho y el alto.' : clamp(close, 0, 1) < 0.6 ? 'No cierra: termina donde empezaste.' : clamp(shape, 0, 1) < 0.6 ? 'Hay bultos: hazlo más rápido y suelto.' : 'Redondo y cerrado.' };
    } },
  { id: 'ellipses', name: 'Elipses', desc: 'Dibuja una elipse dentro de cada caja, tocando sus cuatro lados.', scored: true,
    guide(g, w, h) { const S = [[0.3, 0.12], [0.3, 0.2], [0.3, 0.3], [0.22, 0.3], [0.14, 0.3], [0.08, 0.3]]; S.forEach((s, i) => { const cx = w * (0.2 + 0.3 * (i % 3)), cy = h * (0.28 + 0.44 * Math.floor(i / 3)), a = w * s[0] * 0.42, b = h * s[1] * 0.6; g.strokeRect(cx - a, cy - b, 2 * a, 2 * b); }); },
    score(st) {
      const f = StrokeFit.ellipse(st.rec); if (!f || f.turn < 0.6) return null;
      const shape = 1 - f.err / 0.1, close = 1 - f.gap / 0.12;
      return { pct: pctOf(0.7 * clamp(shape, 0, 1) + 0.3 * clamp(close, 0, 1)), msg: clamp(close, 0, 1) < 0.6 ? 'No cierra: termina donde empezaste.' : clamp(shape, 0, 1) < 0.6 ? 'Los extremos salen picudos: redondéalos.' : 'Elipse limpia.' };
    } },
  { id: 'pressure', name: 'Control de presión', desc: 'Traza cada línea de izquierda a derecha: empieza muy suave y termina apretando.', scored: true,
    guide(g, w, h) { for (let i = 0; i < 6; i++) { const y = h * (0.14 + 0.145 * i), t = h * 0.03; g.beginPath(); g.moveTo(w * 0.1, y); g.lineTo(w * 0.9, y - t); g.lineTo(w * 0.9, y + t); g.closePath(); g.stroke(); } },
    score(st) {
      const f = StrokeFit.pressure(st.rec); if (!f || StrokeFit.len(st.rec) < 60) return null;
      return { pct: pctOf(0.6 * clamp(f.corr, 0, 1) + 0.4 * clamp(f.range / 0.5, 0, 1)), msg: f.range < 0.25 ? 'Casi no cambia la presión: empieza rozando el cristal.' : f.corr < 0.6 ? 'La presión sube a saltos: auméntala poco a poco.' : 'Subida suave y continua.' };
    } },
  { id: 'hatch', name: 'Rayado paralelo', desc: 'Llena cada caja con líneas rectas, todas con la misma inclinación.', scored: true,
    guide(g, w, h) { for (let i = 0; i < 3; i++) g.strokeRect(w * (0.08 + 0.3 * i), h * 0.2, w * 0.24, h * 0.6); },
    score(st, X) {
      const f = StrokeFit.straight(st.rec); if (!f) return null;
      let par = 1, msg = 'Primera línea: las siguientes, igual de inclinadas.';
      if (X.ang != null) { let d = Math.abs(f.ang - X.ang) % Math.PI; if (d > Math.PI / 2) d = Math.PI - d; par = 1 - d / (12 * Math.PI / 180); msg = clamp(par, 0, 1) < 0.6 ? 'Cambió la inclinación respecto a la línea anterior.' : 'Paralela a la anterior.'; }
      X.ang = f.ang; const s = clamp(1 - f.dev / 0.03, 0, 1);
      return { pct: pctOf(0.5 * s + 0.5 * clamp(par, 0, 1)), msg: s < 0.6 ? 'La línea se curva.' : msg };
    } },
  { id: 'curves', name: 'Curvas fluidas', desc: 'Repasa cada curva de un solo trazo, sin frenar ni temblar.', scored: true,
    guide(g, w, h) { for (let i = 0; i < 5; i++) { const y = h * (0.16 + 0.17 * i), a = h * 0.06 * (i % 2 ? -1 : 1); g.beginPath(); g.moveTo(w * 0.1, y); g.bezierCurveTo(w * 0.35, y - a * 2.2, w * 0.65, y + a * 2.2, w * 0.9, y); g.stroke(); } },
    score(st) {
      const j = StrokeFit.jitter(st.rec); if (j == null || StrokeFit.len(st.rec) < 80) return null;
      const s = 1 - j / 0.22;
      return { pct: pctOf(s), msg: clamp(s, 0, 1) < 0.6 ? 'Tiembla: hazla más rápido y sin apretar.' : 'Curva limpia.' };
    } },
  { id: 'values', name: 'Escala de valores', desc: 'Rellena las cinco casillas de la más clara (izquierda) a la más oscura (derecha), con saltos iguales. Luego pulsa Comprobar.', check: true,
    guide(g, w, h, X) { X.boxes = []; const bw = w * 0.15, bh = h * 0.3; for (let i = 0; i < 5; i++) { const x = w * 0.08 + i * (bw + w * 0.0225), y = h * 0.35; X.boxes.push([x, y, bw, bh]); g.strokeRect(x, y, bw, bh); } },
    verify(X, P) {
      const lum = X.boxes.map(b => { const c = P.pickAvg(b[0] + b[2] / 2, b[1] + b[3] / 2, Math.max(4, Math.round(Math.min(b[2], b[3]) * 0.3)), false); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; });
      const st = []; for (let i = 1; i < lum.length; i++) st.push(lum[i - 1] - lum[i]);
      const range = lum[0] - lum[4], mono = st.every(s => s > 0.01); if (range < 0.2) return { pct: 0, msg: 'Casi no hay diferencia entre la primera y la última casilla.', lum };
      if (!mono) return { pct: pctOf(0.3 * st.filter(s => s > 0.01).length / 4), msg: 'Alguna casilla no es más oscura que la anterior.', lum };
      const mean = range / 4, dev = Math.max(...st.map(s => Math.abs(s - mean))) / mean;
      return { pct: pctOf(0.4 + 0.6 * (1 - dev)), msg: dev > 0.5 ? 'Los saltos son desiguales: compara cada casilla con sus vecinas.' : 'Escala ordenada y con saltos parecidos.', lum };
    } },
  { id: 'sphere', name: 'Esfera con luz', desc: 'Sombrea la esfera con la luz arriba a la izquierda: zona de luz, medio tono, sombra propia, luz reflejada y sombra en el suelo.',
    guide(g, w, h) { const m = Math.min(w, h), cx = w * 0.5, cy = h * 0.48, r = m * 0.26; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.beginPath(); g.ellipse(cx + r * 0.55, cy + r * 1.02, r * 1.05, r * 0.2, 0, 0, 7); g.stroke(); g.setLineDash([10, 10]); g.beginPath(); g.ellipse(cx + r * 0.12, cy + r * 0.1, r * 0.98, r * 0.5, -0.75, 0.15, Math.PI - 0.15); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(cx - r * 1.7, cy - r * 1.5); g.lineTo(cx - r * 1.05, cy - r * 0.95); g.stroke(); g.beginPath(); g.arc(cx - r * 1.8, cy - r * 1.6, m * 0.02, 0, 7); g.stroke(); } },
  { id: 'cubes', name: 'Cubos en perspectiva', desc: 'Repasa los cubos y dibuja otros nuevos llevando sus aristas a los dos puntos de fuga.',
    guide(g, w, h) {
      const hy = h * 0.4, v1 = [w * 0.04, hy], v2 = [w * 0.96, hy]; g.beginPath(); g.moveTo(0, hy); g.lineTo(w, hy); g.stroke();
      for (const v of [v1, v2]) { g.beginPath(); g.arc(v[0], v[1], Math.max(5, w * 0.006), 0, 7); g.fill(); }
      const cube = (x, y0, y1, k) => {
        const to = (p, v, t) => [p[0] + (v[0] - p[0]) * t, p[1] + (v[1] - p[1]) * t], A = [x, y0], B = [x, y1], Al = to(A, v1, k), Bl = to(B, v1, k), Ar = to(A, v2, k), Br = to(B, v2, k);
        g.beginPath(); for (const s of [[A, B], [A, Al], [B, Bl], [Al, Bl], [A, Ar], [B, Br], [Ar, Br]]) { g.moveTo(s[0][0], s[0][1]); g.lineTo(s[1][0], s[1][1]); } g.stroke();
      };
      cube(w * 0.5, h * 0.55, h * 0.82, 0.3); cube(w * 0.3, h * 0.12, h * 0.26, 0.25);
    } },
  { id: 'figure', name: 'Figura con líneas de acción', desc: 'Sobre cada línea de acción dibuja una figura sencilla: cabeza, tronco, cadera y extremidades con pocas líneas largas.',
    guide(g, w, h) { const S = [[0.2, 0.3, -0.5], [0.5, 0.25, 0.4], [0.8, 0.3, -0.2]]; S.forEach(s => { const x = w * s[0], y = h * 0.15, a = w * 0.08 * s[2]; g.beginPath(); g.moveTo(x - a, y); g.bezierCurveTo(x + a * 2, y + h * 0.25, x - a * 2, y + h * 0.5, x + a, y + h * 0.7); g.stroke(); g.beginPath(); g.ellipse(x - a, y - h * 0.02, w * 0.022, h * 0.04, 0, 0, 7); g.stroke(); }); } }
];
const Exercise = {
  x: null,
  start(id) {
    const E = EXERCISES.find(e => e.id === id), P = App.painter; if (!E) return false;
    P._settleAll();
    if (P.layers.length + 2 > P.maxLayers) { UI.toast('No caben más capas: borra alguna para empezar el ejercicio.', 3600); return false; }
    this.stop(true);
    // las hojas de ejercicios anteriores se ocultan para que no se mezclen con la nueva
    let hid = 0; for (const L of P.layers) if (L.visible && (L.name === 'Práctica' || /^Ejercicio: /.test(L.name))) { L.visible = false; hid++; }
    if (hid) { P.dirty = P.full(); UI.toast('Las hojas de ejercicios anteriores quedan ocultas en Capas.', 3200); }
    const X = { id, E, n: 0, sum: 0, last: null }, g = docCanvas();
    g.strokeStyle = '#3d6fb8'; g.fillStyle = '#3d6fb8'; g.lineWidth = Math.max(2, Math.round(Math.min(P.w, P.h) * 0.0028)); g.lineJoin = g.lineCap = 'round';
    E.guide(g, P.w, P.h, X);
    if (!canvasToLayer('Ejercicio: ' + E.name, 0.7)) return false;
    X.guideL = P.layers[P.active]; X.guideL.noexp = true;
    P.label = 'Capa de práctica'; P.addLayer(); X.drawL = P.layers[P.active]; X.drawL.name = 'Práctica';
    this.x = X; App.setTool('paint'); UI.exCard(); requestFrame(); return true;
  },
  stop(silent) { const had = !!this.x; this.x = null; if (had) { UI.exCard(); if (!silent) UI.toast('Ejercicio terminado. Las capas de guía y de práctica siguen en Capas.', 3400); } },
  // se llama al terminar cada trazo
  onStroke(st) {
    const X = this.x, P = App.painter; if (!X || !X.E.score || !st || !st.rec || st.rec.length < 3) return;
    const A = P.layers[P.active]; if (!A || A === X.guideL || (A !== X.drawL && A.name !== 'Práctica')) return;      // solo cuenta lo que se dibuja en la capa de práctica
    const r = X.E.score(st, X, P); if (!r) return;
    X.n++; X.sum += r.pct; X.last = r; UI.exCard();
  },
  check() { const X = this.x; if (!X || !X.E.verify) return null; const r = X.E.verify(X, App.painter); X.n++; X.sum += r.pct; X.last = r; UI.exCard(); return r; },
  // borra lo practicado para repetir la hoja
  again() {
    const X = this.x, P = App.painter; if (!X) return;
    let i = P.layers.indexOf(X.drawL); if (i < 0) i = P.layers.findIndex(l => l.name === 'Práctica' && l !== X.guideL);
    if (i >= 0) { P.clearLayer(i); P.setActive(i); X.drawL = P.layers[i]; }      // al vaciarla, la capa es un objeto nuevo
    X.n = 0; X.sum = 0; X.last = null; X.ang = null; UI.exCard(); requestFrame();
  }
};
App.onStrokeEnd = st => Exercise.onStroke(st);
App.onDoc = () => { Exercise.stop(true); Ref.docChanged(); };
