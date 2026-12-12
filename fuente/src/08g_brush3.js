// ---------- 0.3: sellos, reserva, clonar y licuar ----------
// puntas de estampado: se dibujan una vez al arrancar y ocupan los huecos que siguen a las puntas propias
function initStamps() {
  const S = 256, shapes = [
    g => { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 46 : 112, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(128 + r * Math.cos(a), 128 + r * Math.sin(a)); } g.closePath(); g.fill(); },                                   // estrella
    g => { g.beginPath(); g.moveTo(128, 222); g.bezierCurveTo(20, 150, 14, 60, 76, 44); g.bezierCurveTo(106, 38, 124, 58, 128, 78); g.bezierCurveTo(132, 58, 150, 38, 180, 44); g.bezierCurveTo(242, 60, 236, 150, 128, 222); g.fill(); },   // corazón
    g => { g.beginPath(); g.moveTo(22, 128); g.bezierCurveTo(70, 44, 180, 50, 236, 128); g.bezierCurveTo(180, 206, 70, 212, 22, 128); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 5; g.beginPath(); g.moveTo(34, 128); g.lineTo(226, 128); g.stroke(); g.globalCompositeOperation = 'source-over'; },   // hoja
    g => { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.beginPath(); g.ellipse(128 + 62 * Math.cos(a), 128 + 62 * Math.sin(a), 50, 30, a, 0, TAU); g.fill(); } g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(128, 128, 20, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; },   // flor
    g => { g.lineWidth = 13; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a); g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 108 * c, 128 + 108 * s); g.stroke(); for (const k of [0.5, 0.78]) for (const d of [-1, 1]) { const b = a + d * 0.9; g.beginPath(); g.moveTo(128 + 108 * k * c, 128 + 108 * k * s); g.lineTo(128 + 108 * k * c + 26 * Math.cos(b), 128 + 108 * k * s + 26 * Math.sin(b)); g.stroke(); } } },   // copo
    g => { g.lineWidth = 34; g.lineCap = 'round'; g.beginPath(); g.moveTo(56, 128); g.lineTo(200, 128); g.stroke(); },                                                                                                                            // puntada
    g => { g.lineWidth = 30; g.beginPath(); g.ellipse(128, 128, 96, 58, 0, 0, TAU); g.stroke(); },                                                                                                                                                // eslabón
    g => { g.lineWidth = 12; g.beginPath(); g.arc(128, 128, 104, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(92, 84, 22, 12, -0.7, 0, TAU); g.fill(); }                                                                                         // burbuja
  ];
  const G = App.G; if (!G) return;
  shapes.forEach((draw, k) => {
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#fff'; draw(g);
    const px = g.getImageData(0, 0, S, S).data, out = new Uint8Array(S * S * 2);
    for (let i = 0; i < S * S; i++) { out[i * 2] = px[i * 4 + 3]; out[i * 2 + 1] = ((i & 255) * 7 + (i >> 8) * 13) & 255; }
    setCustomTip(G.gl, G.tips, CUSTOM_TIPS + k, out);
  });
}

// ----- edición directa de la capa (clonar y licuar): foto al empezar, un paso de deshacer al terminar -----
const EditTool = {
  L: null, P: null, snap: null, box: null,
  begin() {
    const P = App.painter; P.finishPending(); if (P.st) P.endStroke();
    const L = P._target(); if (!L || L.isMask || P.xf) return null;
    this.L = L; this.P = P; this.snap = P._patch(L.tex, P.full(), P.G.COL); this.box = rNew(); return L;
  },
  rect(x, y, r) { const P = this.P; return [Math.max(0, Math.floor(x - r - 2)), Math.max(0, Math.floor(y - r - 2)), Math.min(P.w, Math.ceil(x + r + 2)), Math.min(P.h, Math.ceil(y + r + 2))]; },
  touch(r) { rUnion(this.box, r); rUnion(this.P.dirty, r); },
  end(label) {
    const P = this.P, L = this.L; if (!L) return;
    const box = rInt(this.box, P.w, P.h, 2);
    if (!rEmpty(box) && L.tex) { P.label = label; P._push({ type: 'px', L, r: box, patch: P._patch(this.snap, box, P.G.COL), hpatch: null }); P._mark(L, box); rUnion(P.dirty, box); P._changed(); }
    freeTarget(P.gl, this.snap); this.snap = this.L = this.P = null;
  }
};
Object.assign(App.opt, { liqSize: 160, liqStr: 0.8, liqMode: 0, cloneSize: 80, cloneHard: 0.3, cloneFlow: 1 }, LS.get('opt3', {}));
App.saveOpt3 = () => { const o = App.opt; LS.set('opt3', { liqSize: o.liqSize, liqStr: o.liqStr, liqMode: o.liqMode, cloneSize: o.cloneSize, cloneHard: o.cloneHard, cloneFlow: o.cloneFlow }); };
TOOL_LABEL.liq = 'Licuar'; TOOL_LABEL.clone = 'Clonar';

Tools.liq = {
  on: false, last: null,
  down(d) { this.on = !!EditTool.begin(); this.last = d; if (!this.on) UI.toast('La capa activa está oculta o es una máscara.'); else if (App.opt.liqMode) this._dab(d.x, d.y, 0, 0); },
  move(d) {
    if (!this.on) return;
    const o = App.opt, dx = d.x - this.last.x, dy = d.y - this.last.y, dist = Math.hypot(dx, dy), r = o.liqSize / 2;
    if (o.liqMode === 0) { if (dist < 0.5) return; const n = Math.max(1, Math.ceil(dist / (r * 0.2))); for (let i = 1; i <= n; i++) this._dab(this.last.x + dx * i / n, this.last.y + dy * i / n, dx / n, dy / n); }
    else this._dab(d.x, d.y, 0, 0);
    this.last = d;
  },
  _dab(x, y, vx, vy) {
    const P = App.painter, G = P.G, o = App.opt, r = o.liqSize / 2, L = EditTool.L, rc = EditTool.rect(x, y, r * 1.5);
    if (rc[2] <= rc[0] || rc[3] <= rc[1]) return;
    G.blit(L.tex, P.scratch, rc);
    G.bind(L.tex.fbo, P.w, P.h, rc, null);
    G.P.liq.use().tex('uSrc', 0, P.scratch.t).f2('uDoc', P.w, P.h).f2('uCenter', x, y).f2('uVec', vx, vy).f('uRadius', r).f('uStr', o.liqMode === 0 ? o.liqStr : o.liqStr * 0.22).i('uMode', o.liqMode); G.quad();
    EditTool.touch(rc);
  },
  up() { if (this.on) EditTool.end('Licuar'); this.on = false; },
  cancel() { this.up(); }
};

App.clone = { src: null, off: null, pick: true };
Tools.clone = {
  on: false, last: null,
  down(d) {
    const C = App.clone;
    if (C.pick || !C.src) { C.src = [d.x, d.y]; C.off = null; C.pick = false; this.on = false; UI.toast('Origen fijado. Ahora pinta donde quieras copiarlo.', 2800); UI.syncCtx(); return; }
    if (!C.off) C.off = [C.src[0] - d.x, C.src[1] - d.y];
    this.on = !!EditTool.begin(); if (!this.on) { UI.toast('La capa activa está oculta o es una máscara.'); return; }
    this.last = null; this.move(d);
  },
  move(d) {
    if (!this.on) return;
    const o = App.opt, r = o.cloneSize / 2, a = this.last || d, dx = d.x - a.x, dy = d.y - a.y, dist = Math.hypot(dx, dy), n = this.last ? Math.floor(dist / Math.max(1, r * 0.2)) : 1;
    if (this.last && n < 1) return;
    for (let i = 1; i <= n; i++) this._dab(this.last ? a.x + dx * i / n : d.x, this.last ? a.y + dy * i / n : d.y, r);
    this.last = d;
  },
  _dab(x, y, r) {
    const P = App.painter, G = P.G, o = App.opt, C = App.clone, L = EditTool.L, rc = EditTool.rect(x, y, r);
    if (rc[2] <= rc[0] || rc[3] <= rc[1]) return;
    G.blit(L.tex, P.scratch, rc);
    G.bind(L.tex.fbo, P.w, P.h, rc, null);
    G.P.clone.use().tex('uSrc', 0, EditTool.snap.t).tex('uDst', 1, P.scratch.t).f2('uDoc', P.w, P.h).f2('uCenter', x, y).f2('uOff', C.off[0], C.off[1]).f('uRadius', r).f('uHard', o.cloneHard).f('uFlow', o.cloneFlow); G.quad();
    EditTool.touch(rc);
  },
  up() { if (this.on) EditTool.end('Clonar'); this.on = false; },
  cancel() { this.up(); }
};
// marcas en pantalla: origen del clonado, tamaño de la herramienta y trazo de reserva mientras se dibuja
Ov.items.push({
  on: () => (App.tool === 'clone' && !!App.clone.src) || (App.reserve && In.draw && In.draw.rec && In.draw.rec.length > 1),
  draw(g) {
    if (App.tool === 'clone' && App.clone.src) {
      const s = d2s(App.clone.src[0], App.clone.src[1]);
      Ov.line(g, [{ x: s.x - 12, y: s.y }, { x: s.x + 12, y: s.y }], '#7ad1ff', 1.5); Ov.line(g, [{ x: s.x, y: s.y - 12 }, { x: s.x, y: s.y + 12 }], '#7ad1ff', 1.5);
    }
    if (App.reserve && In.draw && In.draw.rec && In.draw.rec.length > 1) {
      g.strokeStyle = 'rgba(255,190,60,.5)'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = Math.max(2, In.draw.b.size * App.view.s);
      g.beginPath(); In.draw.rec.forEach((p, i) => { const s = d2s(p.x, p.y); if (i) g.lineTo(s.x, s.y); else g.moveTo(s.x, s.y); }); g.stroke();
    }
  }
});
// la reserva se apaga al cambiar de herramienta
{
  const st = App.setTool; App.reserve = false;
  App.setTool = t => { if (App.reserve && t !== 'paint') { App.reserve = false; } return st(t); };
  App.setReserve = on => { App.reserve = !!on; if (on) st('paint'); const P = App.painter; if (P && !on) P.resvOn = false; UI.syncTools(); requestFrame(); };
}
