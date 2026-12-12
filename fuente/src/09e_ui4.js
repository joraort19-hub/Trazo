// ---------- 0.3: interfaz de composición, cuadrícula, calco y ejercicios ----------
{
  // guías: composición y método de cuadrícula
  const base = UI.p_guides;
  UI.p_guides = () => {
    const root = base(), P = App.painter, G = P.guide, sc = root.querySelector('.scroll'), before = sc.querySelector('#t-gon') ? sc.querySelector('#t-gon').closest('.mitem') : null;
    const sel = el('select', { id: 'gcomp', onchange: () => { G.comp = sel.value; touchDoc(); UI.refreshPanel(); } }, COMP_GUIDES.map(c => el('option', { value: c[0], selected: (G.comp || '') === c[0] }, c[1])));
    const add = [el('h3', {}, 'Composición'), el('div', { class: 'row' }, el('label', { for: 'gcomp' }, 'Guía de composición'), sel),
      G.comp === 'spiral' || G.comp === 'tri' ? el('div', { class: 'acts in' }, btn('Girar la guía', () => { G.compRot = ((G.compRot || 0) + 1) % 4; touchDoc(); }, 'sm')) : null,
      el('h3', {}, 'Método de cuadrícula'),
      slider('Columnas', G.cells || 0, 0, 12, 1, v => { G.cells = v < 2 ? 0 : Math.round(v); if (Ref.win) Ref.sync(); touchDoc(); }, v => v < 2 ? 'apagado' : Math.round(v) + ' columnas'),
      el('p', { class: 'hint' }, 'Casillas con letra y número para copiar una imagen parte por parte. Abre una imagen de referencia y pulsa «Cuadrícula» en ella para verla con las mismas casillas.')];
    add.filter(Boolean).forEach(n => sc.insertBefore(n, before));
    return root;
  };
}
{
  // capas: marcar una capa como calco (no se exporta)
  const base = UI.p_layers;
  UI.p_layers = () => {
    const root = base(), P = App.painter, L = P.layers[P.active], props = root.querySelector('.lprops');
    if (props && !L.adj) {
      const c = el('input', { type: 'checkbox', id: 'lnoexp', checked: !!L.noexp, onchange: () => { L.noexp = c.checked || undefined; touchDoc(); } });
      props.appendChild(el('label', { class: 'ck', for: 'lnoexp' }, c, 'Capa de calco: no sale al exportar'));
    }
    return root;
  };
}
// ----- ejercicios -----
UI.p_exercises = () => {
  const X = Exercise.x;
  return el('div', { class: 'pwrap' }, head('Ejercicios'), el('div', { class: 'scroll' },
    el('p', { class: 'hint' }, 'Cada ejercicio añade una capa con la guía y otra para practicar. Los que llevan puntuación miden cada trazo al levantar el lápiz.'),
    el('div', { class: 'exlist' }, EXERCISES.map(E => el('button', { class: 'opt ex' + (X && X.id === E.id ? ' on' : ''), type: 'button', onclick: () => { if (Exercise.start(E.id)) UI.closePanel(); } },
      el('b', {}, E.name), el('small', {}, E.desc), E.score || E.verify ? el('span', { class: 'tag' }, 'Con puntuación') : null))),
    X ? el('div', { class: 'acts in' }, btn('Terminar el ejercicio', () => { Exercise.stop(); UI.refreshPanel(); }, 'sm')) : null));
};
// tarjeta flotante del ejercicio en curso (se pliega tocando su título)
UI.exCard = () => {
  const X = Exercise.x; let c = $('#excard');
  if (!X) { if (c) c.remove(); return; }
  if (!c) { c = el('div', { id: 'excard', class: 'excard', role: 'status' }); $('#app').appendChild(c); }
  const r = X.last, avg = X.n ? Math.round(X.sum / X.n) : null, scored = !!(X.E.score || X.E.verify), verdict = p => p >= 90 ? 'Excelente' : p >= 75 ? 'Bien' : p >= 50 ? 'Vas mejorando' : 'Sigue practicando';
  c.classList.toggle('min', !!X.min);
  const kids = [
    el('div', { class: 'exhead' },
      el('button', { class: 'extitle', type: 'button', 'aria-expanded': X.min ? 'false' : 'true', title: X.min ? 'Mostrar el ejercicio' : 'Plegar la tarjeta', onclick: () => { X.min = !X.min; UI.exCard(); } }, el('b', {}, X.E.name), X.min && scored ? el('span', { class: 'exmini' }, r ? r.pct + ' %' : '—') : null),
      el('button', { class: 'x', type: 'button', 'aria-label': 'Terminar el ejercicio', html: svg('close'), onclick: () => Exercise.stop() })),
    X.min ? null : el('p', { class: 'exdesc' }, X.E.desc),
    !X.min && scored ? el('div', { class: 'exscore' },
      el('span', { class: 'exnum', id: 'exnum' }, r ? r.pct + ' %' : '—'),
      el('span', { class: 'exmsg', id: 'exmsg' }, r ? verdict(r.pct) + '. ' + r.msg : X.E.verify ? 'Rellena las casillas y pulsa Comprobar.' : 'Dibuja en la capa «Práctica»: cada trazo se puntúa solo.'),
      avg != null && X.E.score ? el('span', { class: 'exavg', id: 'exavg' }, 'Media de ' + X.n + (X.n === 1 ? ' trazo: ' : ' trazos: ') + avg + ' %') : null) : null,
    X.min ? null : el('div', { class: 'acts in' }, X.E.verify ? btn('Comprobar', () => Exercise.check(), 'pri sm') : null, btn('Repetir la hoja', () => Exercise.again(), 'sm'), btn('Terminar', () => Exercise.stop(), 'sm'))];
  c.replaceChildren(...kids.filter(Boolean));
};
