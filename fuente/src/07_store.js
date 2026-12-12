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
  // guarda el documento: escribe y borra mosaicos y limpia lo que ya no pertenece a ninguna capa
  async putDoc(meta, puts, dels, stale) {
    return this._tx(['docs', 'blobs'], 'readwrite', t => {
      t.objectStore('docs').put(meta);
      const bs = t.objectStore('blobs');
      for (const k in puts) bs.put(puts[k], k);
      for (const k of dels) bs.delete(k);
      const rq = bs.getAllKeys(IDBKeyRange.bound(meta.id + ':', meta.id + ':\uffff'));
      rq.onsuccess = () => { for (const k of rq.result) if (stale(k)) bs.delete(k); };
    });
  },
  async getAllOf(id) {
    const rg = IDBKeyRange.bound(id + ':', id + ':\uffff'), st = this.db.transaction('blobs').objectStore('blobs');
    const [keys, vals] = await Promise.all([this._req(st.getAllKeys(rg)), this._req(st.getAll(rg))]);
    return keys.map((k, i) => [k, vals[i]]);
  },
  async setBlob(key, blob) { return this._tx(['blobs'], 'readwrite', t => { t.objectStore('blobs').put(blob, key); }); },
  async delBlob(key) { return this._tx(['blobs'], 'readwrite', t => { t.objectStore('blobs').delete(key); }); },
  async del(id) {
    return this._tx(['docs', 'blobs'], 'readwrite', t => {
      t.objectStore('docs').delete(id);
      t.objectStore('blobs').delete(IDBKeyRange.bound(id + ':', id + ':￿'));
      t.objectStore('blobs').delete(IDBKeyRange.bound('ver:' + id + ':', 'ver:' + id + ':\uffff'));   // y sus versiones guardadas
      t.objectStore('blobs').delete('ref:' + id);                                                         // y su imagen de referencia
    });
  }
};

// compresión de mosaicos en segundo plano (Worker); si no se puede, en el hilo principal por trozos; si tampoco, sin comprimir
const TILE = 512;
const Zip = {
  w: undefined, n: 0, wait: new Map(), can: typeof CompressionStream !== 'undefined' && typeof Response !== 'undefined',
  _main(buf, un) { return new Response(new Blob([buf]).stream().pipeThrough(un ? new DecompressionStream('deflate-raw') : new CompressionStream('deflate-raw'))).arrayBuffer(); },
  _worker() {
    if (this.w !== undefined) return this.w;
    if (typeof Worker === 'undefined' || !/^https?:$/.test(location.protocol)) return (this.w = null);    // en páginas sin origen propio Safari no deja crear el worker
    try {
      const src = "self.onmessage=async e=>{const d=e.data;try{const s=new Blob([d.buf]).stream().pipeThrough(d.un?new DecompressionStream('deflate-raw'):new CompressionStream('deflate-raw'));const out=await new Response(s).arrayBuffer();self.postMessage({id:d.id,out},[out]);}catch(err){self.postMessage({id:d.id,err:String(err)});}};";
      const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      w.onmessage = e => { const j = this.wait.get(e.data.id); if (!j) return; this.wait.delete(e.data.id); if (e.data.err) j.rej(new Error(e.data.err)); else j.res(e.data.out); };
      w.onerror = () => { this.w = null; const all = Array.from(this.wait.values()); this.wait.clear(); all.forEach(j => j.rej(new Error('worker'))); };
      this.w = w;
    } catch (_) { this.w = null; }
    return this.w;
  },
  async run(buf, un) {
    const w = this._worker();
    if (w) {
      const copy = buf.slice(0);        // la copia viaja al worker; si falla, queda el original para el plan B
      try { return await new Promise((res, rej) => { const id = ++this.n; this.wait.set(id, { res, rej }); w.postMessage({ id, buf: copy, un: !!un }, [copy]); }); }
      catch (_) { /* cae al hilo principal */ }
    }
    return this._main(buf, un);
  },
  // devuelve el valor que se guarda: { z, w, h, d }
  async pack(px, w, h) {
    if (!this.can) return { z: 0, w, h, d: px.buffer };
    try { return { z: 1, w, h, d: await this.run(px.buffer, false) }; } catch (_) { return { z: 0, w, h, d: px.buffer }; }
  },
  async unpack(v) { return new Uint8Array(v.z ? await this.run(v.d, true) : v.d); }
};
function tileEmpty(px, kind) {
  if (kind === 'h') { for (let i = 0; i < px.length; i += 4) if (px[i] | px[i + 1]) return false; return true; }
  const u = new Uint32Array(px.buffer, px.byteOffset, px.length >> 2);
  for (let i = 0; i < u.length; i++) if (u[i] >>> 24) return false;      // el alfa es el byte alto (little-endian)
  return true;
}
const yieldNow = () => new Promise(r => setTimeout(r, 0));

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
  const nx = Math.ceil(P.w / TILE), ny = Math.ceil(P.h / TILE), jobs = [], dels = [], touched = [], stat = { tiles: 0, bytes: 0, t0: performance.now(), block: 0 };
  for (const L of P.all) if (!P.layers.includes(L)) L.saved = false;       // una capa quitada puede volver con «deshacer»: habrá que guardarla entera
  const order = P.layers.slice(); let slice = performance.now();
  for (const L of order) {
    if (L.saved && !L.dirty) continue;
    const all = !L.saved || L.dAll, tiles = [];
    if (all) { for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) tiles.push(x + y * 64); } else if (L.dt) L.dt.forEach(t => tiles.push(t));
    touched.push({ L, all, tiles });
    L.dirty = false; L.dAll = false; L.dt = new Set();
    for (const ti of tiles) {
      if (app.painter !== P || !L.tex) break;                               // el dibujo cambió mientras se guardaba
      const x = (ti & 63) * TILE, y = (ti >> 6) * TILE, w = Math.min(TILE, P.w - x), h = Math.min(TILE, P.h - y);
      if (w <= 0 || h <= 0) continue;
      for (const k of (L.maskL ? (L.h ? 'chm' : 'cm') : (L.h ? 'ch' : 'c'))) {
        const key = d.id + ':' + L.id + ':' + k + ':' + ti, px = P.readTile(L, k, x, y, w, h);
        if (tileEmpty(px, k)) dels.push(key); else { jobs.push({ key, w, h, px }); stat.bytes += px.length; }
        stat.tiles++;
      }
      const now = performance.now();
      if (now - slice > 6) { stat.block = Math.max(stat.block, now - slice); await yieldNow(); slice = performance.now(); }   // deja pasar al lápiz
    }
  }
  stat.block = Math.max(stat.block, performance.now() - slice);
  const fail = () => { touched.forEach(t => { if (t.all) t.L.dirty = true; else { t.L._d = true; t.tiles.forEach(x => t.L.dt.add(x)); } }); };
  if (app.painter !== P) { fail(); return false; }
  const tw = 360, sc = tw / P.w, th = P.exportPixels(sc, true);
  P.freeTemp();
  const alive = new Map(P.layers.map(L => [String(L.id), L])), full = new Set(touched.filter(t => t.all).map(t => String(t.L.id)));
  const meta = {
    id: d.id, name: d.name, w: P.w, h: P.h, created: d.created, updated: Date.now(), fmt: 2, folder: d.folder || '', page: d.page || 0, book: d.book || '', tags: d.tags || [],
    paper: { id: P.paper.id, color: P.paper.color, scale: P.paper.scale, relScale: P.paper.relScale },
    layers: P.layers.map(L => Object.assign({ id: L.id, name: L.name, opacity: L.opacity, blend: L.blend, visible: L.visible, hasH: !!L.h, lock: L.lock, clip: L.clip, hasM: !!L.maskL, maskOn: L.maskOn }, layerExtra(L))),
    fx: P.fx, light: P.light, guide: { grid: P.guide.grid, vp: P.guide.vp, vp1: P.guide.vp1, vp2: P.guide.vp2, comp: P.guide.comp || '', compRot: P.guide.compRot || 0, cells: P.guide.cells || 0 }, anim: P.anim ? { on: P.anim.on, bg: P.anim.bg, onion: P.anim.onion, fps: P.anim.fps } : null,
    active: P.active, nextId: P.nextId, thumb: pxToCanvas(th.px, th.w, th.h).toDataURL('image/jpeg', 0.82)
  };
  try {
    const puts = {}, vals = await Promise.all(jobs.map(j => Zip.pack(j.px, j.w, j.h)));
    jobs.forEach((j, i) => { puts[j.key] = vals[i]; });
    // sobra lo de capas que ya no existen, el relieve o la máscara que se quitaron y el formato antiguo de las capas recién escritas enteras
    const pre = d.id.length + 1;
    const stale = k => { const q = k.slice(pre).split(':'), L = alive.get(q[0]); return !L || (q[1] === 'h' && !L.h) || (q[1] === 'm' && !L.maskL) || (q.length < 3 && full.has(q[0])); };
    await Store.putDoc(meta, puts, dels, stale);
    touched.forEach(t => { t.L.saved = true; });
    LS.set('lastDoc', d.id);
    stat.ms = performance.now() - stat.t0; app.lastSave = stat;
    return true;
  } catch (e) {
    fail();
    console.warn('guardar', e);
    return false;
  }
}
// datos extra de cada capa que deben guardarse (texto editable, material, duración del cuadro, etc.)
function layerExtra(L) { const o = {}; for (const k of ['text', 'mat', 'hold', 'adj', 'noexp']) if (L[k] != null) o[k] = L[k]; return o; }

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
  const all = await Store.getAllOf(id), byL = new Map(), pre = id.length + 1;
  for (const [k, v] of all) { const q = k.slice(pre).split(':'); if (!byL.has(q[0])) byL.set(q[0], []); byL.get(q[0]).push([q[1], q[2], v]); }
  for (const m of meta.layers) {
    const L = P._mkLayer(m.name); L.id = m.id; L.opacity = m.opacity; L.blend = m.blend; L.visible = m.visible;
    let old = false;
    if (m.hasM) P._mkMask(L);
    for (const [kind, ti, v] of (byL.get(String(m.id)) || [])) {
      if (ti === undefined) {                       // formato de las versiones 0.1 y 0.2: una imagen PNG por capa
        if (kind === 'c' || (kind === 'h' && m.hasH) || (kind === 'm' && m.hasM)) { P.writeLayer(L, await blobToImg(v instanceof Blob ? v : new Blob([v])), kind); old = true; }
      } else if (v && v.d && (kind === 'c' || (kind === 'h' && m.hasH) || (kind === 'm' && m.hasM))) {
        const t = +ti; P.writeTile(L, kind, (t & 63) * TILE, (t >> 6) * TILE, v.w, v.h, await Zip.unpack(v));
      }
    }
    L.lock = !!m.lock; L.clip = !!m.clip; L.maskOn = m.maskOn !== false;
    for (const k of ['text', 'mat', 'hold', 'adj', 'noexp']) if (m[k] != null) L[k] = m[k];
    L.dirty = false; L.dAll = false; L.dt = new Set(); L.saved = !old;       // lo antiguo se vuelve a guardar en el formato nuevo
    P.layers.push(L);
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
