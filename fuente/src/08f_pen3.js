// ---------- 0.3: capa de guías 2D, regla, gestos, calibración y retoque del último trazo ----------
// capa 2D sobre el lienzo: cada elemento dice si está activo y se dibuja en coordenadas de pantalla
const Ov = {
  cv: null, items: [], used: false,
  draw() {
    const cv = this.cv || (this.cv = $('#gov')); if (!cv || !App.painter) return;
    const on = this.items.filter(it => it.on());
    if (!on.length) { if (this.used) { this.used = false; cv.style.display = 'none'; } return; }
    const d = Math.min(window.devicePixelRatio || 1, 2), w = App.cv.clientWidth, h = App.cv.clientHeight;
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    cv.style.display = 'block'; this.used = true;
    const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    for (const it of on) { g.save(); it.draw(g, w, h); g.restore(); }
  },
  // línea con borde oscuro para que se vea sobre cualquier color
  line(g, pts, col, wd, dash) {
    g.setLineDash(dash || []); g.lineJoin = 'round';
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y));
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = (wd || 1.5) + 2; g.stroke();
    g.strokeStyle = col || '#fff'; g.lineWidth = wd || 1.5; g.stroke();
  },
  knob(g, p, label) {
    g.setLineDash([]); g.beginPath(); g.arc(p.x, p.y, 13, 0, TAU); g.fillStyle = 'rgba(227,166,59,.92)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.6)'; g.stroke();
    if (label) { g.fillStyle = '#1b1a18'; g.font = '600 12px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, p.x, p.y + 0.5); }
  }
};

// ----- regla: recta, paralelas, círculo y líneas a un punto de fuga -----
const Ruler = {
  mode: '', a: null, b: null,
  set(m) { const P = App.painter; this.mode = m || ''; if (m && (!this.a || this.w !== P.w || this.h !== P.h)) { this.a = [P.w * 0.3, P.h * 0.5]; this.b = [P.w * 0.7, P.h * 0.5]; this.w = P.w; this.h = P.h; } requestFrame(); },
  snap(d, D) {
    const a = this.a, b = this.b, m = this.mode;
    if (m === 'line' || m === 'par') {
      let ux = b[0] - a[0], uy = b[1] - a[1]; const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l;
      const o = m === 'line' ? a : D.r0, t = (d.x - o[0]) * ux + (d.y - o[1]) * uy; return { x: o[0] + ux * t, y: o[1] + uy * t };
    }
    if (m === 'circ') { const r = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = d.x - a[0], dy = d.y - a[1], l = Math.hypot(dx, dy) || 1; return { x: a[0] + dx / l * r, y: a[1] + dy / l * r }; }
    if (m === 'vp') { const o = D.r0; let ux = o[0] - a[0], uy = o[1] - a[1]; const l = Math.hypot(ux, uy); if (l < 1) return d; ux /= l; uy /= l; const t = (d.x - a[0]) * ux + (d.y - a[1]) * uy; return { x: a[0] + ux * t, y: a[1] + uy * t }; }
    return d;
  },
  hit(cx, cy) {
    if (!this.mode || !this.a) return null;
    const r = App.cv.getBoundingClientRect(), A = d2s(this.a[0], this.a[1]), B = d2s(this.b[0], this.b[1]), x = cx - r.left, y = cy - r.top;
    if (Math.hypot(x - A.x, y - A.y) < 26) return 'a';
    if (this.mode !== 'vp' && Math.hypot(x - B.x, y - B.y) < 26) return 'b';
    return null;
  },
  drag(h) { const R = this; return { move(d) { R[h] = [d.x, d.y]; }, up() { }, cancel() { } }; }
};
Ov.items.push({
  on: () => !!Ruler.mode && !!Ruler.a,
  draw(g, w, h) {
    const A = d2s(Ruler.a[0], Ruler.a[1]), B = d2s(Ruler.b[0], Ruler.b[1]), m = Ruler.mode, col = '#ffd27a';
    if (m === 'line' || m === 'par') {
      const dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy) || 1, k = (w + h) * 2 / l;
      Ov.line(g, [{ x: A.x - dx * k, y: A.y - dy * k }, { x: A.x + dx * k, y: A.y + dy * k }], col, 1.5, m === 'par' ? [10, 7] : null);
    } else if (m === 'circ') {
      const r = Math.hypot(B.x - A.x, B.y - A.y); g.beginPath(); g.arc(A.x, A.y, r, 0, TAU); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3.5; g.stroke(); g.strokeStyle = col; g.lineWidth = 1.5; g.stroke();
    } else if (m === 'vp') { for (let i = 0; i < 12; i++) { const a = i * TAU / 12; Ov.line(g, [A, { x: A.x + Math.cos(a) * (w + h), y: A.y + Math.sin(a) * (w + h) }], col, 1, [6, 8]); } }
    Ov.knob(g, A, m === 'vp' ? 'F' : m === 'circ' ? 'C' : '1'); if (m !== 'vp') Ov.knob(g, B, m === 'circ' ? 'R' : '2');
  }
});

// ----- gestos configurables -----
const GESTURES = [['undo', 'Deshacer'], ['redo', 'Rehacer'], ['chrome', 'Ocultar la interfaz'], ['fit', 'Ajustar a la pantalla'], ['flip', 'Ver en espejo'], ['gray', 'Ver en grises'], ['erase', 'Alternar la goma'], ['none', 'Nada']];
App.doGesture = a => {
  const P = App.painter; if (!P || !a || a === 'none') return false;
  if (a === 'undo') { UI.toast(P.doUndo() ? 'Deshacer' : 'Nada que deshacer'); }
  else if (a === 'redo') { UI.toast(P.doRedo() ? 'Rehacer' : 'Nada que rehacer'); }
  else if (a === 'chrome') UI.toggleChrome();
  else if (a === 'fit') fitView();
  else if (a === 'flip') { App.view.flipX = !App.view.flipX; UI.toast(App.view.flipX ? 'Vista en espejo' : 'Vista normal'); }
  else if (a === 'gray') { App.viewMode = App.viewMode === 1 ? 0 : 1; UI.toast(App.viewMode ? 'Vista en grises' : 'Vista en color'); }
  else if (a === 'erase') { App.setTool(App.tool === 'erase' ? 'paint' : 'erase'); UI.toast(App.tool === 'erase' ? 'Goma' : 'Pincel'); }
  requestFrame(); return true;
};

// ----- calibración del lápiz -----
const Calib = {
  // a partir de las presiones de trazos suaves y fuertes, y del ancho de la mano apoyada, calcula los ajustes
  compute(light, hard, palmW) {
    const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
    const pct = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : 0; };
    const out = { pMax: 1, pGamma: 0.7, pFloor: 0.03, palmW: 100 };
    const pH = pct(hard, 0.9), pL = med(light);
    if (pH > 0.2) out.pMax = clamp(Math.round(pH * 100) / 100, 0.35, 1);
    if (pL > 0.005 && pL < out.pMax * 0.9) out.pGamma = clamp(Math.round(Math.log(0.3) / Math.log(pL / out.pMax) * 100) / 100, 0.35, 1.4);   // el trazo suave habitual deja un 30 % de marca
    if (palmW > 30) out.palmW = clamp(Math.round(palmW * 0.75), 40, 160);
    return out;
  },
  apply(o) { Object.assign(App.set, o); App.saveSet(); }
};

// ----- retocar el último trazo -----
const Retouch = {
  s: null,
  can() {
    const P = App.painter, L = App.lastStroke; if (!P || !L) return false;
    P.finishPending(); return !P.st && !P.xf && P.undo.length === L.u0 + 1;
  },
  begin() {
    if (!this.can()) { UI.toast('Solo se puede retocar el último trazo, justo después de hacerlo.', 3200); return false; }
    this.s = { smooth: 0, size: 1, color: null, line: false }; return true;
  },
  // puntos del trazo con el suavizado pedido
  pts() {
    const L = App.lastStroke, s = this.s, src = L.rec; let pts = src.map(p => Object.assign({}, p));
    if (s.line && pts.length > 1) { const a = pts[0], b = pts[pts.length - 1]; pts.forEach((p, i) => { const t = i / (pts.length - 1); p.x = a.x + (b.x - a.x) * t; p.y = a.y + (b.y - a.y) * t; }); return pts; }
    const pass = Math.round(s.smooth * 40);
    for (let k = 0; k < pass; k++) { const q = pts.map(p => [p.x, p.y]); for (let i = 1; i < pts.length - 1; i++) { pts[i].x = (q[i - 1][0] + 2 * q[i][0] + q[i + 1][0]) / 4; pts[i].y = (q[i - 1][1] + 2 * q[i][1] + q[i + 1][1]) / 4; } }
    return pts;
  },
  apply() {
    const P = App.painter, L = App.lastStroke, s = this.s; if (!s || !this.can()) return false;
    P.doUndo();
    const b = Object.assign({}, L.b, { size: clamp(L.b.size * s.size, 1, 600) }), pts = this.pts();
    P.label = L.b.name;
    const st = new Stroke(P, b, s.color || L.color, L.sim, { scr: L.scr, color2: L.color2 });
    if (!st.ok) { P.doRedo(); return false; }
    st.begin(pts[0]); for (let i = 1; i < pts.length; i++) st.move(pts[i]); st.end(pts[pts.length - 1]);
    P.finishPending(); if (P.st) P.endStroke();
    requestFrame(); return P.undo.length === L.u0 + 1;
  },
  end() { this.s = null; }
};
