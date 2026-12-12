// ---------- 0.3: salida, organización e interfaz (animación, PDF, firma, lotes, galería, cuaderno, luz, tema) ----------

// ===== 43 · animación: duración por cuadro y hoja de sprites =====
Anim.hold = i => { const L = App.painter.layers[i]; return clamp(Math.round((L && L.hold) || 1), 1, 12); };
Anim.setHold = n => { const P = App.painter, L = P.layers[P.active]; n = clamp(Math.round(n), 1, 12); L.hold = n > 1 ? n : undefined; if (App.doc) { App.doc.touched = true; scheduleSave(); } UI.syncCtx(); };
// reproducir: cada cuadro dura lo suyo
Anim.play = function () {
  const P = App.painter; if (!this.on()) return;
  if (P.anim.playing) return this.stop();
  P._settleAll(); P.anim.playing = true; UI.syncCtx();
  const tick = () => {
    if (!P.anim || !P.anim.playing || App.painter !== P) return;
    const n = P.layers.length, a = this.f0(); let i = P.active + 1; if (i >= n) i = a;
    P.active = i; P.dirty = P.full(); requestFrame();
    this.timer = setTimeout(tick, 1000 / P.anim.fps * this.hold(i));
  };
  this.timer = setTimeout(tick, 1000 / P.anim.fps * this.hold(P.active));
};
Anim.stop = function () { clearTimeout(this.timer); const P = App.painter; if (P && P.anim && P.anim.playing) { P.anim.playing = false; P.dirty = P.full(); UI.syncCtx(); requestFrame(); } };
// duración total en segundos
Anim.seconds = function () { const P = App.painter; let t = 0; for (let i = this.f0(); i < P.layers.length; i++) t += this.hold(i); return t / P.anim.fps; };
Anim.export = async function (asGif) {
  if (!this.on()) return null;
  if (!asGif && !canVideo()) asGif = true;
  this.stop(); UI.toast('Armando la animación…', 60000);
  await new Promise(r => setTimeout(r, 40));
  try {
    const P = App.painter, fps = P.anim.fps, a = this.f0(), holds = []; for (let i = a; i < P.layers.length; i++) holds.push(this.hold(i));
    let out;
    if (asGif) { const fr = this.frames(480); out = { blob: gifEncode(fr.map(f => f.px), fr[0].w, fr[0].h, holds.map(h => Math.max(2, Math.round(100 / fps * h)))), ext: 'gif' }; }
    else {
      const fr = this.frames(1080), w = fr[0].w & ~1, h = fr[0].h & ~1, cs = fr.map(f => pxToCanvas(f.px, f.w, f.h)), seq = [];
      cs.forEach((c, i) => { for (let k = 0; k < holds[i]; k++) seq.push(c); });
      const loops = Math.max(1, Math.ceil(3 * fps / seq.length));
      out = await framesToVideo(seq.length * loops, w, h, fps, async (g, i) => { g.drawImage(seq[i % seq.length], 0, 0); });
    }
    const r = await deliverFile(out.blob, safeName() + ' animación.' + out.ext);
    UI.toast(r === 'view' ? 'La animación solo se puede guardar desde la app instalada o desde Safari.' : r === 'declined' ? 'Exportación cancelada' : 'Animación lista', 3500);
    return out;
  } catch (e) { UI.toast('No se pudo exportar la animación: ' + e.message, 4000); return null; }
};
// hoja de sprites: todos los cuadros en una rejilla, con fondo transparente
Anim.sheet = function (maxCell) {
  const P = App.painter, a = this.f0(), n = P.layers.length - a; if (n < 1) return null;
  P._settleAll();
  const k = Math.min(1, (maxCell || 512) / Math.max(P.w, P.h)), cw = Math.max(1, Math.round(P.w * k)), ch = Math.max(1, Math.round(P.h * k)), cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols);
  const c = document.createElement('canvas'); c.width = cw * cols; c.height = ch * rows; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  for (let i = 0; i < n; i++) { const f = pxToCanvas(P.readLayer(P.layers[a + i], 'c'), P.w, P.h); g.drawImage(f, (i % cols) * cw, Math.floor(i / cols) * ch, cw, ch); }
  P.freeTemp();
  return { canvas: c, n, cols, rows, cw, ch };
};
Anim.exportSheet = async function () {
  if (!this.on()) return null;
  this.stop(); const s = this.sheet(512); if (!s) return null;
  const blob = await new Promise(r => s.canvas.toBlob(r, 'image/png')), r = await deliverFile(blob, safeName() + ' sprites.png');
  UI.toast(r === 'declined' ? 'Exportación cancelada' : s.n + ' cuadros de ' + s.cw + ' × ' + s.ch + ' px, en ' + s.cols + ' columnas', 4200);
  return blob;
};

// ===== 45 · firma =====
const Sign = {
  img: null,
  def() { return Object.assign({ on: false, pos: 'br', size: 0.18, op: 0.9 }, App.set.sign || {}); },
  active() { return !!this.img && this.def().on; },
  async load() {
    if (!Store.ok) return false;
    try { const v = await Store.getBlob('sig'); if (!v || !v.d) return false; const im = await blobToImg(new Blob([v.d], { type: 'image/png' })); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); this.img = c; return true; }
    catch (_) { return false; }
  },
  // guarda como firma lo pintado en la capa activa (recortado a lo que tiene pintura)
  async fromLayer() {
    const P = App.painter, keep = P.selOn; if (keep) return false;
    const r = P.readSelected(); if (!r) return false;
    const c = pxToCanvas(r.px, r.w, r.h); this.img = c;
    const s = this.def(); s.on = true; App.set.sign = s; App.saveSet();
    if (Store.ok) { try { const b = await new Promise(res => c.toBlob(res, 'image/png')); await Store.setBlob('sig', { d: await b.arrayBuffer() }); } catch (_) { } }
    return true;
  },
  async clear() { this.img = null; const s = this.def(); s.on = false; App.set.sign = s; App.saveSet(); if (Store.ok) { try { await Store.delBlob('sig'); } catch (_) { } } },
  // dónde va la firma en una imagen de w × h
  rect(w, h) {
    const s = this.def(), im = this.img, sw = Math.max(8, w * s.size), sh = sw * im.height / im.width, m = Math.min(w, h) * 0.03;
    return [s.pos[1] === 'l' ? m : w - m - sw, s.pos[0] === 't' ? m : h - m - sh, sw, sh];
  },
  apply(canvas) {
    if (!this.active()) return false;
    const g = canvas.getContext('2d'), r = this.rect(canvas.width, canvas.height);
    g.save(); g.globalAlpha = this.def().op; g.imageSmoothingQuality = 'high'; g.drawImage(this.img, r[0], r[1], r[2], r[3]); g.restore(); return true;
  }
};
// imagen final de una exportación, con la firma si está activada
async function signedBlob(e, type, q) {
  if (!Sign.active()) return pxToBlob(e.px, e.w, e.h, type, q);
  const c = pxToCanvas(e.px, e.w, e.h); Sign.apply(c);
  return new Promise(r => c.toBlob(r, type || 'image/png', q));
}

// ===== 44 · PDF para imprenta =====
const PDF_PAGES = { fit: null, a4: [595.28, 841.89], a3: [841.89, 1190.55], letter: [612, 792] };
const MM = 72 / 25.4;
// pages: [{ jpg: Uint8Array, w, h }]   o: { dpi, page: 'fit' | 'a4' | 'a3' | 'letter', marks, title }
function pdfBuild(pages, o) {
  o = Object.assign({ dpi: 300, page: 'fit', marks: false, title: 'Trazo' }, o);
  const enc = new TextEncoder(), chunks = [], offs = []; let len = 0;
  const put = d => { const u = typeof d === 'string' ? enc.encode(d) : d; chunks.push(u); len += u.length; };
  const obj = (n, body) => { offs[n] = len; put(n + ' 0 obj\n'); body(); put('\nendobj\n'); };
  const f = v => (Math.round(v * 100) / 100).toString();
  const hex = s => { let h = 'FEFF'; for (const ch of String(s)) { const c = ch.codePointAt(0); if (c > 0xffff) { const v = c - 0x10000; h += (0xd800 + (v >> 10)).toString(16).toUpperCase() + (0xdc00 + (v & 1023)).toString(16).toUpperCase(); } else h += c.toString(16).toUpperCase().padStart(4, '0'); } return '<' + h + '>'; };
  put('%PDF-1.4\n'); put(new Uint8Array([37, 0xE2, 0xE3, 0xCF, 0xD3, 10]));      // la segunda línea marca el archivo como binario
  const n = pages.length, total = 3 + n * 3;                  // 1 catálogo, 2 páginas, 3 info, y por página: página, contenido, imagen
  obj(1, () => put('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => put('<< /Type /Pages /Count ' + n + ' /Kids [' + pages.map((_, i) => (4 + i * 3) + ' 0 R').join(' ') + '] >>'));
  obj(3, () => put('<< /Title ' + hex(o.title) + ' /Creator ' + hex('Trazo') + ' /Producer ' + hex('Trazo') + ' >>'));
  const info = [];
  pages.forEach((pg, i) => {
    const iw = pg.w / o.dpi * 72, ih = pg.h / o.dpi * 72, mk = o.marks ? 12 * MM : 0;
    let PW, PH, dw = iw, dh = ih;
    if (o.page === 'fit' || !PDF_PAGES[o.page]) { PW = iw + 2 * mk; PH = ih + 2 * mk; }
    else {
      const sz = PDF_PAGES[o.page]; PW = pg.w >= pg.h ? Math.max(sz[0], sz[1]) : Math.min(sz[0], sz[1]); PH = pg.w >= pg.h ? Math.min(sz[0], sz[1]) : Math.max(sz[0], sz[1]);
      const mg = Math.max(10 * MM, mk), k = Math.min(1, (PW - 2 * mg) / iw, (PH - 2 * mg) / ih); dw = iw * k; dh = ih * k;
    }
    const x = (PW - dw) / 2, y = (PH - dh) / 2;
    let cs = 'q ' + f(dw) + ' 0 0 ' + f(dh) + ' ' + f(x) + ' ' + f(y) + ' cm /Im0 Do Q\n';
    if (o.marks) {
      const g = 3 * MM, l = 6 * MM; cs += '0 G 0.25 w\n';
      for (const cx of [x, x + dw]) for (const cy of [y, y + dh]) {
        const sx = cx === x ? -1 : 1, sy = cy === y ? -1 : 1;
        cs += f(cx + sx * g) + ' ' + f(cy) + ' m ' + f(cx + sx * (g + l)) + ' ' + f(cy) + ' l S\n' + f(cx) + ' ' + f(cy + sy * g) + ' m ' + f(cx) + ' ' + f(cy + sy * (g + l)) + ' l S\n';
      }
    }
    const a = 4 + i * 3;
    obj(a, () => put('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + f(PW) + ' ' + f(PH) + '] /Resources << /XObject << /Im0 ' + (a + 2) + ' 0 R >> >> /Contents ' + (a + 1) + ' 0 R >>'));
    obj(a + 1, () => { put('<< /Length ' + cs.length + ' >>\nstream\n'); put(cs); put('endstream'); });
    obj(a + 2, () => { put('<< /Type /XObject /Subtype /Image /Width ' + pg.w + ' /Height ' + pg.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + pg.jpg.length + ' >>\nstream\n'); put(pg.jpg); put('\nendstream'); });
    info.push({ pw: PW, ph: PH, x, y, w: dw, h: dh });
  });
  const xref = len;
  put('xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n');
  for (let i = 1; i <= total; i++) put(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
  put('trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
  const blob = new Blob(chunks, { type: 'application/pdf' }); blob.info = info; return blob;
}
// JPG de un Painter para el PDF (con firma)
async function pdfPage(P) {
  const e = P.exportPixels(1, true, true), b = await signedBlob(e, 'image/jpeg', 0.95);
  return { jpg: new Uint8Array(await b.arrayBuffer()), w: e.w, h: e.h };
}
// o: { dpi, page, marks, book }
async function exportPDF(o) {
  o = Object.assign({ dpi: 300, page: 'fit', marks: false, book: false }, o);
  UI.toast('Preparando el PDF…', 60000); await new Promise(r => setTimeout(r, 40));
  try {
    const pages = [];
    if (o.book && App.doc.book) {
      await flushSave();
      for (const d of await Book.pages()) {
        if (d.id === App.doc.id) pages.push(await pdfPage(App.painter));
        else { const t = await loadDocument(App, d.id); try { pages.push(await pdfPage(t.P)); } finally { t.P.destroy(); } }
      }
    } else pages.push(await pdfPage(App.painter));
    const blob = pdfBuild(pages, Object.assign({ title: App.doc.name }, o)), r = await deliverFile(blob, safeName() + '.pdf');
    UI.toast(r === 'view' ? 'El PDF solo se puede guardar desde la app instalada o desde Safari.' : r === 'declined' ? 'Exportación cancelada' : 'PDF listo: ' + pages.length + (pages.length === 1 ? ' página' : ' páginas'), 3600);
    return blob;
  } catch (e) { UI.toast('No se pudo crear el PDF: ' + e.message, 4200); return null; }
}

// ===== 45 · exportar varios dibujos a la vez =====
async function batchExport(ids, fmt) {
  if (!ids || !ids.length) return null;
  await flushSave();
  const files = [], used = {}, jpg = fmt === 'jpg';
  try {
    for (let i = 0; i < ids.length; i++) {
      UI.toast('Exportando ' + (i + 1) + ' de ' + ids.length + '…', 60000); await new Promise(r => setTimeout(r, 20));
      let P, tmp = null, name;
      if (App.doc && ids[i] === App.doc.id) { P = App.painter; name = App.doc.name; } else { tmp = await loadDocument(App, ids[i]); P = tmp.P; name = tmp.meta.name; }
      try {
        const e = P.exportPixels(1, true, true), b = await signedBlob(e, jpg ? 'image/jpeg' : 'image/png', 0.93);
        let base = (name || 'dibujo').replace(/[^\p{L}\p{N} _.-]+/gu, '').trim().slice(0, 60) || 'dibujo'; used[base] = (used[base] || 0) + 1; if (used[base] > 1) base += ' (' + used[base] + ')';
        files.push({ name: base + (jpg ? '.jpg' : '.png'), data: new Uint8Array(await b.arrayBuffer()) });
      } finally { if (tmp) tmp.P.destroy(); }
    }
    const blob = zipStore(files), r = await deliverFile(blob, 'Trazo ' + files.length + ' dibujos.zip');
    UI.toast(r === 'declined' ? 'Exportación cancelada' : files.length + ' dibujos exportados en un ZIP', 3600);
    blob.files = files.map(f => f.name); return blob;
  } catch (e) { UI.toast('No se pudo exportar: ' + e.message, 4200); return null; }
}

// ===== 46 · galería: carpetas, etiquetas, búsqueda, duplicar =====
Store.patchDoc = async function (id, patch) {
  const m = await this.getDoc(id); if (!m) return null;
  Object.assign(m, patch); await this._tx(['docs'], 'readwrite', t => { t.objectStore('docs').put(m); });
  if (App.doc && App.doc.id === id) Object.assign(App.doc, patch);
  return m;
};
Store.dupDoc = async function (id, name) {
  const m = await this.getDoc(id); if (!m) return null;
  const nid = newId(), all = await this.getAllOf(id), ref = await this.getBlob('ref:' + id);
  const m2 = Object.assign({}, m, { id: nid, name: name || m.name + ' copia', created: Date.now(), updated: Date.now(), book: '', page: 0 });
  await this._tx(['docs', 'blobs'], 'readwrite', t => { t.objectStore('docs').put(m2); const bs = t.objectStore('blobs'); for (const [k, v] of all) bs.put(v, nid + k.slice(id.length)); if (ref) bs.put(ref, 'ref:' + nid); });
  return m2;
};
// filtra y ordena la lista de dibujos; los cuadernos se muestran como una sola tarjeta (su primera página)
function galleryFilter(docs, o) {
  o = Object.assign({ q: '', folder: null, sort: 'recent' }, o);
  const books = {}; for (const d of docs) if (d.book) (books[d.book] = books[d.book] || []).push(d);
  for (const k in books) books[k].sort((a, b) => (a.page || 0) - (b.page || 0));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), q = norm(o.q).trim();
  let out = docs.filter(d => !d.book || books[d.book][0] === d).map(d => {
    const pages = d.book ? books[d.book] : null;
    return Object.assign({}, d, { pages: pages ? pages.length : 0, updated: pages ? Math.max(...pages.map(p => p.updated || 0)) : d.updated });
  });
  if (o.folder != null) out = out.filter(d => (d.folder || '') === o.folder);
  if (q) out = out.filter(d => norm(d.name).includes(q) || (d.tags || []).some(t => norm(t).includes(q)) || norm(d.folder).includes(q));
  out.sort(o.sort === 'name' ? (a, b) => norm(a.name).localeCompare(norm(b.name), 'es') : o.sort === 'old' ? (a, b) => (a.updated || 0) - (b.updated || 0) : (a, b) => (b.updated || 0) - (a.updated || 0));
  return out;
}
const galleryFolders = docs => [...new Set(docs.map(d => d.folder || '').filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
const parseTags = s => [...new Set(String(s || '').split(/[,;#\n]+/).map(t => t.trim()).filter(Boolean))].slice(0, 12);

// ===== 47 · cuaderno de varias páginas =====
const Book = {
  async pages(book) {
    book = book || (App.doc && App.doc.book); if (!book) return [];
    return (await Store.list()).filter(d => d.book === book).sort((a, b) => (a.page || 0) - (b.page || 0));
  },
  // convierte el dibujo actual en la primera página de un cuaderno
  async make() {
    if (!App.doc || App.doc.book) return false;
    App.doc.book = 'b' + newId(); App.doc.page = 1; App.doc.touched = true; await flushSave(); UI.bookBar(); return true;
  },
  async addPage() {
    if (!App.doc) return false;
    if (!App.doc.book) await this.make();
    await flushSave();
    const cur = App.doc, P = App.painter, pages = await this.pages(cur.book), last = pages.length ? Math.max(...pages.map(p => p.page || 0)) : 1;
    await newDoc({ w: P.w, h: P.h, surface: P.paper.id, name: cur.name });
    Object.assign(App.doc, { book: cur.book, page: last + 1, folder: cur.folder || '', tags: (cur.tags || []).slice(), touched: true });
    await flushSave(); LS.set('lastDoc', App.doc.id); UI.bookBar(); UI.onChange(); return true;
  },
  async go(d) {
    const pages = await this.pages(); if (pages.length < 2) return false;
    const i = pages.findIndex(p => p.id === App.doc.id), j = clamp(i + d, 0, pages.length - 1); if (i < 0 || j === i) return false;
    await openDoc(pages[j].id); return true;
  },
  // saca la página actual del cuaderno (queda como dibujo suelto)
  async leave() { if (!App.doc || !App.doc.book) return false; App.doc.book = ''; App.doc.page = 0; App.doc.touched = true; await flushSave(); UI.bookBar(); return true; }
};

// ===== 48 · la luz sigue la inclinación del iPad =====
const TiltLight = {
  on: false, base: null, h: null,
  async enable(v) {
    if (!v) { if (this.h) window.removeEventListener('deviceorientation', this.h); this.h = null; this.on = false; this.restore(); return true; }
    if (this.on) return true;
    try { const D = window.DeviceOrientationEvent; if (D && typeof D.requestPermission === 'function') { const r = await D.requestPermission(); if (r !== 'granted') return false; } } catch (_) { return false; }
    if (!('ondeviceorientation' in window) && !window.DeviceOrientationEvent) return false;
    this.on = true; this.base = null; this.h = e => this.handle(e); window.addEventListener('deviceorientation', this.h); return true;
  },
  restore() { const P = App.painter; if (P && this.base) { P.light.az = this.base.az; P.light.el = this.base.el; requestFrame(); } this.base = null; },
  // la luz se queda quieta en la habitación: al inclinar el iPad cambia el ángulo con que da en el lienzo
  handle(e) {
    const P = App.painter; if (!this.on || !P || e.beta == null || e.gamma == null) return;
    if (!this.base || this.base.P !== P) { this.base = { P, b: e.beta, g: e.gamma, az: P.light.az, el: P.light.el }; return; }
    const B = this.base, ang = ((screen.orientation && screen.orientation.angle) || 0) * Math.PI / 180, co = Math.cos(ang), si = Math.sin(ang);
    let db = (e.beta - B.b) * Math.PI / 180, dg = (e.gamma - B.g) * Math.PI / 180;
    const t = db * co - dg * si; dg = db * si + dg * co; db = t;                    // con el iPad apaisado los ejes cambian
    db = clamp(db, -1, 1); dg = clamp(dg, -1, 1);
    const a = B.az * Math.PI / 180, el = B.el * Math.PI / 180; let x = Math.cos(el) * Math.cos(a), y = Math.cos(el) * Math.sin(a), z = Math.sin(el);
    let c = Math.cos(dg), s = Math.sin(dg); const x1 = x * c - z * s, z1 = x * s + z * c; x = x1; z = z1;        // giro alrededor del eje vertical de la pantalla
    c = Math.cos(db); s = Math.sin(db); const y1 = y * c - z * s, z2 = y * s + z * c; y = y1; z = z2;              // giro alrededor del eje horizontal
    P.light.az = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; P.light.el = clamp(Math.asin(clamp(z, -1, 1)) * 180 / Math.PI, 10, 85);
    requestFrame();
  }
};

// ===== 49 · tema y tamaño de letra =====
const THEMES = { dark: { bg: [0.13, 0.125, 0.12], color: '#211f1d' }, cream: { bg: [0.78, 0.74, 0.66], color: '#efe6d4' } };
function applyTheme() {
  const t = THEMES[App.set.theme] ? App.set.theme : 'dark', z = clamp(App.set.ui || 1, 1, 1.3), r = document.documentElement;
  r.dataset.theme = t; r.style.setProperty('--uiz', String(z));
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', THEMES[t].color);
  if (App.painter) { App.painter.bg = THEMES[t].bg.slice(); requestFrame(); }
}

// al cambiar de dibujo: tema del fondo, barra del cuaderno y luz
{
  const od = App.onDoc;
  App.onDoc = () => { if (od) od(); applyTheme(); if (TiltLight.on) TiltLight.base = null; UI.bookBar(); };
}
