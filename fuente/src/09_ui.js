// ---------- interfaz ----------
const ICON = {
  gallery: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  undo: '<path d="M8 6L3.5 10.5 8 15"/><path d="M3.5 10.5H14a5.5 5.5 0 0 1 0 11h-3"/>',
  redo: '<path d="M16 6l4.5 4.5L16 15"/><path d="M20.5 10.5H10a5.5 5.5 0 0 0 0 11h3"/>',
  brush: '<path d="M14.5 4.5l5 5L11 18l-5-5z"/><path d="M6 13c-2.3 1-2.9 3.4-3.1 7.1 3.6-.2 6-.8 7.1-3.1"/>',
  smudge: '<path d="M12 3.5c3.5 4.2 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 2.5-6.8 6-11z"/>',
  eraser: '<path d="M9 19.5h10.5"/><path d="M4.7 14.4l8.9-8.9a2 2 0 0 1 2.8 0l3.1 3.1a2 2 0 0 1 0 2.8l-8.1 8.1H8.2l-3.5-3.5a1.1 1.1 0 0 1 0-1.6z"/>',
  pick: '<path d="M12.6 7.4l-8.1 8.1V19H8l8.1-8.1"/><path d="M11.2 6l6.8 6.8"/><path d="M15.2 4a2.4 2.4 0 0 1 3.4 0l1.4 1.4a2.4 2.4 0 0 1 0 3.4l-2 2-4.8-4.8z"/>',
  lib: '<path d="M4 7c3-2.5 5 2.5 8 0s5 2.5 8 0"/><path d="M4 12c3-2.5 5 2.5 8 0s5 2.5 8 0"/><path d="M4 17c3-2.5 5 2.5 8 0s5 2.5 8 0"/>',
  surface: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>',
  layers: '<path d="M12 4l8.5 4.5L12 13 3.5 8.5z"/><path d="M4 12.5l8 4.2 8-4.2"/><path d="M4 16.3l8 4.2 8-4.2"/>',
  more: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeoff: '<path d="M4 4l16 16"/><path d="M9.6 5.9c.8-.3 1.6-.4 2.4-.4 6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.8M6.2 7.6A17 17 0 0 0 2.5 12S6 18.5 12 18.5c1.2 0 2.3-.2 3.3-.6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>'
};
const svg = n => '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[n] + '</svg>';

const PIGMENTS = [
  ['Blanco de titanio', '#f9faf9'], ['Amarillo de cadmio', '#feec00'], ['Amarillo Hansa', '#fcd300'], ['Naranja de cadmio', '#ff6900'],
  ['Rojo de cadmio', '#ff2702'], ['Magenta quinacridona', '#80022e'], ['Violeta de cobalto', '#4e0042'], ['Azul ultramar', '#190059'],
  ['Azul cobalto', '#002185'], ['Azul ftalo', '#0d1b44'], ['Verde ftalo', '#003c32'], ['Verde permanente', '#076d16'],
  ['Verde vejiga', '#6b9404'], ['Siena tostada', '#7b4800'], ['Ocre amarillo', '#c79a3a'], ['Sombra tostada', '#4a2e1c'],
  ['Carmín', '#8c1c2a'], ['Gris de Payne', '#3b4652'], ['Negro marfil', '#191919'], ['Carne clara', '#e8b796'],
  ['Turquesa', '#1c8a8a'], ['Rosa', '#e58aa5'], ['Gris neutro', '#8a8a86'], ['Marfil', '#efe6d2']
];

const UI = { panel: null, panelName: null };

UI.toast = (msg, ms) => {
  const t = $('#toast'); t.textContent = msg; t.hidden = false; t.classList.add('on');
  clearTimeout(UI._tt); UI._tt = setTimeout(() => { t.classList.remove('on'); t.hidden = true; }, ms || 1500);
};

UI.build = () => {
  const tb = (id, ic, label, fn) => el('button', { class: 'tb', id: 'tb-' + id, type: 'button', 'aria-label': label, onclick: fn },
    el('span', { class: 'ic', html: svg(ic) }), el('span', { class: 'lb' }, label));
  const top = $('#top');
  top.append(
    el('div', { class: 'grp' },
      tb('gallery', 'gallery', 'Galería', () => UI.openGallery()),
      tb('undo', 'undo', 'Deshacer', () => { App.painter.doUndo(); requestFrame(); }),
      tb('redo', 'redo', 'Rehacer', () => { App.painter.doRedo(); requestFrame(); })),
    el('button', { class: 'docname', id: 'docname', type: 'button', onclick: () => UI.rename() }, ''),
    el('div', { class: 'grp' },
      tb('paint', 'brush', 'Pincel', () => App.tool === 'paint' ? UI.togglePanel('brushes') : App.setTool('paint')),
      tb('smudge', 'smudge', 'Difuminar', () => App.tool === 'smudge' ? UI.togglePanel('brushes') : App.setTool('smudge')),
      tb('erase', 'eraser', 'Borrar', () => App.tool === 'erase' ? UI.togglePanel('brushes') : App.setTool('erase')),
      tb('pick', 'pick', 'Gotero', () => App.setTool(App.tool === 'pick' ? App.prevTool : 'pick'))),
    el('div', { class: 'grp' },
      tb('brushes', 'lib', 'Pinceles', () => UI.togglePanel('brushes')),
      tb('surface', 'surface', 'Lienzo', () => UI.togglePanel('surface')),
      tb('layers', 'layers', 'Capas', () => UI.togglePanel('layers')),
      el('button', { class: 'tb', id: 'tb-color', type: 'button', 'aria-label': 'Color', onclick: () => UI.togglePanel('color') },
        el('span', { class: 'swatch', id: 'swatch' }), el('span', { class: 'lb' }, 'Color')),
      tb('menu', 'more', 'Más', () => UI.togglePanel('menu'))));

  // deslizadores laterales
  const vs = (id, label, get, set, fmt) => {
    const fill = el('div', { class: 'vfill' }), val = el('div', { class: 'vval' }), track = el('div', { class: 'vtrack' }, fill);
    const box = el('div', { class: 'vs', id }, val, track, el('div', { class: 'vlab' }, label));
    const upd = () => { const v = clamp(get(), 0, 1); fill.style.height = (v * 100) + '%'; val.textContent = fmt(); };
    const at = e => { const r = track.getBoundingClientRect(); set(clamp(1 - (e.clientY - r.top) / r.height, 0, 1)); upd(); UI.syncCursor(); };
    track.addEventListener('pointerdown', e => { e.preventDefault(); track.setPointerCapture(e.pointerId); track._on = true; at(e); });
    track.addEventListener('pointermove', e => { if (track._on) at(e); });
    const off = () => { track._on = false; };
    track.addEventListener('pointerup', off); track.addEventListener('pointercancel', off);
    box._upd = upd; return box;
  };
  const LG = Math.log(600);
  $('#side').append(
    vs('vs-size', 'Tamaño', () => Math.log(App.curBrush().size) / LG, v => App.setOv('size', Math.max(1, Math.round(Math.exp(v * LG) * 10) / 10)), () => { const s = App.curBrush().size; return s < 10 ? s.toFixed(1) : Math.round(s); }),
    vs('vs-op', 'Opacidad', () => App.curBrush().op, v => App.setOv('op', Math.max(0.02, Math.round(v * 100) / 100)), () => Math.round(App.curBrush().op * 100) + '%'));
  $('#panel').addEventListener('pointerdown', e => e.stopPropagation());
  UI.syncTools(); UI.syncColor();
};

UI.syncSide = () => { const a = $('#vs-size'), b = $('#vs-op'); if (a) a._upd(); if (b) b._upd(); };
UI.syncTools = () => {
  ['paint', 'smudge', 'erase', 'pick'].forEach(t => { const e = $('#tb-' + t); if (e) e.classList.toggle('on', App.tool === t); });
  UI.syncSide(); UI.syncCursor();
  if (UI.panelName === 'brushes') UI.refreshPanel();
};
UI.syncColor = () => {
  const s = $('#swatch'); if (s) s.style.background = rgb2hex(App.color);
  if (UI._colorSync) UI._colorSync();
};
UI.onChange = () => {
  const P = App.painter; if (!P) return;
  const u = $('#tb-undo'), r = $('#tb-redo');
  if (u) u.classList.toggle('dim', !P.undo.length); if (r) r.classList.toggle('dim', !P.redo.length);
  const dn = $('#docname'); if (dn && App.doc) dn.textContent = App.doc.name;
  if (UI.panelName === 'layers') { clearTimeout(UI._lt); UI._lt = setTimeout(() => { if (UI.panelName === 'layers') UI.refreshPanel(); }, 120); }
  requestFrame();
};

// cursor del pincel
UI.moveCursor = (x, y) => { UI._cx = x; UI._cy = y; UI.syncCursor(true); };
UI.hideCursor = () => { $('#cursor').style.display = 'none'; };
UI.syncCursor = show => {
  const c = $('#cursor'); if (!c || UI._cx == null) return;
  if (show) c.style.display = 'block';
  const d = Math.max(4, App.curBrush().size * App.view.s);
  c.style.width = c.style.height = d + 'px'; c.style.transform = 'translate(' + (UI._cx - d / 2) + 'px,' + (UI._cy - d / 2) + 'px)';
};
UI.showLoupe = (x, y, c) => { const l = $('#loupe'); l.style.display = 'block'; l.style.transform = 'translate(' + (x - 34) + 'px,' + (y - 96) + 'px)'; l.style.background = rgb2hex(c); };
UI.hideLoupe = () => { $('#loupe').style.display = 'none'; };

// ----- paneles -----
UI.closePanel = () => { const p = $('#panel'); if (!p.hidden) { p.hidden = true; p.replaceChildren(); UI.panelName = null; UI._colorSync = null; document.querySelectorAll('.tb.open').forEach(e => e.classList.remove('open')); } };
UI.togglePanel = name => { if (UI.panelName === name) UI.closePanel(); else UI.openPanel(name); };
UI.openPanel = name => {
  UI.closePanel(); UI.panelName = name;
  const p = $('#panel'); p.hidden = false; p.className = 'panel p-' + name;
  p.replaceChildren(UI['p_' + name]());
  const b = $('#tb-' + (name === 'menu' ? 'menu' : name)); if (b) b.classList.add('open');
};
UI.refreshPanel = () => {
  if (!UI.panelName) return;
  const p = $('#panel'), sc = p.querySelector('.scroll'), y = sc ? sc.scrollTop : 0;
  p.replaceChildren(UI['p_' + UI.panelName]());
  const s2 = p.querySelector('.scroll'); if (s2) s2.scrollTop = y;
};
const head = (t, sub) => el('div', { class: 'phead' }, el('h2', {}, t), sub ? el('span', { class: 'sub' }, sub) : null,
  el('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', html: svg('close'), onclick: () => UI.closePanel() }));
let _sid = 0;
const slider = (label, val, min, max, step, on, fmt) => {
  const id = 'sl' + (++_sid), out = el('output', { for: id }, fmt(val));
  const inp = el('input', { type: 'range', id, min, max, step, value: val, oninput: () => { const v = parseFloat(inp.value); out.textContent = fmt(v); on(v); } });
  return el('div', { class: 'row' }, el('label', { for: id }, label), out, inp);
};
const pct = v => Math.round(v * 100) + '%';

UI.p_brushes = () => {
  const cur = App.brushId(), cb = BRUSH_BY_ID[cur];
  const cat = App.brushCat || cb.cat;
  const chips = el('div', { class: 'chips' }, BRUSH_CATS.map(([id, nm]) =>
    el('button', { class: 'chip' + (id === cat ? ' on' : ''), type: 'button', onclick: () => { App.brushCat = id; UI._keepScroll = true; UI.refreshPanel(); $('#panel .scroll').scrollTop = 0; } }, nm)));
  const list = el('div', { class: 'blist' }, BRUSHES.filter(b => b.cat === cat).map(b => {
    const im = el('img', { class: 'bpv', alt: '', width: PV_W, height: PV_H }); queuePreview(im, b);
    return el('button', { class: 'bitem' + (b.id === cur ? ' on' : ''), type: 'button', onclick: () => { App.brushCat = b.cat; UI._keepScroll = true; App.setBrush(b.id); } }, im, el('span', {}, b.name));
  }));
  const b = App.curBrush(), S = (k, label, min, max, step, fmt) => slider(label, b[k], min, max, step, v => { App.setOv(k, v); UI.syncSide(); }, fmt || pct);
  const rows = [S('flow', 'Flujo', 0.01, 1, 0.01), S('sp', 'Espaciado', 0.02, 2, 0.01), S('smooth', 'Suavizado del trazo', 0, 0.95, 0.01),
    S('grain', 'Grano del lienzo', 0, 1, 0.01), S('sizeP', 'Presión cambia tamaño', 0, 1, 0.01), S('flowP', 'Presión cambia densidad', 0, 1, 0.01)];
  if (b.tip === 0) rows.unshift(S('hard', 'Dureza del borde', 0, 0.98, 0.01));
  if (b.eng === 'wet') rows.push(S('load', 'Carga de pintura', 0, 1, 0.01), S('pick', 'Recoge color del lienzo', 0, 0.8, 0.01), S('imp', 'Relieve', 0, 1, 0.01));
  if (b.eng === 'wc') rows.push(S('diff', 'Difusión del agua', 0, 30, 1, v => String(Math.round(v))), S('edge', 'Borde húmedo', 0, 2, 0.05, v => v.toFixed(2)), S('gran', 'Granulado', 0, 1.5, 0.05, v => v.toFixed(2)));
  const det = el('details', { class: 'bset', open: UI._bsetOpen || undefined, ontoggle: e => { UI._bsetOpen = e.target.open; } },
    el('summary', {}, 'Ajustes de «' + cb.name + '»'), rows,
    el('button', { class: 'btn', type: 'button', onclick: () => { delete App.ov[cur]; LS.set('ov', App.ov); UI.syncSide(); UI.refreshPanel(); } }, 'Restablecer este pincel'));
  setTimeout(() => { const on = chips.querySelector('.on'); if (on && chips.isConnected) chips.scrollLeft = Math.max(0, on.offsetLeft - chips.offsetLeft - 40); const bo = list.querySelector('.on'), sc = list.parentNode; if (bo && sc && !UI._keepScroll) sc.scrollTop = Math.max(0, bo.offsetTop - sc.offsetTop - 60); UI._keepScroll = false; }, 0);
  return el('div', { class: 'pwrap' }, head('Pinceles', BRUSHES.length + ' en ' + BRUSH_CATS.length + ' familias'), chips, el('div', { class: 'scroll' }, list), det);
};

UI.p_surface = () => {
  const P = App.painter, cur = P.paper.id;
  const groups = SURFACE_GROUPS.map(([gid, gname]) => el('section', {}, el('h3', {}, gname),
    el('div', { class: 'sgrid' }, SURFACES.filter(s => s.cat === gid).map(s => {
      const cell = el('button', { class: 'scell' + (s.id === cur ? ' on' : ''), type: 'button', onclick: () => { P.setSurface(s, { keepColor: UI._keepPaperColor }); App.doc.touched = true; P._changed(); UI.refreshPanel(); } },
        el('span', { class: 'sth' }), el('span', { class: 'snm' }, s.name));
      UI.lazySurface(cell.firstChild, s);
      return cell;
    }))));
  const sw = (hex, name) => el('button', { class: 'pc', type: 'button', title: name, 'aria-label': name, style: { background: hex }, onclick: () => { P.setPaperColor(hex2rgb(hex)); UI._keepPaperColor = true; P._changed(); } });
  const tune = el('div', { class: 'tune' },
    el('h3', {}, 'Color del soporte'),
    el('div', { class: 'pcs' },
      el('button', { class: 'btn sm', type: 'button', onclick: () => { P.setPaperColor(hex2rgb(SURFACE_BY_ID[cur].color)); UI._keepPaperColor = false; P._changed(); } }, 'Original'),
      sw('#f6f1e6', 'Crema'), sw('#e8dcc3', 'Arena'), sw('#cdbb9a', 'Tostado'), sw('#9a9a96', 'Gris'), sw('#4a4e52', 'Pizarra'), sw('#1d1c1b', 'Negro'),
      el('button', { class: 'btn sm', type: 'button', onclick: () => { P.setPaperColor(App.color.slice()); UI._keepPaperColor = true; P._changed(); } }, 'Usar mi color')),
    slider('Tamaño del grano', P.paper.scale, 0.5, 3, 0.05, v => { P.setPaperTuning(v, P.paper.relScale); P._changed(); }, v => v.toFixed(2) + '×'),
    slider('Relieve a la vista', P.paper.relScale, 0, 2.5, 0.05, v => { P.setPaperTuning(P.paper.scale, v); P._changed(); }, v => v.toFixed(2) + '×'));
  return el('div', { class: 'pwrap' }, head('Lienzos y papeles', SURFACES.length + ' superficies'), el('div', { class: 'scroll' }, groups, tune));
};
UI.lazySurface = (node, s) => {
  UI._sth = UI._sth || {};
  const put = () => { node.style.backgroundImage = 'url(' + UI._sth[s.id] + ')'; };
  if (UI._sth[s.id]) return put();
  UI._sq = UI._sq || []; UI._sq.push([node, s]);
  if (UI._sRun) return; UI._sRun = true;
  const pump = () => {
    const it = UI._sq.shift(); if (!it) { UI._sRun = false; return; }
    const [n, ss] = it;
    if (!UI._sth[ss.id]) UI._sth[ss.id] = surfaceThumb(ss, 112).toDataURL('image/jpeg', 0.85);
    n.style.backgroundImage = 'url(' + UI._sth[ss.id] + ')';
    setTimeout(pump, 0);
  };
  setTimeout(pump, 20);
};

UI.p_layers = () => {
  const P = App.painter, A = P.active, L = P.layers[A];
  const rows = P.layers.map((l, i) => {
    const th = el('canvas', { class: 'lth', width: 96, height: Math.max(8, Math.round(96 * P.h / P.w)) });
    try { th.getContext('2d').putImageData(P.layerThumb(l, th.width, th.height), 0, 0); } catch (_) { }
    return el('div', { class: 'lrow' + (i === A ? ' on' : '') + (l.visible ? '' : ' off'), onclick: () => { P.setActive(i); UI.refreshPanel(); } },
      el('button', { class: 'eye', type: 'button', 'aria-label': l.visible ? 'Ocultar capa' : 'Mostrar capa', html: svg(l.visible ? 'eye' : 'eyeoff'), onclick: e => { e.stopPropagation(); P.setLayerProp(i, 'visible', !l.visible); UI.refreshPanel(); } }),
      th,
      el('div', { class: 'lmeta' }, el('span', { class: 'lname' }, l.name), el('span', { class: 'lsub' }, BLEND_NAMES[l.blend] + ' · ' + pct(l.opacity) + (l.h ? ' · relieve' : ''))));
  }).reverse();
  const act = (label, fn, dis) => el('button', { class: 'btn sm', type: 'button', disabled: !!dis, onclick: () => { fn(); UI.refreshPanel(); requestFrame(); } }, label);
  const nameIn = el('input', { type: 'text', id: 'lname', value: L.name, maxLength: 40, onchange: () => { P.setLayerProp(A, 'name', nameIn.value.trim() || L.name); UI.refreshPanel(); } });
  const sel = el('select', { id: 'lblend', onchange: () => { P.setLayerProp(A, 'blend', parseInt(sel.value, 10)); } }, BLEND_NAMES.map((n, i) => el('option', { value: i, selected: i === L.blend }, n)));
  return el('div', { class: 'pwrap' }, head('Capas', P.layers.length + ' de ' + P.maxLayers),
    el('div', { class: 'acts' },
      act('Nueva', () => { if (!P.addLayer()) UI.toast('Límite de capas para este tamaño de lienzo'); }),
      act('Duplicar', () => { if (!P.duplicateLayer(A)) UI.toast('Límite de capas para este tamaño de lienzo'); }),
      act('Subir', () => P.moveLayer(A, 1), A >= P.layers.length - 1), act('Bajar', () => P.moveLayer(A, -1), A <= 0),
      act('Combinar con la de abajo', () => P.mergeDown(A), A <= 0), act('Vaciar', () => P.clearLayer(A)), act('Eliminar', () => P.deleteLayer(A))),
    el('div', { class: 'scroll' }, rows),
    el('div', { class: 'lprops' },
      el('div', { class: 'row' }, el('label', { for: 'lname' }, 'Nombre'), nameIn),
      el('div', { class: 'row' }, el('label', { for: 'lblend' }, 'Fusión'), sel),
      slider('Opacidad de la capa', L.opacity, 0, 1, 0.01, v => { L.opacity = v; P.dirty = P.full(); App.doc.touched = true; scheduleSave(); requestFrame(); }, pct)));
};

UI.p_color = () => {
  let hsv = rgb2hsv(App.color[0], App.color[1], App.color[2]);
  const W = 300, H = 190;
  const sv = el('canvas', { class: 'sv', width: W, height: H }), hue = el('canvas', { class: 'hue', width: W, height: 26 });
  const hex = el('input', { type: 'text', id: 'hex', value: rgb2hex(App.color), maxLength: 7, spellcheck: false, autocapitalize: 'off', autocomplete: 'off' });
  const now = el('span', { class: 'nowc' });
  const draw = () => {
    const c = sv.getContext('2d'), base = hsv2rgb(hsv[0], 1, 1);
    c.fillStyle = rgb2hex(base); c.fillRect(0, 0, W, H);
    let g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const x = hsv[1] * W, y = (1 - hsv[2]) * H;
    c.lineWidth = 2; c.strokeStyle = hsv[2] > 0.5 ? '#000' : '#fff'; c.beginPath(); c.arc(x, y, 8, 0, TAU); c.stroke();
    const h = hue.getContext('2d'); g = h.createLinearGradient(0, 0, W, 0);
    for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, rgb2hex(hsv2rgb(i / 6, 1, 1)));
    h.fillStyle = g; h.fillRect(0, 0, W, 26); h.lineWidth = 3; h.strokeStyle = '#fff'; h.strokeRect(clamp(hsv[0] * W - 4, 1, W - 9), 1.5, 8, 23);
    h.lineWidth = 1; h.strokeStyle = '#000'; h.strokeRect(clamp(hsv[0] * W - 5.5, 0, W - 11), 0.5, 11, 25);
    now.style.background = rgb2hex(App.color);
  };
  const push = () => { App.setColor(hsv2rgb(hsv[0], hsv[1], hsv[2])); };
  const drag = (node, fn) => {
    node.addEventListener('pointerdown', e => { e.preventDefault(); node.setPointerCapture(e.pointerId); node._on = true; fn(e); });
    node.addEventListener('pointermove', e => { if (node._on) fn(e); });
    const off = () => { if (node._on) { node._on = false; App.remember(); UI.refreshRecents && UI.refreshRecents(); } };
    node.addEventListener('pointerup', off); node.addEventListener('pointercancel', off);
  };
  drag(sv, e => { const r = sv.getBoundingClientRect(); hsv[1] = clamp((e.clientX - r.left) / r.width, 0, 1); hsv[2] = clamp(1 - (e.clientY - r.top) / r.height, 0, 1); push(); });
  drag(hue, e => { const r = hue.getBoundingClientRect(); hsv[0] = clamp((e.clientX - r.left) / r.width, 0, 0.9999); push(); });
  hex.addEventListener('change', () => { const c = hex2rgb(hex.value); if (c) App.setColor(c, true); else hex.value = rgb2hex(App.color); });
  const rec = el('div', { class: 'swrow', id: 'recents' });
  const chip = (hx, name) => el('button', { class: 'pc', type: 'button', title: name || hx, 'aria-label': name || hx, style: { background: hx }, onclick: () => App.setColor(hex2rgb(hx), true) });
  UI.refreshRecents = () => { rec.replaceChildren(...(App.recents.length ? App.recents.map(h => chip(h)) : [el('span', { class: 'hint' }, 'Aquí aparecen los colores que uses.')])); };
  UI.refreshRecents();
  UI._colorSync = () => {
    const n = rgb2hsv(App.color[0], App.color[1], App.color[2]);
    const same = hsv2rgb(hsv[0], hsv[1], hsv[2]).every((v, i) => Math.abs(v - App.color[i]) < 0.004);
    if (!same) { if (n[1] < 0.001 || n[2] < 0.001) n[0] = hsv[0]; hsv = n; }
    if (document.activeElement !== hex) hex.value = rgb2hex(App.color);
    draw();
  };
  draw();
  return el('div', { class: 'pwrap' }, head('Color'),
    el('div', { class: 'scroll' }, sv, hue,
      el('div', { class: 'row hexrow' }, now, el('label', { for: 'hex' }, 'Código'), hex),
      el('h3', {}, 'Recientes'), rec,
      el('h3', {}, 'Pigmentos'), el('div', { class: 'swrow' }, PIGMENTS.map(p => chip(p[1], p[0]))),
      el('p', { class: 'hint' }, 'Los óleos, acrílicos, gouaches y acuarelas mezclan como pigmento real: azul con amarillo da verde.')));
};

UI.p_menu = () => {
  const P = App.painter;
  const item = (label, sub, fn) => el('button', { class: 'mitem', type: 'button', onclick: fn }, el('span', {}, label, sub ? el('small', {}, sub) : null));
  const tog = (id, label, sub, on, fn) => {
    const cb = el('input', { type: 'checkbox', id, checked: on, onchange: () => fn(cb.checked) });
    return el('label', { class: 'mitem tog', for: id }, el('span', {}, label, sub ? el('small', {}, sub) : null), cb);
  };
  return el('div', { class: 'pwrap' }, head('Más'),
    el('div', { class: 'scroll' },
      item('Nuevo lienzo', 'Elige tamaño y superficie', () => { UI.closePanel(); UI.newDialog(); }),
      item('Exportar como PNG', P.w + ' × ' + P.h + ' px, con la textura del lienzo', () => { UI.closePanel(); UI.exportPNG(true); }),
      item('Exportar PNG sin relieve', 'Colores planos, sin la luz del lienzo', () => { UI.closePanel(); UI.exportPNG(false); }),
      item('Ajustar a la pantalla', 'Centra el lienzo y quita el giro', () => { fitView(); UI.closePanel(); }),
      tog('t-finger', 'Dibujar con el dedo', 'Apagado: un dedo mueve el lienzo y solo pinta el lápiz', App.set.finger, v => { App.set.finger = v; LS.set('set', App.set); }),
      tog('t-relief', 'Mostrar relieve y luz', 'Textura del lienzo y empaste iluminados', App.set.relief, v => { App.set.relief = v; LS.set('set', App.set); P.showRelief = v; requestFrame(); }),
      el('div', { class: 'about' },
        el('h3', {}, 'Gestos'),
        el('p', {}, 'Dos dedos: mover, acercar y girar. Toque con dos dedos: deshacer. Toque con tres dedos: rehacer. Mantener un dedo quieto: tomar el color.'),
        el('h3', {}, 'Guardado'),
        el('p', {}, Store.ok ? 'Tus dibujos se guardan solos en este dispositivo y aparecen en la Galería. Exporta a PNG lo que quieras conservar fuera de esta app.' : 'Este navegador no permite guardar aquí. Exporta a PNG antes de cerrar.'),
        el('h3', {}, 'Créditos'),
        el('p', {}, 'Trazo ' + (window.__VER || '') + '. La mezcla de pigmentos usa Mixbox 2.0, © 2022 Secret Weapons (Šárka Sochorová y Ondřej Jamriška), con licencia CC BY-NC 4.0: uso personal y no comercial.'))));
};

// ----- diálogos -----
UI.modal = (title, body, actions) => {
  const ov = $('#overlay');
  const close = () => { ov.hidden = true; ov.replaceChildren(); };
  const box = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    el('div', { class: 'phead' }, el('h2', {}, title), el('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', html: svg('close'), onclick: close })),
    el('div', { class: 'mbody' }, body),
    actions && actions.length ? el('div', { class: 'mact' }, actions.map(a => el('button', { class: 'btn' + (a.primary ? ' pri' : '') + (a.danger ? ' dng' : ''), type: 'button', onclick: () => { if (a.fn() !== false) close(); } }, a.label))) : null);
  ov.replaceChildren(box); ov.hidden = false;
  return close;
};
UI.rename = () => {
  const inp = el('input', { type: 'text', id: 'rn', value: App.doc.name, maxLength: 60 });
  UI.modal('Nombre del dibujo', el('div', { class: 'row' }, el('label', { for: 'rn' }, 'Nombre'), inp),
    [{ label: 'Cancelar', fn: () => { } }, { label: 'Guardar', primary: true, fn: () => { App.doc.name = inp.value.trim() || 'Sin título'; App.doc.touched = true; scheduleSave(300); UI.onChange(); } }]);
  setTimeout(() => inp.focus(), 50);
};
UI.newDialog = () => {
  const d = Math.min(window.devicePixelRatio || 1, 2), sw = Math.round(Math.max(App.cv.clientWidth, App.cv.clientHeight) * d), sh = Math.round(Math.min(App.cv.clientWidth, App.cv.clientHeight) * d);
  const sizes = [['Pantalla horizontal', clamp(sw, 1200, 2732), clamp(sh, 900, 2048)], ['Pantalla vertical', clamp(sh, 900, 2048), clamp(sw, 1200, 2732)],
    ['Cuadrado 2048', 2048, 2048], ['Apaisado 3000 × 2000', 3000, 2000], ['Retrato 2000 × 3000', 2000, 3000], ['Panorámico 3200 × 1600', 3200, 1600],
    ['A4 para imprimir, 300 ppp', 2480, 3508], ['A4 apaisado, 300 ppp', 3508, 2480], ['Carta para imprimir, 300 ppp', 2550, 3300], ['A5 para imprimir, 300 ppp', 1748, 2480], ['A3 para imprimir, 200 ppp', 2339, 3307]];
  let pick = 0;
  const name = el('input', { type: 'text', id: 'nd-name', value: 'Sin título', maxLength: 60 });
  const sz = el('div', { class: 'opts' }, sizes.map((s, i) => el('button', { class: 'opt' + (i === 0 ? ' on' : ''), type: 'button', onclick: e => { pick = i; sz.querySelectorAll('.opt').forEach(o => o.classList.remove('on')); e.currentTarget.classList.add('on'); } }, el('b', {}, s[0]), el('small', {}, s[1] + ' × ' + s[2] + ' px'))));
  const surf = el('select', { id: 'nd-surf' }, SURFACE_GROUPS.map(([gid, gn]) => el('optgroup', { label: gn }, SURFACES.filter(s => s.cat === gid).map(s => el('option', { value: s.id, selected: s.id === App.painter.paper.id }, s.name)))));
  UI.modal('Nuevo lienzo', [el('div', { class: 'row' }, el('label', { for: 'nd-name' }, 'Nombre'), name), el('h3', {}, 'Tamaño'), sz,
    el('div', { class: 'row' }, el('label', { for: 'nd-surf' }, 'Superficie'), surf),
    el('p', { class: 'hint' }, 'Los tamaños para imprimir son grandes: admiten menos capas. El dibujo actual queda guardado en la Galería.')],
    [{ label: 'Cancelar', fn: () => { } }, { label: 'Crear lienzo', primary: true, fn: () => { const s = sizes[pick]; newDoc({ w: s[1], h: s[2], surface: surf.value, name: name.value.trim() || 'Sin título' }).catch(e => UI.toast('No se pudo crear: ' + e.message, 4000)); } }]);
};
UI.openGallery = async () => {
  UI.closePanel();
  await flushSave();
  const docs = await Store.list();
  const fmt = t => { try { return new Date(t).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (_) { return ''; } };
  let close;
  const cards = docs.map(d => {
    const card = el('div', { class: 'gcard' + (App.doc && d.id === App.doc.id ? ' on' : '') },
      el('button', { class: 'gimg', type: 'button', 'aria-label': 'Abrir ' + d.name, onclick: () => { close(); if (!App.doc || d.id !== App.doc.id) openDoc(d.id).catch(e => UI.toast('No se pudo abrir: ' + e.message, 4000)); } }, el('img', { src: d.thumb, alt: '' })),
      el('div', { class: 'gmeta' }, el('b', {}, d.name), el('small', {}, d.w + ' × ' + d.h + ' · ' + fmt(d.updated))),
      el('button', { class: 'btn sm dng', type: 'button', onclick: e => {
        const b = e.currentTarget;
        if (b.dataset.sure) { Store.del(d.id).then(() => { card.remove(); if (App.doc && d.id === App.doc.id) { App.doc.touched = false; LS.set('lastDoc', null); } }); }
        else { b.dataset.sure = '1'; b.textContent = 'Toca otra vez para borrar'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Borrar'; }, 3000); }
      } }, 'Borrar'));
    return card;
  });
  const body = docs.length ? el('div', { class: 'ggrid' }, cards)
    : el('p', { class: 'hint' }, Store.ok ? 'Todavía no hay dibujos guardados. En cuanto pintes algo, aparecerá aquí.' : 'Este navegador no permite guardar dibujos aquí.');
  close = UI.modal('Galería', body, [{ label: 'Nuevo lienzo', primary: true, fn: () => { setTimeout(UI.newDialog, 0); } }]);
  $('#overlay .modal').classList.add('wide');
};
UI.exportPNG = async relief => {
  const P = App.painter;
  UI.toast('Preparando imagen…', 4000);
  await new Promise(r => setTimeout(r, 30));
  try {
    const e = P.exportPixels(1, relief), blob = await pxToBlob(e.px, e.w, e.h);
    const fname = (App.doc.name || 'dibujo').replace(/[^\p{L}\p{N} _.-]+/gu, '').trim().slice(0, 60) || 'dibujo';
    const r = await deliverFile(blob, fname + '.png');
    if (r === 'view') {
      const url = URL.createObjectURL(blob);
      UI.modal('Tu imagen', [el('p', { class: 'hint' }, 'Mantén el dedo sobre la imagen y elige «Guardar en Fotos».'), el('img', { class: 'expimg', src: url, alt: 'Dibujo exportado' })], [{ label: 'Listo', primary: true, fn: () => { setTimeout(() => URL.revokeObjectURL(url), 500); } }]);
      $('#overlay .modal').classList.add('wide');
    } else if (r !== 'declined') UI.toast('Imagen lista');
    else UI.toast('Exportación cancelada');
  } catch (err) { UI.toast('No se pudo exportar: ' + err.message, 4000); }
};
