// ---------- interfaz 0.3: historial, versiones y lo demás que se añade en esta versión ----------
const fmtDate = ts => { const d = new Date(ts), p = n => String(n).padStart(2, '0'); return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };

// ----- historial visible -----
UI.p_history = () => {
  const P = App.painter, done = P.undo, todo = P.redo;
  const row = (e, n, cur, future) => el('button', { class: 'hrow' + (cur ? ' on' : '') + (future ? ' fut' : ''), type: 'button', onclick: () => { P.jump(n); requestFrame(); UI.refreshPanel(); } },
    el('span', { class: 'hn' }, String(n)), el('span', { class: 'hl' }, e ? e.label || 'Cambio' : 'Inicio'));
  const rows = [];
  for (let i = todo.length - 1, n = done.length + todo.length; i >= 0 && rows.length < 400; i--, n--) rows.unshift(row(todo[i], done.length + (todo.length - i), false, true));
  const fut = []; for (let i = todo.length - 1; i >= 0; i--) fut.push(row(todo[i], done.length + (todo.length - i), false, true));
  const past = []; for (let i = done.length - 1; i >= 0; i--) past.push(row(done[i], i + 1, i === done.length - 1, false));
  setTimeout(() => { const on = $('#panel .hrow.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'center' }); }, 0);
  return el('div', { class: 'pwrap' }, head('Historial', done.length + ' de ' + (done.length + todo.length) + ' pasos'), el('div', { class: 'scroll' },
    el('p', { class: 'hint' }, 'Toca un paso para volver a ese momento. Lo de arriba, en gris, se puede rehacer mientras no pintes de nuevo.'),
    el('div', { class: 'hlist' }, fut.reverse().reverse(), past, row(null, 0, done.length === 0, false))));
};

// ----- versiones del dibujo -----
UI.p_versions = () => {
  const list = el('div', { class: 'vlist' }, el('p', { class: 'hint' }, 'Cargando…'));
  const fill = async () => {
    let vs = []; try { vs = await Versions.list(); } catch (_) { }
    if (UI.panelName !== 'versions') return;
    list.replaceChildren(...(vs.length ? vs.map(v => el('div', { class: 'vitem' },
      el('img', { src: v.thumb, alt: '' }),
      el('div', { class: 'vinfo' }, el('b', {}, v.name), el('small', {}, fmtDate(v.ts) + ' · ' + (v.bytes / 1048576).toFixed(1) + ' MB'),
        el('div', { class: 'acts in' },
          btn('Abrir como copia', async () => { UI.closePanel(); UI.toast('Abriendo la versión…', 6000); try { UI.toast('Abierta: ' + await Versions.open(v.key), 3000); } catch (e) { UI.toast(e.message, 4000); } }, 'sm'),
          btn('Borrar', async () => { await Versions.del(v.key); fill(); }, 'sm dng'))))) : [el('p', { class: 'hint' }, 'Aún no hay versiones de este dibujo.')]));
  };
  fill();
  return el('div', { class: 'pwrap' }, head('Versiones'), el('div', { class: 'scroll' },
    el('p', { class: 'hint' }, 'Una versión es una foto completa del dibujo, con todas sus capas, a la que puedes volver. Se abre como un dibujo aparte y el actual no se toca.'),
    btn('Guardar una versión ahora', () => UI.askName('Versión nueva', 'Nombre de la versión', 'Versión ' + fmtDate(Date.now()), async n => { UI.toast('Guardando la versión…', 6000); try { await Versions.save(n); UI.toast('Versión guardada'); UI.openPanel('versions'); } catch (e) { UI.toast(e.message, 4000); } }), 'pri'),
    el('h3', {}, 'Guardadas'), list));
};
{
  const oc = UI.onChange;
  UI.onChange = () => { oc(); if (UI.panelName === 'history') { clearTimeout(UI._hT); UI._hT = setTimeout(() => { if (UI.panelName === 'history') UI.refreshPanel(); }, 120); } };
  UI.sticky.history = 1;
}

// ----- barra de contexto ampliable: cada función devuelve sus controles o null -----
const cTtl = s => el('b', { class: 'cttl' }, s);
const cSl = (label, val, min, max, step, on, fmt) => { const out = el('output', {}, fmt(val)), inp = el('input', { type: 'range', min, max, step, value: val, 'aria-label': label, oninput: () => { const v = parseFloat(inp.value); out.textContent = fmt(v); on(v); } }); return el('label', { class: 'cs' }, el('span', {}, label), inp, out); };
const cCk = (label, on, fn) => { const cb = el('input', { type: 'checkbox', checked: !!on, onchange: () => fn(cb.checked) }); return el('label', { class: 'ck' }, cb, label); };
{
  const sc = UI.syncCtx; UI.ctxExtra = []; UI.ctxAppend = [];
  UI.syncCtx = () => {
    sc(); const c = $('#ctx'); if (!c || !App.painter) return;
    for (const f of UI.ctxExtra) { const k = f(); if (k) { c.hidden = false; c.replaceChildren(...k.filter(Boolean)); return; } }
    if (!c.hidden) for (const f of UI.ctxAppend) { const k = f(); if (k) k.filter(Boolean).forEach(n => c.appendChild(n)); }      // botones extra, al final
  };
}

// ----- retocar el último trazo -----
UI.retouch = () => { if (Retouch.begin()) { UI.closePanel(); UI.syncCtx(); } };
UI.ctxExtra.push(() => {
  const s = Retouch.s; if (!s) return null;
  let t = 0; const go = () => { clearTimeout(t); t = setTimeout(() => { if (!Retouch.apply()) { Retouch.end(); UI.syncCtx(); } }, 50); };
  return [cTtl('Retocar el trazo'),
    cSl('Suavizar', s.smooth, 0, 1, 0.01, v => { s.smooth = v; s.line = false; go(); }, pct),
    cSl('Grosor', s.size, 0.4, 2.5, 0.01, v => { s.size = v; go(); }, pct),
    btn('Enderezar', () => { s.line = true; go(); }, 'sm'),
    btn('Usar el color actual', () => { s.color = App.color.slice(); go(); }, 'sm'),
    btn('Listo', () => { Retouch.end(); UI.syncCtx(); }, 'pri sm')];
});

// ----- vista previa del pincel al acercar el lápiz: tamaño, color, forma e inclinación -----
UI.moveCursor = (x, y, e) => {
  UI._cx = x; UI._cy = y;
  if (e) UI._ce = { pen: e.pointerType === 'pen', tx: e.tiltX || 0, ty: e.tiltY || 0, alt: e.altitudeAngle, az: e.azimuthAngle, tw: e.twist || 0 };
  UI.syncCursor(true);
};
UI.syncCursor = show => {
  const c = $('#cursor'); if (!c || UI._cx == null) return;
  if (show) c.style.display = 'block';
  const b = App.curBrush(), d = Math.max(4, b.size * App.view.s), ce = UI._ce;
  let round = b.round == null ? 1 : clamp(b.round, 0.15, 1), ang = (b.ang || 0) * Math.PI / 180;
  if (TIP_PERP[b.tip]) round = Math.min(round, 0.45);       // puntas planas, de abanico y espátulas: se enseñan aplanadas
  if (ce && ce.pen) {
    let alt = null, az = 0;
    if (ce.alt > 0) { alt = ce.alt; az = ce.az || 0; }
    else if ((ce.tx || ce.ty) && Math.abs(ce.tx) < 90 && Math.abs(ce.ty) < 90) { const tx = Math.tan(ce.tx * Math.PI / 180), ty = Math.tan(ce.ty * Math.PI / 180); alt = Math.atan(1 / Math.sqrt(tx * tx + ty * ty + 1e-9)); az = Math.atan2(ty, tx); }
    const tilt = alt == null ? 0 : clamp((clamp(1 - alt / (Math.PI / 2), 0, 1) - 0.45) / 0.4, 0, 1);
    if (b.taz && tilt > 0.08) { round *= lerp(1, 0.5, tilt); ang = az; }
    else if (App.penTwist && App.set.twist !== false && round < 0.8) ang += ce.tw * Math.PI / 180;
  }
  c.style.width = c.style.height = d + 'px';
  c.style.transform = 'translate(' + (UI._cx - d / 2) + 'px,' + (UI._cy - d / 2) + 'px) rotate(' + ang.toFixed(3) + 'rad) scale(1,' + round.toFixed(3) + ')';
  const paints = App.tool === 'paint', k = App.color;
  c.style.backgroundColor = paints ? 'rgba(' + Math.round(k[0] * 255) + ',' + Math.round(k[1] * 255) + ',' + Math.round(k[2] * 255) + ',.3)' : 'transparent';
  c.classList.toggle('pv', paints);
};

// ----- calibración guiada del lápiz -----
UI.calibrate = () => {
  const light = [], hard = []; let palm = 0, step = 0, last = null, real = false;
  const cv = el('canvas', { class: 'calcv', width: 900, height: 380 }), g = cv.getContext('2d');
  const steps = ['Paso 1 de 3. Dibuja aquí varias líneas suaves, como cuando bocetas.', 'Paso 2 de 3. Ahora aprieta fuerte, como para un trazo oscuro.', 'Paso 3 de 3. Apoya la mano como al dibujar y traza una línea más.'];
  const txt = el('p', { class: 'calstep' }, steps[0]), res = el('p', { class: 'calres' }, 'Usa el Apple Pencil. Si no lo tienes a mano, puedes omitir la calibración.');
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  const add = e => {
    if (e.pointerType === 'touch') { palm = Math.max(palm, e.width || 0, e.height || 0); return; }
    const p = e.pressure || 0; if (e.pointerType === 'pen' && p > 0 && p !== 0.5 && p !== 1) real = true;
    if (p > 0 && e.pointerType === 'pen') (step === 0 ? light : step === 1 ? hard : []).push(p);
    const q = pos(e);
    if (last) { g.strokeStyle = step === 1 ? '#20304a' : '#3a3a3a'; g.lineCap = 'round'; g.lineWidth = 2 + p * 14; g.beginPath(); g.moveTo(last[0], last[1]); g.lineTo(q[0], q[1]); g.stroke(); }
    last = q;
  };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { cv.setPointerCapture(e.pointerId); } catch (_) { } if (e.pointerType !== 'touch') last = null; add(e); });
  cv.addEventListener('pointermove', e => { e.preventDefault(); if (e.pointerType !== 'touch' && !e.buttons && e.pressure <= 0) return; const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (evs.length ? evs : [e]).forEach(add); });
  cv.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') last = null; });
  UI.modal('Calibrar el lápiz', [txt, cv, res], [
    { label: 'Cancelar', fn: () => { } },
    { label: 'Siguiente', primary: true, fn: () => {
      if (step < 2) {
        if (step === 0 && light.length < 8 && real) { res.textContent = 'Dibuja un poco más antes de seguir.'; return false; }
        step++; txt.textContent = steps[step]; g.clearRect(0, 0, cv.width, cv.height); last = null;
        if (step === 2) { const b = $('#overlay .mact .btn.pri'); if (b) b.textContent = 'Guardar'; }
        return false;
      }
      if (!real || light.length < 8 || hard.length < 8) { UI.toast('No detecté la presión del lápiz. Dejé los valores como estaban.', 3600); return; }
      const o = Calib.compute(light, hard, palm); Calib.apply(o);
      UI.toast('Lápiz calibrado: sensibilidad ' + Math.round((1.6 - o.pGamma) / 1.25 * 100) + ' %, fuerza máxima ' + Math.round(o.pMax * 100) + ' %' + (palm > 30 ? ', mano de ' + Math.round(palm) + ' px' : '') + '.', 5200);
      if (UI.panelName === 'pen') UI.refreshPanel();
    } }]);
  UI._cal = { light, hard, get palm() { return palm; }, get step() { return step; } };
};

// ----- dedos y gestos -----
UI.p_gestures = () => {
  const s = App.set, gs = s.gest || (s.gest = { tap2: 'undo', tap3: 'redo', tap4: 'chrome', dbl: 'none' });
  const sel = (k, label) => { const o = el('select', { id: 'g-' + k, onchange: () => { gs[k] = o.value; App.saveSet(); } }, GESTURES.map(([v, l]) => el('option', { value: v, selected: gs[k] === v }, l))); return el('div', { class: 'row' }, el('label', { for: 'g-' + k }, label), o); };
  const cur = s.finger ? 'paint' : (s.fingerDo || '');
  return el('div', { class: 'pwrap' }, head('Dedos y gestos'), el('div', { class: 'scroll' },
    el('h3', {}, 'Un dedo sobre el lienzo'),
    seg([['', 'Mueve'], ['paint', 'Pinta'], ['smudge', 'Difumina'], ['erase', 'Borra']], cur, v => { s.finger = v === 'paint'; s.fingerDo = v === 'paint' ? '' : v; App.saveSet(); UI.refreshPanel(); }),
    el('p', { class: 'hint' }, 'Con «Difumina» o «Borra», el lápiz sigue pintando y el dedo hace lo otro, sin cambiar de herramienta. Dos dedos siempre mueven, acercan y giran.'),
    el('h3', {}, 'Toques rápidos'),
    sel('tap2', 'Toque con dos dedos'), sel('tap3', 'Toque con tres dedos'), sel('tap4', 'Toque con cuatro dedos'), sel('dbl', 'Doble toque con un dedo'),
    tog('t-hold2', 'Gotero al mantener un dedo', 'Mantén el dedo quieto para tomar el color', s.holdPick, v => { s.holdPick = v; App.saveSet(); }),
    btn('Volver a los gestos de fábrica', () => { s.gest = { tap2: 'undo', tap3: 'redo', tap4: 'chrome', dbl: 'none' }; s.holdPick = true; App.saveSet(); UI.refreshPanel(); })));
};

// ----- licuar, clonar y reserva: sus opciones en la barra de contexto -----
UI.ctxExtra.push(() => {
  const o = App.opt, P = App.painter, done = btn('Listo', () => App.setTool(App.prevTool), 'pri sm');
  if (App.tool === 'liq') return [cTtl('Licuar'),
    seg([[0, 'Empujar'], [1, 'Inflar'], [2, 'Pellizcar'], [3, 'Torcer']], o.liqMode, v => { o.liqMode = v; App.saveOpt3(); UI.syncCtx(); }),
    cSl('Tamaño', o.liqSize, 20, 600, 1, v => { o.liqSize = v; App.saveOpt3(); }, v => Math.round(v) + ' px'),
    cSl('Fuerza', o.liqStr, 0.1, 1.5, 0.01, v => { o.liqStr = v; App.saveOpt3(); }, pct), done];
  if (App.tool === 'clone') return [cTtl('Clonar'),
    el('span', { class: 'cinfo' }, App.clone.src && !App.clone.pick ? 'Origen fijado' : 'Toca el punto que quieres copiar'),
    btn('Fijar otro origen', () => { App.clone.pick = true; UI.syncCtx(); }, 'sm', !App.clone.src || App.clone.pick),
    cSl('Tamaño', o.cloneSize, 6, 400, 1, v => { o.cloneSize = v; App.saveOpt3(); }, v => Math.round(v) + ' px'),
    cSl('Dureza', o.cloneHard, 0, 0.95, 0.01, v => { o.cloneHard = v; App.saveOpt3(); }, pct),
    cSl('Opacidad', o.cloneFlow, 0.05, 1, 0.01, v => { o.cloneFlow = v; App.saveOpt3(); }, pct), done];
  if (App.reserve) return [cTtl('Reserva'),
    el('span', { class: 'cinfo' }, 'Pinta lo que quieres proteger'),
    btn('Quitar las reservas', () => { P.deselect(); requestFrame(); UI.syncCtx(); }, 'sm', !P.selOn),
    btn('Listo', () => { App.setReserve(false); UI.syncCtx(); }, 'pri sm')];
  return null;
});
// ----- capas: material especial -----
{
  const base = UI.p_layers;
  UI.p_layers = () => {
    const root = base(), P = App.painter, A = P.active, L = P.layers[A], props = root.querySelector('.lprops');
    const sel = el('select', { id: 'lmat', onchange: () => { P.setLayerProp(A, 'mat', parseInt(sel.value, 10)); requestFrame(); } },
      [['Normal', 0], ['Oro', 1], ['Plata', 2], ['Nácar', 3], ['Purpurina', 4]].map(([n, v]) => el('option', { value: v, selected: (L.mat || 0) === v }, n)));
    props.appendChild(el('div', { class: 'row' }, el('label', { for: 'lmat' }, 'Material'), sel));
    return root;
  };
}

// ----- color: gama, paleta limitada, paletas de maestros, cuentagotas y modos de vista -----
{
  const base = UI.p_color;
  UI.p_color = () => {
    const root = base(), sc = root.querySelector('.scroll'), s = App.set, G = App.gamut;
    const chip = hx => el('button', { class: 'pc', type: 'button', title: hx, 'aria-label': hx, style: { background: hx }, onclick: () => App.setColor(hex2rgb(hx), true) });
    const gsel = el('select', { id: 'cgam', onchange: () => { App.setGamut(gsel.value); UI.openPanel('color'); } }, GAMUTS.map(([v, l]) => el('option', { value: v, selected: G.mode === v }, l)));
    const vsel = el('select', { id: 'cview', onchange: () => App.setViewMode(parseInt(vsel.value, 10)) }, VIEW_MODES.map(([v, l]) => el('option', { value: v, selected: (App.viewMode || 0) === v }, l)));
    sc.appendChild(el('h3', {}, 'Gama de colores'));
    sc.appendChild(el('div', { class: 'row' }, el('label', { for: 'cgam' }, 'Limitar los tonos a'), gsel));
    if (G.mode) sc.appendChild(el('p', { class: 'hint' }, G.mode === 'warm' || G.mode === 'cool' ? 'Los colores que elijas se llevan al tono permitido más cercano. Los grises pasan siempre.' : 'El tono base es el color que tenías al elegir la gama. Los colores fuera de ella se llevan al más cercano.'));
    if (G.lim) sc.appendChild(el('div', { class: 'acts in' }, el('span', { class: 'cinfo' }, 'Paleta limitada: ' + G.lim.length + ' colores'), btn('Quitar el límite', () => { App.setLimit(null); UI.openPanel('color'); }, 'sm')));
    sc.appendChild(el('h3', {}, 'Paletas de maestros'));
    MASTERS.forEach(([n, cols]) => sc.appendChild(el('div', { class: 'pal' }, el('div', { class: 'palh' }, el('b', {}, n), btn('Pintar solo con esta', () => { App.setLimit(cols); UI.openPanel('color'); UI.toast('Paleta limitada: solo se eligen estos colores.', 2800); }, 'sm')), el('div', { class: 'swrow' }, cols.map(chip)))));
    sc.appendChild(el('h3', {}, 'Cuentagotas'));
    sc.appendChild(el('div', { class: 'row' }, el('label', {}, 'Toma el color de'), seg([[0, '1 punto'], [2, '5 px'], [5, '11 px'], [12, '25 px']], s.pickR || 0, v => { s.pickR = v; App.saveSet(); UI.openPanel('color'); })));
    sc.appendChild(tog('t-pickl', 'Solo de la capa activa', 'Sin mezclar con el papel ni con otras capas', !!s.pickLayer, v => { s.pickLayer = v; App.saveSet(); }));
    sc.appendChild(el('h3', {}, 'Ver el cuadro'));
    sc.appendChild(el('div', { class: 'row' }, el('label', { for: 'cview' }, 'Mostrarlo'), vsel));
    sc.appendChild(el('p', { class: 'hint' }, 'Solo cambia cómo se ve en pantalla, para revisar valores, colores de imprenta o daltonismo. El dibujo y lo que exportas no cambian.'));
    return root;
  };
}

// ----- ajustes de imagen: niveles, temperatura, curva, reemplazar color y mapa de degradado -----
{
  const base = UI.p_adjust;
  UI.p_adjust = () => {
    const root = base(), P = App.painter, sc = root.querySelector('.scroll'), act = root.querySelector('.mact');
    if (!sc || !P.xf || P.xf.kind !== 'filter') return root;
    const f = P.xf.f, S = (k, label, min, max, step, fmt) => slider(label, f[k], min, max, step, v => { P.setFilter({ [k]: v }); requestFrame(); }, fmt);
    const sg = v => (v > 0 ? '+' : '') + Math.round(v * 100);
    const add = n => sc.insertBefore(n, act);
    add(el('h3', {}, 'Niveles')); add(S('lb', 'Punto negro', 0, 0.6, 0.01, pct)); add(S('lw', 'Punto blanco', 0.4, 1, 0.01, pct)); add(S('lg', 'Medios tonos', 0.3, 3, 0.01, v => v.toFixed(2)));
    add(el('h3', {}, 'Balance de color')); add(S('temp', 'Temperatura', -1, 1, 0.01, v => v < -0.03 ? 'más fría' : v > 0.03 ? 'más cálida' : 'igual')); add(S('tint', 'Tinte', -1, 1, 0.01, v => v < -0.03 ? 'más verde' : v > 0.03 ? 'más magenta' : 'igual'));
    add(el('h3', {}, 'Curva')); add(S('cs', 'Sombras', -1, 1, 0.01, sg)); add(S('cm', 'Medios', -1, 1, 0.01, sg)); add(S('ch', 'Luces', -1, 1, 0.01, sg));
    add(el('h3', {}, 'Reemplazar un color'));
    add(el('p', { class: 'hint' }, 'Cambia el segundo color por el color actual en toda la capa. Con 0 % no se cambia nada.'));
    add(slider('Cuánto se parece para cambiarlo', f.rep, 0, 1, 0.01, v => { P.setFilter({ rep: v, repFrom: App.color2.slice(), repTo: App.color.slice() }); requestFrame(); }, pct));
    add(el('h3', {}, 'Mapa de degradado'));
    add(el('p', { class: 'hint' }, 'Tiñe la capa: lo oscuro toma el segundo color y lo claro el color actual.'));
    add(slider('Fuerza del mapa', f.gmap, 0, 1, 0.01, v => { P.setFilter({ gmap: v, g0: App.color2.slice(), g1: App.color.slice() }); requestFrame(); }, pct));
    return root;
  };
}

// ----- capas de ajuste -----
{
  const base = UI.p_layers;
  UI.p_layers = () => {
    const root = base(), P = App.painter, A = P.active, L = P.layers[A], props = root.querySelector('.lprops');
    if (L.adj) {
      const a = L.adj, S = (k, label, min, max, step, fmt, def) => slider(label, a[k] == null ? def : a[k], min, max, step, v => { a[k] = v; P.setLayerProp(A, 'adj', a); requestFrame(); }, fmt);
      const sg = v => (v > 0 ? '+' : '') + Math.round(v * 100);
      props.appendChild(el('h3', {}, 'Ajuste que aplica a lo de abajo'));
      [S('hue', 'Tono', -0.5, 0.5, 0.005, v => Math.round(v * 360) + '°', 0), slider('Saturación', (a.sat == null ? 1 : a.sat) - 1, -1, 1, 0.01, v => { a.sat = v + 1; P.setLayerProp(A, 'adj', a); requestFrame(); }, sg),
        S('bri', 'Brillo', -0.6, 0.6, 0.01, sg, 0), slider('Contraste', (a.con == null ? 1 : a.con) - 1, -0.8, 1.5, 0.01, v => { a.con = v + 1; P.setLayerProp(A, 'adj', a); requestFrame(); }, sg),
        S('temp', 'Temperatura', -1, 1, 0.01, sg, 0), S('lg', 'Medios tonos', 0.3, 3, 0.01, v => v.toFixed(2), 1), S('cs', 'Sombras', -1, 1, 0.01, sg, 0), S('ch', 'Luces', -1, 1, 0.01, sg, 0)].forEach(n => props.appendChild(n));
      props.appendChild(el('p', { class: 'hint' }, 'Esta capa no tiene pintura: cambia el color de las capas de abajo y se puede quitar o editar cuando quieras. La opacidad regula su fuerza.'));
    }
    const acts = root.querySelector('.acts');
    if (acts) acts.appendChild(btn('Capa de ajuste', () => { if (!P.addAdjLayer({ sat: 1, con: 1 })) UI.toast('Límite de capas para este tamaño de lienzo'); UI.refreshPanel(); requestFrame(); }, 'sm'));
    return root;
  };
}

// ----- selección y transformación: botones nuevos en sus barras -----
// la barra de selección tiene una segunda página («Más…») para no ocupar tres renglones
UI.ctxExtra.push(() => {
  const P = App.painter, t = App.tool, rf = () => { requestFrame(); UI.syncCtx(); };
  if (!UI.selMore || !(t === 'selrect' || t === 'lasso' || t === 'wand')) { if (UI.selMore && t !== 'selrect' && t !== 'lasso' && t !== 'wand') UI.selMore = false; return null; }
  return [cTtl('Selección'),
    btn('Borde suave', () => { P.selFeather(10); rf(); }, 'sm', !P.selOn), btn('Expandir', () => { P.selGrow(6); rf(); }, 'sm', !P.selOn), btn('Contraer', () => { P.selGrow(-6); rf(); }, 'sm', !P.selOn),
    btn('De la capa', () => { if (!P.selFromLayer()) UI.toast('Esta capa no tiene pintura que seleccionar.'); rf(); }, 'sm'),
    btn('Por color', () => { P.selByColor(App.color, App.opt.wtol / 255 * 1.6); rf(); UI.toast('Seleccionado todo lo parecido al color actual.', 2600); }, 'sm'),
    btn('Copiar', () => Clip.copy(false), 'sm'), btn('Cortar', () => Clip.copy(true).then(rf), 'sm'),
    btn('‹ Volver', () => { UI.selMore = false; UI.syncCtx(); }, 'sm')];
});
UI.ctxAppend.push(() => {
  const t = App.tool;
  if (t === 'selrect' || t === 'lasso' || t === 'wand') return [btn('Más…', () => { UI.selMore = true; UI.syncCtx(); }, 'sm')];
  if (t === 'move' && Xf.s) return [
    btn('Centrar ↔', () => Xf.align('h'), 'sm', !!Xf.s.quad), btn('Centrar ↕', () => Xf.align('v'), 'sm', !!Xf.s.quad),
    btn(Xf.s.quad ? 'Quitar distorsión' : 'Distorsionar', () => Xf.distort(!Xf.s.quad), Xf.s.quad ? 'pri sm' : 'sm')];
  return null;
});

// ----- texto: diálogo nuevo, para crear o editar, con curva y contorno -----
UI.textDialog = idx => {
  const P = App.painter, L = idx != null ? P.layers[idx] : null, t = L && L.text ? Object.assign({}, L.text) : textDefaults({ text: '' });
  const ta = el('textarea', { id: 'tx', rows: 3, placeholder: 'Escribe aquí' }); ta.value = t.text;
  const font = el('select', { id: 'tf' }, FONTS.map(f => el('option', { value: f, selected: f === t.font }, f)));
  const ck = (id, label, on, fn) => { const c = el('input', { type: 'checkbox', id, checked: !!on, onchange: () => fn(c.checked) }); return el('label', { class: 'ck', for: id }, c, label); };
  const sg = seg([['left', 'Izquierda'], ['center', 'Centro'], ['right', 'Derecha']], t.align, v => { t.align = v; sg.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', ['left', 'center', 'right'][i] === v)); });
  UI.modal(L ? 'Editar texto' : 'Texto', [el('div', { class: 'row' }, el('label', { for: 'tx' }, 'Texto'), ta), el('div', { class: 'row' }, el('label', { for: 'tf' }, 'Tipografía'), font),
    slider('Tamaño', t.size, 12, Math.round(P.h / 2), 1, v => { t.size = v; }, v => Math.round(v) + ' px'),
    el('div', { class: 'ckrow' }, ck('tb1', 'Negrita', t.bold, v => { t.bold = v; }), ck('ti1', 'Cursiva', t.italic, v => { t.italic = v; })), sg,
    slider('Curvar', t.arc || 0, -180, 180, 1, v => { t.arc = v; }, v => Math.abs(v) < 2 ? 'recto' : Math.round(v) + '°'),
    slider('Contorno', t.stroke || 0, 0, 24, 1, v => { t.stroke = v; t.strokeCol = rgb2hex(App.color2 || [0, 0, 0]); }, v => v < 1 ? 'sin contorno' : Math.round(v) + ' px'),
    el('p', { class: 'hint' }, L ? 'Se vuelve a escribir en el mismo sitio; lo que hayas pintado encima en esta misma capa se pierde. El contorno usa el segundo color.' : 'Usa el color actual; el contorno, el segundo color. Después podrás moverlo, escalarlo y girarlo, y volver a editarlo desde Capas.')],
    [{ label: 'Cancelar', fn: () => { } }, { label: L ? 'Guardar cambios' : 'Añadir texto', primary: true, fn: () => {
      t.text = ta.value.replace(/\s+$/, ''); t.font = font.value; if (!t.text.trim()) { UI.toast('Escribe algo primero.'); return false; }
      if (L) { t.color = L.text.color; editText(idx, t); if (UI.panelName === 'layers') UI.refreshPanel(); } else { t.color = rgb2hex(App.color); addText(t); }
    } }]);
  setTimeout(() => ta.focus(), 60);
};

// ----- capas: estilos (contorno, sombra, resplandor) y edición de texto -----
UI.styleDialog = () => {
  const P = App.painter; let close, size = 8;
  const go = (kind, o) => () => { close(); const ok = P.styleLayer(kind, Object.assign({ color: App.color.slice() }, o())); UI.toast(ok ? 'Estilo añadido como capa aparte, debajo de la actual.' : 'No se pudo: capa vacía o límite de capas.', 3000); if (UI.panelName === 'layers') UI.refreshPanel(); requestFrame(); };
  close = UI.modal('Estilo de capa', [el('p', { class: 'hint' }, 'Crea una capa nueva debajo de la actual con el efecto. Si cambias el dibujo, bórrala y vuelve a crearla.'),
    slider('Tamaño del efecto', size, 1, 60, 1, v => { size = v; }, v => Math.round(v) + ' px'),
    el('div', { class: 'opts' },
      el('button', { class: 'opt', type: 'button', onclick: go('outline', () => ({ size })) }, el('b', {}, 'Contorno'), el('small', {}, 'Borde del color actual')),
      el('button', { class: 'opt', type: 'button', onclick: go('shadow', () => ({ blur: size * 1.6, dx: size * 1.2, dy: size * 1.6, color: [0, 0, 0] })) }, el('b', {}, 'Sombra'), el('small', {}, 'Oscura y desplazada')),
      el('button', { class: 'opt', type: 'button', onclick: go('glow', () => ({ size: size * 3 })) }, el('b', {}, 'Resplandor'), el('small', {}, 'Halo del color actual')))],
    [{ label: 'Cerrar', fn: () => { } }]);
};
{
  const base = UI.p_layers;
  UI.p_layers = () => {
    const root = base(), P = App.painter, A = P.active, L = P.layers[A], acts = root.querySelector('.acts'), props = root.querySelector('.lprops');
    if (acts && !L.adj) acts.appendChild(btn('Estilo…', () => UI.styleDialog(), 'sm'));
    if (L.text && props) props.appendChild(el('div', { class: 'acts in' }, btn('Editar el texto', () => UI.textDialog(A), 'sm')));
    return root;
  };
}
