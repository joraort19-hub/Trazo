// ---------- interfaz: herramientas, lápiz, guías, acabado, exportación y barra de contexto ----------
ICON.tools = '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>';
const seg = (opts, val, on) => el('div', { class: 'seg' }, opts.map(([v, l]) => el('button', { type: 'button', class: v === val ? 'on' : '', onclick: () => on(v) }, l)));
const tog = (id, label, sub, on, fn) => { const cb = el('input', { type: 'checkbox', id, checked: !!on, onchange: () => fn(cb.checked) }); return el('label', { class: 'mitem tog', for: id }, el('span', {}, label, sub ? el('small', {}, sub) : null), cb); };
const btn = (label, fn, cls, dis) => el('button', { class: 'btn ' + (cls || ''), type: 'button', disabled: !!dis, onclick: fn }, label);
const mitem = (label, sub, fn) => el('button', { class: 'mitem', type: 'button', onclick: fn }, el('span', {}, label, sub ? el('small', {}, sub) : null));
const touchDoc = () => { if (App.doc) { App.doc.touched = true; scheduleSave(); } requestFrame(); };
UI.sticky = { pen: 1, guides: 1, finish: 1, adjust: 1 };

{
  const build0 = UI.build, sync0 = UI.syncTools, close0 = UI.closePanel;
  UI.build = () => {
    build0();
    $('#tb-pick').parentNode.appendChild(el('button', { class: 'tb', id: 'tb-tools', type: 'button', 'aria-label': 'Herramientas', onclick: () => UI.togglePanel('tools') },
      el('span', { class: 'ic', html: svg('tools') }), el('span', { class: 'lb' }, 'Herram.')));
    $('#showui').addEventListener('click', () => UI.toggleChrome(false));
    $('#ctx').addEventListener('pointerdown', e => e.stopPropagation());
    UI.applyChrome();
  };
  UI.syncTools = () => { sync0(); const b = $('#tb-tools'); if (b) b.classList.toggle('on', !!Tools[App.tool]); UI.syncCtx(); };
  UI.closePanel = fromCanvas => {
    if (fromCanvas && UI.sticky[UI.panelName]) return;
    const was = UI.panelName, P = App.painter;
    clearInterval(UI._penT);
    close0();
    if (was === 'adjust' && P && P.xf && P.xf.kind === 'filter') { P.cancelXf(); App.setTool(App.prevTool); }
  };
}
UI.applyChrome = () => { const a = $('#app'); a.classList.toggle('lefty', !!App.set.lefty); a.classList.toggle('big', !!App.set.big); };
UI.toggleChrome = v => { const a = $('#app'), hide = v == null ? !a.classList.contains('nochrome') : v; a.classList.toggle('nochrome', hide); $('#showui').hidden = !hide; if (hide) UI.closePanel(); };

// ----- barra de contexto: opciones de la herramienta activa o línea de tiempo -----
UI.syncCtx = () => {
  const c = $('#ctx'), P = App.painter; if (!c || !P) return;
  const t = App.tool, o = App.opt, K = [];
  if (t !== 'move') Xf.s = null;
  const ttl = s => el('b', { class: 'cttl' }, s);
  const cs = (label, val, min, max, step, on, fmt) => { const out = el('output', {}, fmt(val)), inp = el('input', { type: 'range', min, max, step, value: val, 'aria-label': label, oninput: () => { const v = parseFloat(inp.value); out.textContent = fmt(v); on(v); } }); return el('label', { class: 'cs' }, el('span', {}, label), inp, out); };
  const ck = (label, on, fn) => { const cb = el('input', { type: 'checkbox', checked: !!on, onchange: () => fn(cb.checked) }); return el('label', { class: 'ck' }, cb, label); };
  const done = btn('Listo', () => App.setTool(App.prevTool), 'pri sm');
  const rf = () => { requestFrame(); UI.syncCtx(); };
  if (t === 'fill') K.push(ttl('Relleno'), cs('Tolerancia', o.tol, 0, 160, 1, v => { o.tol = v; App.saveOpt(); }, v => String(Math.round(v))),
    cs('Cerrar huecos', o.gap, 0, 8, 1, v => { o.gap = v; App.saveOpt(); }, v => Math.round(v) + ' px'),
    ck('Mirar todas las capas', o.all, v => { o.all = v; App.saveOpt(); }),
    btn('Capa de color debajo', () => { if (P.addLayer(true)) { P.layers[P.active].name = 'Color base'; o.all = true; UI.toast('Capa nueva debajo de la línea. Toca cada zona para rellenarla.', 3200); rf(); } else UI.toast('Límite de capas para este tamaño de lienzo'); }, 'sm'), done);
  else if (t === 'grad') K.push(ttl('Degradado'), seg([[0, 'Lineal'], [1, 'Radial']], o.gkind, v => { o.gkind = v; App.saveOpt(); UI.syncCtx(); }),
    seg([[0, 'A transparente'], [1, 'Al segundo color']], o.gto, v => { o.gto = v; App.saveOpt(); UI.syncCtx(); }), done);
  else if (t === 'selrect' || t === 'lasso' || t === 'wand') K.push(ttl('Selección'),
    seg([['selrect', 'Rectángulo'], ['lasso', 'Lazo'], ['wand', 'Varita']], t, v => App.setTool(v)),
    ck('Sumar', o.add, v => { o.add = v; App.saveOpt(); }),
    t === 'wand' ? cs('Tolerancia', o.wtol, 0, 160, 1, v => { o.wtol = v; App.saveOpt(); }, v => String(Math.round(v))) : null,
    btn('Todo', () => { P.selectAll(); rf(); }, 'sm'), btn('Invertir', () => { P.invertSel(); rf(); }, 'sm'), btn('Quitar', () => { P.deselect(); rf(); }, 'sm', !P.selOn),
    btn('Rellenar', () => { P.fillArea(App.color, false); App.remember(); rf(); }, 'sm', !P.selOn), btn('Borrar', () => { P.fillArea([0, 0, 0], true); rf(); }, 'sm', !P.selOn),
    btn('A capa nueva', () => { if (!P.selToLayer(false)) UI.toast('Límite de capas para este tamaño de lienzo'); rf(); }, 'sm', !P.selOn),
    btn('Recortar lienzo', () => CanvasOps.crop(), 'sm', !P.selOn), done);
  else if (t === 'move' && Xf.s) K.push(ttl('Transformar'),
    cs('Escala', Xf.s.sc, 0.1, 4, 0.01, v => { Xf.s.sc = v; Xf.upd(); }, pct),
    cs('Giro', Math.round(Xf.s.rot * 180 / Math.PI), -180, 180, 1, v => { Xf.s.rot = v * Math.PI / 180; Xf.upd(); }, v => Math.round(v) + '°'),
    btn('Voltear ↔', () => { Xf.s.fx *= -1; Xf.upd(); }, 'sm'), btn('Voltear ↕', () => { Xf.s.fy *= -1; Xf.upd(); }, 'sm'),
    btn('Aplicar', () => Xf.apply(), 'pri sm'), btn('Cancelar', () => Xf.cancel(), 'sm'));
  else if (Anim.on()) {
    const A = P.anim, a = Anim.f0(), n = P.layers.length - a, sel = el('select', { 'aria-label': 'Cuadros por segundo', onchange: () => { A.fps = parseInt(sel.value, 10); if (A.playing) { Anim.stop(); Anim.play(); } touchDoc(); } }, [4, 6, 8, 12, 15, 24].map(f => el('option', { value: f, selected: f === A.fps }, f + ' cps')));
    K.push(ttl('Animación'), btn('◀', () => Anim.step(-1), 'sm'), btn(A.playing ? 'Parar' : 'Reproducir', () => Anim.play(), 'pri sm'), btn('▶', () => Anim.step(1), 'sm'),
      el('span', { class: 'cinfo' }, 'Cuadro ' + (P.active - a + 1) + ' de ' + n), btn('Nuevo cuadro', () => Anim.add(false), 'sm'), btn('Duplicar', () => Anim.add(true), 'sm'), sel,
      ck('Papel cebolla', A.onion, v => { A.onion = v; P.dirty = P.full(); touchDoc(); }), ck('Fondo fijo', A.bg, v => { A.bg = v; if (P.active < Anim.f0()) P.active = Anim.f0(); P.dirty = P.full(); touchDoc(); UI.syncCtx(); }),
      btn('GIF', () => Anim.export(true), 'sm'), btn('Vídeo', () => Anim.export(false), 'sm'), btn('Salir', () => Anim.toggle(false), 'sm'));
  }
  const kids = K.filter(Boolean);
  c.hidden = !kids.length; c.replaceChildren(...kids);
};
App.startMove = () => { if (Xf.begin()) { App.setTool('move'); return true; } return false; };

// ----- panel de herramientas -----
UI.p_tools = () => {
  const P = App.painter;
  const go = fn => () => { UI.closePanel(); fn(); };
  const tile = (name, sub, fn, on) => el('button', { class: 'tile' + (on ? ' on' : ''), type: 'button', onclick: fn }, el('b', {}, name), el('small', {}, sub));
  return el('div', { class: 'pwrap' }, head('Herramientas'), el('div', { class: 'scroll' },
    el('h3', {}, 'Pintar zonas'),
    el('div', { class: 'tiles' },
      tile('Relleno', 'Toca una zona y se llena de color', go(() => App.setTool('fill')), App.tool === 'fill'),
      tile('Degradado', 'Arrastra para fundir el color', go(() => App.setTool('grad')), App.tool === 'grad')),
    el('h3', {}, 'Seleccionar y mover'),
    el('div', { class: 'tiles' },
      tile('Rectángulo', 'Selecciona una zona recta', go(() => App.setTool('selrect')), App.tool === 'selrect'),
      tile('Lazo', 'Selecciona a mano alzada', go(() => App.setTool('lasso')), App.tool === 'lasso'),
      tile('Varita', 'Selecciona por color', go(() => App.setTool('wand')), App.tool === 'wand'),
      tile('Mover y transformar', 'Mueve, escala, gira o voltea la capa', go(() => App.startMove()), App.tool === 'move')),
    el('h3', {}, 'Retocar la pintura'),
    el('div', { class: 'tiles' },
      tile('Licuar', 'Empuja, infla, pellizca o tuerce la pintura', go(() => App.setTool('liq')), App.tool === 'liq'),
      tile('Clonar', 'Copia una zona pintando en otra', go(() => { App.clone.pick = true; App.setTool('clone'); }), App.tool === 'clone'),
      tile('Reserva', 'Protege zonas: el color no entra donde la pintes', go(() => App.setReserve(true)), !!App.reserve),
      tile('Retocar el último trazo', 'Suavizarlo, enderezarlo o cambiarle grosor y color', () => UI.retouch(), !!Retouch.s)),
    el('h3', {}, 'Añadir'),
    el('div', { class: 'tiles' },
      tile('Texto', 'Escribe con tipografías', go(() => UI.textDialog())),
      tile('Importar imagen', 'Una foto o dibujo como capa', go(() => importImage())),
      tile('Pegar', 'Lo copiado en Trazo o una imagen de otra app', go(() => { if (!Clip.paste()) Clip.pasteSystem(); })),
      tile('Imagen de referencia', 'Ventana flotante: espejo, grises, cuadrícula y color', go(() => openReference())),
      tile('Calco', 'Imagen tenue para repasar; no se exporta', go(() => addTrace())),
      tile('Guías de personaje', 'Proporciones y hojas de giro', go(() => UI.templateDialog())),
      tile('Maniquí para poses', 'Figura articulada que puedes girar', () => UI.openPanel('man'))),
    el('h3', {}, 'Ajustar y animar'),
    el('div', { class: 'tiles' },
      tile('Ajustes de imagen', 'Tono, saturación, contraste, desenfoque', () => UI.openPanel('adjust')),
      tile('Simetría y guías', 'Espejo, regla, composición, cuadrícula', () => UI.openPanel('guides'), !!App.sym.mode || !!Ruler.mode),
      tile('Ejercicios', 'Prácticas guiadas con puntuación', () => UI.openPanel('exercises'), !!Exercise.x),
      tile('Animación', 'Cada capa es un cuadro', go(() => Anim.toggle(!Anim.on())), Anim.on()),
      tile('Lienzo', 'Girar, voltear, recortar o cambiar tamaño', () => UI.openPanel('canvas')))));
};

// ----- lápiz y precisión -----
UI.p_pen = () => {
  const s = App.set, dg = App.diag;
  const cv = el('canvas', { class: 'pcurve', width: 300, height: 150 });
  const rows = {}, row = (k, label) => { rows[k] = el('output', {}, '–'); return el('div', { class: 'meter' }, el('span', {}, label), rows[k]); };
  const draw = () => {
    const g = cv.getContext('2d'), W = 300, H = 150; g.clearRect(0, 0, W, H);
    g.strokeStyle = '#4a453d'; g.lineWidth = 1; g.strokeRect(0.5, 0.5, W - 1, H - 1);
    g.beginPath(); g.setLineDash([4, 4]); g.moveTo(0, H); g.lineTo(W, 0); g.stroke(); g.setLineDash([]);
    g.strokeStyle = '#e3a63b'; g.lineWidth = 3; g.beginPath();
    for (let i = 0; i <= 60; i++) { const x = i / 60, y = pressureMap(x); if (i) g.lineTo(x * W, H - y * H); else g.moveTo(x * W, H - y * H); }
    g.stroke();
    if (dg.p > 0) { g.fillStyle = '#eee8dc'; g.beginPath(); g.arc(dg.p * W, H - pressureMap(dg.p) * H, 6, 0, TAU); g.fill(); }
  };
  let ln = dg.n, le = dg.ev, lf = dg.fn, lt = performance.now();
  clearInterval(UI._penT);
  UI._penT = setInterval(() => {
    const now = performance.now(), dt = (now - lt) / 1000; if (dt < 0.2) return;
    const dn = dg.n - ln, de = dg.ev - le, df = dg.fn - lf; ln = dg.n; le = dg.ev; lf = dg.fn; lt = now;
    if (dn > 0) { dg.hz = dn / dt; dg.per = de ? dn / de : 0; }
    if (df > 0) dg.fps = df / dt;
    rows.p.textContent = dg.p > 0 ? Math.round(dg.p * 100) + ' %' : (App.penSeen ? 'sin presión' : '–');
    rows.t.textContent = Math.round(dg.tilt * 90) + '°';
    rows.hz.textContent = dg.hz ? Math.round(dg.hz) + ' por segundo' : '–';
    rows.per.textContent = dg.per ? dg.per.toFixed(1) : '–';
    rows.fps.textContent = dg.fps ? Math.round(dg.fps) : '–';
    rows.nat.textContent = dg.native ? 'del sistema' : 'calculada por Trazo';
    rows.tw.textContent = dg.tw ? Math.round(dg.tw) + ' px' : '–';
    rows.q.textContent = Math.round(App.q.scale * 100) + ' %';
    rows.sv.textContent = App.lastSave ? Math.round(App.lastSave.ms) + ' ms, ' + App.lastSave.tiles + ' zonas' : '–';
    draw();
  }, 400);
  const sens = (1.6 - s.pGamma) / 1.25;
  setTimeout(draw, 0);
  return el('div', { class: 'pwrap' }, head('Lápiz y precisión'), el('div', { class: 'scroll' },
    el('p', { class: 'hint' }, 'Este panel se queda abierto mientras dibujas, para que veas cómo responde el lápiz.'),
    btn('Calibrar el lápiz (1 minuto)', () => UI.calibrate(), 'pri'),
    slider('Sensibilidad: marca con poca fuerza', sens, 0, 1, 0.01, v => { s.pGamma = Math.round((1.6 - v * 1.25) * 100) / 100; App.saveSet(); draw(); }, pct),
    slider('Fuerza mínima que ya deja marca', s.pFloor, 0, 0.25, 0.005, v => { s.pFloor = v; App.saveSet(); draw(); }, pct),
    cv,
    el('p', { class: 'hint' }, 'La curva muestra cuánta marca deja cada nivel de fuerza. El punto claro es tu presión de ahora.'),
    (() => { const cat = App.curBrush().cat, nm = (BRUSH_CATS.find(c => c[0] === cat) || [0, 'esta familia'])[1]; return slider('Ajuste solo para «' + nm + '»', 2 - ((s.fam && s.fam[cat]) || 1), 0.4, 1.6, 0.01, v => { s.fam = s.fam || {}; s.fam[cat] = Math.round((2 - v) * 100) / 100; App.saveSet(); }, v => v > 1.02 ? 'más sensible' : v < 0.98 ? 'menos sensible' : 'igual'); })(),
    tog('t-twist', 'Girar la punta con el lápiz', 'Con Apple Pencil Pro, las puntas planas siguen el giro del lápiz', s.twist !== false, v => { s.twist = v; App.saveSet(); }),
    tog('t-pred', 'Adelantar el trazo', 'Dibuja un tramo corto por delante para que la línea no se quede atrás. Solo en lápices y tintas finos.', s.predict, v => { s.predict = v; App.saveSet(); }),
    tog('t-adapt', 'Calidad adaptable', 'Si la app se frena al pintar, baja la nitidez de la vista. El dibujo no cambia.', s.adapt !== false, v => { s.adapt = v; App.saveSet(); if (!v) { App.q.scale = 1; App.q.slow = 0; resize(); } }),
    tog('t-quick', 'Formas perfectas', 'Al terminar un trazo, deja el lápiz quieto y se vuelve recta, círculo o elipse.', s.quick, v => { s.quick = v; App.saveSet(); }),
    el('h3', {}, 'Mano apoyada'),
    tog('t-palm', 'Ignorar la palma', 'Mientras usas el lápiz, los contactos muy anchos de la mano no mueven el lienzo', s.palm, v => { s.palm = v; App.saveSet(); }),
    tog('t-hold', 'Gotero al mantener un dedo', 'Apágalo si al apoyar la mano te cambia el color', s.holdPick, v => { s.holdPick = v; App.saveSet(); }),
    el('h3', {}, 'Medición en vivo'),
    row('p', 'Presión del lápiz'), row('t', 'Inclinación'), row('hz', 'Muestras del lápiz'), row('per', 'Puntos por evento'), row('fps', 'Cuadros por segundo'), row('nat', 'Predicción'), row('tw', 'Ancho del último toque de la mano'), row('q', 'Nitidez de la vista'), row('sv', 'Último guardado'),
    el('p', { class: 'hint' }, 'El suavizado y el estabilizador de cuerda se ajustan por pincel, en Pinceles › Ajustes.'),
    btn('Restablecer valores del lápiz', () => { s.pGamma = 0.7; s.pFloor = 0.03; s.pMax = 1; s.palmW = 100; s.fam = {}; s.predict = true; s.quick = true; s.palm = true; s.holdPick = true; App.saveSet(); UI.refreshPanel(); })));
};

// ----- simetría y guías -----
UI.p_guides = () => {
  const P = App.painter, S = App.sym, Gd = P.guide, re = () => { App.applySym(); UI.refreshPanel(); };
  return el('div', { class: 'pwrap' }, head('Simetría y guías'), el('div', { class: 'scroll' },
    el('h3', {}, 'Simetría al pintar'),
    seg([['', 'No'], ['v', 'Vertical'], ['h', 'Horizontal'], ['q', 'Ambas'], ['r', 'Radial']], S.mode, v => { S.mode = v; re(); }),
    S.mode === 'r' ? slider('Sectores del mandala', S.n, 3, 12, 1, v => { S.n = v; App.applySym(); }, v => String(Math.round(v))) : null,
    el('h3', {}, 'Regla'),
    seg([['', 'No'], ['line', 'Recta'], ['par', 'Paralelas'], ['circ', 'Círculo'], ['vp', 'Fuga']], Ruler.mode, v => { Ruler.set(v); UI.refreshPanel(); }),
    Ruler.mode ? el('p', { class: 'hint' }, 'Mueve los puntos naranjas sobre el lienzo. Mientras la regla está puesta, el trazo se pega a ella.') : null,
    el('h3', {}, 'Cuadrícula'),
    slider('Tamaño de la cuadrícula', Gd.grid, 0, 300, 5, v => { Gd.grid = v; touchDoc(); }, v => v < 5 ? 'apagada' : Math.round(v) + ' px'),
    el('h3', {}, 'Perspectiva'),
    seg([[0, 'No'], [1, 'Un punto de fuga'], [2, 'Dos puntos']], Gd.vp, v => { Gd.vp = v; touchDoc(); UI.refreshPanel(); }),
    Gd.vp ? slider('Altura del horizonte', Gd.vp1[1] / P.h, 0, 1, 0.01, v => { Gd.vp1[1] = Gd.vp2[1] = v * P.h; touchDoc(); }, pct) : null,
    Gd.vp ? slider('Punto de fuga 1', Gd.vp1[0] / P.w, -0.5, 1.5, 0.01, v => { Gd.vp1[0] = v * P.w; touchDoc(); }, pct) : null,
    Gd.vp > 1 ? slider('Punto de fuga 2', Gd.vp2[0] / P.w, -0.5, 1.5, 0.01, v => { Gd.vp2[0] = v * P.w; touchDoc(); }, pct) : null,
    tog('t-gon', 'Mostrar las guías', 'No aparecen en la imagen exportada', Gd.on, v => { Gd.on = v; requestFrame(); }),
    tog('t-flipv', 'Ver el lienzo en espejo', 'Solo cambia la vista, para revisar proporciones', App.view.flipX, v => { App.view.flipX = v; requestFrame(); })));
};

// ----- luz y acabado -----
UI.p_finish = () => {
  const P = App.painter, L = P.light, F = P.fx, S = (o, k, label, min, max, step, fmt) => slider(label, o[k], min, max, step, v => { o[k] = v; touchDoc(); }, fmt || pct);
  return el('div', { class: 'pwrap' }, head('Luz y acabado'), el('div', { class: 'scroll' },
    el('h3', {}, 'Luz sobre el relieve'),
    S(L, 'az', 'Dirección de la luz', 0, 360, 1, v => Math.round(v) + '°'), S(L, 'el', 'Altura de la luz', 10, 85, 1, v => Math.round(v) + '°'),
    S(L, 'gain', 'Fuerza del relieve', 0, 2.5, 0.05, v => v.toFixed(2) + '×'), S(L, 'gloss', 'Barniz: de mate a brillante', 0, 0.5, 0.01),
    S(L, 'warm', 'Luz fría o cálida', -1, 1, 0.02, v => v < -0.05 ? 'fría' : v > 0.05 ? 'cálida' : 'neutra'),
    el('h3', {}, 'Acabado de la obra'),
    S(F, 'vig', 'Viñeta', 0, 1, 0.01), S(F, 'grain', 'Grano', 0, 1, 0.01), S(F, 'aged', 'Envejecido', 0, 1, 0.01), S(F, 'crack', 'Craquelado', 0, 1, 0.01),
    S(F, 'frame', 'Marco', 0, Math.round(Math.min(P.w, P.h) * 0.12), 1, v => v < 1 ? 'sin marco' : Math.round(v) + ' px'),
    btn('Usar mi color en el marco', () => { F.frameCol = App.color.slice(); touchDoc(); }, 'sm'),
    el('p', { class: 'hint' }, 'El acabado se ve en pantalla y sale en la imagen exportada. No cambia tus capas.'),
    btn('Quitar todo el acabado', () => { Object.assign(F, { vig: 0, grain: 0, aged: 0, crack: 0, frame: 0 }); Object.assign(L, { az: 231, el: 37, gain: 1, gloss: .09, warm: 0 }); touchDoc(); UI.refreshPanel(); })));
};

// ----- ajustes de imagen (capa activa) -----
UI.p_adjust = () => {
  const P = App.painter;
  if (!P.xf || P.xf.kind !== 'filter') {
    if (!P.beginXf('filter')) { setTimeout(() => { UI.closePanel(); UI.toast('La capa activa está oculta.'); }, 0); return el('div', {}); }
    App.tool = 'filter'; UI.syncTools();
  }
  const f = P.xf.f, S = (k, label, min, max, step, fmt) => slider(label, f[k], min, max, step, v => { P.setFilter({ [k]: v }); requestFrame(); }, fmt);
  const sg = v => (v > 0 ? '+' : '') + Math.round(v * 100);
  return el('div', { class: 'pwrap' }, head('Ajustes de imagen', 'capa activa'), el('div', { class: 'scroll' },
    slider('Tono', f.hue * 360, -180, 180, 1, v => { P.setFilter({ hue: v / 360 }); requestFrame(); }, v => Math.round(v) + '°'),
    slider('Saturación', f.sat - 1, -1, 1, 0.01, v => { P.setFilter({ sat: v + 1 }); requestFrame(); }, sg),
    S('bri', 'Brillo', -0.6, 0.6, 0.01, sg),
    slider('Contraste', f.con - 1, -0.8, 1.5, 0.01, v => { P.setFilter({ con: v + 1 }); requestFrame(); }, sg),
    S('blur', 'Desenfoque', 0, 40, 0.5, v => v.toFixed(1) + ' px'), S('sharp', 'Enfoque', 0, 2, 0.02, pct),
    el('div', { class: 'mact' }, btn('Cancelar', () => UI.closePanel()), btn('Aplicar', () => { P.applyXf(); App.setTool(App.prevTool); UI.closePanel(); }, 'pri'))));
};

// ----- lienzo completo -----
UI.p_canvas = () => {
  const P = App.painter, wi = el('input', { type: 'text', id: 'cw', inputMode: 'numeric', value: P.w }), hi = el('input', { type: 'text', id: 'chh', inputMode: 'numeric', value: P.h });
  const run = fn => () => { UI.closePanel(); fn(); };
  return el('div', { class: 'pwrap' }, head('Lienzo', P.w + ' × ' + P.h + ' px'), el('div', { class: 'scroll' },
    el('p', { class: 'hint' }, 'Estas acciones cambian todas las capas a la vez y borran el historial de deshacer.'),
    mitem('Girar 90° a la derecha', '', run(() => CanvasOps.rot(true))), mitem('Girar 90° a la izquierda', '', run(() => CanvasOps.rot(false))),
    mitem('Voltear en horizontal', '', run(() => CanvasOps.flip(true))), mitem('Voltear en vertical', '', run(() => CanvasOps.flip(false))),
    mitem('Recortar a la selección', 'Usa antes la selección de rectángulo', run(() => CanvasOps.crop())),
    el('h3', {}, 'Cambiar tamaño del lienzo'),
    el('div', { class: 'row' }, el('label', { for: 'cw' }, 'Ancho en px'), wi), el('div', { class: 'row' }, el('label', { for: 'chh' }, 'Alto en px'), hi),
    el('p', { class: 'hint' }, 'El dibujo queda centrado: se añade margen o se recorta por los lados.'),
    btn('Cambiar tamaño', () => {
      const w = Math.round(parseFloat(wi.value)), h = Math.round(parseFloat(hi.value));
      if (!(w >= 64 && h >= 64 && w <= 4096 && h <= 4096 && w * h <= 9000000)) { UI.toast('Usa medidas entre 64 y 4096 px, hasta 9 megapíxeles.', 3500); return; }
      UI.closePanel(); CanvasOps.resize(w, h);
    }, 'pri')));
};

// ----- exportar y copias -----
UI.p_export = () => {
  const P = App.painter, run = k => () => { UI.closePanel(); exportAs(k); };
  return el('div', { class: 'pwrap' }, head('Exportar y copias'), el('div', { class: 'scroll' },
    el('h3', {}, 'Imagen'),
    mitem('PNG con lienzo y relieve', P.w + ' × ' + P.h + ' px, como se ve en pantalla', run('png')),
    mitem('PNG plano', 'Sin la luz del relieve', run('flat')),
    mitem('PNG transparente', 'Solo tus capas, sin papel', run('transp')),
    mitem('JPG', 'Más ligero, para compartir', run('jpg')),
    el('h3', {}, 'Capas'),
    mitem('PSD con capas', 'Para Photoshop, Procreate, Krita o Clip Studio', run('psd')),
    mitem('Cada capa en un PNG', 'Todas dentro de un ZIP', run('layers')),
    el('h3', {}, 'Copia de seguridad'),
    mitem('Guardar copia del dibujo', 'Archivo .trazo.zip con todas las capas', run('project')),
    mitem('Restaurar una copia', 'Abre un archivo .trazo.zip', async () => { UI.closePanel(); const f = await pickFile('.zip,application/zip'); if (!f) return; try { UI.toast('Restaurando…', 8000); UI.toast('Dibujo restaurado: ' + await importProject(f), 3000); } catch (e) { UI.toast(e.message, 4000); } }),
    el('h3', {}, 'Proceso'),
    mitem('Vídeo acelerado del proceso', Lapse.frames.length + ' momentos grabados en esta sesión', () => { UI.closePanel(); Lapse.export(false); }),
    mitem('GIF del proceso', 'Más pequeño y compatible', () => { UI.closePanel(); Lapse.export(true); }),
    tog('t-lapse', 'Grabar el proceso mientras pinto', 'Guarda una imagen pequeña cada pocos trazos', App.set.lapse !== false, v => { App.set.lapse = v; App.saveSet(); })));
};

// ----- menú principal -----
UI.p_menu = () => {
  const P = App.painter, s = App.set, open = n => () => UI.openPanel(n);
  return el('div', { class: 'pwrap' }, head('Más'), el('div', { class: 'scroll' },
    mitem('Nuevo lienzo', 'Elige tamaño y superficie', () => { UI.closePanel(); UI.newDialog(); }),
    mitem('Exportar y copias', 'PNG, JPG, PSD, capas, copia de seguridad, vídeo', open('export')),
    mitem('Historial', 'Todos los pasos, para volver a cualquiera', open('history')),
    mitem('Versiones', 'Fotos completas del dibujo a las que volver', open('versions')),
    mitem('Lápiz y precisión', 'Calibración, sensibilidad y medición en vivo', open('pen')),
    mitem('Dedos y gestos', 'Qué hace el dedo y cada toque rápido', open('gestures')),
    mitem('Luz y acabado', 'Luz del relieve, barniz, viñeta, craquelado, marco', open('finish')),
    mitem('Simetría y guías', 'Espejo, mandala, cuadrícula y perspectiva', open('guides')),
    mitem('Lienzo', 'Girar, voltear, recortar o cambiar tamaño', open('canvas')),
    mitem('Ajustar a la pantalla', 'Centra el lienzo y quita el giro', () => { fitView(); UI.closePanel(); }),
    mitem('Ocultar la interfaz', 'También con un toque de cuatro dedos', () => UI.toggleChrome(true)),
    tog('t-finger', 'Dibujar con el dedo', 'Apagado: un dedo mueve el lienzo y solo pinta el lápiz', s.finger, v => { s.finger = v; App.saveSet(); }),
    tog('t-relief', 'Mostrar relieve y luz', 'Textura del lienzo y empaste iluminados', s.relief, v => { s.relief = v; App.saveSet(); P.showRelief = v; requestFrame(); }),
    tog('t-dry', 'Pintar sobre seco', 'El óleo y el acrílico cubren sin mezclarse con lo de abajo', s.dry, v => { s.dry = v; App.saveSet(); App.applySym(); }),
    el('div', { class: 'mitem tog' }, el('span', {}, 'La pintura se seca sola', el('small', {}, 'Pasado ese tiempo sin tocar la capa, el óleo ya no se mezcla')),
      seg([[0, 'Nunca'], [1, '1 min'], [5, '5 min'], [15, '15 min']], s.dryMin || 0, v => { s.dryMin = v; App.saveSet(); App.applySym(); UI.refreshPanel(); })),
    s.dryMin ? mitem('Rehumedecer la capa activa', 'Vuelve a dejar la pintura fresca para mezclarla', () => { P.rewet(P.layers[P.active]); UI.toast('Capa húmeda de nuevo'); }) : null,
    tog('t-lefty', 'Modo zurdo', 'Deslizadores a la derecha y paneles a la izquierda', s.lefty, v => { s.lefty = v; App.saveSet(); UI.applyChrome(); fitView(); }),
    tog('t-big', 'Botones grandes', 'Interfaz más cómoda de tocar', s.big, v => { s.big = v; App.saveSet(); UI.applyChrome(); }),
    el('div', { class: 'about' },
      el('h3', {}, 'Gestos'),
      el('p', {}, 'Dos dedos: mover, acercar y girar. Toque con dos dedos: deshacer. Con tres: rehacer. Con cuatro: ocultar la interfaz. Mantener un dedo quieto: tomar el color. Lápiz quieto al final del trazo: forma perfecta.'),
      el('h3', {}, 'Guardado'),
      el('p', {}, Store.ok ? 'Tus dibujos se guardan solos en este dispositivo y aparecen en la Galería. Guarda una copia de seguridad de lo que no quieras perder.' : 'Este navegador no permite guardar aquí. Exporta antes de cerrar.'),
      el('h3', {}, 'Créditos'),
      el('p', {}, 'Trazo ' + (window.__VER || '') + '. La mezcla de pigmentos usa Mixbox 2.0, © 2022 Secret Weapons (Šárka Sochorová y Ondřej Jamriška), con licencia CC BY-NC 4.0: uso personal y no comercial.'))));
};

// ----- diálogos nuevos -----   (el de texto está en 09d_ui3.js)
UI.templateDialog = () => {
  let close;
  close = UI.modal('Guías de personaje', [el('p', { class: 'hint' }, 'Se añade como una capa azul semitransparente para dibujar encima.'),
    el('div', { class: 'opts' }, TEMPLATES.map(t => el('button', { class: 'opt', type: 'button', onclick: () => { close(); addTemplate(t[0]); } }, el('b', {}, t[1]))))], [{ label: 'Cerrar', fn: () => { } }]);
};
UI.askName = (title, label, def, fn) => {
  const inp = el('input', { type: 'text', id: 'ask', value: def || '', maxLength: 40 });
  UI.modal(title, el('div', { class: 'row' }, el('label', { for: 'ask' }, label), inp), [{ label: 'Cancelar', fn: () => { } }, { label: 'Guardar', primary: true, fn: () => { const v = inp.value.trim(); if (!v) return false; fn(v); } }]);
  setTimeout(() => inp.focus(), 60);
};

// ----- pinceles: favoritos, recientes, buscador y pinceles propios -----
UI.p_brushes = () => {
  const cur = App.brushId(), cb = BRUSH_BY_ID[cur];
  let cat = App.brushCat || cb.cat;
  const cats = [['fav', '★ Favoritos'], ['rec', 'Recientes']].concat(BRUSH_CATS);
  if (!cats.some(c => c[0] === cat)) cat = cb.cat;
  const list = el('div', { class: 'blist' });
  const fill = () => {
    const q = (UI._bq || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    let L = q ? BRUSHES.filter(b => b.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q))
      : cat === 'fav' ? BRUSHES.filter(b => App.fav.includes(b.id)) : cat === 'rec' ? App.recentB.map(id => BRUSH_BY_ID[id]).filter(Boolean) : BRUSHES.filter(b => b.cat === cat);
    list.replaceChildren(...(L.length ? L.map(b => {
      const im = el('img', { class: 'bpv', alt: '', width: PV_W, height: PV_H }); queuePreview(im, Object.assign({}, b, { pv: b.pv || CAT_PV[b.cat] }));
      const fav = App.fav.includes(b.id);
      const star = el('button', { class: 'star' + (fav ? ' on' : ''), type: 'button', 'aria-label': fav ? 'Quitar de favoritos' : 'Añadir a favoritos', onclick: e => { e.stopPropagation(); App.fav = fav ? App.fav.filter(x => x !== b.id) : App.fav.concat(b.id); LS.set('fav', App.fav); UI._keepScroll = true; UI.refreshPanel(); } }, fav ? '★' : '☆');
      return el('div', { class: 'bitem' + (b.id === cur ? ' on' : ''), role: 'button', tabIndex: 0, onclick: () => { if (cat !== 'fav' && cat !== 'rec' && !q) App.brushCat = b.cat; UI._keepScroll = true; App.setBrush(b.id); } }, im, el('span', {}, b.name), star);
    }) : [el('p', { class: 'hint' }, q ? 'Ningún pincel con ese nombre.' : cat === 'fav' ? 'Marca la estrella de un pincel para tenerlo aquí.' : 'Aquí aparecen los pinceles que uses.')]));
  };
  const chips = el('div', { class: 'chips' }, cats.map(([id, nm]) => el('button', { class: 'chip' + (id === cat ? ' on' : ''), type: 'button', onclick: () => { App.brushCat = id; UI._bq = ''; UI._keepScroll = true; UI.refreshPanel(); $('#panel .scroll').scrollTop = 0; } }, nm)));
  const search = el('input', { type: 'text', id: 'bq', class: 'bq', placeholder: 'Buscar pincel', value: UI._bq || '', 'aria-label': 'Buscar pincel', oninput: () => { UI._bq = search.value; fill(); } });
  fill();
  const b = App.curBrush(), S = (k, label, min, max, step, fmt) => slider(label, b[k] || 0, min, max, step, v => { App.setOv(k, v); UI.syncSide(); }, fmt || pct);
  const rows = [S('flow', 'Flujo', 0.01, 1, 0.01), S('sp', 'Espaciado', 0.02, 2, 0.01), S('smooth', 'Suavizado del trazo', 0, 0.95, 0.01), S('rope', 'Estabilizador de cuerda', 0, 1, 0.01),
    S('grain', 'Grano del lienzo', 0, 1, 0.01), S('sizeP', 'Presión cambia tamaño', 0, 1, 0.01), S('flowP', 'Presión cambia densidad', 0, 1, 0.01), S('duo', 'Dos colores', 0, 1, 0.01), S('drip', 'Goteo', 0, 1, 0.01)];
  rows.push(S('hueJ', 'Variar el tono', 0, 0.5, 0.01), S('valJ', 'Variar el brillo', 0, 0.5, 0.01), S('satJ', 'Variar la saturación', 0, 0.5, 0.01));
  if (b.bris) rows.push(S('bris', 'Número de cerdas', 4, 40, 1, v => String(Math.round(v))), S('brisDry', 'Se queda sin pintura al avanzar', 0, 2, 0.05, v => v.toFixed(2)));
  if (b.tone) rows.push(S('toneP', 'Tamaño de la trama', 3, 40, 1, v => Math.round(v) + ' px'), S('toneA', 'Ángulo de la trama', 0, 90, 1, v => Math.round(v) + '°'));
  if (b.eng === 'buf' || b.eng === 'erase' || b.eng === 'wc') {
    const ds = el('select', { id: 'bdual', onchange: () => { App.setOv('dual', parseInt(ds.value, 10)); delete App.pv[cur]; UI.refreshPanel(); } }, [el('option', { value: 0, selected: !b.dual }, 'Ninguna')].concat(TIP_NAMES.map((n, i) => el('option', { value: i + 1, selected: b.dual === i + 1 }, n))));
    rows.push(el('div', { class: 'row' }, el('label', { for: 'bdual' }, 'Segunda punta'), ds));
    if (b.dual) rows.push(S('dualS', 'Escala de la segunda punta', 8, 256, 1, v => Math.round(v) + ' px'));
  }
  if (b.tip === 0) rows.unshift(S('hard', 'Dureza del borde', 0, 0.98, 0.01));
  if (b.eng === 'wet') rows.push(S('load', 'Carga de pintura', 0, 1, 0.01), S('pick', 'Recoge color del lienzo', 0, 0.8, 0.01), S('imp', 'Relieve', 0, 1, 0.01));
  if (b.eng === 'wc') rows.push(S('diff', 'Difusión del agua', 0, 30, 1, v => String(Math.round(v))), S('edge', 'Borde húmedo', 0, 2, 0.05, v => v.toFixed(2)), S('gran', 'Granulado', 0, 1.5, 0.05, v => v.toFixed(2)));
  const det = el('details', { class: 'bset', open: UI._bsetOpen || undefined, ontoggle: e => { UI._bsetOpen = e.target.open; } },
    el('summary', {}, 'Ajustes de «' + cb.name + '»'), rows,
    el('div', { class: 'acts in' },
      btn('Restablecer', () => { delete App.ov[cur]; LS.set('ov', App.ov); delete App.pv[cur]; UI.syncSide(); UI.refreshPanel(); }, 'sm'),
      btn('Guardar como pincel nuevo', () => UI.askName('Pincel nuevo', 'Nombre del pincel', cb.name + ' mío', n => { const nb = Mine.saveBrush(n); App.brushCat = 'mio'; App.setBrush(nb.id); UI.toast('Guardado en Mis pinceles'); }), 'sm'),
      btn('Usar una imagen como punta', async () => { const f = await pickFile('image/*'); if (!f) return; try { const t = await Mine.tipFromImage(f); App.setOv('tip', t); delete App.pv[cur]; UI.refreshPanel(); UI.toast('Punta nueva aplicada a este pincel'); } catch (e) { UI.toast(e.message, 3500); } }, 'sm'),
      cb.mine ? btn('Borrar este pincel', () => { Mine.delBrush(cur); App.brushCat = null; App.setTool(App.tool); UI.refreshPanel(); }, 'sm dng') : null));
  setTimeout(() => { const on = chips.querySelector('.on'); if (on && chips.isConnected) chips.scrollLeft = Math.max(0, on.offsetLeft - chips.offsetLeft - 40); const bo = list.querySelector('.on'), sc = list.parentNode; if (bo && sc && !UI._keepScroll) sc.scrollTop = Math.max(0, bo.offsetTop - sc.offsetTop - 60); UI._keepScroll = false; }, 0);
  return el('div', { class: 'pwrap' }, head('Pinceles', BRUSHES.length + ' en ' + BRUSH_CATS.length + ' familias'), chips, el('div', { class: 'bqrow' }, search), el('div', { class: 'scroll' }, list), det);
};

// ----- color: segundo color, armonías, mezclador y paletas -----
{
  const base = UI.p_color;
  UI.p_color = () => {
    const root = base(), sc = root.querySelector('.scroll'), anchor = sc.querySelector('h3');
    const chip = (hx, name) => el('button', { class: 'pc', type: 'button', title: name || hx, 'aria-label': name || hx, style: { background: hx }, onclick: () => App.setColor(hex2rgb(hx), true) });
    const two = el('div', { class: 'swrow' }), har = el('div', { class: 'swrow' }), mixr = el('div', { class: 'swrow' }), pals = el('div', {});
    const upd = () => {
      const c = App.color, c2 = App.color2, h = rgb2hsv(c[0], c[1], c[2]);
      two.replaceChildren(el('span', { class: 'pc big', style: { background: rgb2hex(c) }, title: 'Color principal' }),
        btn('⇄ Cambiar', () => { const t = App.color.slice(); App.setColor(App.color2, true); App.color2 = t; LS.set('color2', t); upd(); }, 'sm'),
        el('span', { class: 'pc big', style: { background: rgb2hex(c2) }, title: 'Segundo color' }),
        btn('Fijar como segundo', () => { App.color2 = App.color.slice(); LS.set('color2', App.color2); upd(); }, 'sm'));
      har.replaceChildren(...[[0.5, 'Complementario'], [1 / 12, 'Análogo'], [-1 / 12, 'Análogo'], [1 / 3, 'Tríada'], [-1 / 3, 'Tríada'], [5 / 12, 'Complementario dividido'], [-5 / 12, 'Complementario dividido']]
        .map(([d, n]) => chip(rgb2hex(hsv2rgb(h[0] + d, h[1], h[2])), n)));
      const A = c.map(v => Math.round(v * 255)), B = c2.map(v => Math.round(v * 255));
      mixr.replaceChildren(...[1, 2, 3, 4, 5, 6, 7].map(i => { const m = mixbox.lerp(A, B, i / 8); return chip(rgb2hex([m[0] / 255, m[1] / 255, m[2] / 255]), 'Mezcla ' + Math.round(i / 8 * 100) + ' %'); }));
    };
    const updP = () => {
      pals.replaceChildren(...Mine.palettes.map((p, i) => el('div', { class: 'pal' }, el('div', { class: 'palh' }, el('b', {}, p.name), btn('Borrar', () => { Mine.delPalette(i); updP(); }, 'sm dng')), el('div', { class: 'swrow' }, p.colors.map(h => chip(h))))),
        el('div', { class: 'acts in' },
          btn('Guardar recientes como paleta', () => { if (!App.recents.length) { UI.toast('Aún no hay colores recientes.'); return; } UI.askName('Paleta nueva', 'Nombre de la paleta', 'Mi paleta', n => { Mine.savePalette(n, App.recents); UI.openPanel('color'); }); }, 'sm'),
          btn('Paleta desde una foto', async () => { const f = await pickFile('image/*'); if (!f) return; try { const cols = await Mine.paletteFromImage(f, 8); Mine.savePalette((f.name || 'Foto').replace(/\.[^.]+$/, ''), cols); updP(); UI.toast('Paleta creada con los colores de la foto'); } catch (e) { UI.toast('No se pudo leer la foto.'); } }, 'sm')));
    };
    const frag = [el('h3', {}, 'Dos colores'), two, el('h3', {}, 'Armonías del color actual'), har, el('h3', {}, 'Mezcla de pigmento entre los dos colores'), mixr];
    frag.forEach(n => sc.insertBefore(n, anchor));
    sc.appendChild(el('h3', {}, 'Mis paletas')); sc.appendChild(pals);
    const prev = UI._colorSync; UI._colorSync = () => { if (prev) prev(); upd(); };
    upd(); updP();
    return root;
  };
}

// ----- capas: bloqueo, recorte y máscaras -----
{
  const base = UI.p_layers;
  UI.p_layers = () => {
    const root = base(), P = App.painter, A = P.active, L = P.layers[A], props = root.querySelector('.lprops');
    const re = () => { UI.refreshPanel(); requestFrame(); };
    props.appendChild(el('div', { class: 'ckrow' },
      (() => { const c = el('input', { type: 'checkbox', id: 'llock', checked: L.lock, onchange: () => { P.setLayerProp(A, 'lock', c.checked); re(); } }); return el('label', { class: 'ck', for: 'llock' }, c, 'Bloquear transparencia'); })(),
      (() => { const c = el('input', { type: 'checkbox', id: 'lclip', checked: L.clip, disabled: A === 0, onchange: () => { P.setLayerProp(A, 'clip', c.checked); re(); } }); return el('label', { class: 'ck', for: 'lclip' }, c, 'Recortar a la capa de abajo'); })()));
    props.appendChild(el('div', { class: 'acts in' }, L.maskL ? [
      btn(P.maskEdit ? 'Volver a pintar la capa' : 'Pintar en la máscara', () => { P.maskEdit = !P.maskEdit; UI.toast(P.maskEdit ? 'Pintar oculta, borrar revela.' : 'Pintas de nuevo en la capa.', 2600); re(); }, P.maskEdit ? 'pri sm' : 'sm'),
      btn(L.maskOn ? 'Desactivar máscara' : 'Activar máscara', () => { P.setLayerProp(A, 'maskOn', !L.maskOn); re(); }, 'sm'),
      btn('Aplicar máscara', () => { P.removeMask(A, true); re(); }, 'sm'), btn('Quitar máscara', () => { P.removeMask(A, false); re(); }, 'sm dng')]
      : btn('Añadir máscara', () => { P.addMask(A); P.maskEdit = true; UI.toast('Máscara lista: pintar oculta, borrar revela.', 3000); re(); }, 'sm')));
    return root;
  };
}

// ----- lienzos: superficies propias -----
{
  const base = UI.p_surface;
  UI.p_surface = () => {
    const root = base(), sc = root.querySelector('.scroll'), P = App.painter;
    const mine = SURFACE_BY_ID[P.paper.id] && SURFACE_BY_ID[P.paper.id].mine;
    sc.appendChild(el('h3', {}, 'Superficies propias'));
    sc.appendChild(el('div', { class: 'acts in' },
      btn('Crear una desde una foto', async () => {
        const f = await pickFile('image/*'); if (!f) return;
        try { UI.toast('Creando la superficie…', 4000); const s = await Mine.surfFromImage(f, (f.name || 'Mi superficie').replace(/\.[^.]+$/, '')); P.setSurface(s); P._changed(); UI.refreshPanel(); UI.toast('Superficie creada y aplicada'); } catch (e) { UI.toast('No se pudo leer la foto.', 3000); }
      }, 'sm'),
      mine ? btn('Borrar la superficie actual', async () => { const id = P.paper.id; P.setSurface(SURFACE_BY_ID['lino-medio']); P._changed(); await Mine.delSurf(id); UI.refreshPanel(); }, 'sm dng') : null,
      btn('Luz y acabado', () => UI.openPanel('finish'), 'sm'),
      btn('Secar el papel', () => { P.dryPaper(); requestFrame(); UI.toast('Papel seco: la acuarela ya no se corre.'); }, 'sm')));
    return root;
  };
}
