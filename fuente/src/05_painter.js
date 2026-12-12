// ---------- Painter: documento, capas, trazos, composición y deshacer ----------
const BLEND_NAMES = ['Normal', 'Multiplicar', 'Trama', 'Superponer', 'Luz suave', 'Oscurecer', 'Aclarar', 'Añadir'];
const UNDO_MAX = 40, UNDO_BYTES = 200 * 1024 * 1024;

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
    this.impGain = 3.6; this.spec = .09; this.bg = [.13, .125, .12];
    this.dabData = new Float32Array(G.DAB_CAP * 12);
    this.maxLayers = clamp(Math.floor(380 * 1024 * 1024 / (w * h * G.COL.bpp)), 4, 24);
    this.onChange = null; this.rev = 0;
  }
  _changed() { this.rev++; if (this.onChange) this.onChange(); }
  full() { return [0, 0, this.w, this.h]; }
  get activeLayer() { return this.layers[this.active]; }

  destroy() {
    const gl = this.gl;
    this.undo.concat(this.redo).forEach(e => { freeTarget(gl, e.patch); freeTarget(gl, e.hpatch); });
    this.all.forEach(L => { freeTarget(gl, L.tex); freeTarget(gl, L.h); });
    [this.stroke, this.live, this.scratch, this.comp, this.hc, this.hs, this.hb, this.t8].forEach(t => freeTarget(gl, t));
    if (this.mrt) gl.deleteFramebuffer(this.mrt);
    if (this.paper.tex) gl.deleteTexture(this.paper.tex);
    this.layers = []; this.all.clear(); this.undo = []; this.redo = [];
  }

  // vacía todo sin dejar historial (vistas previas)
  resetAll() {
    this.finishPending(); this.st = null; this.settle = null;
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
    let f = G.surfCache.get(s.id);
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
      opacity: 1, blend: 0, visible: true, dirty: true
    };
    if (!L.name) L.name = 'Capa ' + L.id;
    this.all.add(L); return L;
  }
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
    this.finishPending(); if (this.st) this.endStroke();
    const before = { list: this.layers.slice(), active: this.active };
    fn();
    const after = { list: this.layers.slice(), active: this.active };
    const lost = before.list.filter(l => !after.list.includes(l)).length;
    this._push({ type: 'ls', before, after, bytes: lost * this.w * this.h * this.G.COL.bpp });
    this.dirty = this.full(); this._changed();
  }
  addLayer() {
    if (this.layers.length >= this.maxLayers) return false;
    this._struct(() => { const L = this._mkLayer(); this.layers.splice(this.active + 1, 0, L); this.active = Math.min(this.active + 1, this.layers.length - 1); });
    return true;
  }
  deleteLayer(i) {
    if (this.layers.length <= 1) return this.clearLayer(i);
    this._struct(() => { this.layers.splice(i, 1); this.active = clamp(i <= this.active ? this.active - 1 : this.active, 0, this.layers.length - 1); });
  }
  clearLayer(i) {
    this._struct(() => {
      const o = this.layers[i], L = this._mkLayer(o.name);
      L.opacity = o.opacity; L.blend = o.blend; L.visible = o.visible; this.layers[i] = L;
    });
  }
  duplicateLayer(i) {
    if (this.layers.length >= this.maxLayers) return false;
    this._struct(() => {
      const o = this.layers[i], L = this._mkLayer(o.name + ' copia');
      L.opacity = o.opacity; L.blend = o.blend; L.visible = o.visible;
      this.G.blit(o.tex, L.tex, this.full());
      if (o.h) { this.ensureH(L); this.G.blit(o.h, L.h, this.full()); }
      this.layers.splice(i + 1, 0, L); this.active = i + 1;
    });
    return true;
  }
  mergeDown(i) {
    if (i <= 0) return false;
    this._struct(() => {
      const G = this.G, lo = this.layers[i - 1], up = this.layers[i], N = this._mkLayer(lo.name);
      N.opacity = lo.opacity; N.blend = lo.blend; N.visible = lo.visible;
      G.blit(lo.tex, N.tex, this.full());
      G.bind(N.tex.fbo, this.w, this.h, null, 'over');
      G.P.util.use().tex('uTex', 0, up.tex.t).i('uMode', 0).f('uOp', up.opacity); G.quad();
      if (lo.h || up.h) {
        this.ensureH(N);
        if (lo.h) G.blit(lo.h, N.h, this.full());
        if (up.h) { G.bind(N.h.fbo, this.w, this.h, null, 'add'); G.P.util.use().tex('uTex', 0, up.h.t).i('uMode', 1).f('uOp', up.opacity); G.quad(); }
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
  setActive(i) { this.finishPending(); if (this.st) this.endStroke(); this.active = clamp(i, 0, this.layers.length - 1); }
  setLayerProp(i, k, v) { const L = this.layers[i]; if (!L) return; L[k] = v; L.meta = true; this.dirty = this.full(); this._changed(); }

  // ----- deshacer -----
  _push(e) {
    this.redo.forEach(x => this._freeEntry(x)); this.redo = [];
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
      if (e.type === 'px') live.add(e.L);
      else { e.before.list.forEach(l => live.add(l)); e.after.list.forEach(l => live.add(l)); }
    }
    for (const L of Array.from(this.all)) if (!live.has(L)) { freeTarget(this.gl, L.tex); freeTarget(this.gl, L.h); L.tex = L.h = null; this.all.delete(L); }
  }
  _patch(src, r, F) {
    const T = mkTarget(this.gl, r[2] - r[0], r[3] - r[1], F, { nearest: true });
    this.G.blit(src, T, r, 0, 0); return T;
  }
  _swap(e) {
    const G = this.G, L = e.L, r = e.r, pr = [0, 0, r[2] - r[0], r[3] - r[1]];
    G.blit(L.tex, this.scratch, r); G.blit(e.patch, L.tex, pr, r[0], r[1]); G.blit(this.scratch, e.patch, r, 0, 0);
    if (e.hpatch && L.h) { G.blit(L.h, this.hs, r); G.blit(e.hpatch, L.h, pr, r[0], r[1]); G.blit(this.hs, e.hpatch, r, 0, 0); }
    L.dirty = true; rUnion(this.dirty, r);
  }
  _apply(e, back) {
    if (e.type === 'px') this._swap(e);
    else { const s = back ? e.before : e.after; this.layers = s.list.slice(); this.active = s.active; this.dirty = this.full(); this.structRev = (this.structRev || 0) + 1; }
  }
  doUndo() {
    this.finishPending(); if (this.st) return false;
    const e = this.undo.pop(); if (!e) return false;
    this.undoBytes -= e.bytes; this._apply(e, true); this.redo.push(e); this._changed(); return true;
  }
  doRedo() {
    this.finishPending(); if (this.st) return false;
    const e = this.redo.pop(); if (!e) return false;
    this._apply(e, false); this.undo.push(e); this.undoBytes += e.bytes; this._changed(); return true;
  }

  // ----- trazo -----
  beginStroke(b, color, op) {
    if (this.st) this.endStroke();
    this.finishPending();
    const L = this.layers[this.active]; if (!L || !L.visible) return false;
    const wet = b.eng === 'wet';
    this.st = { b, color, op: op == null ? b.op : op, L, wet, bbox: rNew(), fb: rNew(), n: 0, data: this.dabData, first: true, pi: 0, q: [], len: 0, seed: Math.random() * 5 };
    this.G.blit(L.tex, this.live, this.full());
    if (wet) { this.ensureH(L); this.G.blit(L.h, this.hb, this.full()); }
    return true;
  }
  dab(x, y, r, ang, round, flow, contact, cr, cg, cb, dir) {
    const st = this.st; if (!st) return;
    const R = r * 1.5 + 3;
    rAdd(st.bbox, x - R, y - R, x + R, y + R); rAdd(st.fb, x - R, y - R, x + R, y + R);
    if (st.wet) { st.q.push(x, y, r, ang, round, flow, contact, cr, cg, cb, dir || 0); if (st.q.length >= 4400) this.flush(); }
    else {
      const d = st.data, o = st.n * 12, b = st.b;
      d[o] = x; d[o + 1] = y; d[o + 2] = r; d[o + 3] = ang; d[o + 4] = flow; d[o + 5] = b.tip; d[o + 6] = round; d[o + 7] = contact;
      d[o + 8] = cr; d[o + 9] = cg; d[o + 10] = cb; d[o + 11] = b.hard;
      if (++st.n >= this.G.DAB_CAP) this.flush();
    }
  }
  flush() {
    const st = this.st; if (!st) return;
    const G = this.G, gl = this.gl, b = st.b, P = this.paper;
    if (st.wet) this._flushWet();
    else if (st.n) {
      gl.bindBuffer(gl.ARRAY_BUFFER, G.dabBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, st.data, 0, st.n * 12);
      G.bind(this.stroke.fbo, this.w, this.h, null, b.blend === 'max' ? 'max' : 'over');
      G.P.dab.use().f2('uDoc', this.w, this.h).tex('uTips', 0, G.tips, gl.TEXTURE_2D_ARRAY).tex('uPaper', 1, P.tex)
        .f4('uGrain', b.grain, P.inv, b.gk || P.k, P.lod).f('uGinv', b.ginv);
      gl.bindVertexArray(G.dabVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, st.n); st.n = 0;
    }
    if (!rEmpty(st.fb)) {
      const r = rInt(st.fb, this.w, this.h, 1);
      if (!rEmpty(r)) { if (!st.wet) this._bake(r); rUnion(this.dirty, r); }
      st.fb = rNew();
    }
  }
  _bake(r) {
    const st = this.st, b = st.b, G = this.G, P = this.paper;
    G.bind(this.live.fbo, this.w, this.h, r, null);
    G.P.bake.use().tex('uLayer', 0, st.L.tex.t).tex('uStroke', 1, this.stroke.t).tex('uPaper', 2, P.tex).tex('uNoise', 3, G.noise).tex('mixbox_lut', 4, G.lut)
      .i('uMode', b.eng === 'erase' ? 1 : b.eng === 'wc' ? 2 : 0).i('uPig', b.pig ? 1 : 0).f('uOpacity', st.op)
      .f4('uWet', b.edge, b.gran, b.bloom, P.inv).f('uLod', P.lod);
    G.quad();
  }
  _flushWet() {
    const st = this.st, q = st.q; if (!q.length) return;
    const G = this.G, gl = this.gl, b = st.b, P = this.paper, L = st.L, w = this.w, h = this.h, PS = G.PICK;
    const load = b.dep ? b.load * Math.exp(-st.len / b.dep) : b.load;
    for (let i = 0; i < q.length; i += 11) {
      const x = q[i], y = q[i + 1], r = q[i + 2], ang = q[i + 3], round = q[i + 4];
      const c = Math.cos(ang), s = Math.sin(ang);
      const src = G.pick[st.pi], dst = G.pick[1 - st.pi];
      G.bind(dst.fbo, PS, PS, null, null);
      G.P.pick.use().tex('uLayer', 0, L.tex.t).tex('uPrev', 1, src.t).tex('mixbox_lut', 2, G.lut)
        .f2('uCenter', x, y).f2('uRot', c, s).f2('uDoc', w, h).f('uRadius', r).f('uRound', round).f('uRate', st.first ? 1 : b.pick);
      G.quad(); st.pi = 1 - st.pi; st.first = false;
      const R = r * 1.45 + 2, rc = rInt([x - R, y - R, x + R, y + R], w, h);
      if (rEmpty(rc)) continue;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.mrt); gl.viewport(0, 0, w, h);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(rc[0], rc[1], rc[2] - rc[0], rc[3] - rc[1]); gl.disable(gl.BLEND);
      G.P.dep.use().tex('uLayer', 0, L.tex.t).tex('uLayerH', 1, L.h.t).tex('uPick', 2, G.pick[st.pi].t).tex('uPaper', 3, P.tex)
        .tex('uTips', 4, G.tips, gl.TEXTURE_2D_ARRAY).tex('mixbox_lut', 5, G.lut)
        .f2('uCenter', x, y).f2('uRot', c, s).f2('uDoc', w, h).f('uRadius', r).f('uRound', round).f('uTip', b.tip)
        .f('uTipLod', Math.max(0, Math.log2(256 / (2 * r)))).f('uHard', b.hard).f('uFlow', q[i + 5]).f('uLoad', load).f('uLoadVar', b.loadVar)
        .f('uImp', b.imp).f('uThick', b.thick).f('uContact', q[i + 6]).f('uGinv', b.ginv)
        .f3('uColor', q[i + 7], q[i + 8], q[i + 9]).f4('uGrain', b.grain, P.inv, b.gk || P.k, P.lod)
        .tex('uNoise', 6, G.noise).f2('uDir', Math.cos(q[i + 10]), Math.sin(q[i + 10])).f2('uSeed', st.seed, st.seed * 0.371 + 0.2);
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
      st.L.dirty = true; this.st = null; this._changed();
    } else if (st.b.eng === 'wc' && st.b.diff > 0) {
      st.box = rInt(st.bbox, this.w, this.h, Math.ceil(Math.sqrt(st.b.diff) * this._diffR(st.b) * 2.5) + 4);
      this.settle = { left: Math.round(st.b.diff), seed: Math.random() * 7 };
    } else { st.box = box; this._commit(); }
  }
  settleStep(n) {
    const s = this.settle, st = this.st; if (!s || !st) { this.settle = null; return false; }
    const G = this.G, P = this.paper, rad = this._diffR(st.b);
    n = Math.min(n || 2, s.left);
    for (let k = 0; k < n; k++) {
      G.bind(this.scratch.fbo, this.w, this.h, st.box, null);
      G.P.diffuse.use().tex('uSrc', 0, this.stroke.t).tex('uPaper', 1, P.tex).tex('uNoise', 2, G.noise)
        .f2('uPx', 1 / this.w, 1 / this.h).f4('uP', rad, rad * 0.7, s.seed + (s.left - k) * 0.137, P.inv).f('uLod', P.lod);
      G.quad(); G.blit(this.scratch, this.stroke, st.box);
    }
    s.left -= n; this._bake(st.box); rUnion(this.dirty, st.box);
    if (s.left <= 0) { this.settle = null; this._commit(); }
    return true;
  }
  finishPending() { if (this.settle) this.settleStep(this.settle.left); }
  _commit() {
    const st = this.st, L = st.L, box = st.box, G = this.G;
    const e = { type: 'px', L, r: box, patch: this._patch(L.tex, box, G.COL), hpatch: null };
    G.blit(this.live, L.tex, box);
    if (st.b.eng === 'erase' && L.h) {
      G.bind(this.hs.fbo, this.w, this.h, box, null);
      G.P.herase.use().tex('uH', 0, L.h.t).tex('uStroke', 1, this.stroke.t).f('uOpacity', st.op); G.quad();
      e.hpatch = this._patch(L.h, box, G.HGT); G.blit(this.hs, L.h, box);
    }
    G.clear(this.stroke, box);
    this._push(e); L.dirty = true; this.st = null; rUnion(this.dirty, box); this._changed();
  }
  cancelStroke() {
    const st = this.st; if (!st) return;
    this.settle = null;
    const box = rInt(st.bbox, this.w, this.h, 48);
    if (!rEmpty(box)) {
      if (st.wet) { this.G.blit(this.live, st.L.tex, box); this.G.blit(this.hb, st.L.h, box); }
      else this.G.clear(this.stroke, box);
      rUnion(this.dirty, box);
    }
    this.st = null;
  }

  // ----- composición y vista -----
  composite() {
    if (rEmpty(this.dirty)) return false;
    const G = this.G, gl = this.gl, w = this.w, h = this.h, r = rInt(this.dirty, w, h);
    this.dirty = rNew(); if (rEmpty(r)) return false;
    const st = this.st, pc = this.paper.color;
    G.bind(this.comp.fbo, w, h, r, null);
    gl.clearColor(pc[0], pc[1], pc[2], 1); gl.clear(gl.COLOR_BUFFER_BIT);
    let anyH = false;
    for (const L of this.layers) {
      if (!L.visible || L.opacity <= 0) continue;
      const t = (st && !st.wet && st.L === L) ? this.live.t : L.tex.t;
      if (L.h) anyH = true;
      if (L.blend === 0) {
        G.bind(this.comp.fbo, w, h, r, 'over');
        G.P.util.use().tex('uTex', 0, t).i('uMode', 0).f('uOp', L.opacity); G.quad();
      } else {
        G.bind(this.scratch.fbo, w, h, r, null);
        G.P.blend.use().tex('uDst', 0, this.comp.t).tex('uTex', 1, t).f('uOp', L.opacity).i('uMode', L.blend); G.quad();
        G.blit(this.scratch, this.comp, r);
      }
    }
    if (this.hc) {
      G.clear(this.hc, r);
      if (anyH) for (const L of this.layers) {
        if (!L.visible || L.opacity <= 0 || !L.h) continue;
        G.bind(this.hc.fbo, w, h, r, 'add');
        G.P.util.use().tex('uTex', 0, L.h.t).i('uMode', 1).f('uOp', L.opacity); G.quad();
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
  _view(inv, vw, vh, flip, zoom, relief) {
    const G = this.G, P = this.paper, on = relief ? 1 : 0;
    G.P.view.use().tex('uComp', 0, this.comp.t).tex('uH', 1, this.hc ? this.hc.t : G.zero.t).tex('uPaper', 2, P.tex)
      .m3('uInv', inv).f2('uDoc', this.w, this.h).f2('uVp', vw, vh).f('uFlip', flip).f('uZoom', zoom).f('uHasH', this.hc && on ? 1 : 0)
      .f4('uPaperP', P.inv, P.rel * on, P.ao * on, 0).f3('uBg', this.bg[0], this.bg[1], this.bg[2]).f3('uRel', this.impGain, this.spec, 0);
    G.quad();
  }
  present(v) {
    this.composite();
    const G = this.G, cw = G.canvas.width, ch = G.canvas.height;
    this._compMips(v.s < 0.7);
    G.bind(null, cw, ch, null, null);
    const a = Math.cos(v.r) / v.s, b = Math.sin(v.r) / v.s;
    this._view([a, -b, 0, b, a, 0, -(a * v.tx + b * v.ty), (b * v.tx - a * v.ty), 1], cw, ch, 1, v.s, this.showRelief);
  }

  // ----- lecturas -----
  _tmp8(w, h) {
    if (!this.t8 || this.t8.w !== w || this.t8.h !== h) { freeTarget(this.gl, this.t8); this.t8 = mkTarget(this.gl, w, h, this.G.RGBA8, { nearest: true }); }
    return this.t8;
  }
  _read(w, h) { const px = new Uint8ClampedArray(w * h * 4); this.gl.readPixels(0, 0, w, h, this.gl.RGBA, this.gl.UNSIGNED_BYTE, px); return px; }
  exportPixels(scale, relief) {
    this.finishPending(); if (this.st) this.endStroke();
    this.composite();
    scale = scale || 1;
    const ow = Math.max(1, Math.round(this.w * scale)), oh = Math.max(1, Math.round(this.h * scale));
    const T = mkTarget(this.gl, ow, oh, this.G.RGBA8, { nearest: true });
    this._compMips(scale < 0.7);
    this.G.bind(T.fbo, ow, oh, null, null);
    this._view([1 / scale, 0, 0, 0, 1 / scale, 0, 0, 0, 1], ow, oh, 0, scale, relief !== false && this.showRelief);
    const px = this._read(ow, oh); freeTarget(this.gl, T);
    return { w: ow, h: oh, px };
  }
  pickColor(x, y) {
    this.composite();
    const G = this.G;
    G.bind(G.one8.fbo, 1, 1, null, null);
    G.P.util.use().tex('uTex', 0, this.comp.t).i('uMode', 5).f2('uPoint', clamp(x / this.w, 0, 1), clamp(y / this.h, 0, 1)).f('uOp', 1); G.quad();
    const px = this._read(1, 1); return [px[0] / 255, px[1] / 255, px[2] / 255];
  }
  layerThumb(L, tw, th) {
    const G = this.G, T = mkTarget(this.gl, tw, th, G.RGBA8, { nearest: true }), pc = this.paper.color;
    G.bind(T.fbo, tw, th, null, null);
    G.P.util.use().tex('uTex', 0, L.tex.t).i('uMode', 4).f3('uCol', pc[0], pc[1], pc[2]).f('uOp', 1); G.quad();
    const px = this._read(tw, th); freeTarget(this.gl, T);
    return new ImageData(px, tw, th);
  }
  readLayer(L, kind) {
    const G = this.G, T = this._tmp8(this.w, this.h);
    G.bind(T.fbo, this.w, this.h, null, null);
    G.P.util.use().tex('uTex', 0, kind === 'h' ? L.h.t : L.tex.t).i('uMode', kind === 'h' ? 6 : 2).f('uOp', 1); G.quad();
    return this._read(this.w, this.h);
  }
  freeTemp() { freeTarget(this.gl, this.t8); this.t8 = null; }
  writeLayer(L, src, kind) {
    const gl = this.gl, G = this.G;
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (src instanceof Uint8Array || src instanceof Uint8ClampedArray)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.w, this.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(src.buffer, src.byteOffset, src.length));
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (kind === 'h') this.ensureH(L);
    const dst = kind === 'h' ? L.h : L.tex;
    G.bind(dst.fbo, this.w, this.h, null, null);
    G.P.util.use().tex('uTex', 0, t).i('uMode', kind === 'h' ? 7 : 3).f('uOp', 1); G.quad();
    gl.deleteTexture(t); this.dirty = this.full();
  }
}
