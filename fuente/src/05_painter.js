// ---------- Painter: documento, capas, trazos, composición y deshacer ----------
const BLEND_NAMES = ['Normal', 'Multiplicar', 'Trama', 'Superponer', 'Luz suave', 'Oscurecer', 'Aclarar', 'Añadir',
  'Sobreexponer', 'Subexponer', 'Luz fuerte', 'Diferencia', 'Color', 'Luminosidad'];
// valores neutros de los ajustes de imagen (filtro y capas de ajuste)
const ADJ_DEF = { hue: 0, sat: 1, bri: 0, con: 1, lb: 0, lw: 1, lg: 1, temp: 0, tint: 0, cs: 0, cm: 0, ch: 0, rep: 0, repFrom: [1, 0, 0], repTo: [0, 0, 1], gmap: 0, g0: [0, 0, 0], g1: [1, 1, 1] };
const UNDO_MAX = 120, UNDO_BYTES = 200 * 1024 * 1024;

class Painter {
  constructor(G, w, h) {
    this.G = G; const gl = this.gl = G.gl; this.w = w; this.h = h;
    this.layers = []; this.active = 0; this.nextId = 1; this.all = new Set();
    this.stroke = mkTarget(gl, w, h, G.COL); this.live = mkTarget(gl, w, h, G.COL);
    this.scratch = mkTarget(gl, w, h, G.COL); this.comp = mkTarget(gl, w, h, G.COL, { mips: true });
    this.hc = this.hs = this.hb = this.mrt = null; this.t8 = null;
    this.paper = { tex: null, inv: 1 / 512, rel: 1, ao: .07, color: [.96, .94, .9], k: 4, lod: 0, id: '', scale: 1, relScale: 1 };
    this.dirty = [0, 0, w, h]; this.st = null; this.settle = null;
    this.undo = []; this.redo = []; this.undoBytes = 0;
    this.mipsOk = false; this.mipsOn = false; this.showRelief = true;
    this.impGain = 3.6; this.bg = [.13, .125, .12];
    this.dabData = new Float32Array(G.DAB_CAP * 12);
    this.maxLayers = clamp(Math.floor(380 * 1024 * 1024 / (w * h * G.COL.bpp)), 4, 24);
    this.onChange = null; this.rev = 0;
    this.sel = null; this.selOn = false; this.selBox = null;
    this.sym = null; this.dry = false; this.maskEdit = false; this.xf = null; this.anim = null;
    this.wetT = null; this.wetAt = 0;
    this.guide = { grid: 0, vp: 0, vp1: [w * 0.2, h * 0.42], vp2: [w * 0.8, h * 0.42], on: true };
    this.fx = { vig: 0, grain: 0, aged: 0, crack: 0, frame: 0, frameCol: [.26, .17, .09] };
    this.light = { az: 231, el: 37, gain: 1, gloss: .09, warm: 0 };
  }
  _changed() { this.rev++; if (this.onChange) this.onChange(); }
  full() { return [0, 0, this.w, this.h]; }
  get activeLayer() { return this.layers[this.active]; }

  destroy() {
    const gl = this.gl;
    this.undo.concat(this.redo).forEach(e => { freeTarget(gl, e.patch); freeTarget(gl, e.hpatch); });
    this.all.forEach(L => { freeTarget(gl, L.tex); freeTarget(gl, L.h); if (L.maskL) freeTarget(gl, L.maskL.tex); });
    [this.stroke, this.live, this.scratch, this.comp, this.hc, this.hs, this.hb, this.t8, this.sel, this.wetT].forEach(t => freeTarget(gl, t));
    if (this.mrt) gl.deleteFramebuffer(this.mrt);
    if (this.paper.tex) gl.deleteTexture(this.paper.tex);
    this.layers = []; this.all.clear(); this.undo = []; this.redo = [];
  }
  resetAll() {
    this.finishPending(); this.st = null; this.settle = null; this.xf = null;
    this.undo.concat(this.redo).forEach(e => this._freeEntry(e));
    this.undo = []; this.redo = []; this.undoBytes = 0;
    for (const L of this.layers) { this.G.clear(L.tex); if (L.h) this.G.clear(L.h); }
    this.G.clear(this.stroke); this._gc(); this.dirty = this.full();
  }

  // ----- superficie -----
  setSurface(s, opt) {
    opt = opt || {};
    const G = this.G, P = this.paper;
    G.surfCache = G.surfCache || new Map();
    let f = s.field || G.surfCache.get(s.id);
    if (!f) {
      f = genSurface(s.p, 512); G.surfCache.set(s.id, f);
      if (G.surfCache.size > 5) G.surfCache.delete(G.surfCache.keys().next().value);
    }
    P.tex = uploadPaper(this.gl, P.tex, f, 512);
    P.id = s.id; P.k = s.k; P.baseRel = s.rel;
    if (opt.color) P.color = opt.color; else if (!opt.keepColor) P.color = hex2rgb(s.color);
    if (opt.scale != null) P.scale = opt.scale;
    if (opt.relScale != null) P.relScale = opt.relScale;
    this._paperParams();
  }
  _paperParams() {
    const P = this.paper, tile = 512 * P.scale;
    P.inv = 1 / tile; P.lod = Math.max(0, Math.log2(512 / tile)); P.rel = (P.baseRel || 1) * P.relScale * 0.42;
    this.dirty = this.full();
  }
  setPaperColor(c) { this.paper.color = c; this.dirty = this.full(); }
  setPaperTuning(scale, relScale) { this.paper.scale = scale; this.paper.relScale = relScale; this._paperParams(); }

  // ----- capas -----
  _mkLayer(name) {
    const L = {
      id: this.nextId++, name: name || '', tex: mkTarget(this.gl, this.w, this.h, this.G.COL), h: null,
      opacity: 1, blend: 0, visible: true, _d: true, dAll: true, dt: null, lock: false, clip: false, maskL: null, maskOn: true
    };
    // «dirty» sin zona concreta obliga a guardar la capa entera; _mark() anota solo los mosaicos tocados
    Object.defineProperty(L, 'dirty', { get() { return L._d; }, set(v) { L._d = !!v; if (v) L.dAll = true; }, enumerable: false });
    if (!L.name) L.name = 'Capa ' + L.id;
    this.all.add(L); return L;
  }
  _copyProps(o, L) { L.opacity = o.opacity; L.blend = o.blend; L.visible = o.visible; L.lock = o.lock; L.clip = o.clip; L.maskOn = o.maskOn; }
  ensureH(L) {
    const gl = this.gl, G = this.G, w = this.w, h = this.h;
    if (!this.hc) {
      this.hc = mkTarget(gl, w, h, G.HGT); this.hs = mkTarget(gl, w, h, G.HGT); this.hb = mkTarget(gl, w, h, G.HGT);
      this.mrt = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.mrt);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.scratch.t, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, this.hs.t, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Relieve no disponible');
    }
    if (L && !L.h) L.h = mkTarget(gl, w, h, G.HGT);
  }
  initLayers(n) {
    this.layers = [];
    for (let i = 0; i < (n || 1); i++) this.layers.push(this._mkLayer());
    this.active = this.layers.length - 1; this.dirty = this.full();
  }
  _struct(fn) {
    this.finishPending(); if (this.st) this.endStroke(); if (this.xf) this.cancelXf();
    const before = { list: this.layers.slice(), active: this.active };
    fn();
    const after = { list: this.layers.slice(), active: this.active };
    const lost = before.list.filter(l => !after.list.includes(l)).length;
    this._push({ type: 'ls', before, after, bytes: lost * this.w * this.h * this.G.COL.bpp });
    this.dirty = this.full(); this._changed();
  }
  addLayer(below) {
    if (this.layers.length >= this.maxLayers) return false;
    this._struct(() => {
      const L = this._mkLayer(), at = below ? this.active : this.active + 1;
      this.layers.splice(at, 0, L); this.active = clamp(at, 0, this.layers.length - 1);
    });
    return true;
  }
  deleteLayer(i) {
    if (this.layers.length <= 1) return this.clearLayer(i);
    this._struct(() => { this.layers.splice(i, 1); this.active = clamp(i <= this.active ? this.active - 1 : this.active, 0, this.layers.length - 1); });
  }
  clearLayer(i) {
    this._struct(() => { const o = this.layers[i], L = this._mkLayer(o.name); this._copyProps(o, L); this.layers[i] = L; });
  }
  _dupInto(o, L) {
    const G = this.G; G.blit(o.tex, L.tex, this.full());
    if (o.h) { this.ensureH(L); G.blit(o.h, L.h, this.full()); }
    if (o.maskL) { this._mkMask(L); G.blit(o.maskL.tex, L.maskL.tex, this.full()); }
  }
  duplicateLayer(i) {
    if (this.layers.length >= this.maxLayers) return false;
    this._struct(() => {
      const o = this.layers[i], L = this._mkLayer(o.name + ' copia');
      this._copyProps(o, L); this._dupInto(o, L);
      this.layers.splice(i + 1, 0, L); this.active = i + 1;
    });
    return true;
  }
  mergeDown(i) {
    if (i <= 0) return false;
    this._struct(() => {
      const G = this.G, lo = this.layers[i - 1], up = this.layers[i], N = this._mkLayer(lo.name);
      this._copyProps(lo, N); this._dupInto(lo, N);
      G.bind(N.tex.fbo, this.w, this.h, null, 'over');
      this._layerProg(up.tex.t, up.opacity, null, up.maskL && up.maskOn ? up.maskL.tex.t : null); G.quad();
      if (up.h) {
        this.ensureH(N);
        G.bind(N.h.fbo, this.w, this.h, null, 'add'); G.P.util.use().tex('uTex', 0, up.h.t).i('uMode', 1).f('uOp', up.opacity); G.quad();
      }
      this.layers.splice(i - 1, 2, N); this.active = i - 1;
    });
    return true;
  }
  moveLayer(i, dir) {
    const j = i + dir; if (j < 0 || j >= this.layers.length) return false;
    this._struct(() => { const L = this.layers.splice(i, 1)[0]; this.layers.splice(j, 0, L); this.active = j; });
    return true;
  }
  setActive(i) { this.finishPending(); if (this.st) this.endStroke(); if (this.xf) this.cancelXf(); this.active = clamp(i, 0, this.layers.length - 1); this.maskEdit = false; if (this.anim) this.dirty = this.full(); }
  setLayerProp(i, k, v) { const L = this.layers[i]; if (!L) return; L[k] = v; L.meta = true; this.dirty = this.full(); this._changed(); }

  // máscaras de capa: se pintan con cualquier pincel (pintar oculta, borrar revela)
  _mkMask(L) {
    const T = mkTarget(this.gl, this.w, this.h, this.G.COL);
    this.G.clear(T, null, 1);
    L.maskL = { tex: T, h: null, isMask: true, owner: L };
  }
  addMask(i) { const L = this.layers[i]; if (!L || L.maskL) return; this.finishPending(); this._mkMask(L); L.maskOn = true; L.dirty = true; this.dirty = this.full(); this._changed(); }
  removeMask(i, apply) {
    const L = this.layers[i]; if (!L || !L.maskL) return;
    this.finishPending(); if (this.st) this.endStroke();
    const M = L.maskL;
    if (apply) {      // funde la máscara en los píxeles de la capa
      const G = this.G, e = { type: 'px', L, r: this.full(), patch: this._patch(L.tex, this.full(), G.COL), hpatch: null };
      G.bind(this.scratch.fbo, this.w, this.h, null, null); this._layerProg(L.tex.t, 1, null, M.tex.t); G.quad();
      G.blit(this.scratch, L.tex, this.full()); this._push(e);
    }
    const drop = x => x.type === 'px' && x.L === M;
    this.undo.filter(drop).forEach(x => { this.undoBytes -= x.bytes; this._freeEntry(x); });
    this.redo.filter(drop).forEach(x => this._freeEntry(x));
    this.undo = this.undo.filter(x => !drop(x)); this.redo = this.redo.filter(x => !drop(x));
    freeTarget(this.gl, M.tex); L.maskL = null; this.maskEdit = false; L.dirty = true; this.dirty = this.full(); this._changed();
  }

  // ----- deshacer -----
  _push(e) {
    this.redo.forEach(x => this._freeEntry(x)); this.redo = [];
    if (!e.label) e.label = this.label || (e.type === 'ls' ? 'Capas' : 'Cambio');
    this.label = null;
    if (e.bytes == null) e.bytes = (e.r[2] - e.r[0]) * (e.r[3] - e.r[1]) * (this.G.COL.bpp + (e.hpatch ? this.G.HGT.bpp : 0));
    this.undo.push(e); this.undoBytes += e.bytes;
    while (this.undo.length > UNDO_MAX || (this.undoBytes > UNDO_BYTES && this.undo.length > 1)) {
      const d = this.undo.shift(); this.undoBytes -= d.bytes; this._freeEntry(d);
    }
    this._gc();
  }
  _freeEntry(e) { freeTarget(this.gl, e.patch); freeTarget(this.gl, e.hpatch); e.patch = e.hpatch = null; }
  _gc() {
    const live = new Set(this.layers);
    for (const e of this.undo.concat(this.redo)) {
      if (e.type === 'px') live.add(e.L.owner || e.L);
      else { e.before.list.forEach(l => live.add(l)); e.after.list.forEach(l => live.add(l)); }
    }
    for (const L of Array.from(this.all)) if (!live.has(L)) {
      freeTarget(this.gl, L.tex); freeTarget(this.gl, L.h); if (L.maskL) freeTarget(this.gl, L.maskL.tex);
      L.tex = L.h = null; L.maskL = null; this.all.delete(L);
    }
  }
  _patch(src, r, F) {
    const T = mkTarget(this.gl, r[2] - r[0], r[3] - r[1], F, { nearest: true });
    this.G.blit(src, T, r, 0, 0); return T;
  }
  _swap(e) {
    const G = this.G, L = e.L, r = e.r, pr = [0, 0, r[2] - r[0], r[3] - r[1]];
    if (!L.tex) return;
    G.blit(L.tex, this.scratch, r); G.blit(e.patch, L.tex, pr, r[0], r[1]); G.blit(this.scratch, e.patch, r, 0, 0);
    if (e.hpatch && L.h) { G.blit(L.h, this.hs, r); G.blit(e.hpatch, L.h, pr, r[0], r[1]); G.blit(this.hs, e.hpatch, r, 0, 0); }
    this._mark(L, r); rUnion(this.dirty, r);
  }
  _apply(e, back) {
    if (e.meta) for (const k in e.meta) { const v = e.L[k]; e.L[k] = e.meta[k]; e.meta[k] = v; }      // datos de la capa que van con el paso (texto editable)
    if (e.type === 'px') this._swap(e);
    else { const s = back ? e.before : e.after; this.layers = s.list.slice(); this.active = s.active; this.dirty = this.full(); }
  }
  doUndo() {
    this.finishPending(); if (this.st || this.xf) return false;
    const e = this.undo.pop(); if (!e) return false;
    this.undoBytes -= e.bytes; this._apply(e, true); this.redo.push(e); this._changed(); return true;
  }
  doRedo() {
    this.finishPending(); if (this.st || this.xf) return false;
    const e = this.redo.pop(); if (!e) return false;
    this._apply(e, false); this.undo.push(e); this.undoBytes += e.bytes; this._changed(); return true;
  }

  // ----- trazo -----
  _target() {
    const L = this.layers[this.active]; if (!L || !L.visible || L.adj) return null;
    if (this.resvOn) { if (!this.resv) { const T = mkTarget(this.gl, this.w, this.h, this.G.COL); this.G.clear(T, null, 1); this.resv = { tex: T, h: null, isMask: true, owner: null }; } return this.resv; }
    return (this.maskEdit && L.maskL) ? L.maskL : L;
  }
  beginStroke(b, color, op, color2) {
    if (this.st) this.endStroke();
    this.finishPending(); if (this.xf) return false;
    const T = this._target(); if (!T) return false;
    if (T.isMask) { b = Object.assign({}, b, { eng: b.eng === 'erase' ? 'buf' : 'erase', pig: 0, lock: 0 }); color = [1, 1, 1]; }
    const wet = b.eng === 'wet';
    this.st = {
      b, color, color2: color2 || color, op: op == null ? b.op : op, L: T, wet, bbox: rNew(), fb: rNew(), n: 0, data: this.dabData,
      first: [], pi: [], q: [], len: 0, seed: Math.random() * 5, lock: (!T.isMask && (T.lock || b.lock)) ? 1 : 0
    };
    this.G.blit(T.tex, this.live, this.full());
    if (wet) { this.ensureH(T); this.G.blit(T.h, this.hb, this.full()); }
    if (b.eng === 'wc') this._wetDecay();
    return true;
  }
  dab(x, y, r, ang, round, flow, contact, cr, cg, cb, dir) {
    if (!this.st) return;
    dir = dir || 0;
    this._dab(0, x, y, r, ang, round, flow, contact, cr, cg, cb, dir);
    const s = this.sym; if (!s) return;
    const cx = s.cx, cy = s.cy, m = s.mode;
    if (m === 'v' || m === 'q') this._dab(1, 2 * cx - x, y, r, Math.PI - ang, round, flow, contact, cr, cg, cb, Math.PI - dir);
    if (m === 'h' || m === 'q') this._dab(2, x, 2 * cy - y, r, -ang, round, flow, contact, cr, cg, cb, -dir);
    if (m === 'q') this._dab(3, 2 * cx - x, 2 * cy - y, r, ang + Math.PI, round, flow, contact, cr, cg, cb, dir + Math.PI);
    if (m === 'r') for (let k = 1; k < s.n; k++) {
      const t = k * TAU / s.n, c = Math.cos(t), sn = Math.sin(t), dx = x - cx, dy = y - cy;
      this._dab(k, cx + dx * c - dy * sn, cy + dx * sn + dy * c, r, ang + t, round, flow, contact, cr, cg, cb, dir + t);
    }
  }
  _dab(mi, x, y, r, ang, round, flow, contact, cr, cg, cb, dir) {
    const st = this.st, R = r * 1.5 + 3;
    rAdd(st.bbox, x - R, y - R, x + R, y + R); rAdd(st.fb, x - R, y - R, x + R, y + R);
    if (st.wet) { st.q.push(x, y, r, ang, round, flow, contact, cr, cg, cb, dir, mi); if (st.q.length >= 4800) this.flush(); }
    else {
      const d = st.data, o = st.n * 12, b = st.b;
      d[o] = x; d[o + 1] = y; d[o + 2] = r; d[o + 3] = ang; d[o + 4] = flow; d[o + 5] = b.tip; d[o + 6] = round; d[o + 7] = contact;
      d[o + 8] = cr; d[o + 9] = cg; d[o + 10] = cb; d[o + 11] = b.hard;
      if (++st.n >= this.G.DAB_CAP) this.flush();
    }
  }
  flush() {
    const st = this.st; if (!st || st.pseudo) return;
    const G = this.G, gl = this.gl, b = st.b, P = this.paper;
    if (st.wet) this._flushWet();
    else if (st.n) {
      gl.bindBuffer(gl.ARRAY_BUFFER, G.dabBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, st.data, 0, st.n * 12);
      G.bind(this.stroke.fbo, this.w, this.h, null, b.blend === 'max' ? 'max' : 'over');
      G.P.dab.use().f2('uDoc', this.w, this.h).tex('uTips', 0, G.tips, gl.TEXTURE_2D_ARRAY).tex('uPaper', 1, P.tex)
        .f4('uGrain', b.grain, P.inv, b.gk || P.k, P.lod).f('uGinv', b.ginv)
        .f4('uTone', b.tone || 0, Math.max(2, b.toneP || 8), (b.toneA == null ? 45 : b.toneA) * Math.PI / 180, 0).f3('uDual', b.dual || 0, Math.max(4, b.dualS || 48), b.dualK == null ? 1 : b.dualK);
      gl.bindVertexArray(G.dabVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, st.n); st.n = 0;
    }
    if (!rEmpty(st.fb)) {
      const r = rInt(st.fb, this.w, this.h, 1);
      if (!rEmpty(r)) { if (!st.wet) this._bake(r); rUnion(this.dirty, r); }
      st.fb = rNew();
    }
  }
  _selTex() { return this.selOn && this.sel ? this.sel.t : this.G.zero.t; }
  _bake(r) {
    const st = this.st, b = st.b, G = this.G, P = this.paper;
    G.bind(this.live.fbo, this.w, this.h, r, null);
    G.P.bake.use().tex('uLayer', 0, st.L.tex.t).tex('uStroke', 1, this.stroke.t).tex('uPaper', 2, P.tex).tex('uNoise', 3, G.noise).tex('mixbox_lut', 4, G.lut)
      .tex('uSel', 5, this._selTex()).f('uHasSel', this.selOn ? 1 : 0).f('uLock', st.lock)
      .i('uMode', b.eng === 'erase' ? 1 : b.eng === 'wc' ? 2 : 0).i('uPig', b.pig ? 1 : 0).f('uOpacity', b.water ? 0 : st.op)
      .f4('uWet', b.edge, b.gran, b.bloom, P.inv).f('uLod', P.lod);
    G.quad();
  }
  _flushWet() {
    const st = this.st, q = st.q; if (!q.length) return;
    const G = this.G, gl = this.gl, b = st.b, P = this.paper, L = st.L, w = this.w, h = this.h, PS = G.PICK;
    const wetK = b.load > 0.1 ? (this.dry ? 0 : this.wetness(st.L)) : 1;      // 1 = pintura fresca, 0 = ya seca (los difuminadores siempre mezclan)
    const mixes = wetK > 0.03;          // pintura seca: cubre sin mezclarse con lo de abajo
    const load = lerp(1, b.dep ? b.load * Math.exp(-st.len / b.dep) : b.load, wetK);
    const c2 = st.color2;
    for (let i = 0; i < q.length; i += 12) {
      const x = q[i], y = q[i + 1], r = q[i + 2], ang = q[i + 3], round = q[i + 4], mi = q[i + 11];
      const c = Math.cos(ang), s = Math.sin(ang), set = G.pickSet(mi);
      if (st.pi[mi] == null) { st.pi[mi] = 0; st.first[mi] = true; }
      if (mixes) {
        const src = set[st.pi[mi]], dst = set[1 - st.pi[mi]];
        G.bind(dst.fbo, PS, PS, null, null);
        G.P.pick.use().tex('uLayer', 0, L.tex.t).tex('uPrev', 1, src.t).tex('mixbox_lut', 2, G.lut)
          .f2('uCenter', x, y).f2('uRot', c, s).f2('uDoc', w, h).f('uRadius', r).f('uRound', round).f('uRate', st.first[mi] ? 1 : b.pick * wetK);
        G.quad(); st.pi[mi] = 1 - st.pi[mi]; st.first[mi] = false;
      }
      const R = r * 1.45 + 2, rc = rInt([x - R, y - R, x + R, y + R], w, h);
      if (rEmpty(rc)) continue;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.mrt); gl.viewport(0, 0, w, h);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(rc[0], rc[1], rc[2] - rc[0], rc[3] - rc[1]); gl.disable(gl.BLEND);
      G.P.dep.use().tex('uLayer', 0, L.tex.t).tex('uLayerH', 1, L.h.t).tex('uPick', 2, set[st.pi[mi]].t).tex('uPaper', 3, P.tex)
        .tex('uTips', 4, G.tips, gl.TEXTURE_2D_ARRAY).tex('mixbox_lut', 5, G.lut).tex('uNoise', 6, G.noise).tex('uSel', 7, this._selTex())
        .f('uHasSel', this.selOn ? 1 : 0).f('uLock', st.lock).f('uDuo', b.duo || 0).f('uDry', 1 - wetK).f3('uColor2', c2[0], c2[1], c2[2])
        .f2('uCenter', x, y).f2('uRot', c, s).f2('uDoc', w, h).f('uRadius', r).f('uRound', round).f('uTip', b.tip)
        .f('uTipLod', Math.max(0, Math.log2(256 / (2 * r)))).f('uHard', b.hard).f('uFlow', q[i + 5]).f('uLoad', load).f('uLoadVar', b.loadVar * wetK)
        .f('uImp', b.imp).f('uThick', b.thick).f('uContact', q[i + 6]).f('uGinv', b.ginv)
        .f3('uColor', q[i + 7], q[i + 8], q[i + 9]).f4('uGrain', b.grain, P.inv, b.gk || P.k, P.lod)
        .f2('uDir', Math.cos(q[i + 10]), Math.sin(q[i + 10])).f2('uSeed', st.seed + mi * 0.61, st.seed * 0.371 + 0.2);
      G.quad();
      G.blit(this.scratch, L.tex, rc); G.blit(this.hs, L.h, rc);
    }
    q.length = 0;
  }
  _diffR(b) { return clamp(b.size * 0.05, 1, 5); }
  endStroke() {
    const st = this.st; if (!st) return;
    this.flush();
    const G = this.G, box = rInt(st.bbox, this.w, this.h, 2);
    if (rEmpty(box)) { this.st = null; return; }
    if (st.wet) {
      this._push({ type: 'px', L: st.L, r: box, patch: this._patch(this.live, box, G.COL), hpatch: this._patch(this.hb, box, G.HGT) });
      this._mark(st.L, box); (st.L.owner || st.L).wetAt = performance.now(); this.st = null; this._changed();
    } else if (st.b.eng === 'wc' && st.b.diff > 0 && !st.b.water) {
      st.box = rInt(st.bbox, this.w, this.h, Math.ceil(Math.sqrt(st.b.diff) * this._diffR(st.b) * 4) + 4);
      this.settle = { left: Math.round(st.b.diff), seed: Math.random() * 7 };
    } else { st.box = box; this._commit(); }
  }
  settleStep(n) {
    const s = this.settle, st = this.st; if (!s || !st) { this.settle = null; return false; }
    const G = this.G, P = this.paper, rad = this._diffR(st.b);
    n = Math.min(n || 2, s.left);
    for (let k = 0; k < n; k++) {
      G.bind(this.scratch.fbo, this.w, this.h, st.box, null);
      G.P.diffuse.use().tex('uSrc', 0, this.stroke.t).tex('uPaper', 1, P.tex).tex('uNoise', 2, G.noise).tex('uWetT', 3, this.wetT ? this.wetT.t : G.zero.t)
        .f('uHasWet', this.wetT ? 1 : 0).f2('uPx', 1 / this.w, 1 / this.h).f4('uP', rad, rad * 0.7, s.seed + (s.left - k) * 0.137, P.inv).f('uLod', P.lod);
      G.quad(); G.blit(this.scratch, this.stroke, st.box);
    }
    s.left -= n; this._bake(st.box); rUnion(this.dirty, st.box);
    if (s.left <= 0) { this.settle = null; this._commit(); }
    return true;
  }
  finishPending() { if (this.settle) this.settleStep(this.settle.left); }
  _commit() {
    const st = this.st, L = st.L, box = st.box, G = this.G;
    if (st.b.eng === 'wc') this._wetAdd(box);
    const e = { type: 'px', L, r: box, patch: this._patch(L.tex, box, G.COL), hpatch: null };
    G.blit(this.live, L.tex, box);
    if (st.b.eng === 'erase' && L.h && !st.lock) {
      G.bind(this.hs.fbo, this.w, this.h, box, null);
      G.P.herase.use().tex('uH', 0, L.h.t).tex('uStroke', 1, this.stroke.t).f('uOpacity', st.op); G.quad();
      e.hpatch = this._patch(L.h, box, G.HGT); G.blit(this.hs, L.h, box);
    }
    G.clear(this.stroke, box);
    this._push(e); this._mark(L, box); this.st = null; rUnion(this.dirty, box); this._changed();
  }
  cancelStroke() {
    const st = this.st; if (!st) return;
    this.settle = null;
    const box = st.pseudo ? this.full() : rInt(st.bbox, this.w, this.h, 48);
    if (!rEmpty(box)) {
      if (st.wet) { this.G.blit(this.live, st.L.tex, box); this.G.blit(this.hb, st.L.h, box); }
      else this.G.clear(this.stroke, box);
      rUnion(this.dirty, box);
    }
    this.st = null;
  }
  // operación con el búfer de trazo sin pincel (relleno, degradado...)
  pseudoBegin(o) {
    this.finishPending(); if (this.st) this.endStroke(); if (this.xf) return null;
    const T = this._target(); if (!T) return null;
    const b = Object.assign({}, BR_DEF, { eng: 'buf', pig: 0 }, o);
    if (T.isMask) b.eng = b.eng === 'erase' ? 'buf' : 'erase';
    this.st = { b, op: o && o.op != null ? o.op : 1, L: T, wet: false, bbox: rNew(), fb: rNew(), n: 0, q: [], len: 0, pseudo: true, lock: (!T.isMask && T.lock) ? 1 : 0 };
    this.G.blit(T.tex, this.live, this.full());
    return this.st;
  }
  pseudoPreview(box) { box = rInt(box, this.w, this.h); this._bake(box); rUnion(this.dirty, box); }
  pseudoEnd(box) { const st = this.st; if (!st) return; st.box = rInt(box, this.w, this.h); if (rEmpty(st.box)) { this.cancelStroke(); return; } this._bake(st.box); this._commit(); }

  // ----- agua en el papel -----
  _wetDecay() {
    if (!this.wetT) return;
    const now = performance.now(), f = Math.exp(-(now - this.wetAt) / 22000); this.wetAt = now;
    const G = this.G;
    G.bind(this.wetT.fbo, this.w, this.h, null, 'mulA');
    G.P.util.use().tex('uTex', 0, G.white.t).i('uMode', 0).f('uOp', f); G.quad();
    this.dirty = this.full();
  }
  _wetAdd(box) {
    const G = this.G;
    if (!this.wetT) { this.wetT = mkTarget(this.gl, this.w, this.h, G.HGT); this.wetAt = performance.now(); }
    G.bind(this.wetT.fbo, this.w, this.h, box, 'max');
    G.P.util.use().tex('uTex', 0, this.stroke.t).i('uMode', 11).f('uOp', 1); G.quad();
  }
  dryPaper() { if (this.wetT) { this.G.clear(this.wetT); this.dirty = this.full(); } }

  // ----- selección -----
  _ensureSel() { if (!this.sel) this.sel = mkTarget(this.gl, this.w, this.h, this.G.HGT); }
  _upload(src, w, h, fmt) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (fmt === 'r8') gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, src);
    else if (src instanceof Uint8Array || src instanceof Uint8ClampedArray) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(src.buffer, src.byteOffset, src.length));
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    const f = fmt === 'nearest' ? gl.NEAREST : gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  // src: Uint8Array w*h (0..255) o un canvas cuyo alfa es la selección
  setSelection(src, box, add) {
    this._ensureSel();
    const G = this.G, isArr = src instanceof Uint8Array, t = this._upload(src, this.w, this.h, isArr ? 'r8' : 'rgba');
    G.bind(this.sel.fbo, this.w, this.h, null, add && this.selOn ? 'max' : null);
    G.P.util.use().tex('uTex', 0, t).i('uMode', isArr ? 1 : 11).f('uOp', 1); G.quad();
    this.gl.deleteTexture(t);
    this.selBox = add && this.selOn && this.selBox ? [Math.min(box[0], this.selBox[0]), Math.min(box[1], this.selBox[1]), Math.max(box[2], this.selBox[2]), Math.max(box[3], this.selBox[3])] : box.slice();
    this.selOn = true; this.dirty = this.full();
  }
  selectAll() { this._ensureSel(); this.G.clear(this.sel, null, 1); this.selOn = true; this.selBox = this.full(); this.dirty = this.full(); }
  deselect() { this.selOn = false; this.selBox = null; this.dirty = this.full(); }
  invertSel() {
    if (!this.selOn) return this.selectAll();
    const G = this.G;
    G.bind(this.scratch.fbo, this.w, this.h, null, null); G.P.util.use().tex('uTex', 0, this.sel.t).i('uMode', 12).f('uOp', 1); G.quad();
    G.bind(this.sel.fbo, this.w, this.h, null, null); G.P.util.use().tex('uTex', 0, this.scratch.t).i('uMode', 1).f('uOp', 1); G.quad();
    this.selBox = this.full(); this.dirty = this.full();
  }
  // rellena (o borra) la selección o toda la capa
  fillArea(color, erase, op) {
    if (!this.pseudoBegin({ eng: erase ? 'erase' : 'buf', op: op == null ? 1 : op })) return false;
    const G = this.G, box = this.selOn && this.selBox ? this.selBox : this.full();
    G.bind(this.stroke.fbo, this.w, this.h, rInt(box, this.w, this.h), null);
    G.P.util.use().tex('uTex', 0, G.white.t).i('uMode', 10).f3('uCol', color[0], color[1], color[2]).f('uOp', 1); G.quad();
    this.pseudoEnd(box); return true;
  }
  // rellena a través de una máscara de CPU (bote de pintura)
  fillMask(mask, box, color, op) {
    if (!this.pseudoBegin({ op: op == null ? 1 : op })) return false;
    const G = this.G, t = this._upload(mask, this.w, this.h, 'r8');
    G.bind(this.stroke.fbo, this.w, this.h, rInt(box, this.w, this.h), null);
    G.P.util.use().tex('uTex', 0, t).i('uMode', 10).f3('uCol', color[0], color[1], color[2]).f('uOp', 1); G.quad();
    this.gl.deleteTexture(t);
    this.pseudoEnd(box); return true;
  }
  // copia lo seleccionado a una capa nueva
  selToLayer(cut) {
    if (!this.selOn || this.layers.length >= this.maxLayers) return false;
    const src = this.layers[this.active], G = this.G;
    this._struct(() => {
      const N = this._mkLayer(src.name + ' recorte');
      G.bind(N.tex.fbo, this.w, this.h, null, null);
      G.P.mul.use().tex('uTex', 0, src.tex.t).tex('uAux', 1, this.sel.t).f('uOp', 1); G.quad();
      this.layers.splice(this.active + 1, 0, N); this.active++;
    });
    if (cut) { const a = this.active; this.active = a - 1; this.fillArea([0, 0, 0], true); this.active = a; }
    return true;
  }

  // ----- transformar y filtros (vista previa en vivo sobre la capa activa) -----
  beginXf(kind) {
    this.finishPending(); if (this.st) this.endStroke(); if (this.xf) this.cancelXf();
    const L = this.layers[this.active]; if (!L || !L.visible) return false;
    this.xf = { L, kind: kind || 'move', m: [1, 0, 0, 1, 0, 0], f: Object.assign({ blur: 0, sharp: 0 }, ADJ_DEF) };
    this._xfRender(); return true;
  }
  static invM(m) { const det = m[0] * m[3] - m[1] * m[2] || 1e-9, a = m[3] / det, b = -m[1] / det, c = -m[2] / det, d = m[0] / det; return [a, b, 0, c, d, 0, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5]), 1]; }
  _affine(srcTex, dst, m, sw, sh, hm) {
    const G = this.G; G.bind(dst.fbo, dst.w, dst.h, null, null);
    G.P.affine.use().tex('uTex', 0, srcTex).m3('uM', hm || Painter.invM(m)).f2('uSrc', sw || this.w, sh || this.h); G.quad();
  }
  _xfRender() {
    const x = this.xf, G = this.G, L = x.L, w = this.w, h = this.h;
    if (x.kind === 'move') this._affine(L.tex.t, this.live, x.m, 0, 0, x.hm);
    else {
      const f = x.f;
      G.bind(this.live.fbo, w, h, null, null);
      this._adjU(G.P.adjust.use().tex('uTex', 0, L.tex.t), f, 1); G.quad();
      if (f.blur > 0.2) {
        const st = f.blur / 6;
        G.bind(this.scratch.fbo, w, h, null, null); G.P.blur.use().tex('uTex', 0, this.live.t).f2('uDir', st / w, 0); G.quad();
        G.bind(this.live.fbo, w, h, null, null); G.P.blur.use().tex('uTex', 0, this.scratch.t).f2('uDir', 0, st / h); G.quad();
      }
    }
    this.dirty = this.full();
  }
  setXf(m) { if (this.xf) { this.xf.m = m; this._xfRender(); } }
  setFilter(f) { if (this.xf) { Object.assign(this.xf.f, f); this._xfRender(); } }
  applyXf() {
    const x = this.xf; if (!x) return;
    const G = this.G, L = x.L, full = this.full();
    const e = { type: 'px', L, r: full, patch: this._patch(L.tex, full, G.COL), hpatch: null };
    G.blit(this.live, L.tex, full);
    if (x.kind === 'move' && L.h) {
      e.hpatch = this._patch(L.h, full, G.HGT);
      this._affine(L.h.t, this.hs, x.m, 0, 0, x.hm); G.blit(this.hs, L.h, full);
    }
    this.xf = null; this._push(e); L.dirty = true; this.dirty = full; this._changed();
  }
  cancelXf() { this.xf = null; this.dirty = this.full(); }

  // documento nuevo con todas las capas transformadas (girar, voltear o cambiar tamaño del lienzo)
  transformed(nw, nh, m) {
    const Q = new Painter(this.G, nw, nh), P = this.paper;
    Q.setSurface(SURFACE_BY_ID[P.id] || SURFACES[1], { color: P.color.slice(), scale: P.scale, relScale: P.relScale });
    Q.fx = Object.assign({}, this.fx); Q.light = Object.assign({}, this.light); Q.showRelief = this.showRelief;
    Q.guide = Object.assign({}, this.guide, { vp1: [nw * 0.2, nh * 0.42], vp2: [nw * 0.8, nh * 0.42] });
    for (const o of this.layers) {
      const N = Q._mkLayer(o.name); Q._copyProps(o, N);
      Q._affine(o.tex.t, N.tex, m, this.w, this.h);
      if (o.h) { Q.ensureH(N); Q._affine(o.h.t, N.h, m, this.w, this.h); }
      if (o.maskL) { Q._mkMask(N); Q._affine(o.maskL.tex.t, N.maskL.tex, m, this.w, this.h); }
      Q.layers.push(N);
    }
    Q.nextId = Math.max(this.nextId, Q.nextId); Q.active = this.active; Q.dirty = Q.full();
    if (this.anim) Q.anim = Object.assign({}, this.anim);
    return Q;
  }

  // ----- composición y vista -----
  _layerProg(tex, op, clipTex, maskTex, tint) {
    const G = this.G;
    G.P.layer.use().tex('uTex', 0, tex).tex('uClip', 1, clipTex || G.zero.t).tex('uLMask', 2, maskTex || G.zero.t)
      .f('uHasClip', clipTex ? 1 : 0).f('uHasLMask', maskTex ? 1 : 0).f('uOp', op).f('uTint', tint ? 0.8 : 0)
      .f3('uCol', tint ? tint[0] : 0, tint ? tint[1] : 0, tint ? tint[2] : 0);
    return G.P.layer;
  }
  // pasa al sombreador de ajustes todos sus valores (los que falten quedan neutros)
  _adjU(prog, f, amt) {
    const d = ADJ_DEF, v = k => f[k] == null ? d[k] : f[k], rf = f.repFrom || d.repFrom, rt = f.repTo || d.repTo, g0 = f.g0 || d.g0, g1 = f.g1 || d.g1;
    prog.f4('uHSL', v('hue'), v('sat'), v('bri'), v('con')).f('uSharp', f.sharp || 0).f2('uPx', 1 / this.w, 1 / this.h)
      .f3('uLev', v('lb'), v('lw'), v('lg')).f2('uBal', v('temp'), v('tint')).f3('uCurve', v('cs'), v('cm'), v('ch'))
      .f4('uRep', rf[0], rf[1], rf[2], v('rep')).f3('uRepTo', rt[0], rt[1], rt[2]).f('uGmap', v('gmap')).f3('uG0', g0[0], g0[1], g0[2]).f3('uG1', g1[0], g1[1], g1[2]).f('uAmt', amt == null ? 1 : amt);
    return prog;
  }
  _matU(prog, mat) { const a = this.light.az * Math.PI / 180; prog.f('uMat', mat || 0).f2('uLdir', Math.cos(a), Math.sin(a)).tex('uNoise', 6, this.G.noise); }
  _texOf(L) { const st = this.st; return ((st && !st.wet && st.L === L) || (this.xf && this.xf.L === L)) ? this.live.t : L.tex.t; }
  _maskOf(L) { if (!L.maskL || !L.maskOn) return null; const st = this.st; return (st && !st.wet && st.L === L.maskL) ? this.live.t : L.maskL.tex.t; }
  // lista de capas visibles con su opacidad, tinte y recorte
  _plan() {
    const out = [], A = this.anim, n = this.layers.length;
    let base = null;
    for (let i = 0; i < n; i++) {
      const L = this.layers[i];
      let op = L.visible ? L.opacity : 0, tint = null;
      if (A && A.on) {
        const f0 = A.bg ? 1 : 0;
        if (i < f0) op = L.opacity;
        else if (i === this.active) op = L.opacity;
        else if (A.onion && !A.playing && i === this.active - 1 && i >= f0) { op = 0.32; tint = [0.9, 0.25, 0.2]; }
        else if (A.onion && !A.playing && i === this.active + 1) { op = 0.22; tint = [0.15, 0.6, 0.3]; }
        else op = 0;
      }
      if (!L.clip) base = op > 0 ? L : null;
      if (op <= 0) continue;
      if (L.clip && !base) continue;
      out.push({ L, op, tint, clip: L.clip ? base : null });
    }
    return out;
  }
  _compose(target, r, transparent) {
    const G = this.G, gl = this.gl, w = this.w, h = this.h, pc = this.paper.color;
    G.bind(target.fbo, w, h, r, null);
    if (transparent) gl.clearColor(0, 0, 0, 0); else gl.clearColor(pc[0], pc[1], pc[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const plan = this._plan();
    for (const it of plan) {
      const L = it.L, t = this._texOf(L), ct = it.clip ? this._texOf(it.clip) : null, mt = this._maskOf(L);
      if (this.noexpHide && L.noexp) continue;      // calcos y guías de ejercicio: no salen al exportar
      if (L.adj) {                    // capa de ajuste: cambia el color de todo lo que tiene debajo, sin tocar las capas
        if (it.tint) continue;
        G.bind(this.scratch.fbo, w, h, r, null); this._adjU(G.P.adjust.use().tex('uTex', 0, target.t), L.adj, it.op); G.quad(); G.blit(this.scratch, target, r);
        continue;
      }
      if (L.blend === 0 || transparent || it.tint) {
        G.bind(target.fbo, w, h, r, 'over');
        this._matU(this._layerProg(t, it.op, ct, mt, it.tint), it.tint ? 0 : L.mat); G.quad();
      } else {
        G.bind(this.scratch.fbo, w, h, r, null);
        G.P.blend.use().tex('uDst', 0, target.t).tex('uTex', 1, t).tex('uClip', 2, ct || G.zero.t).tex('uLMask', 3, mt || G.zero.t)
          .f('uHasClip', ct ? 1 : 0).f('uHasLMask', mt ? 1 : 0).f('uOp', it.op).i('uMode', L.blend); this._matU(G.P.blend, L.mat); G.quad();
        G.blit(this.scratch, target, r);
      }
    }
    return plan;
  }
  composite() {
    if (rEmpty(this.dirty)) return false;
    const G = this.G, w = this.w, h = this.h, r = rInt(this.dirty, w, h);
    this.dirty = rNew(); if (rEmpty(r)) return false;
    const plan = this._compose(this.comp, r, false);
    if (this.hc) {
      G.clear(this.hc, r);
      for (const it of plan) {
        if (!it.L.h || it.tint) continue;
        G.bind(this.hc.fbo, w, h, r, 'add');
        G.P.util.use().tex('uTex', 0, it.L.h.t).i('uMode', 1).f('uOp', it.op); G.quad();
      }
    }
    this.mipsOk = false;
    return true;
  }
  _compMips(need) {
    const gl = this.gl;
    if (!need && !this.mipsOn) return;
    gl.bindTexture(gl.TEXTURE_2D, this.comp.t);
    if (need) {
      if (!this.mipsOk) { gl.generateMipmap(gl.TEXTURE_2D); this.mipsOk = true; }
      if (!this.mipsOn) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); this.mipsOn = true; }
    } else { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); this.mipsOn = false; }
  }
  // o: { relief, ui (guías y selección), fx, flipX }
  _view(inv, vw, vh, flip, zoom, o) {
    const G = this.G, P = this.paper, on = o.relief ? 1 : 0, Lt = this.light, F = this.fx, Gd = this.guide, S = this.sym;
    const az = Lt.az * Math.PI / 180, el = Lt.el * Math.PI / 180, ce = Math.cos(el);
    const wm = on ? Lt.warm : 0, lc = wm >= 0 ? [1 + 0.05 * wm, 1 - 0.02 * wm, 1 - 0.13 * wm] : [1 + 0.11 * wm, 1 + 0.03 * wm, 1 - 0.07 * wm];
    const ui = o.ui && Gd.on, fx = o.fx ? 1 : 0;
    const sm = !ui || !S ? 0 : S.mode === 'v' ? 1 : S.mode === 'h' ? 2 : S.mode === 'q' ? 3 : 4;
    G.P.view.use().tex('uComp', 0, this.comp.t).tex('uH', 1, this.hc ? this.hc.t : G.zero.t).tex('uPaper', 2, P.tex)
      .tex('uSel', 3, o.ui && this.selOn ? this.sel.t : G.zero.t).tex('uWetT', 4, this.wetT ? this.wetT.t : G.zero.t)
      .m3('uInv', inv).f2('uDoc', this.w, this.h).f2('uVp', vw, vh).f('uFlip', flip).f('uZoom', zoom).f('uHasH', this.hc && on ? 1 : 0)
      .f('uHasSel', o.ui && this.selOn ? 1 : 0).f('uFlipX', o.flipX ? 1 : 0).f('uHasWet', this.wetT && o.ui ? 1 : 0).f('uVM', o.ui ? (this.viewMode || 0) : 0)
      .f4('uPaperP', P.inv, P.rel * on * Lt.gain, P.ao * on, 0).f3('uBg', this.bg[0], this.bg[1], this.bg[2]).f3('uRel', this.impGain * Lt.gain, Lt.gloss, 0)
      .f3('uLight', ce * Math.cos(az), ce * Math.sin(az), Math.sin(el)).f3('uLightCol', lc[0], lc[1], lc[2])
      .f4('uFx', F.vig * fx, F.grain * fx, F.aged * fx, F.crack * fx).f4('uFrame', F.frame * fx, F.frameCol[0], F.frameCol[1], F.frameCol[2])
      .f4('uGuide', ui ? Gd.grid : 0, sm, S ? S.n || 2 : 2, ui ? Gd.vp : 0).f4('uVP', Gd.vp1[0], Gd.vp1[1], Gd.vp2[0], Gd.vp2[1]);
    G.quad();
  }
  present(v) {
    this.composite();
    const G = this.G, cw = G.canvas.width, ch = G.canvas.height;
    this._compMips(v.s < 0.7);
    G.bind(null, cw, ch, null, null);
    const a = Math.cos(v.r) / v.s, b = Math.sin(v.r) / v.s;
    this._view([a, -b, 0, b, a, 0, -(a * v.tx + b * v.ty), (b * v.tx - a * v.ty), 1], cw, ch, 1, v.s, { relief: this.showRelief, ui: true, fx: true, flipX: v.flipX });
  }

  // ----- lecturas -----
  _tmp8(w, h) {
    if (!this.t8 || this.t8.w !== w || this.t8.h !== h) { freeTarget(this.gl, this.t8); this.t8 = mkTarget(this.gl, w, h, this.G.RGBA8, { nearest: true }); }
    return this.t8;
  }
  _read(w, h) { const px = new Uint8ClampedArray(w * h * 4); this.gl.readPixels(0, 0, w, h, this.gl.RGBA, this.gl.UNSIGNED_BYTE, px); return px; }
  _settleAll() { this.finishPending(); if (this.st) this.endStroke(); }
  exportPixels(scale, relief, fx) {
    this._settleAll(); this.composite();
    scale = scale || 1;
    const ow = Math.max(1, Math.round(this.w * scale)), oh = Math.max(1, Math.round(this.h * scale));
    const T = mkTarget(this.gl, ow, oh, this.G.RGBA8, { nearest: true });
    this._compMips(scale < 0.7);
    this.G.bind(T.fbo, ow, oh, null, null);
    this._view([1 / scale, 0, 0, 0, 1 / scale, 0, 0, 0, 1], ow, oh, 0, scale, { relief: relief !== false && this.showRelief, ui: false, fx: fx !== false });
    const px = this._read(ow, oh); freeTarget(this.gl, T);
    return { w: ow, h: oh, px };
  }
  // capas visibles sin papel, con transparencia
  exportTransparent() {
    this._settleAll();
    const G = this.G, T = this._tmp8(this.w, this.h);
    this._compose(this.scratch, this.full(), true);
    G.bind(T.fbo, this.w, this.h, null, null);
    G.P.util.use().tex('uTex', 0, this.scratch.t).i('uMode', 2).f('uOp', 1); G.quad();
    return { w: this.w, h: this.h, px: this._read(this.w, this.h) };
  }
  pickColor(x, y) {
    this.composite();
    const G = this.G;
    G.bind(G.one8.fbo, 1, 1, null, null);
    G.P.util.use().tex('uTex', 0, this.comp.t).i('uMode', 5).f2('uPoint', clamp(x / this.w, 0, 1), clamp(y / this.h, 0, 1)).f('uOp', 1); G.quad();
    const px = this._read(1, 1); return [px[0] / 255, px[1] / 255, px[2] / 255];
  }
  // color promedio de un cuadro de lado 2r+1; layerOnly: mira solo la capa activa (sin papel)
  pickAvg(x, y, r, layerOnly) {
    if (!r && !layerOnly) return this.pickColor(x, y);
    this._settleAll(); this.composite();
    const G = this.G, n = 2 * r + 1, L = this.layers[this.active], T = this._tmp8(this.w, this.h);
    const x0 = clamp(Math.round(x) - r, 0, this.w - 1), y0 = clamp(Math.round(y) - r, 0, this.h - 1), w = Math.min(n, this.w - x0), h = Math.min(n, this.h - y0);
    G.bind(T.fbo, this.w, this.h, [x0, y0, x0 + w, y0 + h], null);
    G.P.util.use().tex('uTex', 0, layerOnly && L ? L.tex.t : this.comp.t).i('uMode', layerOnly ? 2 : 0).f('uOp', 1); G.quad();
    const px = new Uint8Array(w * h * 4); this.gl.readPixels(x0, y0, w, h, this.gl.RGBA, this.gl.UNSIGNED_BYTE, px);
    let a = 0, c = [0, 0, 0];
    for (let i = 0; i < px.length; i += 4) { const k = layerOnly ? px[i + 3] / 255 : 1; a += k; c[0] += px[i] * k; c[1] += px[i + 1] * k; c[2] += px[i + 2] * k; }
    if (a < 0.01) return null;
    return [c[0] / a / 255, c[1] / a / 255, c[2] / a / 255];
  }
  layerThumb(L, tw, th, mask) {
    const G = this.G, T = mkTarget(this.gl, tw, th, G.RGBA8, { nearest: true }), pc = this.paper.color;
    G.bind(T.fbo, tw, th, null, null);
    if (mask) G.P.util.use().tex('uTex', 0, L.maskL.tex.t).i('uMode', 11).f('uOp', 1);
    else G.P.util.use().tex('uTex', 0, L.tex.t).i('uMode', 4).f3('uCol', pc[0], pc[1], pc[2]).f('uOp', 1);
    G.quad();
    const px = this._read(tw, th); freeTarget(this.gl, T);
    if (mask) for (let i = 0; i < px.length; i += 4) { px[i + 1] = px[i + 2] = px[i]; px[i + 3] = 255; }
    return new ImageData(px, tw, th);
  }
  // la pintura al óleo se va secando: con «dryMin» minutos, a los pocos minutos de no tocar la capa ya no se mezcla
  wetness(L) {
    L = L.owner || L;
    if (!this.dryMin) return 1;
    if (L.wetAt == null) return 0;
    return clamp(1 - (performance.now() - L.wetAt) / (this.dryMin * 60000), 0, 1);
  }
  rewet(L) { (L.owner || L).wetAt = performance.now(); }
  // anota qué mosaicos de 512 px cambiaron, para guardar solo esos
  _mark(L, r) {
    L = L.owner || L; L._d = true;
    if (!r) { L.dAll = true; return; }
    if (L.dAll) return;
    if (!L.dt) L.dt = new Set();
    const x0 = Math.max(0, r[0]) >> 9, y0 = Math.max(0, r[1]) >> 9, x1 = Math.min(this.w - 1, r[2] - 1) >> 9, y1 = Math.min(this.h - 1, r[3] - 1) >> 9;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) L.dt.add(x + y * 64);
  }
  readTile(L, kind, x, y, w, h) {
    const G = this.G, T = this._tmp8(this.w, this.h), gl = this.gl;
    G.bind(T.fbo, this.w, this.h, [x, y, x + w, y + h], null);
    G.P.util.use().tex('uTex', 0, kind === 'h' ? L.h.t : kind === 'm' ? L.maskL.tex.t : L.tex.t).i('uMode', kind === 'h' ? 6 : 2).f('uOp', 1); G.quad();
    const px = new Uint8Array(w * h * 4); gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return px;
  }
  writeTile(L, kind, x, y, w, h, px) {
    const gl = this.gl, G = this.G, t = this._upload(px, w, h, 'nearest');
    if (kind === 'h') this.ensureH(L);
    if (kind === 'm' && !L.maskL) this._mkMask(L);
    const dst = kind === 'h' ? L.h : kind === 'm' ? L.maskL.tex : L.tex;
    G.bind(dst.fbo, this.w, this.h, null, null); gl.viewport(x, y, w, h);
    G.P.util.use().tex('uTex', 0, t).i('uMode', kind === 'h' ? 7 : 3).f('uOp', 1); G.quad();
    gl.deleteTexture(t); this.dirty = this.full();
  }
  // kind: 'c' color, 'h' relieve, 'm' máscara
  readLayer(L, kind) {
    const G = this.G, T = this._tmp8(this.w, this.h);
    G.bind(T.fbo, this.w, this.h, null, null);
    G.P.util.use().tex('uTex', 0, kind === 'h' ? L.h.t : kind === 'm' ? L.maskL.tex.t : L.tex.t).i('uMode', kind === 'h' ? 6 : 2).f('uOp', 1); G.quad();
    return this._read(this.w, this.h);
  }
  freeTemp() { freeTarget(this.gl, this.t8); this.t8 = null; }
  writeLayer(L, src, kind) {
    const gl = this.gl, G = this.G, t = this._upload(src, this.w, this.h, 'nearest');
    if (kind === 'h') this.ensureH(L);
    if (kind === 'm' && !L.maskL) this._mkMask(L);
    const dst = kind === 'h' ? L.h : kind === 'm' ? L.maskL.tex : L.tex;
    G.bind(dst.fbo, this.w, this.h, null, null);
    G.P.util.use().tex('uTex', 0, t).i('uMode', kind === 'h' ? 7 : 3).f('uOp', 1); G.quad();
    gl.deleteTexture(t); this.dirty = this.full();
  }
}

// nombre de cada paso del historial
{
  const LB = { addLayer: 'Capa nueva', deleteLayer: 'Borrar capa', clearLayer: 'Vaciar capa', duplicateLayer: 'Duplicar capa', mergeDown: 'Fusionar capas', moveLayer: 'Mover capa',
    removeMask: 'Máscara', fillMask: 'Relleno', selToLayer: 'Selección a capa' };
  for (const k in LB) { const f = Painter.prototype[k]; Painter.prototype[k] = function (...a) { if (!this.label) this.label = LB[k]; try { return f.apply(this, a); } finally { this.label = null; } }; }
  const fa = Painter.prototype.fillArea; Painter.prototype.fillArea = function (c, erase, op) { if (!this.label) this.label = erase ? 'Borrar selección' : 'Rellenar selección'; try { return fa.call(this, c, erase, op); } finally { this.label = null; } };
  const ax = Painter.prototype.applyXf; Painter.prototype.applyXf = function () { if (!this.label) this.label = this.xf && this.xf.kind === 'filter' ? 'Ajustes de imagen' : 'Transformar'; try { return ax.call(this); } finally { this.label = null; } };
  const cs = Painter.prototype.cancelStroke; Painter.prototype.cancelStroke = function () { this.label = null; return cs.call(this); };
  // salta a un punto del historial: n = pasos hechos que deben quedar
  Painter.prototype.jump = function (n) {
    let g = 400;
    while (this.undo.length > n && g-- > 0) if (!this.doUndo()) break;
    while (this.undo.length < n && this.redo.length && g-- > 0) if (!this.doRedo()) break;
    return this.undo.length;
  };
}

// reserva (líquido de enmascarar): lo pintado se resta de la selección, así que el color ya no entra ahí
Painter.prototype.applyReserve = function () {
  const T = this.resv; if (!T) return false;
  this.finishPending(); if (this.st) this.endStroke();
  const e = this.undo[this.undo.length - 1];
  if (e && e.L === T) { this.undo.pop(); this.undoBytes -= e.bytes; this._freeEntry(e); }
  if (!this.selOn) this.selectAll();
  this.G.bind(this.sel.fbo, this.w, this.h, null, 'mulA');
  this.G.P.util.use().tex('uTex', 0, T.tex.t).i('uMode', 0).f('uOp', 1); this.G.quad();
  this.G.clear(T.tex, null, 1); this.dirty = this.full(); return true;
};

// capa de ajuste: no tiene pintura; aplica sus valores a todo lo que hay debajo
Painter.prototype.addAdjLayer = function (adj) {
  if (this.layers.length >= this.maxLayers) return false;
  this.label = 'Capa de ajuste';
  if (!this.addLayer()) return false;
  const L = this.layers[this.active]; L.name = 'Ajuste'; L.adj = Object.assign({}, adj || {}); this.dirty = this.full(); this._changed(); return true;
};

// ----- selección avanzada, estilos de capa y lectura de lo seleccionado -----
Painter.prototype._selDone = function () { this.selOn = true; this.selBox = this.full(); this.dirty = this.full(); };
Painter.prototype._blur2 = function (A, B, px) {          // desenfoca A usando B de apoyo; el resultado queda en A
  const G = this.G, w = this.w, h = this.h, st = Math.max(0.15, px / 6);
  G.bind(B.fbo, w, h, null, null); G.P.blur.use().tex('uTex', 0, A.t).f2('uDir', st / w, 0); G.quad();
  G.bind(A.fbo, w, h, null, null); G.P.blur.use().tex('uTex', 0, B.t).f2('uDir', 0, st / h); G.quad();
};
Painter.prototype.selFeather = function (px) {
  if (!this.selOn) return false;
  const T = mkTarget(this.gl, this.w, this.h, this.G.HGT); this._blur2(this.sel, T, px); freeTarget(this.gl, T); this._selDone(); return true;
};
Painter.prototype.selGrow = function (px) {               // px > 0 expande, px < 0 contrae
  if (!this.selOn || !px) return false;
  const G = this.G, T = mkTarget(this.gl, this.w, this.h, G.HGT); this._blur2(this.sel, T, Math.abs(px) * 1.16);
  G.bind(T.fbo, this.w, this.h, null, null); G.P.util.use().tex('uTex', 0, this.sel.t).i('uMode', 14).f3('uCol', px > 0 ? 0.03 : 0.87, px > 0 ? 0.13 : 0.97, 0).f('uOp', 1); G.quad();
  G.blit(T, this.sel, this.full()); freeTarget(this.gl, T); this._selDone(); return true;
};
Painter.prototype.selFromLayer = function () {
  const L = this.layers[this.active]; if (!L || L.adj) return false;
  this._settleAll(); this._ensureSel();
  this.G.bind(this.sel.fbo, this.w, this.h, null, null); this.G.P.util.use().tex('uTex', 0, L.tex.t).i('uMode', 11).f('uOp', 1); this.G.quad();
  this._selDone(); return true;
};
Painter.prototype.selByColor = function (rgb, tol) {
  this._settleAll(); this.composite(); this._ensureSel();
  this.G.bind(this.sel.fbo, this.w, this.h, null, null); this.G.P.util.use().tex('uTex', 0, this.comp.t).i('uMode', 15).f3('uCol', rgb[0], rgb[1], rgb[2]).f('uOp', Math.max(0.02, tol)); this.G.quad();
  this._selDone(); return true;
};
// píxeles de la capa activa dentro de la selección (o toda la capa): { px, x, y, w, h } con alfa sin premultiplicar
Painter.prototype.readSelected = function () {
  const L = this.layers[this.active]; if (!L || L.adj) return null;
  this._settleAll();
  const G = this.G, w = this.w, h = this.h, T = this._tmp8(w, h), box = this.selOn && this.selBox ? rInt(this.selBox, w, h) : this.full();
  let src = L.tex.t;
  if (this.selOn) { G.bind(this.scratch.fbo, w, h, box, null); G.P.mul.use().tex('uTex', 0, L.tex.t).tex('uAux', 1, this.sel.t).f('uOp', 1); G.quad(); src = this.scratch.t; }
  G.bind(T.fbo, w, h, box, null); G.P.util.use().tex('uTex', 0, src).i('uMode', 2).f('uOp', 1); G.quad();
  const bw = box[2] - box[0], bh = box[3] - box[1], px = new Uint8ClampedArray(bw * bh * 4);
  this.gl.readPixels(box[0], box[1], bw, bh, this.gl.RGBA, this.gl.UNSIGNED_BYTE, px);
  // recorta a lo que de verdad tiene pintura
  let x0 = bw, y0 = bh, x1 = -1, y1 = -1;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (px[(y * bw + x) * 4 + 3] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, out = new Uint8ClampedArray(cw * ch * 4);
  for (let y = 0; y < ch; y++) out.set(px.subarray(((y + y0) * bw + x0) * 4, ((y + y0) * bw + x0 + cw) * 4), y * cw * 4);
  return { px: out, x: box[0] + x0, y: box[1] + y0, w: cw, h: ch };
};
// estilo de capa: crea debajo una capa nueva con el contorno, la sombra o el resplandor de la capa activa
Painter.prototype.styleLayer = function (kind, o) {
  const G = this.G, w = this.w, h = this.h, src = this.layers[this.active];
  if (!src || src.adj || this.layers.length >= this.maxLayers) return false;
  this._settleAll(); o = o || {};
  let A = mkTarget(this.gl, w, h, G.COL), B = mkTarget(this.gl, w, h, G.COL);
  G.bind(A.fbo, w, h, null, null); G.P.util.use().tex('uTex', 0, src.tex.t).i('uMode', 11).f('uOp', 1); G.quad();
  if (kind === 'outline') {
    this._blur2(A, B, Math.max(1, o.size || 6) * 1.16);
    G.bind(B.fbo, w, h, null, null); G.P.util.use().tex('uTex', 0, A.t).i('uMode', 14).f3('uCol', 0.03, 0.13, 0).f('uOp', 1); G.quad(); const t = A; A = B; B = t;
  } else if (kind === 'shadow') {
    this._blur2(A, B, Math.max(0.5, o.blur == null ? 14 : o.blur));
    this._affine(A.t, B, [1, 0, 0, 1, o.dx == null ? 14 : o.dx, o.dy == null ? 18 : o.dy]); const t = A; A = B; B = t;
  } else this._blur2(A, B, Math.max(2, o.size || 30));
  const idx = this.active, c = o.color || [0, 0, 0];
  this.label = kind === 'outline' ? 'Contorno' : kind === 'shadow' ? 'Sombra' : 'Resplandor';
  if (!this.addLayer(true)) { freeTarget(this.gl, A); freeTarget(this.gl, B); return false; }
  const L = this.layers[this.active];
  L.name = (kind === 'outline' ? 'Contorno de ' : kind === 'shadow' ? 'Sombra de ' : 'Resplandor de ') + src.name;
  G.bind(L.tex.fbo, w, h, null, null); G.P.util.use().tex('uTex', 0, A.t).i('uMode', 10).f3('uCol', c[0], c[1], c[2]).f('uOp', kind === 'glow' ? 1.7 : 1); G.quad();
  if (kind === 'shadow') L.opacity = o.op == null ? 0.5 : o.op;
  if (kind === 'glow') L.opacity = o.op == null ? 0.9 : o.op;
  L.dirty = true; freeTarget(this.gl, A); freeTarget(this.gl, B);
  this.setActive(this.layers.indexOf(src)); this.dirty = this.full(); this._changed(); return true;
};
Painter.prototype.setXfH = function (hm) { if (this.xf) { this.xf.hm = hm; this._xfRender(); } };

// al duplicar una capa se llevan también sus datos extra (texto editable, material, ajuste, duración)
{
  const dl = Painter.prototype.duplicateLayer;
  Painter.prototype.duplicateLayer = function (i) {
    const o = this.layers[i], ok = dl.call(this, i);
    if (ok && o) { const L = this.layers[this.active]; if (o.text) L.text = Object.assign({}, o.text); if (o.adj) L.adj = Object.assign({}, o.adj); if (o.mat) L.mat = o.mat; if (o.hold) L.hold = o.hold; if (o.noexp) L.noexp = true; }
    return ok;
  };
}

// al exportar no salen las capas marcadas «no exportar» (calcos, guías de ejercicio)
for (const fn of ['exportPixels', 'exportTransparent']) {
  const f0 = Painter.prototype[fn];
  Painter.prototype[fn] = function () {
    if (!this.layers.some(L => L.noexp && L.visible)) return f0.apply(this, arguments);
    this.noexpHide = true; this.dirty = this.full();
    try { return f0.apply(this, arguments); } finally { this.noexpHide = false; this.dirty = this.full(); }
  };
}
