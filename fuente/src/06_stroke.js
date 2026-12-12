// ---------- Stroke: convierte los puntos del lápiz en pinceladas ----------
class Stroke {
  constructor(painter, b, color, sim) {
    this.p = painter; this.b = b; this.color = color; this.size = b.size; this.sim = !!sim;
    this.rng = mulberry32((Math.random() * 1e9) | 0);
    this.pts = []; this.acc = 0; this.len = 0; this.dir = 0; this.count = 0; this.raw = null;
    this.hsv = rgb2hsv(color[0], color[1], color[2]);
    this.ok = painter.beginStroke(b, color, b.op);
  }
  static mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, p: (a.p + b.p) / 2, tilt: (a.tilt + b.tilt) / 2 }; }
  begin(pt) {
    if (!this.ok) return;
    this.sx = pt.x; this.sy = pt.y; this.sp = pt.p; this.raw = pt;
    this.pts.push({ x: pt.x, y: pt.y, p: pt.p, tilt: pt.tilt || 0 });
  }
  move(pt) {
    if (!this.ok) return;
    const k = 1 - this.b.smooth * 0.88;
    this.sx += (pt.x - this.sx) * k; this.sy += (pt.y - this.sy) * k; this.sp += (pt.p - this.sp) * 0.55; this.raw = pt;
    this._add(this.sx, this.sy, this.sp, pt.tilt || 0);
  }
  _add(x, y, p, tilt) {
    const last = this.pts[this.pts.length - 1];
    if (Math.hypot(x - last.x, y - last.y) < 0.2) { last.p = Math.max(last.p, p); return; }
    this.pts.push({ x, y, p, tilt });
    const n = this.pts.length, P = this.pts;
    if (n === 2) { const m = Stroke.mid(P[0], P[1]); this._curve(P[0], Stroke.mid(P[0], m), m); }
    else this._curve(Stroke.mid(P[n - 3], P[n - 2]), P[n - 2], Stroke.mid(P[n - 2], P[n - 1]));
  }
  _curve(a, c, e) {
    const L = (Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(e.x - c.x, e.y - c.y) + Math.hypot(e.x - a.x, e.y - a.y)) / 2;
    const N = clamp(Math.ceil(L / 0.75), 1, 6000);
    let px = a.x, py = a.y;
    for (let i = 1; i <= N; i++) {
      const t = i / N, u = 1 - t, w0 = u * u, w1 = 2 * u * t, w2 = t * t;
      const x = w0 * a.x + w1 * c.x + w2 * e.x, y = w0 * a.y + w1 * c.y + w2 * e.y;
      const ds = Math.hypot(x - px, y - py);
      if (ds > 1e-6) {
        this.dir = Math.atan2(y - py, x - px); this.len += ds; this.acc -= ds;
        if (this.acc <= 0) {
          const p = w0 * a.p + w1 * c.p + w2 * e.p, tilt = w0 * a.tilt + w1 * c.tilt + w2 * e.tilt;
          let guard = 0;
          while (this.acc <= 0 && guard++ < 8) this.acc += Math.max(0.35, this.b.sp * 2 * this._emit(x, y, p, tilt));
          if (this.acc <= 0) this.acc = 0.35;
        }
      }
      px = x; py = y;
    }
  }
  _emit(x, y, p, tilt) {
    const b = this.b, R = this.rng;
    if (this.sim && b.sizeP > 0.3) p *= Math.min(1, 0.3 + this.len / (this.size * 1.2 + 4));
    const pr = Math.pow(clamp(p, 0, 1), b.pg);
    let r0 = this.size * 0.5 * (1 - b.sizeP + b.sizeP * pr);
    if (b.tiltS) r0 *= 1 + b.tiltS * tilt;
    r0 = Math.max(r0, 0.2);
    let flow0 = b.flow * (1 - b.flowP + b.flowP * pr);
    if (b.tiltF) flow0 *= 1 - b.tiltF * tilt;
    const contact = 1 - b.grainP + b.grainP * pr;
    for (let k = 0; k < b.cnt; k++) {
      let r = r0, flow = flow0, px = x, py = y;
      if (b.sizeJ) r *= 1 + (R() - 0.5) * 1.8 * b.sizeJ;
      if (b.flowJ) flow *= 1 - R() * b.flowJ;
      let ang = b.ang * Math.PI / 180;
      if (b.follow) ang += this.dir + (TIP_PERP[b.tip] ? Math.PI / 2 : 0);
      if (b.angJ) ang += (R() - 0.5) * TAU * b.angJ;
      if (b.scat) { const a = R() * TAU, d = R() * b.scat * r0 * 2; px += Math.cos(a) * d; py += Math.sin(a) * d; }
      let c = this.color;
      if (b.hueJ || b.satJ || b.valJ) {
        const h = this.hsv;
        c = hsv2rgb(h[0] + (R() - 0.5) * 2 * b.hueJ, clamp(h[1] + (R() - 0.5) * 2 * b.satJ, 0, 1), clamp(h[2] + (R() - 0.5) * 2 * b.valJ, 0, 1));
      }
      if (r < 0.6) { flow *= (r / 0.6) * (r / 0.6); r = 0.6; }
      this.p.dab(px, py, r, ang, b.round, flow, contact, c[0], c[1], c[2], this.dir);
      this.count++;
    }
    if (this.p.st) this.p.st.len = this.len;
    return r0;
  }
  end() {
    if (!this.ok) return;
    const P = this.pts, raw = this.raw;
    if (raw && P.length > 1) {
      for (let i = 0; i < 3; i++) {
        this.sx += (raw.x - this.sx) * 0.6; this.sy += (raw.y - this.sy) * 0.6;
        this._add(this.sx, this.sy, this.sp, raw.tilt || 0);
      }
    }
    const n = P.length;
    if (n >= 2) {
      const a = Stroke.mid(P[n - 2], P[n - 1]), e = P[n - 1];
      this._curve(a, Stroke.mid(a, e), e);
      if (this.sim && this.b.sizeP > 0.3 && this.len > this.size * 0.8) {
        const d = clamp(this.size * 0.9, 3, 60), t = { x: e.x + Math.cos(this.dir) * d, y: e.y + Math.sin(this.dir) * d, p: 0.02, tilt: e.tilt };
        this._curve(e, Stroke.mid(e, t), t);
      }
    }
    if (this.count === 0) { const q = P[0]; this.len = this.size * 2; this._emit(q.x, q.y, Math.max(q.p, 0.5), q.tilt); }
    this.p.endStroke();
  }
}

// trazo de muestra para vistas previas y pruebas
function sampleStroke(painter, b, color, x0, y0, x1, y1, amp, n) {
  const s = new Stroke(painter, b, color, false);
  if (!s.ok) return;
  n = n || 44;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = lerp(x0, x1, t), y = lerp(y0, y1, t) + Math.sin(t * TAU) * amp;
    const pt = { x, y, p: 0.06 + 0.94 * Math.pow(Math.sin(Math.PI * t), 0.7), tilt: 0 };
    if (i === 0) s.begin(pt); else s.move(pt);
  }
  s.end();
  painter.finishPending();
}
