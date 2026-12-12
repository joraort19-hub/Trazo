// ---------- guardado local (IndexedDB) y exportación ----------
const Store = {
  db: null, ok: false,
  async open() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('trazo', 1);
        r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('docs', { keyPath: 'id' }); d.createObjectStore('blobs'); };
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('bloqueado'));
      });
      this.ok = true;
    } catch (e) { this.ok = false; }
    return this.ok;
  },
  _tx(stores, mode, fn) {
    return new Promise((res, rej) => {
      let out;
      const t = this.db.transaction(stores, mode);
      t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('cancelado'));
      out = fn(t);
    });
  },
  _req(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async list() {
    if (!this.ok) return [];
    try { const a = await this._req(this.db.transaction('docs').objectStore('docs').getAll()); return a.sort((x, y) => y.updated - x.updated); }
    catch (e) { return []; }
  },
  async getDoc(id) { return this._req(this.db.transaction('docs').objectStore('docs').get(id)); },
  async getBlob(key) { return this._req(this.db.transaction('blobs').objectStore('blobs').get(key)); },
  async put(meta, blobs, keep) {
    return this._tx(['docs', 'blobs'], 'readwrite', t => {
      t.objectStore('docs').put(meta);
      const bs = t.objectStore('blobs');
      for (const k in blobs) bs.put(blobs[k], k);
      // borra lo que ya no pertenece al documento
      const rq = bs.getAllKeys(IDBKeyRange.bound(meta.id + ':', meta.id + ':￿'));
      rq.onsuccess = () => { for (const k of rq.result) if (!keep.has(k)) bs.delete(k); };
    });
  },
  async setBlob(key, blob) { return this._tx(['blobs'], 'readwrite', t => { t.objectStore('blobs').put(blob, key); }); },
  async delBlob(key) { return this._tx(['blobs'], 'readwrite', t => { t.objectStore('blobs').delete(key); }); },
  async del(id) {
    return this._tx(['docs', 'blobs'], 'readwrite', t => {
      t.objectStore('docs').delete(id);
      t.objectStore('blobs').delete(IDBKeyRange.bound(id + ':', id + ':￿'));
    });
  }
};

function pxToCanvas(px, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').putImageData(new ImageData(px, w, h), 0, 0);
  return c;
}
function pxToBlob(px, w, h, type, q) {
  return new Promise((res, rej) => {
    const c = pxToCanvas(px, w, h);
    c.toBlob(b => { c.width = c.height = 0; b ? res(b) : rej(new Error('No se pudo codificar la imagen')); }, type || 'image/png', q);
  });
}
function blobToImg(blob) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(blob), im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); res(im); };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Imagen dañada')); };
    im.src = url;
  });
}

// serializa el documento actual
async function saveDocument(app) {
  const P = app.painter, d = app.doc;
  if (!Store.ok || !P) return false;
  P.finishPending();
  const pending = [], keep = new Set();
  for (const L of P.layers) {
    const kc = d.id + ':' + L.id + ':c', kh = d.id + ':' + L.id + ':h', km = d.id + ':' + L.id + ':m';
    keep.add(kc); if (L.h) keep.add(kh); if (L.maskL) keep.add(km);
    if (L.dirty || !L.saved) {
      L.dirty = false;
      pending.push({ L, k: kc, px: P.readLayer(L, 'c') });
      if (L.h) pending.push({ L, k: kh, px: P.readLayer(L, 'h') });
      if (L.maskL) pending.push({ L, k: km, px: P.readLayer(L, 'm') });
    }
  }
  const tw = 360, sc = tw / P.w, th = P.exportPixels(sc, true);
  P.freeTemp();
  const meta = {
    id: d.id, name: d.name, w: P.w, h: P.h, created: d.created, updated: Date.now(),
    paper: { id: P.paper.id, color: P.paper.color, scale: P.paper.scale, relScale: P.paper.relScale },
    layers: P.layers.map(L => ({ id: L.id, name: L.name, opacity: L.opacity, blend: L.blend, visible: L.visible, hasH: !!L.h, lock: L.lock, clip: L.clip, hasM: !!L.maskL, maskOn: L.maskOn })),
    fx: P.fx, light: P.light, guide: { grid: P.guide.grid, vp: P.guide.vp, vp1: P.guide.vp1, vp2: P.guide.vp2 }, anim: P.anim ? { on: P.anim.on, bg: P.anim.bg, onion: P.anim.onion, fps: P.anim.fps } : null,
    active: P.active, nextId: P.nextId, thumb: pxToCanvas(th.px, th.w, th.h).toDataURL('image/jpeg', 0.82)
  };
  try {
    const blobs = {};
    for (const it of pending) blobs[it.k] = await pxToBlob(it.px, P.w, P.h);
    await Store.put(meta, blobs, keep);
    pending.forEach(it => it.L.saved = true);
    LS.set('lastDoc', d.id);
    return true;
  } catch (e) {
    pending.forEach(it => it.L.dirty = true);
    console.warn('guardar', e);
    return false;
  }
}

async function loadDocument(app, id) {
  const meta = await Store.getDoc(id);
  if (!meta) throw new Error('No se encontró el dibujo');
  const P = new Painter(app.G, meta.w, meta.h);
  const s = SURFACE_BY_ID[meta.paper && meta.paper.id] || SURFACES[1];
  if (meta.fx) Object.assign(P.fx, meta.fx);
  if (meta.light) Object.assign(P.light, meta.light);
  if (meta.guide) Object.assign(P.guide, meta.guide);
  if (meta.anim && meta.anim.on) P.anim = Object.assign({ playing: false }, meta.anim);
  P.setSurface(s, { color: meta.paper && meta.paper.color, scale: meta.paper && meta.paper.scale, relScale: meta.paper && meta.paper.relScale });
  for (const m of meta.layers) {
    const L = P._mkLayer(m.name); L.id = m.id; L.opacity = m.opacity; L.blend = m.blend; L.visible = m.visible;
    const bc = await Store.getBlob(id + ':' + m.id + ':c');
    if (bc) P.writeLayer(L, await blobToImg(bc), 'c');
    if (m.hasH) { const bh = await Store.getBlob(id + ':' + m.id + ':h'); if (bh) P.writeLayer(L, await blobToImg(bh), 'h'); }
    if (m.hasM) { const bm = await Store.getBlob(id + ':' + m.id + ':m'); if (bm) P.writeLayer(L, await blobToImg(bm), 'm'); }
    L.lock = !!m.lock; L.clip = !!m.clip; L.maskOn = m.maskOn !== false;
    L.dirty = false; L.saved = true; P.layers.push(L);
  }
  if (!P.layers.length) P.initLayers(1);
  P.nextId = Math.max(meta.nextId || 1, ...P.layers.map(l => l.id + 1));
  P.active = clamp(meta.active || 0, 0, P.layers.length - 1);
  P.dirty = P.full();
  return { P, meta };
}

// entrega un archivo: descarga de la página, compartir del sistema o enlace
let dlPromise = null;
function getDownloads() {
  if (!dlPromise && window.claude && window.claude.use) { try { dlPromise = window.claude.use('downloads').catch(() => null); } catch (_) { dlPromise = null; } }
  return dlPromise || Promise.resolve(null);
}
getDownloads();

async function deliverFile(blob, filename) {
  const dl = await Promise.race([getDownloads(), new Promise(r => setTimeout(() => r(null), 3000))]);
  if (dl) {
    try { await dl.save({ filename, data: blob }); return 'saved'; }
    catch (e) { if (e && (e.code === 'declined' || e.code === 'rate_limited')) return 'declined'; }
  }
  try {
    const f = new File([blob], filename, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: filename }); return 'shared'; }
  } catch (e) { if (e && e.name === 'AbortError') return 'declined'; }
  if (!window.__inFrame) {
    try {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return 'download';
    } catch (e) { }
  }
  return 'view';
}
