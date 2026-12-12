// ---------- contenido propio: pinceles, puntas, superficies y paletas ----------
const Mine = window.Mine = {
  brushes: [], tips: [], surfs: [], palettes: LS.get('palettes', []),
  load() {
    this.brushes = LS.get('myBrushes', []); this.tips = LS.get('myTips', []);
    this.brushes.forEach(b => this._reg(b));
    this.tips.forEach(t => this._tipUp(t));
  },
  _reg(b) {
    if (!BRUSH_BY_ID[b.id]) BRUSHES.push(b);
    BRUSH_BY_ID[b.id] = b;
    if (!BRUSH_CATS.some(c => c[0] === 'mio')) BRUSH_CATS.unshift(['mio', 'Mis pinceles']);
  },
  saveBrush(name) {
    const b = Object.assign({}, App.curBrush(), { id: 'mio-' + Date.now().toString(36), name: name.slice(0, 40), cat: 'mio', pv: rgb2hex(App.color), pd: 0, mine: 1 });
    this.brushes.push(b); LS.set('myBrushes', this.brushes); this._reg(b); return b;
  },
  delBrush(id) {
    this.brushes = this.brushes.filter(b => b.id !== id); LS.set('myBrushes', this.brushes);
    const i = BRUSHES.findIndex(b => b.id === id); if (i >= 0) BRUSHES.splice(i, 1);
    delete BRUSH_BY_ID[id]; delete App.ov[id]; delete App.pv[id];
    if (!this.brushes.length) { const k = BRUSH_CATS.findIndex(c => c[0] === 'mio'); if (k >= 0) BRUSH_CATS.splice(k, 1); }
    ['paint', 'smudge', 'erase'].forEach(s => { if (App.toolBrush[s] === id) App.toolBrush[s] = { paint: 'oleo-redondo', smudge: 'dedo', erase: 'goma-dura' }[s]; });
    LS.set('toolBrush', App.toolBrush);
  },
  // una imagen cualquiera pasa a ser punta de pincel: lo oscuro pinta
  _tipData(im) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
    const k = Math.min(240 / im.naturalWidth, 240 / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
    g.drawImage(im, (256 - w) / 2, (256 - h) / 2, w, h);
    const px = g.getImageData(0, 0, 256, 256).data, out = new Uint8Array(256 * 256 * 2);
    let mx = 1;
    for (let i = 0; i < 65536; i++) { const v = 255 - (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11); if (v > mx) mx = v; }
    for (let i = 0; i < 65536; i++) {
      const x = i & 255, y = i >> 8, e = Math.min(x, y, 255 - x, 255 - y), v = 255 - (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11);
      out[i * 2] = Math.round(clamp(v / mx, 0, 1) * 255 * clamp(e / 6, 0, 1)); out[i * 2 + 1] = (x * 7 + y * 13) & 255;
    }
    return { out, url: c.toDataURL('image/png') };
  },
  _tipUp(t) { const im = new Image(); im.onload = () => { try { setCustomTip(App.G.gl, App.G.tips, t.slot, this._tipData(im).out); App.pv = {}; } catch (_) { } }; im.src = t.url; },
  async tipFromImage(file) {
    const used = new Set(this.tips.map(t => t.slot)); let slot = -1;
    for (let i = 0; i < CUSTOM_TIPS; i++) if (!used.has(i)) { slot = i; break; }
    if (slot < 0) throw new Error('Ya hay ' + CUSTOM_TIPS + ' puntas propias');
    const d = this._tipData(await blobToImg(file));
    setCustomTip(App.G.gl, App.G.tips, slot, d.out);
    this.tips.push({ slot, url: d.url }); LS.set('myTips', this.tips);
    return BASE_TIPS + 1 + slot;
  },
  // superficie a partir de una foto de papel o tela
  _field(im) {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), k = Math.max(S / im.naturalWidth, S / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
    g.drawImage(im, (S - w) / 2, (S - h) / 2, w, h);
    const px = g.getImageData(0, 0, S, S).data, f = new Float32Array(S * S);
    let r = 0, gg = 0, b = 0;
    for (let i = 0; i < S * S; i++) { f[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255; r += px[i * 4]; gg += px[i * 4 + 1]; b += px[i * 4 + 2]; }
    const srt = Float32Array.from(f).sort(), lo = srt[Math.floor(S * S * 0.02)], hi = srt[Math.floor(S * S * 0.98)], sc = hi > lo ? 1 / (hi - lo) : 1;
    for (let i = 0; i < S * S; i++) f[i] = clamp((f[i] - lo) * sc, 0, 1);
    const B = 56, o = Float32Array.from(f);            // funde los bordes para que se repita sin costura
    for (let y = 0; y < S; y++) for (let x = 0; x < B; x++) { const t = 0.5 + 0.5 * x / B, a = y * S + x, z = y * S + (S - 1 - x); const va = o[a], vz = o[z]; f[a] = va * t + vz * (1 - t); f[z] = vz * t + va * (1 - t); }
    const o2 = Float32Array.from(f);
    for (let x = 0; x < S; x++) for (let y = 0; y < B; y++) { const t = 0.5 + 0.5 * y / B, a = y * S + x, z = (S - 1 - y) * S + x; const va = o2[a], vz = o2[z]; f[a] = va * t + vz * (1 - t); f[z] = vz * t + va * (1 - t); }
    const n = S * S, col = [r / n / 255, gg / n / 255, b / n / 255];
    return { f, col };
  },
  _addSurf(m, f) {
    const s = { id: m.id, name: m.name, cat: 'mio', color: m.color, p: {}, rel: m.rel || 1.6, k: m.k || 4, field: f, mine: 1 };
    const i = SURFACES.findIndex(x => x.id === s.id); if (i >= 0) SURFACES[i] = s; else SURFACES.push(s);
    SURFACE_BY_ID[s.id] = s;
    if (!SURFACE_GROUPS.some(x => x[0] === 'mio')) SURFACE_GROUPS.unshift(['mio', 'Mis superficies']);
    return s;
  },
  async surfFromImage(file, name) {
    const d = this._field(await blobToImg(file)), m = { id: 'mio-' + Date.now().toString(36), name: name.slice(0, 40), color: rgb2hex(d.col), rel: 1.6, k: 4 };
    const px = new Uint8ClampedArray(512 * 512 * 4);
    for (let i = 0; i < 512 * 512; i++) { const v = Math.round(d.f[i] * 255); px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v; px[i * 4 + 3] = 255; }
    if (Store.ok) await Store.setBlob('surf:' + m.id, await (await pxToBlob(px, 512, 512)).arrayBuffer());
    this.surfs.push(m); LS.set('mySurf', this.surfs);
    return this._addSurf(m, d.f);
  },
  async loadSurfaces() {
    this.surfs = LS.get('mySurf', []);
    if (!Store.ok) return;
    for (const m of this.surfs) {
      try {
        const b = await Store.getBlob('surf:' + m.id); if (!b) continue;
        const im = await blobToImg(b instanceof Blob ? b : new Blob([b], { type: 'image/png' })), c = document.createElement('canvas'); c.width = c.height = 512;
        const g = c.getContext('2d'); g.drawImage(im, 0, 0, 512, 512);
        const px = g.getImageData(0, 0, 512, 512).data, f = new Float32Array(512 * 512);
        for (let i = 0; i < f.length; i++) f[i] = px[i * 4] / 255;
        this._addSurf(m, f);
      } catch (_) { }
    }
  },
  async delSurf(id) {
    this.surfs = this.surfs.filter(s => s.id !== id); LS.set('mySurf', this.surfs);
    const i = SURFACES.findIndex(s => s.id === id); if (i >= 0) SURFACES.splice(i, 1);
    delete SURFACE_BY_ID[id];
    if (!this.surfs.length) { const k = SURFACE_GROUPS.findIndex(x => x[0] === 'mio'); if (k >= 0) SURFACE_GROUPS.splice(k, 1); }
    try { if (Store.ok) await Store.delBlob('surf:' + id); } catch (_) { }
  },
  // paletas
  savePalette(name, colors) { this.palettes.push({ name: name.slice(0, 30), colors: colors.slice(0, 24) }); LS.set('palettes', this.palettes); },
  delPalette(i) { this.palettes.splice(i, 1); LS.set('palettes', this.palettes); },
  async paletteFromImage(file, k) {
    const im = await blobToImg(file), S = 64, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0, S, S);
    const px = g.getImageData(0, 0, S, S).data, n = S * S; k = k || 8;
    const cen = []; for (let i = 0; i < k; i++) { const j = Math.floor((i + 0.5) / k * n) * 4; cen.push([px[j], px[j + 1], px[j + 2]]); }
    const asg = new Uint8Array(n);
    for (let it = 0; it < 10; it++) {
      for (let i = 0; i < n; i++) { let bd = 1e12, bi = 0; for (let q = 0; q < k; q++) { const dr = px[i * 4] - cen[q][0], dg = px[i * 4 + 1] - cen[q][1], db = px[i * 4 + 2] - cen[q][2], d = dr * dr + dg * dg + db * db; if (d < bd) { bd = d; bi = q; } } asg[i] = bi; }
      const sum = cen.map(() => [0, 0, 0, 0]);
      for (let i = 0; i < n; i++) { const s = sum[asg[i]]; s[0] += px[i * 4]; s[1] += px[i * 4 + 1]; s[2] += px[i * 4 + 2]; s[3]++; }
      for (let q = 0; q < k; q++) if (sum[q][3]) cen[q] = [sum[q][0] / sum[q][3], sum[q][1] / sum[q][3], sum[q][2] / sum[q][3]];
    }
    const cols = cen.map(c2 => rgb2hex([c2[0] / 255, c2[1] / 255, c2[2] / 255]));
    return Array.from(new Set(cols));
  }
};
