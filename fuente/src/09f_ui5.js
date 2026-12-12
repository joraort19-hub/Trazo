// ---------- 0.3: interfaz de salida y organización (animación, PDF, firma, galería, cuaderno, luz, tema, ayuda) ----------

// ----- animación: duración del cuadro y hoja de sprites -----
UI.ctxAppend.push(() => {
  if (!Anim.on() || App.tool === 'move' || App.tool === 'selrect' || App.tool === 'lasso' || App.tool === 'wand') return null;
  const P = App.painter, h = Anim.hold(P.active);
  return [el('span', { class: 'cinfo', id: 'ahold' }, 'Dura ×' + h), btn('−', () => Anim.setHold(h - 1), 'sm', h <= 1), btn('+', () => Anim.setHold(h + 1), 'sm', h >= 12),
    el('span', { class: 'cinfo', id: 'asecs' }, Anim.seconds().toFixed(1).replace('.', ',') + ' s'), btn('Sprites', () => Anim.exportSheet(), 'sm')];
});

// ----- exportar: PDF, firma y varios dibujos -----
UI.pdfDialog = () => {
  const P = App.painter, o = Object.assign({ dpi: 300, page: 'fit', marks: false, book: false }, LS.get('pdf', {})); o.book = false;
  const size = () => { const cm = v => (v / o.dpi * 2.54).toFixed(1).replace('.', ','); return 'A ' + o.dpi + ' ppp el dibujo mide ' + cm(P.w) + ' × ' + cm(P.h) + ' cm.'; };
  const info = el('p', { class: 'hint', id: 'pdfinfo' }, size()), ck = (id, label, on, fn) => { const c = el('input', { type: 'checkbox', id, checked: !!on, onchange: () => fn(c.checked) }); return el('label', { class: 'ck', for: id }, c, label); };
  const sg = (opts, cur, fn) => { const s = seg(opts, cur, v => { fn(v); s.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', opts[i][0] === v)); info.textContent = size(); }); return s; };
  UI.modal('PDF para imprimir', [
    el('h3', {}, 'Resolución'), sg([[150, '150 ppp'], [300, '300 ppp'], [600, '600 ppp']], o.dpi, v => { o.dpi = v; }), info,
    el('h3', {}, 'Hoja'), sg([['fit', 'A la medida'], ['a4', 'A4'], ['a3', 'A3'], ['letter', 'Carta']], o.page, v => { o.page = v; }),
    el('div', { class: 'ckrow' }, ck('pdfmarks', 'Marcas de corte', o.marks, v => { o.marks = v; }), App.doc.book ? ck('pdfbook', 'Todas las páginas del cuaderno', false, v => { o.book = v; }) : null),
    el('p', { class: 'hint' }, 'El PDF lleva la imagen en color RGB con el lienzo y el relieve' + (Sign.active() ? ', y tu firma' : '') + '. Si la imprenta pide CMYK, ella hace la conversión.')],
    [{ label: 'Cancelar', fn: () => { } }, { label: 'Crear el PDF', primary: true, fn: () => { LS.set('pdf', { dpi: o.dpi, page: o.page, marks: o.marks }); exportPDF(o); } }]);
};
UI.signDialog = () => {
  const s = Sign.def(), save = () => { App.set.sign = s; App.saveSet(); };
  const pv = el('div', { class: 'sigpv', id: 'sigpv' }); if (Sign.img) { const c = Sign.img, v = el('canvas', { width: c.width, height: c.height }); v.getContext('2d').drawImage(c, 0, 0); pv.appendChild(v); } else pv.appendChild(el('span', {}, 'Todavía no hay firma guardada'));
  const sg = seg([['tl', 'Arriba izq.'], ['tr', 'Arriba der.'], ['bl', 'Abajo izq.'], ['br', 'Abajo der.']], s.pos, v => { s.pos = v; save(); sg.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', ['tl', 'tr', 'bl', 'br'][i] === v)); });
  const c = el('input', { type: 'checkbox', id: 'sigon', checked: !!s.on, disabled: !Sign.img, onchange: () => { s.on = c.checked; save(); } });
  UI.modal('Firma', [pv,
    el('div', { class: 'acts in' }, btn('Usar la capa activa como firma', async () => { const ok = await Sign.fromLayer(); UI.toast(ok ? 'Firma guardada. Se pondrá al exportar.' : App.painter.selOn ? 'Quita la selección primero.' : 'La capa activa está vacía.', 3000); if (ok) UI.signDialog(); }, 'sm'),
      Sign.img ? btn('Quitar la firma', async () => { await Sign.clear(); UI.signDialog(); }, 'sm') : null),
    el('label', { class: 'ck', for: 'sigon' }, c, 'Poner la firma al exportar (PNG, JPG, PDF y lotes)'),
    el('h3', {}, 'Esquina'), sg,
    slider('Tamaño', s.size, 0.05, 0.5, 0.01, v => { s.size = v; save(); }, v => Math.round(v * 100) + ' % del ancho'),
    slider('Opacidad', s.op, 0.2, 1, 0.05, v => { s.op = v; save(); }, pct),
    el('p', { class: 'hint' }, 'Dibuja tu firma en una capa vacía y pulsa «Usar la capa activa como firma». Se guarda en este iPad y sirve para todos tus dibujos. No cambia tus capas: solo se añade a la imagen exportada.')],
    [{ label: 'Listo', primary: true, fn: () => { } }]);
};
{
  const base = UI.p_export;
  UI.p_export = () => {
    const root = base(), sc = root.querySelector('.scroll'), h3 = [...sc.querySelectorAll('h3')].find(h => h.textContent === 'Capas');
    const add = [mitem('PDF para imprimir', 'Tamaño real en centímetros, A4, A3 o carta, con marcas de corte', () => { UI.closePanel(); UI.pdfDialog(); }),
      mitem('Firma', Sign.active() ? 'Se pone sola al exportar' : Sign.img ? 'Guardada, pero apagada' : 'Guarda tu firma para ponerla al exportar', () => { UI.closePanel(); UI.signDialog(); }),
      mitem('Exportar varios dibujos', 'Elige en la Galería y sácalos todos en un ZIP', () => { UI.closePanel(); UI.openGallery({ select: true }); })];
    add.forEach(n => sc.insertBefore(n, h3));
    return root;
  };
}

// ----- galería: buscar, carpetas, etiquetas, duplicar, cuadernos y exportación por lotes -----
UI.openGallery = async opt => {
  UI.closePanel(); await flushSave();
  const st = UI._gal = Object.assign({ q: '', folder: null, sort: LS.get('gsort', 'recent'), select: false, picked: new Set() }, opt || {});
  const fmt = t => { try { return new Date(t).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (_) { return ''; } };
  let docs = await Store.list(), close;
  const grid = el('div', { class: 'ggrid', id: 'ggrid' }), info = el('p', { class: 'hint', id: 'ginfo' });
  const q = el('input', { type: 'search', id: 'gq', placeholder: 'Buscar por nombre, etiqueta o carpeta', 'aria-label': 'Buscar dibujos', value: st.q, oninput: () => { st.q = q.value; draw(); } });
  const fsel = el('select', { id: 'gfolder', 'aria-label': 'Carpeta', onchange: () => { st.folder = fsel.value === '*' ? null : fsel.value === '-' ? '' : fsel.value.slice(2); draw(); } });
  const ssel = el('select', { id: 'gsort', 'aria-label': 'Orden', onchange: () => { st.sort = ssel.value; LS.set('gsort', st.sort); draw(); } }, [['recent', 'Recientes primero'], ['old', 'Antiguos primero'], ['name', 'Por nombre']].map(o => el('option', { value: o[0], selected: st.sort === o[0] }, o[1])));
  const selBtn = btn('Seleccionar', () => { st.select = !st.select; st.picked.clear(); draw(); }, 'sm'), bar = el('div', { class: 'gsel', id: 'gsel' });
  const reload = async () => { docs = await Store.list(); draw(); };
  const folders = () => { const f = galleryFolders(docs); fsel.replaceChildren(el('option', { value: '*', selected: st.folder == null }, 'Todas las carpetas'), ...f.map(n => el('option', { value: 'f:' + n, selected: st.folder === n }, n)), el('option', { value: '-', selected: st.folder === '' }, 'Sin carpeta')); };
  const ask = (title, label, def, fn, hint) => { const inp = el('input', { type: 'text', id: 'ask', value: def || '', maxLength: 60 }); const c2 = UI.subModal(title, [el('div', { class: 'row' }, el('label', { for: 'ask' }, label), inp), hint ? el('p', { class: 'hint' }, hint) : null], [{ label: 'Cancelar', fn: () => { } }, { label: 'Guardar', primary: true, fn: () => { fn(inp.value.trim()); } }]); setTimeout(() => inp.focus(), 60); return c2; };
  const ids = d => d.pages ? docs.filter(x => x.book === d.book).map(x => x.id) : [d.id];
  function card(d) {
    const cur = App.doc && ids(d).includes(App.doc.id), more = el('div', { class: 'gmore', hidden: true });
    const act = (label, fn, cls) => el('button', { class: 'btn sm' + (cls || ''), type: 'button', onclick: fn }, label);
    const del = act('Borrar', e => {
      const b = e.currentTarget;
      if (b.dataset.sure) { Promise.all(ids(d).map(i => Store.del(i))).then(() => { if (cur) { App.doc.touched = false; LS.set('lastDoc', null); } reload(); }); }
      else { b.dataset.sure = '1'; b.textContent = d.pages ? 'Otra vez: borra el cuaderno entero' : 'Toca otra vez para borrar'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Borrar'; }, 3000); }
    }, ' dng');
    more.append(
      act('Duplicar', async () => { if (cur) await flushSave(); await Store.dupDoc(d.id); UI.toast('Copia creada', 2000); reload(); }),
      act('Carpeta', () => ask('Mover a una carpeta', 'Nombre de la carpeta', d.folder || '', async v => { for (const i of ids(d)) await Store.patchDoc(i, { folder: v }); reload(); }, 'Déjalo vacío para sacarlo de la carpeta. Carpetas que ya tienes: ' + (galleryFolders(docs).join(', ') || 'ninguna') + '.')),
      act('Etiquetas', () => ask('Etiquetas', 'Separadas por comas', (d.tags || []).join(', '), async v => { for (const i of ids(d)) await Store.patchDoc(i, { tags: parseTags(v) }); reload(); })),
      act('Nombre', () => ask('Nombre del dibujo', 'Nombre', d.name, async v => { if (!v) return; for (const i of ids(d)) await Store.patchDoc(i, { name: v }); if (cur) UI.onChange(); reload(); })), del);
    const pick = st.select ? el('input', { type: 'checkbox', class: 'gpick', 'aria-label': 'Elegir ' + d.name, checked: st.picked.has(d.id), onchange: e => { if (e.target.checked) st.picked.add(d.id); else st.picked.delete(d.id); drawBar(); } }) : null;
    return el('div', { class: 'gcard' + (cur ? ' on' : ''), 'data-id': d.id },
      el('button', { class: 'gimg', type: 'button', 'aria-label': 'Abrir ' + d.name, onclick: () => { if (st.select) { if (st.picked.has(d.id)) st.picked.delete(d.id); else st.picked.add(d.id); draw(); return; } close(); if (!App.doc || d.id !== App.doc.id) openDoc(d.id).catch(e => UI.toast('No se pudo abrir: ' + e.message, 4000)); } }, el('img', { src: d.thumb, alt: '' }), d.pages ? el('span', { class: 'gbadge' }, 'Cuaderno · ' + d.pages + (d.pages === 1 ? ' página' : ' páginas')) : null),
      el('div', { class: 'gmeta' }, pick, el('b', {}, d.name), el('small', {}, d.w + ' × ' + d.h + ' · ' + fmt(d.updated)),
        d.folder || (d.tags && d.tags.length) ? el('div', { class: 'gtags' }, d.folder ? el('span', { class: 'gfold' }, d.folder) : null, (d.tags || []).map(t => el('span', {}, '#' + t))) : null),
      st.select ? null : el('button', { class: 'btn sm', type: 'button', 'aria-expanded': 'false', onclick: e => { more.hidden = !more.hidden; e.currentTarget.setAttribute('aria-expanded', more.hidden ? 'false' : 'true'); } }, 'Más'), more);
  }
  function drawBar() {
    selBtn.textContent = st.select ? 'Dejar de seleccionar' : 'Seleccionar'; bar.hidden = !st.select;
    const n = st.picked.size, go = f => async () => { const list = docs.filter(d => st.picked.has(d.id)).map(d => d.id); close(); await batchExport(list, f); };
    bar.replaceChildren(el('span', {}, n ? n + (n === 1 ? ' dibujo elegido' : ' dibujos elegidos') : 'Toca los dibujos que quieras exportar'), btn('Exportar en PNG', go('png'), 'pri sm', !n), btn('Exportar en JPG', go('jpg'), 'sm', !n));
  }
  function draw() {
    folders();
    const list = galleryFilter(docs, st);
    grid.replaceChildren(...list.map(card));
    info.textContent = !docs.length ? (Store.ok ? 'Todavía no hay dibujos guardados. En cuanto pintes algo, aparecerá aquí.' : 'Este navegador no permite guardar dibujos aquí.') : !list.length ? 'Ningún dibujo coincide con la búsqueda.' : list.length + (list.length === 1 ? ' dibujo' : ' dibujos');
    drawBar();
  }
  close = UI.modal('Galería', [el('div', { class: 'gtools' }, q, fsel, ssel, selBtn), bar, info, grid], [{ label: 'Nuevo lienzo', primary: true, fn: () => { setTimeout(UI.newDialog, 0); } }]);
  $('#overlay .modal').classList.add('wide');
  draw();
};
// diálogo pequeño encima de otro (para la galería)
UI.subModal = (title, body, actions) => {
  const close = () => { lay.remove(); };
  const lay = el('div', { class: 'submodal', id: 'submodal' }, el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    el('div', { class: 'phead' }, el('h2', {}, title), el('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', html: svg('close'), onclick: close })),
    el('div', { class: 'mbody' }, [].concat(body).filter(Boolean)),
    el('div', { class: 'mact' }, actions.map(a => el('button', { class: 'btn' + (a.primary ? ' pri' : ''), type: 'button', onclick: () => { if (a.fn() !== false) close(); } }, a.label)))));
  $('#app').appendChild(lay); return close;
};

// ----- cuaderno: barra de páginas -----
UI.bookBar = async () => {
  let b = $('#bookbar'); const d = App.doc;
  if (!d || !d.book) { if (b) b.remove(); return; }
  const pages = await Book.pages(d.book); if (App.doc !== d) return;
  const i = Math.max(0, pages.findIndex(p => p.id === d.id)), n = Math.max(1, pages.length);
  if (!b) { b = el('div', { id: 'bookbar', class: 'bookbar', role: 'group', 'aria-label': 'Páginas del cuaderno' }); $('#app').appendChild(b); }
  b.replaceChildren(
    el('button', { class: 'bbtn', type: 'button', 'aria-label': 'Página anterior', disabled: i <= 0, onclick: () => Book.go(-1) }, '‹'),
    el('span', { id: 'bookpos' }, 'Página ' + (i + 1) + ' de ' + n),
    el('button', { class: 'bbtn', type: 'button', 'aria-label': 'Página siguiente', disabled: i >= n - 1, onclick: () => Book.go(1) }, '›'),
    el('button', { class: 'bbtn', type: 'button', 'aria-label': 'Añadir una página', title: 'Añadir una página', onclick: async () => { await Book.addPage(); UI.toast('Página nueva', 1800); } }, '+'));
};

// ----- menú: ayuda, cuaderno, tema y tamaño de letra; luz que sigue al iPad -----
{
  const base = UI.p_menu;
  UI.p_menu = () => {
    const root = base(), sc = root.querySelector('.scroll'), s = App.set, first = sc.firstChild, lefty = sc.querySelector('#t-lefty'), anchor = lefty ? lefty.closest('.mitem') : null;
    sc.insertBefore(mitem('Ayuda', 'Cómo se hace cada cosa, con buscador', () => UI.openPanel('help')), first);
    const exp = [...sc.querySelectorAll('.mitem')].find(m => m.textContent.startsWith('Exportar y copias'));
    sc.insertBefore(App.doc && App.doc.book ? mitem('Cuaderno', 'Añadir una página o sacar esta del cuaderno', () => UI.bookDialog()) : mitem('Convertir en cuaderno', 'Varias páginas del mismo tamaño, una detrás de otra', async () => { await Book.make(); UI.closePanel(); UI.toast('Ya es un cuaderno: usa «+» abajo para añadir páginas.', 3600); }), exp ? exp.nextSibling : first);
    const theme = el('div', { class: 'mitem tog' }, el('span', {}, 'Aspecto', el('small', {}, 'Oscuro, o crema suave para no cansar la vista')), seg([['dark', 'Oscuro'], ['cream', 'Crema']], s.theme === 'cream' ? 'cream' : 'dark', v => { s.theme = v; App.saveSet(); applyTheme(); UI.refreshPanel(); }));
    const font = el('div', { class: 'mitem tog' }, el('span', {}, 'Tamaño de letra', el('small', {}, 'Agranda los textos de paneles, diálogos y avisos')), seg([[1, 'Normal'], [1.12, 'Grande'], [1.25, 'Muy grande']], s.ui || 1, v => { s.ui = v; App.saveSet(); applyTheme(); UI.refreshPanel(); }));
    sc.insertBefore(theme, anchor); sc.insertBefore(font, anchor);
    return root;
  };
}
UI.bookDialog = async () => {
  const pages = await Book.pages(); UI.closePanel();
  UI.modal('Cuaderno', [el('p', { class: 'hint' }, 'Este cuaderno tiene ' + pages.length + (pages.length === 1 ? ' página.' : ' páginas.') + ' Cada página es un dibujo completo, con sus capas. En la Galería aparece como una sola tarjeta.'),
    el('div', { class: 'acts in' }, btn('Añadir una página', async () => { $('#overlay .x').click(); await Book.addPage(); UI.toast('Página nueva', 1800); }, 'pri sm'),
      btn('PDF con todas las páginas', () => { $('#overlay .x').click(); exportPDF(Object.assign({ dpi: 300, page: 'fit', marks: false }, LS.get('pdf', {}), { book: true })); }, 'sm'),
      btn('Sacar esta página del cuaderno', async () => { $('#overlay .x').click(); await Book.leave(); UI.toast('Esta página ahora es un dibujo suelto.', 2600); }, 'sm'))],
    [{ label: 'Cerrar', fn: () => { } }]);
};
{
  const base = UI.p_finish;
  UI.p_finish = () => {
    const root = base(), sc = root.querySelector('.scroll'), h3 = [...sc.querySelectorAll('h3')].find(h => h.textContent === 'Acabado de la obra');
    sc.insertBefore(tog('t-tilt', 'La luz sigue la inclinación del iPad', 'Inclina el iPad y el relieve cambia como un cuadro de verdad', TiltLight.on, async v => {
      const ok = await TiltLight.enable(v); if (v && !ok) UI.toast('El iPad no dio permiso para usar el sensor de movimiento.', 3600); UI.refreshPanel();
    }), h3);
    return root;
  };
}

// ----- ayuda dentro de la app -----
const HELP_TOPICS = [
  ['Empezar', 'Pintar, mover y acercar', 'Pinta con el Apple Pencil. Con dos dedos mueves, acercas y giras el lienzo. Toque con dos dedos: deshacer; con tres: rehacer; con cuatro: ocultar la interfaz.', 'gestos zoom girar deshacer'],
  ['Empezar', 'Elegir un pincel', 'Abre «Pinceles» en la barra de arriba. Hay 186 en 12 familias; toca uno para usarlo y «Ajustes» para cambiar tamaño, dureza, textura y más.', 'brocha lapiz oleo acuarela'],
  ['Empezar', 'Tomar un color del dibujo', 'Mantén un dedo quieto sobre el lienzo o usa el «Gotero». En Color puedes pedir que promedie una zona o que tome solo la capa activa.', 'cuentagotas gotero pipeta'],
  ['Empezar', 'Guardado automático', 'Cada cambio se guarda solo, en segundo plano, en este iPad. En la Galería están todos tus dibujos. Para tener una copia fuera, usa Más › Exportar y copias › Guardar copia del dibujo.', 'guardar copia seguridad perder'],
  ['Lápiz', 'Calibrar el lápiz a tu mano', 'Más › Lápiz y precisión › Calibrar: dibujas suave, normal y fuerte, y Trazo ajusta la curva de presión a tu forma de apretar.', 'presion sensibilidad curva'],
  ['Lápiz', 'Que la mano apoyada no pinte', 'Con el lápiz detectado, los dedos solo mueven el lienzo. En Más › Dedos y gestos decides qué hace el dedo (mover, difuminar o borrar) y cada toque rápido.', 'palma rechazo dedo'],
  ['Lápiz', 'Trazos rectos y formas perfectas', 'Deja el lápiz quieto al final del trazo y se convierte en recta, círculo, elipse o rectángulo. Para trazar con regla: Simetría y guías › Regla.', 'linea recta circulo regla'],
  ['Lápiz', 'Retocar el último trazo', 'Herramientas › Retocar el último trazo: lo suavizas, lo enderezas o le cambias grosor y color sin volver a dibujarlo.', 'corregir suavizar'],
  ['Pintura', 'Pintura húmeda y seca', 'El óleo y el acrílico se mezclan con lo que hay debajo. En Más puedes pintar sobre seco o hacer que la pintura se seque sola tras unos minutos.', 'mezclar secado oleo'],
  ['Pintura', 'Reservas (líquido de enmascarar)', 'Herramientas › Reserva: pinta las zonas que quieres proteger; el color no entra ahí hasta que quites la reserva.', 'mascara proteger acuarela'],
  ['Pintura', 'Licuar y clonar', 'Herramientas › Licuar empuja, infla, pellizca o tuerce la pintura. Clonar copia una zona pintando en otra: primero tocas el origen.', 'deformar copiar tampon'],
  ['Pintura', 'Oro, plata y purpurina', 'En Capas eliges el material de cada capa: normal, oro, plata, nácar o purpurina. Brilla según la luz del relieve.', 'metalico material brillo'],
  ['Color', 'Ver solo los valores', 'Color › Vista › Grises muestra el dibujo sin color para revisar luces y sombras. No cambia el dibujo ni lo que exportas.', 'blanco negro valores grises'],
  ['Color', 'Paleta limitada y gamas', 'En Color puedes limitar la paleta a la de un maestro (Zorn, por ejemplo) o a una gama: análogos, complementarios, cálidos o fríos.', 'armonia zorn gama'],
  ['Color', 'Cambiar un color por otro', 'Ajustes de imagen › Reemplazar color cambia un tono por otro en la capa. También hay niveles, curvas, balance y mapa de degradado.', 'reemplazar tono niveles curvas'],
  ['Capas', 'Capas de ajuste', 'Capas › Capa de ajuste cambia el color de todo lo que tiene debajo sin tocar tus capas. La puedes apagar o borrar cuando quieras.', 'ajuste no destructivo'],
  ['Capas', 'Contorno, sombra y resplandor', 'Capas › Estilo… crea una capa nueva debajo con el efecto. Si cambias el dibujo, bórrala y vuelve a crearla.', 'estilo borde sombra halo'],
  ['Capas', 'Selección avanzada', 'Con una selección activa, «Más…» ofrece borde suave, expandir, contraer, seleccionar lo pintado en la capa o todo lo parecido a un color.', 'seleccionar lazo varita pluma'],
  ['Capas', 'Mover, centrar y distorsionar', 'Herramientas › Mover y transformar. Al arrastrar, el dibujo se pega al centro del lienzo. «Distorsionar» deja mover las cuatro esquinas para dar perspectiva.', 'transformar perspectiva alinear'],
  ['Capas', 'Copiar y pegar', 'En la barra de selección: Copiar y Cortar. Herramientas › Pegar trae lo copiado en Trazo o una imagen copiada en otra app. También puedes arrastrar una imagen sobre el lienzo.', 'portapapeles pegar imagen'],
  ['Capas', 'Texto que se puede volver a editar', 'Herramientas › Texto. Después, en Capas › Editar el texto cambias lo escrito, la tipografía, la curva o el contorno. Si lo volteas o distorsionas deja de ser editable.', 'letras tipografia curva'],
  ['Composición', 'Guías de composición', 'Simetría y guías › Composición: tercios, proporción áurea, espiral, diagonales, triángulos o centro. Solo se ven en pantalla.', 'tercios aurea espiral'],
  ['Composición', 'Copiar con cuadrícula', 'Abre una imagen de referencia, pulsa «Cuadrícula» en ella y tendrás las mismas casillas numeradas en la referencia y en el lienzo.', 'cuadricula copiar referencia'],
  ['Composición', 'Calcar una imagen', 'Herramientas › Calco pone una imagen tenue para repasarla en una capa nueva. El calco no sale en la imagen exportada.', 'calco trazar repasar'],
  ['Composición', 'Ventana de referencia', 'Herramientas › Imagen de referencia. Puedes verla en espejo o en grises, acercarla, tomar colores de ella y moverla por la pantalla. Se guarda con el dibujo.', 'referencia foto'],
  ['Práctica', 'Ejercicios con puntuación', 'Herramientas › Ejercicios: líneas, círculos, elipses, presión, rayado, curvas y escala de valores. Cada trazo recibe una nota y un consejo.', 'practicar aprender ejercicio'],
  ['Salida', 'Exportar la imagen', 'Más › Exportar y copias: PNG con relieve, PNG plano, PNG transparente, JPG, PSD con capas o cada capa por separado.', 'png jpg psd guardar fotos'],
  ['Salida', 'PDF para imprimir', 'Exportar › PDF para imprimir: eliges la resolución, la hoja (a la medida, A4, A3 o carta) y si quieres marcas de corte. El PDF va en RGB.', 'imprenta imprimir pdf cm'],
  ['Salida', 'Firmar los dibujos', 'Dibuja tu firma en una capa vacía y ve a Exportar › Firma › Usar la capa activa como firma. Se añade sola al exportar, en la esquina que elijas.', 'firma marca agua'],
  ['Salida', 'Exportar varios dibujos', 'Exportar › Exportar varios dibujos (o Galería › Seleccionar): eliges los que quieras y salen todos en un ZIP, en PNG o JPG.', 'lote varios zip'],
  ['Salida', 'Animación', 'Herramientas › Animación: cada capa es un cuadro. Con «Dura ×» un cuadro se queda más tiempo. Exporta GIF, vídeo o una hoja de sprites.', 'animar gif video sprites cuadros'],
  ['Organizar', 'Carpetas, etiquetas y búsqueda', 'En la Galería, «Más» en cada dibujo permite duplicarlo, ponerle carpeta, etiquetas o nombre. Arriba puedes buscar, filtrar por carpeta y ordenar.', 'galeria carpeta etiqueta buscar duplicar'],
  ['Organizar', 'Cuaderno de varias páginas', 'Más › Convertir en cuaderno. Con la barra de abajo pasas de página y añades otras con «+». Se exporta entero a PDF.', 'cuaderno paginas libro comic'],
  ['Organizar', 'Historial y versiones', 'Más › Historial muestra cada paso para volver a cualquiera. Más › Versiones guarda fotos completas del dibujo a las que puedes volver otro día.', 'deshacer historial version'],
  ['Pantalla', 'Aspecto crema y letra grande', 'Más › Aspecto cambia entre el tema oscuro y uno crema suave. Más › Tamaño de letra agranda textos y botones.', 'tema claro oscuro letra vista'],
  ['Pantalla', 'Luz que sigue al iPad', 'Más › Luz y acabado › La luz sigue la inclinación del iPad: al inclinarlo, el relieve de la pintura cambia como en un cuadro real.', 'luz relieve sensor inclinacion']
];
function helpSearch(q) {
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), w = norm(q).split(/\s+/).filter(Boolean);
  return HELP_TOPICS.filter(t => { const hay = norm(t.join(' ')); return w.every(x => hay.includes(x)); });
}
UI.p_help = () => {
  const list = el('div', { class: 'hlp', id: 'hlplist' }), q = el('input', { type: 'search', id: 'hq', placeholder: 'Buscar: pdf, firma, cuadrícula…', 'aria-label': 'Buscar en la ayuda', oninput: () => draw() });
  function draw() {
    const r = helpSearch(q.value), out = []; let area = '';
    for (const t of r) { if (t[0] !== area) { area = t[0]; out.push(el('h3', {}, area)); } out.push(el('details', { class: 'hitem' }, el('summary', {}, t[1]), el('p', {}, t[2]))); }
    if (!r.length) out.push(el('p', { class: 'hint' }, 'No hay nada en la ayuda con esas palabras. Prueba con otra más corta.'));
    list.replaceChildren(...out);
    if (q.value.trim() && r.length <= 4) list.querySelectorAll('details').forEach(d => { d.open = true; });
  }
  draw();
  return el('div', { class: 'pwrap' }, head('Ayuda', 'Trazo ' + (window.__VER || '')), el('div', { class: 'scroll' }, el('div', { class: 'row' }, q), list));
};
// aviso de novedades, una sola vez por versión (quien abre la app por primera vez ve el saludo normal)
App.whatsNew = () => { const v = window.__VER || ''; if (!v || LS.get('seenVer', '') === v) return false; LS.set('seenVer', v); setTimeout(() => UI.toast('Trazo se actualizó a la versión ' + v.replace(/^v/, '') + '. Mira lo nuevo en Más › Ayuda.', 6000), 1500); return true; };
