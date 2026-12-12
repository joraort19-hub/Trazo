// ---------- App: estado, vista, entrada del lápiz y ciclo de dibujo ----------
try { window.__inFrame = window.self !== window.top; } catch (_) { window.__inFrame = true; }

const App = {
  G: null, painter: null, pp: null, cv: null, raf: 0, dpr: 1,
  view: { tx: 0, ty: 0, s: 1, r: 0 },
  color: LS.get('color', [0.114, 0.306, 0.62]),
  recents: LS.get('recents', []),
  tool: 'paint', prevTool: 'paint',
  toolBrush: Object.assign({ paint: 'oleo-redondo', smudge: 'dedo', erase: 'goma-dura' }, LS.get('toolBrush', {})),
  ov: LS.get('ov', {}),
  set: Object.assign({ finger: true, relief: true }, LS.get('set', {})),
  doc: null, penPressure: false, penSeen: false, saveT: 0, saving: false, pv: {}, pvQ: [], brushCat: null
};

App.brushId = () => {
  const id = App.toolBrush[App.tool === 'pick' ? App.prevTool : App.tool];
  return BRUSH_BY_ID[id] ? id : BRUSHES[0].id;
};
App.curBrush = () => { const id = App.brushId(); return Object.assign({}, BRUSH_BY_ID[id], App.ov[id]); };
App.setOv = (k, v) => { const id = App.brushId(); (App.ov[id] = App.ov[id] || {})[k] = v; LS.set('ov', App.ov); };
App.setTool = t => {
  if (t !== 'pick') App.prevTool = t; else if (App.tool !== 'pick') App.prevTool = App.tool;
  App.tool = t; UI.syncTools();
};
App.setBrush = id => {
  const b = BRUSH_BY_ID[id]; if (!b) return;
  const slot = b.cat === 'mez' ? 'smudge' : b.cat === 'bor' ? 'erase' : 'paint';
  App.toolBrush[slot] = id; LS.set('toolBrush', App.toolBrush);
  App.setTool(slot);
};
App.setColor = (c, remember) => {
  App.color = [clamp(c[0], 0, 1), clamp(c[1], 0, 1), clamp(c[2], 0, 1)]; LS.set('color', App.color);
  if (remember) App.remember();
  UI.syncColor();
};
App.remember = () => {
  const hx = rgb2hex(App.color);
  App.recents = [hx].concat(App.recents.filter(x => x !== hx)).slice(0, 14); LS.set('recents', App.recents);
};

// ----- vista -----
function fitView() {
  const P = App.painter, cv = App.cv; if (!P) return;
  const vw = cv.clientWidth, vh = cv.clientHeight, top = 64, left = 64, m = 18;
  const s = Math.max(0.02, Math.min((vw - left - 2 * m) / P.w, (vh - top - 2 * m) / P.h));
  App.view = { s, r: 0, tx: left + (vw - left - P.w * s) / 2, ty: top + (vh - top - P.h * s) / 2 };
  requestFrame();
}
function s2d(cx, cy) {
  const v = App.view, rc = App.cv.getBoundingClientRect();
  const dx = cx - rc.left - v.tx, dy = cy - rc.top - v.ty, c = Math.cos(v.r), s = Math.sin(v.r);
  return { x: (c * dx + s * dy) / v.s, y: (-s * dx + c * dy) / v.s };
}
function zoomAt(cx, cy, k) {
  const v = App.view, p = s2d(cx, cy), s = clamp(v.s * k, 0.03, 40), rc = App.cv.getBoundingClientRect();
  const c = Math.cos(v.r), sn = Math.sin(v.r);
  v.s = s; v.tx = cx - rc.left - s * (c * p.x - sn * p.y); v.ty = cy - rc.top - s * (sn * p.x + c * p.y);
  requestFrame(); UI.syncCursor();
}
function resize() {
  const cv = App.cv, d = App.dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(cv.clientWidth * d)), h = Math.max(1, Math.round(cv.clientHeight * d));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  requestFrame();
}
function requestFrame() { if (!App.raf) App.raf = requestAnimationFrame(frame); }
function frame() {
  App.raf = 0;
  const P = App.painter; if (!P) return;
  P.flush();
  let more = false;
  if (P.settle) { P.settleStep(2); more = !!P.settle; }
  const v = App.view, d = App.dpr;
  P.present({ tx: v.tx * d, ty: v.ty * d, s: v.s * d, r: v.r });
  if (more) requestFrame();
}

// ----- documentos -----
function scheduleSave(ms) { clearTimeout(App.saveT); App.saveT = setTimeout(saveNow, ms || 2500); }
async function saveNow() {
  const P = App.painter; if (!P || !App.doc || !App.doc.touched) return;
  if (App.saving || P.st) { scheduleSave(1500); return; }
  App.saving = true;
  try { await saveDocument(App); } finally { App.saving = false; }
}
function attachPainter(P, doc) {
  if (App.painter && App.painter !== P) App.painter.destroy();
  App.painter = P; App.doc = doc; P.showRelief = App.set.relief;
  P.onChange = () => { App.doc.touched = true; scheduleSave(); UI.onChange(); };
  fitView(); UI.onChange(); UI.refreshPanel();
}
async function newDoc(o) {
  await flushSave();
  const P = new Painter(App.G, o.w, o.h);
  P.setSurface(SURFACE_BY_ID[o.surface] || SURFACES[1]); P.initLayers(1);
  attachPainter(P, { id: 'd' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), name: o.name || 'Sin título', created: Date.now(), touched: false });
}
async function openDoc(id) {
  await flushSave();
  const { P, meta } = await loadDocument(App, id);
  attachPainter(P, { id: meta.id, name: meta.name, created: meta.created, touched: false });
  LS.set('lastDoc', id);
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
  const bb = Object.assign({}, b, { size: Math.min(b.size, 36) });
  if (b.eng === 'erase') sampleStroke(pp, band, [.2, .19, .2], 16, PV_H / 2, PV_W - 16, PV_H / 2, 0, 10);
  if (b.eng === 'wet' && b.load < 0.1) {
    sampleStroke(pp, band, hex2rgb('#1d4e9e'), 16, PV_H / 2, 150, PV_H / 2, 0, 8);
    sampleStroke(pp, band, hex2rgb('#e8c21a'), 150, PV_H / 2, PV_W - 16, PV_H / 2, 0, 8);
  }
  sampleStroke(pp, bb, hex2rgb(b.pv), 24, PV_H / 2, PV_W - 24, PV_H / 2, PV_H * 0.15, 40);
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
  if (P && (P.st || P.settle)) { setTimeout(pumpPreviews, 200); return; }
  const t0 = performance.now();
  while (App.pvQ.length && performance.now() - t0 < 14) {
    const [img, b] = App.pvQ.shift();
    if (!App.pv[b.id]) { try { App.pv[b.id] = brushPreview(b); } catch (e) { console.warn(e); App.pv[b.id] = ''; } }
    if (App.pv[b.id]) img.src = App.pv[b.id];
  }
  requestFrame();
  if (App.pvQ.length) setTimeout(pumpPreviews, 16); else App.pvRun = false;
}

// ----- entrada -----
const In = { touches: new Map(), ignored: new Set(), penT: -1e9, draw: null, gest: null, tap: null, pan: null, space: false, lp: 0 };

function mkPoint(e, D) {
  const d = s2d(e.clientX, e.clientY);
  let p = e.pressure, tilt = 0;
  if (e.pointerType === 'pen') {
    if (p > 0 && p !== 0.5 && p !== 1) App.penPressure = true;
    let alt = e.altitudeAngle;
    if (alt == null && (e.tiltX || e.tiltY)) {
      const tx = Math.tan((e.tiltX || 0) * Math.PI / 180), ty = Math.tan((e.tiltY || 0) * Math.PI / 180);
      alt = Math.atan(1 / Math.sqrt(tx * tx + ty * ty + 1e-9));
    }
    if (alt != null) tilt = clamp(1 - alt / (Math.PI / 2), 0, 1);
    tilt = clamp((tilt - 0.45) / 0.4, 0, 1);   // solo cuenta al tumbar el lápiz para sombrear
  }
  const real = e.pointerType === 'pen' && App.penPressure;
  const dt = Math.max(1, e.timeStamp - D.lt), v = Math.hypot(e.clientX - D.lx, e.clientY - D.ly) / dt;
  D.vp += (clamp(1.08 - v * 0.9, 0.3, 1) - D.vp) * 0.3;
  D.lx = e.clientX; D.ly = e.clientY; D.lt = e.timeStamp;
  if (!real) p = D.vp; else p = clamp(p, 0.02, 1);
  return { x: d.x, y: d.y, p, tilt };
}
function startStroke(e) {
  const P = App.painter; if (!P) return;
  if (App.tool === 'pick') { In.draw = { id: e.pointerId, type: e.pointerType, pick: true }; doPick(e); return; }
  const b = App.curBrush(), real = e.pointerType === 'pen' && App.penPressure;
  const st = new Stroke(P, b, App.color, !real);
  if (!st.ok) { UI.toast('La capa activa está oculta. Muéstrala para pintar.'); return; }
  const D = In.draw = { id: e.pointerId, type: e.pointerType, st, lx: e.clientX, ly: e.clientY, lt: e.timeStamp, vp: 0.75, sx: e.clientX, sy: e.clientY };
  st.sim = !(e.pointerType === 'pen' && e.pressure > 0 && e.pressure !== 0.5 && e.pressure !== 1) && !real;
  st.begin(mkPoint(e, D));
  if (b.eng !== 'erase' && !(b.eng === 'wet' && b.load < 0.1)) App.remember();
}
function doPick(e) {
  const d = s2d(e.clientX, e.clientY), P = App.painter;
  if (d.x < 0 || d.y < 0 || d.x >= P.w || d.y >= P.h) return;
  App.setColor(P.pickColor(d.x, d.y));
  UI.showLoupe(e.clientX, e.clientY, App.color);
}
function endDraw(cancel) {
  const D = In.draw; if (!D) return;
  In.draw = null; clearTimeout(In.lp);
  if (D.pick) { UI.hideLoupe(); App.remember(); if (App.tool === 'pick') App.setTool(App.prevTool); return; }
  if (cancel) App.painter.cancelStroke(); else D.st.end();
  requestFrame();
}
function startGesture() {
  const t = Array.from(In.touches.values());
  if (t.length < 2) { In.gest = null; return; }
  const a = t[0], b = t[1], cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
  In.gest = { cx, cy, d: Math.hypot(b.x - a.x, b.y - a.y) || 1, ang: Math.atan2(b.y - a.y, b.x - a.x), v0: Object.assign({}, App.view), p0: s2d(cx, cy), rot: false, off: 0 };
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
    e.preventDefault(); UI.closePanel();
    const now = e.timeStamp;
    if (e.pointerType === 'touch') {
      // la palma apoyada mientras se usa el lápiz no cuenta como dedo
      if ((In.draw && In.draw.type === 'pen') || now - In.penT < 350) { In.ignored.add(e.pointerId); return; }
      In.touches.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
      try { cv.setPointerCapture(e.pointerId); } catch (_) { }
      const n = In.touches.size;
      if (n === 1) {
        In.tap = { n: 1, t: now, moved: false };
        const fingerDraws = App.set.finger;
        if ((fingerDraws || App.tool === 'pick') && !In.draw) startStroke(e);
        if (!In.draw || !In.draw.pick) {
          clearTimeout(In.lp);
          In.lp = setTimeout(() => {           // mantener pulsado: cuentagotas
            if (In.touches.size !== 1 || (In.tap && In.tap.moved)) return;
            if (In.draw && In.draw.type === 'touch' && !In.draw.pick) { App.painter.cancelStroke(); requestFrame(); }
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
      for (const id of In.touches.keys()) In.ignored.add(id);
      In.touches.clear(); In.gest = null; In.tap = null; clearTimeout(In.lp);
      if (!App.penSeen) {
        App.penSeen = true;
        if (App.set.finger && !LS.get('penNoted', false)) {
          App.set.finger = false; LS.set('set', App.set); LS.set('penNoted', true);
          UI.toast('Lápiz detectado: ahora los dedos solo mueven el lienzo. Se cambia en Más.', 4200);
        }
      }
      if (In.draw && In.draw.type === 'touch') endDraw(true);
    }
    if (In.draw) return;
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
      if (D.pick) { doPick(e); return; }
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
      if (evs && evs.length) for (const ev of evs) D.st.move(mkPoint(ev, D)); else D.st.move(mkPoint(e, D));
      requestFrame();
    } else if (e.pointerType !== 'touch') UI.moveCursor(e.clientX, e.clientY);
  });
  const up = (e, cancel) => {
    if (e.pointerType === 'pen') In.penT = e.timeStamp;
    if (e.pointerType === 'touch') {
      if (In.ignored.delete(e.pointerId)) return;
      In.touches.delete(e.pointerId);
      const D = In.draw;
      if (D && D.id === e.pointerId && D.type === 'touch') endDraw(cancel);
      if (In.touches.size < 2) In.gest = null;
      if (In.touches.size === 0 && In.tap) {
        const tp = In.tap; In.tap = null; clearTimeout(In.lp);
        if (!cancel && !tp.moved && e.timeStamp - tp.t < 320) {
          if (tp.n === 2) { App.painter.doUndo() ? UI.toast('Deshacer') : UI.toast('Nada que deshacer'); requestFrame(); }
          else if (tp.n === 3) { App.painter.doRedo() ? UI.toast('Rehacer') : UI.toast('Nada que rehacer'); requestFrame(); }
        }
      }
      return;
    }
    if (In.pan && In.pan.id === e.pointerId) { In.pan = null; return; }
    if (In.draw && In.draw.id === e.pointerId) endDraw(false);
  };
  cv.addEventListener('pointerup', e => up(e, false));
  cv.addEventListener('pointercancel', e => up(e, e.pointerType === 'touch'));
  cv.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') UI.hideCursor(); });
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
    const k = e.key.toLowerCase(), mod = e.metaKey || e.ctrlKey;
    if (mod && k === 'z') { e.preventDefault(); (e.shiftKey ? App.painter.doRedo() : App.painter.doUndo()); requestFrame(); }
    else if (mod && k === 'y') { e.preventDefault(); App.painter.doRedo(); requestFrame(); }
    else if (k === ' ') { In.space = true; e.preventDefault(); }
    else if (k === 'b') App.setTool('paint'); else if (k === 'e') App.setTool('erase'); else if (k === 's' && !mod) App.setTool('smudge'); else if (k === 'i') App.setTool('pick');
    else if (k === '[' || k === ']') { const b = App.curBrush(); App.setOv('size', clamp(b.size * (k === ']' ? 1.15 : 1 / 1.15), 1, 600)); UI.syncSide(); }
    else if (k === '0') fitView();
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
  try { App.G = createG(cv); }
  catch (e) { $('#boot').textContent = 'No se pudo iniciar el motor gráfico: ' + e.message; return; }
  cv.addEventListener('webglcontextlost', e => {
    e.preventDefault(); App.painter = null;
    UI.modal('Hay que recargar', el('p', { class: 'hint' }, 'El sistema liberó la memoria gráfica de la app. Tu dibujo está guardado hasta el último trazo. Recarga para continuar.'),
      [{ label: 'Recargar', primary: true, fn: () => { location.reload(); } }]);
  });
  UI.build(); bindInput(); resize();
  await Store.open();
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { }); } catch (_) { }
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
  if (!LS.get('hello', false)) { LS.set('hello', true); setTimeout(() => UI.toast('Pinta con el lápiz. Con dos dedos mueves, acercas y giras el lienzo.', 5200), 600); }
  if (window.__PWA && 'serviceWorker' in navigator) { try { navigator.serviceWorker.register('sw.js'); } catch (_) { } }
}
