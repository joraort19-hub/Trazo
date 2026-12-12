// ---------- App: estado, vista, entrada del lápiz y ciclo de dibujo ----------
try { window.__inFrame = window.self !== window.top; } catch (_) { window.__inFrame = true; }

const App = {
  G: null, painter: null, pp: null, cv: null, raf: 0, dpr: 1,
  view: { tx: 0, ty: 0, s: 1, r: 0, flipX: false },
  color: LS.get('color', [0.114, 0.306, 0.62]),
  color2: LS.get('color2', [0.91, 0.76, 0.1]),
  recents: LS.get('recents', []),
  tool: 'paint', prevTool: 'paint',
  toolBrush: Object.assign({ paint: 'oleo-redondo', smudge: 'dedo', erase: 'goma-dura' }, LS.get('toolBrush', {})),
  ov: LS.get('ov', {}),
  set: Object.assign({ finger: true, relief: true, pGamma: 0.7, pFloor: 0.03, predict: true, quick: true, lefty: false, big: false, dry: false, holdPick: true, palm: true, adapt: true, pMax: 1, palmW: 100, fam: {}, twist: true, fingerDo: '', gest: { tap2: 'undo', tap3: 'redo', tap4: 'chrome', dbl: 'none' } }, LS.get('set', {})),
  sym: { mode: '', n: 6 },
  fav: LS.get('fav', []), recentB: LS.get('recentB', []),
  q: { scale: 1, ema: 16, slow: 0, last: 0, told: false },
  diag: { ev: 0, n: 0, fn: 0, p: 0, tilt: 0, native: false, coal: false, hz: 0, fps: 0, per: 0, tw: 0 },
  doc: null, penPressure: false, penSeen: false, saveT: 0, saving: false, pv: {}, pvQ: [], brushCat: null
};
App.saveSet = () => LS.set('set', App.set);

App.brushId = () => {
  const id = App.toolBrush[App.tool === 'paint' || App.tool === 'smudge' || App.tool === 'erase' ? App.tool : App.prevTool];
  return BRUSH_BY_ID[id] ? id : BRUSHES[0].id;
};
App.curBrush = () => { const id = App.brushId(); return Object.assign({}, BRUSH_BY_ID[id], App.ov[id]); };
App.setOv = (k, v) => { const id = App.brushId(); (App.ov[id] = App.ov[id] || {})[k] = v; LS.set('ov', App.ov); };
App.setTool = t => {
  const P = App.painter;
  if (P && P.xf && t !== 'move' && t !== 'filter') P.cancelXf();
  if (t === 'paint' || t === 'smudge' || t === 'erase') App.prevTool = t;
  App.tool = t; UI.syncTools(); requestFrame();
};
App.setBrush = id => {
  const b = BRUSH_BY_ID[id]; if (!b) return;
  const slot = b.cat === 'mez' ? 'smudge' : b.cat === 'bor' ? 'erase' : 'paint';
  App.toolBrush[slot] = id; LS.set('toolBrush', App.toolBrush);
  App.recentB = [id].concat(App.recentB.filter(x => x !== id)).slice(0, 12); LS.set('recentB', App.recentB);
  App.setTool(slot);
};
App.setColor = (c, remember) => {
  c = App.fitColor ? App.fitColor(c) : c;
  App.color = [clamp(c[0], 0, 1), clamp(c[1], 0, 1), clamp(c[2], 0, 1)]; LS.set('color', App.color);
  if (remember) App.remember();
  UI.syncColor();
};
App.remember = () => {
  const hx = rgb2hex(App.color);
  App.recents = [hx].concat(App.recents.filter(x => x !== hx)).slice(0, 14); LS.set('recents', App.recents);
};
App.applySym = () => {
  const P = App.painter; if (!P) return;
  P.sym = App.sym.mode ? { mode: App.sym.mode, n: App.sym.n, cx: P.w / 2, cy: P.h / 2 } : null;
  P.dry = !!App.set.dry; P.dryMin = App.set.dryMin || 0; requestFrame();
};

// ----- vista -----
function fitView() {
  const P = App.painter, cv = App.cv; if (!P) return;
  const vw = cv.clientWidth, vh = cv.clientHeight, top = 64, side = 64, m = 18;
  const s = Math.max(0.02, Math.min((vw - side - 2 * m) / P.w, (vh - top - 2 * m) / P.h));
  const left = App.set.lefty ? 0 : side;
  Object.assign(App.view, { s, r: 0, tx: left + (vw - side - P.w * s) / 2, ty: top + (vh - top - P.h * s) / 2 });
  requestFrame();
}
function s2dRaw(cx, cy) {
  const v = App.view, rc = App.cv.getBoundingClientRect();
  const dx = cx - rc.left - v.tx, dy = cy - rc.top - v.ty, c = Math.cos(v.r), s = Math.sin(v.r);
  return { x: (c * dx + s * dy) / v.s, y: (-s * dx + c * dy) / v.s };
}
function s2d(cx, cy) { const p = s2dRaw(cx, cy); if (App.view.flipX && App.painter) p.x = App.painter.w - p.x; return p; }
function d2s(x, y) {
  const v = App.view, rc = App.cv.getBoundingClientRect(), c = Math.cos(v.r), s = Math.sin(v.r);
  if (v.flipX && App.painter) x = App.painter.w - x;
  return { x: rc.left + v.tx + v.s * (c * x - s * y), y: rc.top + v.ty + v.s * (s * x + c * y) };
}
function zoomAt(cx, cy, k) {
  const v = App.view, p = s2dRaw(cx, cy), s = clamp(v.s * k, 0.03, 40), rc = App.cv.getBoundingClientRect();
  const c = Math.cos(v.r), sn = Math.sin(v.r);
  v.s = s; v.tx = cx - rc.left - s * (c * p.x - sn * p.y); v.ty = cy - rc.top - s * (sn * p.x + c * p.y);
  requestFrame(); UI.syncCursor();
}
function resize() {
  const cv = App.cv, d = App.dpr = Math.min(window.devicePixelRatio || 1, 2) * App.q.scale;
  const w = Math.max(1, Math.round(cv.clientWidth * d)), h = Math.max(1, Math.round(cv.clientHeight * d));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  requestFrame();
}
function requestFrame() { if (!App.raf) App.raf = requestAnimationFrame(frame); }
// calidad adaptable: si mientras se pinta los cuadros tardan demasiado, al soltar el lápiz baja la nitidez de la vista (no la del dibujo)
function adaptQuality() {
  const q = App.q;
  if (App.set.adapt === false || q.scale <= 0.5 || q.slow < 24) return;
  q.scale = q.scale > 0.8 ? 0.75 : 0.5; q.slow = 0; q.ema = 16; resize();
  if (!q.told) { q.told = true; UI.toast('Bajé un poco la nitidez de la vista para que el lápiz no se retrase. El dibujo no cambia.', 4200); }
}
function frame() {
  App.raf = 0;
  const P = App.painter; if (!P) return;
  {
    const q = App.q, now = performance.now(), on = !!(In.draw && In.draw.st);
    if (on && q.last && now - q.last < 250) { q.ema += (now - q.last - q.ema) * 0.12; if (q.ema > 30) q.slow++; else if (q.slow > 0 && q.ema < 22) q.slow--; }
    q.last = on ? now : 0;
  }
  P.viewMode = App.viewMode || 0;
  P.flush();
  let more = false;
  if (P.settle) { P.settleStep(2); more = !!P.settle; }
  const v = App.view, d = App.dpr;
  P.present({ tx: v.tx * d, ty: v.ty * d, s: v.s * d, r: v.r, flipX: v.flipX });
  App.diag.fn++;
  drawPred(); Ov.draw();
  // tras el último cambio se pinta un cuadro más, idéntico: así lo último siempre queda en pantalla aunque el navegador presente con un cuadro de retraso
  if (more) { App.echo = false; requestFrame(); }
  else if (!App.echo) { App.echo = true; requestFrame(); }
  else App.echo = false;
}

// ----- documentos -----
function scheduleSave(ms) { clearTimeout(App.saveT); App.saveT = setTimeout(saveNow, ms || 1500); }
async function saveNow() {
  const P = App.painter; if (!P || !App.doc || !App.doc.touched) return;
  if (App.saving || P.st || P.xf || In.draw) { scheduleSave(1500); return; }
  App.saving = true;
  try { await saveDocument(App); } finally { App.saving = false; }
}
function attachPainter(P, doc) {
  if (App.painter && App.painter !== P) App.painter.destroy();
  App.painter = P; App.doc = doc; P.showRelief = App.set.relief;
  P.onChange = () => { App.doc.touched = true; scheduleSave(); UI.onChange(); if (window.Lapse) Lapse.onStroke(); };
  App.applySym();
  if (App.tool !== 'paint' && App.tool !== 'smudge' && App.tool !== 'erase') App.setTool(App.prevTool);
  fitView(); UI.onChange(); UI.refreshPanel(); UI.syncCtx();
  if (App.onDoc) App.onDoc();
}
function newId() { return 'd' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
async function newDoc(o) {
  await flushSave();
  const P = new Painter(App.G, o.w, o.h);
  P.setSurface(SURFACE_BY_ID[o.surface] || SURFACES[1]); P.initLayers(1);
  attachPainter(P, { id: newId(), name: o.name || 'Sin título', created: Date.now(), touched: false });
}
async function openDoc(id) {
  await flushSave();
  const { P, meta } = await loadDocument(App, id);
  attachPainter(P, { id: meta.id, name: meta.name, created: meta.created, touched: false, folder: meta.folder || '', tags: meta.tags || [], book: meta.book || '', page: meta.page || 0 });
  LS.set('lastDoc', id);
}
// sustituye el documento por una versión transformada (girar, voltear, cambiar tamaño)
function replacePainter(Q) {
  const d = App.doc; Q.layers.forEach(L => { L.dirty = true; L.saved = false; });
  attachPainter(Q, d); d.touched = true; scheduleSave(800);
}
async function flushSave() { clearTimeout(App.saveT); if (App.painter && App.doc && App.doc.touched && !App.saving) { App.saving = true; try { await saveDocument(App); } finally { App.saving = false; } } }

// ----- vistas previas de pinceles -----
const PV_W = 300, PV_H = 64;
function brushPreview(b) {
  let pp = App.pp;
  if (!pp) { pp = App.pp = new Painter(App.G, PV_W, PV_H); pp.setSurface(SURFACE_BY_ID['boceto']); pp.initLayers(1); pp.paper.relScale = 0.6; pp._paperParams(); }
  pp.resetAll();
  pp.paper.color = b.pd ? [.16, .155, .15] : [.925, .905, .86];
  const band = Object.assign({}, BR_DEF, { tip: 0, hard: .75, size: 38, sizeP: 0, flowP: 0, flow: 1, sp: .08 });
  const bb = Object.assign({}, b, { size: Math.min(b.size, 36), drip: 0 });
  if (b.eng === 'erase') sampleStroke(pp, band, [.2, .19, .2], 16, PV_H / 2, PV_W - 16, PV_H / 2, 0, 10);
  if (b.eng === 'wet' && b.load < 0.1) {
    sampleStroke(pp, band, hex2rgb('#1d4e9e'), 16, PV_H / 2, 150, PV_H / 2, 0, 8);
    sampleStroke(pp, band, hex2rgb('#e8c21a'), 150, PV_H / 2, PV_W - 16, PV_H / 2, 0, 8);
  }
  sampleStroke(pp, bb, hex2rgb(b.pv || '#2f2d2b'), 24, PV_H / 2, PV_W - 24, PV_H / 2, PV_H * 0.15, 40);
  const e = pp.exportPixels(1, true);
  return pxToCanvas(e.px, PV_W, PV_H).toDataURL('image/png');
}
function queuePreview(img, b) {
  if (App.pv[b.id]) { img.src = App.pv[b.id]; return; }
  App.pvQ.push([img, b]);
  if (!App.pvRun) { App.pvRun = true; setTimeout(pumpPreviews, 30); }
}
function pumpPreviews() {
  const P = App.painter;
  if (In.draw || (P && (P.st || P.settle))) { setTimeout(pumpPreviews, 250); return; }
  const t0 = performance.now();
  while (App.pvQ.length && performance.now() - t0 < 12) {
    const [img, b] = App.pvQ.shift();
    if (!App.pv[b.id]) { try { App.pv[b.id] = brushPreview(b); } catch (e) { console.warn(e); App.pv[b.id] = ''; } }
    if (App.pv[b.id]) img.src = App.pv[b.id];
  }
  requestFrame();
  if (App.pvQ.length) setTimeout(pumpPreviews, 16); else App.pvRun = false;
}

// ----- entrada -----
const In = { touches: new Map(), ignored: new Set(), penT: -1e9, draw: null, gest: null, tap: null, pan: null, space: false, lp: 0, hold: 0, t0: null };
// una palma apoyada es un contacto mucho más ancho que la yema de un dedo
// (solo cuenta si el lápiz se usó en los últimos 10 s, para no estorbar a quien dibuja con los dedos)
function isPalm(e) { const w = Math.max(e.width || 0, e.height || 0); App.diag.tw = w; return App.set.palm && App.penSeen && e.timeStamp - In.penT < 10000 && w >= (App.set.palmW || 100); }
const Tools = {};       // herramientas que no son pincel: { down(d,e), move(d,e), up(d,e), cancel() }

function pressureMap(p, cat) { const s = App.set; return Math.max(s.pFloor, Math.pow(clamp(p / (s.pMax || 1), 0, 1), s.pGamma * ((cat && s.fam && s.fam[cat]) || 1))); }
function mkPoint(e, D, tOv) {
  let d = s2d(e.clientX, e.clientY); const v = App.view;
  if (!D.r0) D.r0 = [d.x, d.y];
  if (Ruler.mode) d = Ruler.snap(d, D);
  let p = e.pressure, tilt = 0, az = 0;
  if (e.pointerType === 'pen') {
    if (p > 0 && p !== 0.5 && p !== 1) App.penPressure = true;
    let alt = null;
    if (e.altitudeAngle > 0) { alt = e.altitudeAngle; az = e.azimuthAngle; }            // un 0 exacto es «sin dato», no un lápiz acostado
    else if ((e.tiltX || e.tiltY) && Math.abs(e.tiltX || 0) < 90 && Math.abs(e.tiltY || 0) < 90) {
      const tx = Math.tan((e.tiltX || 0) * Math.PI / 180), ty = Math.tan((e.tiltY || 0) * Math.PI / 180);
      alt = Math.atan(1 / Math.sqrt(tx * tx + ty * ty + 1e-9)); az = Math.atan2(ty, tx);
    }
    if (alt != null) tilt = clamp(1 - alt / (Math.PI / 2), 0, 1);
    App.diag.tilt = tilt;
    tilt = clamp((tilt - 0.45) / 0.4, 0, 1);   // solo cuenta al tumbar el lápiz para sombrear
    az = (az || 0) - v.r; if (v.flipX) az = Math.PI - az;
    if (e.twist) App.penTwist = true;
  }
  const tw = e.pointerType === 'pen' && App.penTwist && App.set.twist !== false ? (v.flipX ? -1 : 1) * (e.twist || 0) * Math.PI / 180 - v.r : null;
  const real = e.pointerType === 'pen' && App.penPressure;
  const ts = tOv != null ? tOv : e.timeStamp;
  const dt = Math.max(1, ts - D.lt), dx = e.clientX - D.lx, dy = e.clientY - D.ly, sp = Math.hypot(dx, dy) / dt;
  D.vp += (clamp(1.08 - sp * 0.9, 0.3, 1) - D.vp) * 0.3;
  if (dt < 80) { D.vx += (dx / dt - D.vx) * 0.5; D.vy += (dy / dt - D.vy) * 0.5; } else { D.vx = D.vy = 0; }
  D.lx = e.clientX; D.ly = e.clientY; D.lt = ts;
  App.diag.p = real ? p : 0;
  p = real ? pressureMap(p, D.b && D.b.cat) : D.vp;
  const pt = { x: d.x, y: d.y, p, tilt, az, t: ts, tw };
  if (D.rec && D.rec.length < 6000) D.rec.push(pt);
  return pt;
}
function strokeOpt() { return { scr: 1 / App.view.s, color2: App.color2 }; }
const TOOL_LABEL = { fill: 'Relleno', grad: 'Degradado', selrect: 'Selección', lasso: 'Selección', wand: 'Selección', move: 'Transformar', filter: 'Ajustes de imagen' };
function startStroke(e) {
  const P = App.painter; if (!P) return;
  if (Ruler.mode) { const h = Ruler.hit(e.clientX, e.clientY); if (h) { In.draw = { id: e.pointerId, type: e.pointerType, tool: Ruler.drag(h), lx: e.clientX, ly: e.clientY }; requestFrame(); return; } }
  const T = Tools[App.tool];
  P.label = T ? (TOOL_LABEL[App.tool] || 'Herramienta') : (App.curBrush().name || 'Trazo');
  if (T) { In.draw = { id: e.pointerId, type: e.pointerType, tool: T, lx: e.clientX, ly: e.clientY }; T.down(s2d(e.clientX, e.clientY), e); requestFrame(); return; }
  if (App.tool === 'pick') { In.draw = { id: e.pointerId, type: e.pointerType, pick: true }; doPick(e); return; }
  let b = App.curBrush(); const real = e.pointerType === 'pen' && App.penPressure;
  const fdo = e.pointerType === 'touch' && !App.set.finger ? App.set.fingerDo : '';
  if (fdo === 'smudge' || fdo === 'erase') { const id = App.toolBrush[fdo]; b = Object.assign({}, BRUSH_BY_ID[id], App.ov[id]); P.label = b.name; }      // el dedo difumina o borra aunque el lápiz pinte
  const firstReal = e.pointerType === 'pen' && e.pressure > 0 && e.pressure !== 0.5 && e.pressure !== 1;
  P.resvOn = !!App.reserve;
  const st = new Stroke(P, b, App.color, !(real || firstReal), strokeOpt());
  if (!st.ok) { const AL = P.layers[P.active]; UI.toast(P.xf ? 'Termina primero la transformación.' : AL && AL.adj ? 'Esta es una capa de ajuste. Elige otra capa para pintar.' : 'La capa activa está oculta. Muéstrala para pintar.'); return; }
  const D = In.draw = { id: e.pointerId, type: e.pointerType, st, b, lx: e.clientX, ly: e.clientY, lt: e.timeStamp, vp: 0.75, vx: 0, vy: 0, hx: e.clientX, hy: e.clientY, pred: null, rec: [], u0: P.undo.length, sim: !(real || firstReal), col: App.color.slice() };
  st.begin(mkPoint(e, D));
  armHold(D);
  if (b.eng !== 'erase' && !(b.eng === 'wet' && b.load < 0.1)) App.remember();
}
// mantener el lápiz quieto al final del trazo lo convierte en recta, círculo o elipse
function armHold(D) {
  clearTimeout(In.hold);
  if (!App.set.quick || D.b.eng === 'wet' && D.b.load < 0.1 || D.b.scat || D.b.sp > 0.5) return;
  In.hold = setTimeout(() => {
    if (In.draw !== D || D.shaped) return;
    const st = D.st, P = App.painter;
    if (st.len * App.view.s < 36) return;
    const sh = quickShape(st.rawPts); if (!sh) return;
    const p = clamp(st.avgP() * 1.1, 0.15, 1);
    P.cancelStroke();
    strokePath(P, D.b, App.color, sh.pts, p, strokeOpt());
    D.shaped = true; clearPred(); UI.toast(sh.name); requestFrame();
  }, 620);
}
function doPick(e) {
  const d = s2d(e.clientX, e.clientY), P = App.painter;
  if (d.x < 0 || d.y < 0 || d.x >= P.w || d.y >= P.h) return;
  const c = P.pickAvg(d.x, d.y, App.set.pickR || 0, !!App.set.pickLayer); if (!c) return;      // en «solo la capa activa», lo transparente no cambia el color
  App.setColor(c);
  UI.showLoupe(e.clientX, e.clientY, App.color);
}
function endDraw(cancel, e) {
  const D = In.draw; if (!D) return;
  In.draw = null; clearTimeout(In.lp); clearTimeout(In.hold); clearPred();
  if (D.st) { adaptQuality(); if (!cancel && D.rec && D.rec.length) { const ls = App.lastStroke = { b: D.b, color: D.col, color2: (App.color2 || [0, 0, 0]).slice(), sim: D.sim, rec: D.rec, u0: D.u0, scr: 1 / App.view.s }; if (App.onStrokeEnd) Promise.resolve().then(() => App.onStrokeEnd(ls)); } }
  if (D.tool) { if (cancel) { if (D.tool.cancel) D.tool.cancel(); } else D.tool.up(s2d(D.lx, D.ly), e); requestFrame(); return; }
  if (D.pick) { UI.hideLoupe(); App.remember(); if (App.tool === 'pick') App.setTool(App.prevTool); return; }
  if (!D.shaped) {
    if (cancel) App.painter.cancelStroke();
    else {
      if (e && e.clientX != null && Math.hypot(e.clientX - D.lx, e.clientY - D.ly) > 0.05 && Math.hypot(e.clientX - D.lx, e.clientY - D.ly) < 60) {
        const q = mkPoint(e, D); q.p = D.st.sp * 0.6; D.st.move(q);      // el lápiz se levantó un poco más allá del último punto
      }
      D.st.end();
      if (App.reserve) { App.painter.applyReserve(); requestFrame(); }
    }
  }
  requestFrame();
}

// adelanta unos milímetros el trazo para que no se quede atrás del lápiz
function predOk(D) {
  const b = D.b; if (!App.set.predict || !b || D.shaped) return false;
  if (b.eng !== 'buf' || (b.tip !== 0 && b.tip !== 20) || (b.cat !== 'tin' && b.cat !== 'lap') || App.painter.sym || b.scat) return false;
  return b.size * App.view.s <= 28;
}
function clearPred() { const c = App.predCv; if (c && c._on) { c.getContext('2d').clearRect(0, 0, c.width, c.height); c._on = false; c.style.display = 'none'; } }
function drawPred() {
  const D = In.draw, c = App.predCv;
  if (!c) return;
  if (!D || !D.st || !predOk(D)) { clearPred(); return; }
  const st = D.st, b = D.b, S = 240, d = App.predCv.width / S;
  let px = D.lx, py = D.ly;
  if (D.pred) { px = D.pred.x; py = D.pred.y; }
  else { const k = 16, dx = clamp(D.vx * k, -26, 26), dy = clamp(D.vy * k, -26, 26); px += dx; py += dy; }
  const tip = d2s(st.tipX, st.tipY), ox = D.lx - S / 2, oy = D.ly - S / 2;
  const g = c.getContext('2d');
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, S, S);
  const w = Math.max(1, st.lastR * 2 * App.view.s), col = App.color;
  const al = b.blend === 'max' ? b.op : clamp(b.flow * 1.2, 0.2, 0.8) * b.op;
  g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = w;
  g.strokeStyle = 'rgba(' + Math.round(col[0] * 255) + ',' + Math.round(col[1] * 255) + ',' + Math.round(col[2] * 255) + ',' + al.toFixed(3) + ')';
  g.beginPath(); g.moveTo(tip.x - ox, tip.y - oy); g.lineTo(D.lx - ox, D.ly - oy); g.lineTo(px - ox, py - oy); g.stroke();
  c.style.transform = 'translate(' + ox + 'px,' + oy + 'px)'; c.style.display = 'block'; c._on = true;
}

function startGesture() {
  const t = Array.from(In.touches.values());
  if (t.length < 2) { In.gest = null; return; }
  const a = t[0], b = t[1], cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
  In.gest = { cx, cy, d: Math.hypot(b.x - a.x, b.y - a.y) || 1, ang: Math.atan2(b.y - a.y, b.x - a.x), v0: Object.assign({}, App.view), p0: s2dRaw(cx, cy), rot: false, off: 0 };
}
function moveGesture() {
  const g = In.gest, t = Array.from(In.touches.values());
  if (!g || t.length < 2) return;
  const a = t[0], b = t[1], cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  let da = Math.atan2(b.y - a.y, b.x - a.x) - g.ang;
  while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
  if (!g.rot && Math.abs(da) > 0.14) { g.rot = true; g.off = da > 0 ? 0.14 : -0.14; }
  const v = App.view, rc = App.cv.getBoundingClientRect();
  v.s = clamp(g.v0.s * d / g.d, 0.03, 40);
  let r = g.v0.r + (g.rot ? da - g.off : 0);
  const q = Math.round(r / (Math.PI / 2)) * (Math.PI / 2);
  if (Math.abs(r - q) < 0.045) r = q;
  v.r = r;
  const c = Math.cos(r), s = Math.sin(r);
  v.tx = cx - rc.left - v.s * (c * g.p0.x - s * g.p0.y); v.ty = cy - rc.top - v.s * (s * g.p0.x + c * g.p0.y);
  requestFrame();
}

function bindInput() {
  const cv = App.cv;
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); UI.closePanel(true);
    if (Retouch.s) { Retouch.end(); UI.syncCtx(); }
    const now = e.timeStamp;
    if (e.pointerType === 'touch') {
      // la palma apoyada mientras se usa el lápiz no cuenta como dedo
      if ((In.draw && In.draw.type === 'pen') || now - In.penT < 350 || isPalm(e)) { In.ignored.add(e.pointerId); return; }
      if (In.touches.size === 0) In.t0 = { t: now, view: Object.assign({}, App.view), color: App.color.slice(), undo: App.painter ? App.painter.undo.length : 0 };
      In.touches.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
      try { cv.setPointerCapture(e.pointerId); } catch (_) { }
      const n = In.touches.size;
      if (n === 1) {
        In.tap = { n: 1, t: now, moved: false };
        const fd = App.set.fingerDo, fingerDraws = App.set.finger || fd === 'smudge' || fd === 'erase' || !!Tools[App.tool] || (Ruler.mode && Ruler.hit(e.clientX, e.clientY));
        if ((fingerDraws || App.tool === 'pick') && !In.draw) { startStroke(e); if (In.draw) In.tap.drew = true; }
        if (!In.draw || (!In.draw.pick && !In.draw.tool)) {
          clearTimeout(In.lp);
          In.lp = setTimeout(() => {           // mantener pulsado: cuentagotas
            if (In.touches.size !== 1 || (In.tap && In.tap.moved)) return;
            if (!App.set.holdPick || performance.now() - In.penT < 3000) return;   // con el lápiz en uso, una mano apoyada no toma color
            if (In.draw && In.draw.type === 'touch' && !In.draw.pick) { if (In.draw.shaped) return; clearTimeout(In.hold); App.painter.cancelStroke(); requestFrame(); }
            if (In.draw && In.draw.type !== 'touch') return;
            const t = In.touches.values().next().value;
            In.draw = { id: e.pointerId, type: 'touch', pick: true };
            doPick({ clientX: t.x, clientY: t.y });
          }, 520);
        }
      } else {
        if (In.tap) In.tap.n = Math.max(In.tap.n, n);
        clearTimeout(In.lp);
        if (In.draw && In.draw.type === 'touch') { if (In.draw.pick) { UI.hideLoupe(); In.draw = null; } else endDraw(true); }
        startGesture();
      }
      return;
    }
    if (e.pointerType === 'mouse' && (e.button === 1 || e.button === 2 || In.space)) {
      In.pan = { id: e.pointerId, x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); return;
    }
    if (e.button !== 0) return;
    if (e.pointerType === 'pen') {
      In.penT = now;
      if (In.touches.size && In.t0 && now - In.t0.t < 600) {       // la mano se apoyó justo antes del lápiz: se deshace lo que movió
        const v0 = In.t0.view; App.view.tx = v0.tx; App.view.ty = v0.ty; App.view.s = v0.s; App.view.r = v0.r;
        if (In.draw && In.draw.type === 'touch' && In.draw.pick) { UI.hideLoupe(); In.draw = null; App.setColor(In.t0.color); }
        requestFrame();
      }
      for (const id of In.touches.keys()) In.ignored.add(id);
      In.touches.clear(); In.gest = null; In.tap = null; clearTimeout(In.lp);
      if (!App.penSeen) {
        App.penSeen = true;
        if (App.set.finger && !LS.get('penNoted', false)) {
          App.set.finger = false; App.saveSet(); LS.set('penNoted', true);
          UI.toast('Lápiz detectado: ahora los dedos solo mueven el lienzo. Se cambia en Más.', 4200);
        }
      }
      if (In.draw && In.draw.type === 'touch') endDraw(true);
    }
    if (In.draw) { if (In.draw.type === e.pointerType) endDraw(false); else return; }   // se perdió el final del trazo anterior
    try { cv.setPointerCapture(e.pointerId); } catch (_) { }
    startStroke(e);
    UI.hideCursor();
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerType === 'pen') In.penT = e.timeStamp;
    if (e.pointerType === 'touch') {
      if (In.ignored.has(e.pointerId)) return;
      const t = In.touches.get(e.pointerId);
      if (t) {
        const ox = t.x, oy = t.y;
        t.x = e.clientX; t.y = e.clientY;
        if (In.tap && Math.hypot(t.x - t.x0, t.y - t.y0) > 10) In.tap.moved = true;
        if (In.touches.size >= 2) { moveGesture(); return; }
        if (!In.draw && In.tap && In.tap.moved) { App.view.tx += t.x - ox; App.view.ty += t.y - oy; requestFrame(); return; }
      }
    }
    if (In.pan && In.pan.id === e.pointerId) {
      App.view.tx += e.clientX - In.pan.x; App.view.ty += e.clientY - In.pan.y; In.pan.x = e.clientX; In.pan.y = e.clientY; requestFrame(); return;
    }
    const D = In.draw;
    if (D && D.id === e.pointerId) {
      e.preventDefault();
      if (D.tool) { D.lx = e.clientX; D.ly = e.clientY; D.tool.move(s2d(e.clientX, e.clientY), e); requestFrame(); return; }
      if (D.pick) { doPick(e); return; }
      if (D.shaped) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null, dg = App.diag;
      dg.ev++;
      if (evs && evs.length) {
        dg.n += evs.length; dg.coal = true;
        // si el navegador no da la hora de cada muestra, se reparten entre el evento anterior y este
        const N = evs.length, t1 = e.timeStamp, tA = evs[0].timeStamp, tB = evs[N - 1].timeStamp;
        const bad = N > 1 && !(tB - tA > 0.5 * (N - 1)), t0 = Math.max(D.lt, t1 - 34);
        for (let i = 0; i < N; i++) D.st.move(mkPoint(evs[i], D, bad ? t0 + (t1 - t0) * (i + 1) / N : undefined));
      } else { dg.n++; D.st.move(mkPoint(e, D)); }
      const pe = e.getPredictedEvents ? e.getPredictedEvents() : null;
      if (pe && pe.length) { const q = pe[pe.length - 1]; dg.native = true; D.pred = { x: clamp(q.clientX, D.lx - 30, D.lx + 30), y: clamp(q.clientY, D.ly - 30, D.ly + 30) }; } else D.pred = null;
      if (Math.hypot(e.clientX - D.hx, e.clientY - D.hy) > 5) { D.hx = e.clientX; D.hy = e.clientY; armHold(D); }
      requestFrame();
    } else if (e.pointerType !== 'touch') UI.moveCursor(e.clientX, e.clientY, e);
  });
  const up = (e, cancel) => {
    if (e.pointerType === 'pen') In.penT = e.timeStamp;
    if (e.pointerType === 'touch') {
      if (In.ignored.delete(e.pointerId)) return;
      In.touches.delete(e.pointerId);
      const D = In.draw;
      if (D && D.id === e.pointerId && D.type === 'touch') endDraw(cancel, e);
      if (In.touches.size < 2) In.gest = null;
      if (In.touches.size === 0 && In.tap) {
        const tp = In.tap; In.tap = null; clearTimeout(In.lp);
        if (!cancel && !tp.moved && e.timeStamp - tp.t < 320) {
          const gs = App.set.gest || {};
          if (tp.n >= 2) App.doGesture(gs['tap' + Math.min(tp.n, 4)] || { 2: 'undo', 3: 'redo', 4: 'chrome' }[Math.min(tp.n, 4)]);
          else if (tp.n === 1 && !tp.drew && gs.dbl && gs.dbl !== 'none') {       // doble toque con un dedo
            if (In.lastTap && e.timeStamp - In.lastTap.t < 360 && Math.hypot(e.clientX - In.lastTap.x, e.clientY - In.lastTap.y) < 40) { In.lastTap = null; App.doGesture(gs.dbl); }
            else In.lastTap = { t: e.timeStamp, x: e.clientX, y: e.clientY };
          }
        }
      }
      return;
    }
    if (In.pan && In.pan.id === e.pointerId) { In.pan = null; return; }
    if (In.draw && In.draw.id === e.pointerId) endDraw(false, e);
  };
  cv.addEventListener('pointerup', e => up(e, false));
  cv.addEventListener('pointercancel', e => up(e, e.pointerType === 'touch'));
  cv.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') UI.hideCursor(); });
  cv.addEventListener('lostpointercapture', e => { const D = In.draw; if (D && D.id === e.pointerId && D.type !== 'touch') setTimeout(() => { if (In.draw === D) endDraw(false); }, 0); });
  window.addEventListener('blur', () => { if (In.draw) endDraw(false); In.touches.clear(); In.ignored.clear(); In.gest = null; In.tap = null; clearTimeout(In.lp); });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey || (e.deltaMode !== 0) || (e.deltaX === 0 && Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY)))
      zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.01 : 0.0018)));
    else { App.view.tx -= e.deltaX; App.view.ty -= e.deltaY; requestFrame(); }
  }, { passive: false });
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(n => document.addEventListener(n, e => e.preventDefault(), { passive: false }));
  document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
  window.addEventListener('keydown', e => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase(), mod = e.metaKey || e.ctrlKey, P = App.painter; if (!P) return;
    if (mod && k === 'z') { e.preventDefault(); (e.shiftKey ? P.doRedo() : P.doUndo()); requestFrame(); }
    else if (mod && k === 'y') { e.preventDefault(); P.doRedo(); requestFrame(); }
    else if (k === ' ') { In.space = true; e.preventDefault(); }
    else if (k === 'b') App.setTool('paint'); else if (k === 'e') App.setTool('erase'); else if (k === 's' && !mod) App.setTool('smudge'); else if (k === 'i') App.setTool('pick');
    else if (k === '[' || k === ']') { const b = App.curBrush(); App.setOv('size', clamp(b.size * (k === ']' ? 1.15 : 1 / 1.15), 1, 600)); UI.syncSide(); }
    else if (k === '0') fitView();
    else if (k === 'tab') { e.preventDefault(); UI.toggleChrome(); }
  });
  window.addEventListener('keyup', e => { if (e.key === ' ') In.space = false; });
  window.addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });
  window.addEventListener('pagehide', () => { flushSave(); });
}

// ----- arranque -----
async function boot() {
  const cv = App.cv = $('#view');
  App.predCv = $('#pred');
  if (App.predCv) { const d = Math.min(window.devicePixelRatio || 1, 2); App.predCv.width = App.predCv.height = 240 * d; }
  try { App.G = createG(cv); }
  catch (e) { $('#boot').textContent = 'No se pudo iniciar el motor gráfico: ' + e.message; return; }
  cv.addEventListener('webglcontextlost', e => {
    e.preventDefault(); App.painter = null;
    UI.modal('Hay que recargar', el('p', { class: 'hint' }, 'El sistema liberó la memoria gráfica de la app. Tu dibujo está guardado hasta el último trazo. Recarga para continuar.'),
      [{ label: 'Recargar', primary: true, fn: () => { location.reload(); } }]);
  });
  initStamps();
  if (window.Mine) Mine.load();
  UI.build(); bindInput(); resize(); applyTheme();
  await Store.open();
  Sign.load();
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { }); } catch (_) { }
  if (window.Mine) await Mine.loadSurfaces();
  let opened = false;
  const last = LS.get('lastDoc', null);
  if (Store.ok && last) { try { await openDoc(last); opened = true; } catch (e) { opened = false; } }
  if (!opened) {
    const d = Math.min(window.devicePixelRatio || 1, 2), vw = Math.max(cv.clientWidth, cv.clientHeight), vh = Math.min(cv.clientWidth, cv.clientHeight);
    const land = cv.clientWidth >= cv.clientHeight;
    let w = clamp(Math.round(vw * d), 1200, 2732), h = clamp(Math.round(vh * d), 900, 2048);
    await newDoc({ w: land ? w : h, h: land ? h : w, surface: 'lino-medio', name: 'Sin título' });
  }
  $('#boot').remove();
  requestFrame();
  if (!LS.get('hello', false)) { LS.set('hello', true); LS.set('seenVer', window.__VER || ''); setTimeout(() => UI.toast('Pinta con el lápiz. Con dos dedos mueves, acercas y giras el lienzo.', 5200), 600); }
  else if (App.whatsNew) App.whatsNew();
  if (window.__PWA && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) { try { navigator.serviceWorker.register('sw.js').catch(() => { }); } catch (_) { } }
}
