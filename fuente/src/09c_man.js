// ---------- panel del maniquí ----------
UI.p_man = () => {
  const p = Man.pose, cv = el('canvas', { class: 'manpv', width: 520, height: 640 });
  const draw = () => { const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 520, 640); Man.draw(g, 260, 330, 560); };
  const S = (label, get, set, min, max) => slider(label, get(), min, max, 1, v => { set(v); draw(); }, v => Math.round(v) + '°');
  const pair = (name, key, i) => S(name, () => p[key][i], v => { p[key][i] = v; }, i ? -100 : -20, i ? 120 : 170);
  setTimeout(draw, 0);
  return el('div', { class: 'pwrap' }, head('Maniquí', 'guía para poses'), el('div', { class: 'scroll' },
    cv,
    el('h3', {}, 'Poses'),
    el('div', { class: 'acts in' }, MAN_POSES.map((q, i) => btn(q[0], () => { Man.set(i); UI.refreshPanel(); }, 'sm'))),
    el('h3', {}, 'Vista'),
    S('Girar el cuerpo', () => p.yaw, v => { p.yaw = v; }, -180, 180), S('Ver desde arriba o abajo', () => p.pitch, v => { p.pitch = v; }, -40, 40),
    slider('Tamaño en el lienzo', p.size, 0.3, 1, 0.01, v => { p.size = v; }, pct),
    el('h3', {}, 'Tronco y cabeza'),
    S('Tronco: inclinar de lado', () => p.spineL, v => { p.spineL = v; }, -35, 35), S('Tronco: inclinar adelante', () => p.spineF, v => { p.spineF = v; }, -30, 50),
    S('Cabeza: ladear', () => p.headL, v => { p.headL = v; }, -35, 35), S('Cabeza: agachar', () => p.headF, v => { p.headF = v; }, -35, 45),
    el('h3', {}, 'Brazos'),
    pair('Brazo izquierdo: abrir', 'armL', 0), pair('Brazo izquierdo: adelante', 'armL', 1), S('Codo izquierdo', () => p.elbL, v => { p.elbL = v; }, 0, 140),
    pair('Brazo derecho: abrir', 'armR', 0), pair('Brazo derecho: adelante', 'armR', 1), S('Codo derecho', () => p.elbR, v => { p.elbR = v; }, 0, 140),
    el('h3', {}, 'Piernas'),
    S('Pierna izquierda: abrir', () => p.legL[0], v => { p.legL[0] = v; }, -15, 70), S('Pierna izquierda: adelante', () => p.legL[1], v => { p.legL[1] = v; }, -60, 110), S('Rodilla izquierda', () => p.kneeL, v => { p.kneeL = v; }, 0, 140),
    S('Pierna derecha: abrir', () => p.legR[0], v => { p.legR[0] = v; }, -15, 70), S('Pierna derecha: adelante', () => p.legR[1], v => { p.legR[1] = v; }, -60, 110), S('Rodilla derecha', () => p.kneeR, v => { p.kneeR = v; }, 0, 140)),
    el('div', { class: 'mact' }, btn('Añadir al lienzo', () => { UI.closePanel(); Man.toLayer(); }, 'pri')));
};
