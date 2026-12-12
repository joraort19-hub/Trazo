// ---------- archivos: ZIP, PSD, GIF, vídeo, exportación, copia de seguridad, proceso y animación ----------
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

// ZIP sin compresión (los PNG ya van comprimidos). files: [{name, data: Uint8Array}]
function zipStore(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  let off = 0, csz = 0;
  for (const f of files) {
    const nm = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(12, 0x21, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, sz, true); lh.setUint32(22, sz, true); lh.setUint16(26, nm.length, true);
    parts.push(lh.buffer, nm, f.data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(14, 0x21, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, sz, true); ch.setUint32(24, sz, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
    central.push(ch.buffer, nm); csz += 46 + nm.length; off += 30 + nm.length + sz;
  }
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csz, true); e.setUint32(16, off, true);
  return new Blob(parts.concat(central, [e.buffer]), { type: 'application/zip' });
}
function zipRead(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf), dec = new TextDecoder(), out = new Map();
  let p = u8.length - 22;
  while (p >= 0 && dv.getUint32(p, true) !== 0x06054b50) p--;
  if (p < 0) throw new Error('El archivo no es una copia de Trazo');
  const n = dv.getUint16(p + 10, true); let c = dv.getUint32(p + 16, true);
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(c, true) !== 0x02014b50) break;
    const method = dv.getUint16(c + 10, true), sz = dv.getUint32(c + 20, true), nl = dv.getUint16(c + 28, true), xl = dv.getUint16(c + 30, true), cl = dv.getUint16(c + 32, true), lo = dv.getUint32(c + 42, true);
    const name = dec.decode(u8.subarray(c + 46, c + 46 + nl));
    const ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
    if (method === 0) out.set(name, u8.subarray(ds, ds + sz));
    c += 46 + nl + xl + cl;
  }
  return out;
}

// PSD con capas (sin compresión). layers de abajo hacia arriba: {name, px RGBA sin premultiplicar, opacity, visible, blend}
const PSD_BLEND = ['norm', 'mul ', 'scrn', 'over', 'sLit', 'dark', 'lite', 'lddg', 'div ', 'idiv', 'hLit', 'diff', 'colr', 'lum '];
function psdBuild(w, h, layers, merged) {
  const chunks = [];
  const bytes = n => { const b = new Uint8Array(n); chunks.push(b); return new DataView(b.buffer); };
  const str = s => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; chunks.push(b); };
  let d = bytes(26);
  d.setUint32(0, 0x38425053); d.setUint16(4, 1); d.setUint16(12, 3); d.setUint32(14, h); d.setUint32(18, w); d.setUint16(22, 8); d.setUint16(24, 3);
  bytes(4); bytes(4);                                   // datos de modo de color y recursos: vacíos
  const recs = layers.map(L => {
    let x0 = w, y0 = h, x1 = 0, y1 = 0; const px = L.px;
    for (let y = 0; y < h; y++) for (let x = 0, i = (y * w) * 4 + 3; x < w; x++, i += 4) if (px[i]) { if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; if (y >= y1) y1 = y + 1; }
    if (x1 <= x0) { x0 = y0 = 0; x1 = y1 = 0; }
    const lw = x1 - x0, lh = y1 - y0, pl = [new Uint8Array(lw * lh), new Uint8Array(lw * lh), new Uint8Array(lw * lh), new Uint8Array(lw * lh)];
    for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) { const s = ((y + y0) * w + x + x0) * 4, o = y * lw + x; pl[0][o] = px[s + 3]; pl[1][o] = px[s]; pl[2][o] = px[s + 1]; pl[3][o] = px[s + 2]; }
    const ascii = L.name.normalize('NFD').replace(/[^\x20-\x7e]/g, '').slice(0, 31) || 'Capa';
    const nameLen = Math.ceil((1 + ascii.length) / 4) * 4, uni = L.name.slice(0, 60), luni = 12 + 4 + uni.length * 2 + ((uni.length * 2) % 4 ? 2 : 0);
    return { L, x0, y0, x1, y1, lw, lh, pl, ascii, nameLen, uni, luni, extra: 8 + nameLen + luni };
  });
  let info = 2;
  for (const r of recs) info += 16 + 2 + 24 + 12 + 4 + r.extra + 4 * (2 + r.lw * r.lh);
  const pad = info % 2;
  d = bytes(4); d.setUint32(0, 4 + info + pad + 4);
  d = bytes(4); d.setUint32(0, info + pad);
  d = bytes(2); d.setInt16(0, recs.length);
  for (const r of recs) {
    d = bytes(18 + 24);
    d.setInt32(0, r.y0); d.setInt32(4, r.x0); d.setInt32(8, r.y1); d.setInt32(12, r.x1); d.setUint16(16, 4);
    [-1, 0, 1, 2].forEach((id, k) => { d.setInt16(18 + k * 6, id); d.setUint32(20 + k * 6, 2 + r.lw * r.lh); });
    str('8BIM'); str(PSD_BLEND[r.L.blend] || 'norm');
    d = bytes(4); d.setUint8(0, Math.round(clamp(r.L.opacity, 0, 1) * 255)); d.setUint8(2, r.L.visible ? 0 : 2);
    d = bytes(4); d.setUint32(0, r.extra);
    bytes(8);
    d = bytes(r.nameLen); d.setUint8(0, r.ascii.length); for (let i = 0; i < r.ascii.length; i++) d.setUint8(1 + i, r.ascii.charCodeAt(i));
    str('8BIM'); str('luni');
    const ul = r.luni - 12; d = bytes(4 + ul); d.setUint32(0, ul); d.setUint32(4, r.uni.length); for (let i = 0; i < r.uni.length; i++) d.setUint16(8 + i * 2, r.uni.charCodeAt(i));
  }
  for (const r of recs) for (const p of r.pl) { bytes(2); chunks.push(p); }
  if (pad) bytes(1);
  bytes(4);                                             // máscara global: vacía
  bytes(2);                                             // imagen compuesta sin compresión
  for (let c = 0; c < 3; c++) { const pln = new Uint8Array(w * h); for (let i = 0, j = c; i < w * h; i++, j += 4) pln[i] = merged[j]; chunks.push(pln); }
  return new Blob(chunks, { type: 'image/vnd.adobe.photoshop' });
}

// GIF animado con paleta fija de 252 colores y tramado
function gifEncode(frames, w, h, delayCs) {
  const out = [], push = (...b) => { for (const v of b) out.push(v & 255); }, w16 = v => push(v, v >> 8);
  'GIF89a'.split('').forEach(c => push(c.charCodeAt(0)));
  w16(w); w16(h); push(0xF7, 0, 0);
  for (let i = 0; i < 256; i++) { if (i < 252) push(Math.round((Math.floor(i / 42)) * 51), Math.round((Math.floor(i / 6) % 7) * 42.5), Math.round((i % 6) * 51)); else push(0, 0, 0); }
  push(0x21, 0xFF, 0x0B); 'NETSCAPE2.0'.split('').forEach(c => push(c.charCodeAt(0))); push(3, 1, 0, 0, 0);
  const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  let fi = 0;
  for (const px of frames) {
    push(0x21, 0xF9, 4, 4); w16(Array.isArray(delayCs) ? delayCs[fi++] : delayCs); push(0, 0);      // un retardo común o uno por cuadro
    push(0x2C); w16(0); w16(0); w16(w); w16(h); push(0);
    const idx = new Uint8Array(w * h);
    for (let y = 0, i = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, i++, j += 4) {
      const t = (B[(y & 3) * 4 + (x & 3)] / 16 - 0.5);
      const r = clamp(Math.round(px[j] / 51 + t * 0.9), 0, 5), g = clamp(Math.round(px[j + 1] / 42.5 + t * 0.9), 0, 6), b = clamp(Math.round(px[j + 2] / 51 + t * 0.9), 0, 5);
      idx[i] = r * 42 + g * 6 + b;
    }
    push(8);
    // LZW
    const sub = []; let cur = 0, bits = 0, size = 9, next = 258, dict = new Map();
    const emit = code => { cur |= code << bits; bits += size; while (bits >= 8) { sub.push(cur & 255); cur >>>= 8; bits -= 8; } };
    emit(256);
    let pre = idx[0];
    for (let i = 1; i < idx.length; i++) {
      const c = idx[i], key = (pre << 8) | c, f = dict.get(key);
      if (f !== undefined) pre = f;
      else {
        emit(pre);
        if (next < 4096) { dict.set(key, next++); if (next > (1 << size) && size < 12) size++; }
        else { emit(256); dict = new Map(); next = 258; size = 9; }
        pre = c;
      }
    }
    emit(pre); emit(257); if (bits > 0) sub.push(cur & 255);
    for (let i = 0; i < sub.length; i += 255) { const n = Math.min(255, sub.length - i); push(n); for (let k = 0; k < n; k++) out.push(sub[i + k]); }
    push(0);
  }
  push(0x3B);
  return new Blob([new Uint8Array(out)], { type: 'image/gif' });
}

// vídeo a partir de fotogramas (función que dibuja cada uno en el lienzo dado)
const canVideo = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
async function framesToVideo(n, w, h, fps, draw) {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error('Este navegador no graba vídeo');
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), stream = c.captureStream(fps);
  const mime = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => { try { return MediaRecorder.isTypeSupported(m); } catch (_) { return false; } });
  if (!mime) throw new Error('Este navegador no graba vídeo');
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6e6 }), chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  const done = new Promise(r => { rec.onstop = r; });
  rec.start();
  const dt = 1000 / fps;
  for (let i = 0; i < n; i++) { const t0 = performance.now(); await draw(g, i); await new Promise(r => setTimeout(r, Math.max(4, dt - (performance.now() - t0)))); }
  await new Promise(r => setTimeout(r, dt * 2));
  rec.stop(); await done;
  return { blob: new Blob(chunks, { type: mime.split(';')[0] }), ext: mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm' };
}

function safeName() { return (App.doc.name || 'dibujo').replace(/[^\p{L}\p{N} _.-]+/gu, '').trim().slice(0, 60) || 'dibujo'; }
async function blobU8(b) { return new Uint8Array(await b.arrayBuffer()); }

// todas las formas de exportar
async function exportAs(kind) {
  const P = App.painter, name = safeName();
  UI.toast('Preparando el archivo…', 6000);
  await new Promise(r => setTimeout(r, 40));
  try {
    let blob, fname;
    if (kind === 'png' || kind === 'flat') { const e = P.exportPixels(1, kind === 'png', true); blob = await signedBlob(e, 'image/png'); fname = name + '.png'; }
    else if (kind === 'jpg') { const e = P.exportPixels(1, true, true); blob = await signedBlob(e, 'image/jpeg', 0.93); fname = name + '.jpg'; }
    else if (kind === 'transp') { const e = P.exportTransparent(); blob = await pxToBlob(e.px, e.w, e.h); fname = name + ' transparente.png'; }
    else if (kind === 'layers') {
      P._settleAll(); const files = [];
      for (let i = 0; i < P.layers.length; i++) { const L = P.layers[i]; files.push({ name: String(i + 1).padStart(2, '0') + ' ' + L.name.replace(/[\\/:*?"<>|]+/g, '') + '.png', data: await blobU8(await pxToBlob(P.readLayer(L, 'c'), P.w, P.h)) }); }
      blob = zipStore(files); fname = name + ' capas.zip';
    } else if (kind === 'psd') {
      P._settleAll();
      const layers = P.layers.map(L => ({ name: L.name, px: P.readLayer(L, 'c'), opacity: L.opacity, visible: L.visible, blend: L.blend }));
      blob = psdBuild(P.w, P.h, layers, P.exportPixels(1, false, false).px); fname = name + '.psd';
    } else if (kind === 'project') { blob = await projectBlob(); fname = name + '.trazo.zip'; }
    P.freeTemp();
    const r = await deliverFile(blob, fname);
    if (r === 'view') {
      if (/^image\/(png|jpeg)/.test(blob.type)) {
        const url = URL.createObjectURL(blob);
        UI.modal('Tu imagen', [el('p', { class: 'hint' }, 'Mantén el dedo sobre la imagen y elige «Guardar en Fotos».'), el('img', { class: 'expimg', src: url, alt: 'Dibujo exportado' })], [{ label: 'Listo', primary: true, fn: () => { setTimeout(() => URL.revokeObjectURL(url), 500); } }]);
        $('#overlay .modal').classList.add('wide');
      } else UI.toast('Este formato solo se puede guardar desde la app instalada o desde Safari.', 4200);
    } else UI.toast(r === 'declined' ? 'Exportación cancelada' : 'Archivo listo');
    return blob;
  } catch (err) { UI.toast('No se pudo exportar: ' + err.message, 4000); return null; }
}

// copia de seguridad: un ZIP con los datos del dibujo y todas sus capas
function docMeta() {
  const P = App.painter, d = App.doc;
  return {
    app: 'trazo', v: 2, id: d.id, name: d.name, w: P.w, h: P.h, created: d.created, updated: Date.now(),
    paper: { id: P.paper.id, color: P.paper.color, scale: P.paper.scale, relScale: P.paper.relScale },
    layers: P.layers.map(L => Object.assign({ id: L.id, name: L.name, opacity: L.opacity, blend: L.blend, visible: L.visible, hasH: !!L.h, lock: L.lock, clip: L.clip, hasM: !!L.maskL, maskOn: L.maskOn }, layerExtra(L))),
    fx: P.fx, light: P.light, guide: { grid: P.guide.grid, vp: P.guide.vp, vp1: P.guide.vp1, vp2: P.guide.vp2, comp: P.guide.comp || '', compRot: P.guide.compRot || 0, cells: P.guide.cells || 0 },
    anim: P.anim ? { on: P.anim.on, bg: P.anim.bg, onion: P.anim.onion, fps: P.anim.fps } : null, active: P.active, nextId: P.nextId
  };
}
async function projectBlob() {
  const P = App.painter; P._settleAll();
  const meta = docMeta(), files = [{ name: 'trazo.json', data: new TextEncoder().encode(JSON.stringify(meta)) }];
  for (const L of P.layers) {
    files.push({ name: 'capa-' + L.id + '-c.png', data: await blobU8(await pxToBlob(P.readLayer(L, 'c'), P.w, P.h)) });
    if (L.h) files.push({ name: 'capa-' + L.id + '-h.png', data: await blobU8(await pxToBlob(P.readLayer(L, 'h'), P.w, P.h)) });
    if (L.maskL) files.push({ name: 'capa-' + L.id + '-m.png', data: await blobU8(await pxToBlob(P.readLayer(L, 'm'), P.w, P.h)) });
  }
  const th = P.exportPixels(360 / P.w, true);
  meta.thumb = pxToCanvas(th.px, th.w, th.h).toDataURL('image/jpeg', 0.82);
  files[0].data = new TextEncoder().encode(JSON.stringify(meta));
  return zipStore(files);
}
async function importProject(file) {
  const z = zipRead(await file.arrayBuffer()), mj = z.get('trazo.json');
  if (!mj) throw new Error('El archivo no es una copia de Trazo');
  const meta = JSON.parse(new TextDecoder().decode(mj));
  if (meta.app !== 'trazo' || !meta.w || !meta.layers) throw new Error('El archivo no es una copia de Trazo');
  if (!Store.ok) throw new Error('Este navegador no permite guardar aquí');
  await flushSave();
  meta.id = newId(); meta.updated = Date.now();
  const blobs = {}, keep = new Set();      // las imágenes van como ArrayBuffer: los Blob fallan en la navegación privada de Safari
  for (const m of meta.layers) for (const k of ['c', 'h', 'm']) { const d = z.get('capa-' + m.id + '-' + k + '.png'); if (d) { const key = meta.id + ':' + m.id + ':' + k; blobs[key] = d.slice().buffer; keep.add(key); } }
  await Store.put(meta, blobs, keep);
  await openDoc(meta.id);
  return meta.name;
}

// ----- vídeo acelerado del proceso -----
const Lapse = window.Lapse = {
  frames: [], t: 0, timer: 0, docId: null, w: 0, h: 0,
  onStroke() {
    if (App.set.lapse === false) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.capture(), 700);
  },
  capture() {
    const P = App.painter; if (!P || !App.doc) return;
    if (In.draw || P.st || P.xf) { this.timer = setTimeout(() => this.capture(), 900); return; }
    if (this.docId !== App.doc.id || this.w !== P.w || this.h !== P.h) { this.frames = []; this.docId = App.doc.id; this.w = P.w; this.h = P.h; }
    const now = performance.now(); if (now - this.t < 2200 && this.frames.length) return; this.t = now;
    const e = P.exportPixels(Math.min(1, 800 / Math.max(P.w, P.h)), true, true), c = pxToCanvas(e.px, e.w, e.h);
    this.fw = e.w; this.fh = e.h;
    c.toBlob(b => { c.width = c.height = 0; if (b) { this.frames.push(b); if (this.frames.length > 480) this.frames = this.frames.filter((_, i) => i % 2 === 0); } }, 'image/jpeg', 0.8);
  },
  async export(asGif) {
    const fr = this.frames.slice(); if (fr.length < 2) { UI.toast('Aún no hay proceso grabado. Pinta unos trazos primero.', 3200); return null; }
    if (!asGif && !canVideo()) asGif = true;          // si el navegador no graba vídeo, sale como GIF
    UI.toast('Armando el vídeo del proceso…', 60000);
    try {
      let out;
      if (asGif) {
        const k = Math.min(1, 480 / Math.max(this.fw, this.fh)), w = Math.round(this.fw * k), h = Math.round(this.fh * k), c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d'), px = [], step = Math.max(1, Math.ceil(fr.length / 80));
        for (let i = 0; i < fr.length; i += step) { g.drawImage(await blobToImg(fr[i]), 0, 0, w, h); px.push(g.getImageData(0, 0, w, h).data); }
        out = { blob: gifEncode(px, w, h, 12), ext: 'gif' };
      } else {
        const w = this.fw & ~1, h = this.fh & ~1;
        out = await framesToVideo(fr.length + 6, w, h, 15, async (g, i) => { g.drawImage(await blobToImg(fr[Math.min(i, fr.length - 1)]), 0, 0, w, h); });
      }
      const r = await deliverFile(out.blob, safeName() + ' proceso.' + out.ext);
      UI.toast(r === 'view' ? 'El vídeo solo se puede guardar desde la app instalada o desde Safari.' : r === 'declined' ? 'Exportación cancelada' : 'Vídeo listo', 3500);
      return out;
    } catch (e) { UI.toast('No se pudo crear el vídeo: ' + e.message, 4000); return null; }
  }
};

// ----- animación cuadro a cuadro: cada capa es un cuadro -----
const Anim = window.Anim = {
  timer: 0,
  on() { const P = App.painter; return !!(P && P.anim && P.anim.on); },
  f0() { const P = App.painter; return P.anim && P.anim.bg && P.layers.length > 1 ? 1 : 0; },
  toggle(v) {
    const P = App.painter; this.stop();
    if (v) { P.anim = Object.assign({ on: true, bg: false, onion: true, fps: 8, playing: false }, P.anim || {}, { on: true, playing: false }); if (P.active < this.f0()) P.active = this.f0(); }
    else if (P.anim) P.anim.on = false;
    P.dirty = P.full(); P._changed(); UI.syncCtx(); requestFrame();
  },
  go(i) { const P = App.painter, n = P.layers.length, a = this.f0(); P.setActive(clamp(i, a, n - 1)); P.dirty = P.full(); UI.syncCtx(); UI.onChange(); },
  step(d) { const P = App.painter, n = P.layers.length, a = this.f0(); let i = P.active + d; if (i >= n) i = a; if (i < a) i = n - 1; this.go(i); },
  add(dup) { const P = App.painter; const ok = dup ? P.duplicateLayer(P.active) : P.addLayer(); if (!ok) UI.toast('Límite de cuadros para este tamaño de lienzo'); else { P.layers[P.active].name = 'Cuadro'; P.dirty = P.full(); } UI.syncCtx(); requestFrame(); },
  play() {
    const P = App.painter; if (!this.on()) return;
    if (P.anim.playing) return this.stop();
    P._settleAll(); P.anim.playing = true; UI.syncCtx();
    this.timer = setInterval(() => { const n = P.layers.length, a = this.f0(); let i = P.active + 1; if (i >= n) i = a; P.active = i; P.dirty = P.full(); requestFrame(); }, 1000 / P.anim.fps);
  },
  stop() { clearInterval(this.timer); const P = App.painter; if (P && P.anim && P.anim.playing) { P.anim.playing = false; P.dirty = P.full(); UI.syncCtx(); requestFrame(); } },
  frames(maxSide) {
    const P = App.painter, keep = P.active, was = P.anim.playing, out = [], k = Math.min(1, maxSide / Math.max(P.w, P.h));
    P._settleAll(); P.anim.playing = true;
    for (let i = this.f0(); i < P.layers.length; i++) { P.active = i; P.dirty = P.full(); out.push(P.exportPixels(k, true, true)); }
    P.active = keep; P.anim.playing = was; P.dirty = P.full(); requestFrame();
    return out;
  },
  async export(asGif) {
    if (!this.on()) return null;
    if (!asGif && !canVideo()) asGif = true;
    this.stop(); UI.toast('Armando la animación…', 60000);
    await new Promise(r => setTimeout(r, 40));
    try {
      const P = App.painter, fps = P.anim.fps; let out;
      if (asGif) { const fr = this.frames(480); out = { blob: gifEncode(fr.map(f => f.px), fr[0].w, fr[0].h, Math.round(100 / fps)), ext: 'gif' }; }
      else {
        const fr = this.frames(1080), w = fr[0].w & ~1, h = fr[0].h & ~1, cs = fr.map(f => pxToCanvas(f.px, f.w, f.h)), loops = Math.max(1, Math.ceil(3 * fps / cs.length));
        out = await framesToVideo(cs.length * loops, w, h, fps, async (g, i) => { g.drawImage(cs[i % cs.length], 0, 0); });
      }
      const r = await deliverFile(out.blob, safeName() + ' animación.' + out.ext);
      UI.toast(r === 'view' ? 'La animación solo se puede guardar desde la app instalada o desde Safari.' : r === 'declined' ? 'Exportación cancelada' : 'Animación lista', 3500);
      return out;
    } catch (e) { UI.toast('No se pudo crear la animación: ' + e.message, 4000); return null; }
  }
};

// ----- versiones: instantáneas con nombre del dibujo actual -----
const Versions = window.Versions = {
  async list() {
    if (!Store.ok || !App.doc) return [];
    const all = await Store.getAllOf('ver:' + App.doc.id);
    return all.map(([k, v]) => ({ key: k, name: v.name, ts: v.ts, thumb: v.thumb, bytes: v.d.byteLength })).sort((a, b) => b.ts - a.ts);
  },
  async save(name) {
    if (!Store.ok) throw new Error('Este navegador no permite guardar aquí');
    const P = App.painter, b = await projectBlob(), th = P.exportPixels(240 / P.w, true), ts = Date.now(), key = 'ver:' + App.doc.id + ':' + ts;
    await Store.setBlob(key, { name: String(name || 'Versión').slice(0, 40), ts, thumb: pxToCanvas(th.px, th.w, th.h).toDataURL('image/jpeg', 0.8), d: await b.arrayBuffer() });
    P.freeTemp(); return key;
  },
  // abre la versión como un dibujo nuevo: el actual no se toca
  async open(key) {
    const v = await Store.getBlob(key); if (!v) throw new Error('No se encontró la versión');
    await importProject(new File([v.d], 'version.trazo.zip'));
    App.doc.name = (App.doc.name + ' · ' + v.name).slice(0, 60); App.doc.touched = true; scheduleSave(200); UI.onChange();
    return App.doc.name;
  },
  async del(key) { await Store.delBlob(key); }
};
