// ---------- Stroke: convierte los puntos del lápiz en pinceladas ----------
class Stroke {
  // opt: { scr: px de documento por px de pantalla, color2 }
  constructor(painter, b, color, sim, opt) {
    opt = opt || {};
    this.p = painter; this.b = b; this.color = color; this.color2 = opt.color2 || color; this.size = b.size; this.sim = !!sim;
    this.scr = opt.scr || 1;
    this.rng = mulberry32((Math.random() * 1e9) | 0);
    this.pts = []; this.acc = 0; this.len = 0; this.dir = 0; this.count = 0; this.raw = null; this.az = 0;
    this.maxP = 0; this.sumP = 0; this.nP = 0; this.rawPts = []; this.tipX = 0; this.tipY = 0; this.lastR = b.size / 2;
    this.hsv = rgb2hsv(color[0], color[1], color[2]);
    this.ok = painter.beginStroke(b, color, b.op, this.color2);
  }
  static mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, p: (a.p + b.p) / 2, tilt: (a.tilt + b.tilt) / 2 }; }
  begin(pt) {
    if (!this.ok) return;
    this.sx = this.rx = pt.x; this.sy = this.ry = pt.y; this.sp = pt.p; this.raw = pt; this.lt = pt.t || 0; this.az = pt.az || 0; this.tw = pt.tw;
    this.maxP = pt.p; this.sumP = pt.p; this.nP = 1;
    this.pts.push({ x: pt.x, y: pt.y, p: pt.p, tilt: pt.tilt || 0 });
    this.rawPts.push(pt.x, pt.y);
    this.tipX = pt.x; this.tipY = pt.y;
    // marca inmediata al tocar
    const r = this._emit(pt.x, pt.y, pt.p, pt.tilt || 0);
    this.acc = Math.max(0.3, this.b.sp * 2 * r);
  }
  move(pt) {
    if (!this.ok) return;
    const b = this.b;
    let tx = pt.x, ty = pt.y;
    this.raw = pt; this.az = pt.az || 0; this.tw = pt.tw;
    if (pt.p > this.maxP) this.maxP = pt.p;
    this.sumP += pt.p; this.nP++;
    const dt = pt.t != null ? clamp(pt.t - this.lt, 0.5, 60) : 4;
    this.lt = pt.t != null ? pt.t : this.lt + 4;
    this.sp += (pt.p - this.sp) * (1 - Math.exp(-dt / 9));
    if (b.rope > 0) {                       // estabilizador de cuerda: la punta va detrás del lápiz
      const L = b.rope * 70 * this.scr, dx = tx - this.rx, dy = ty - this.ry, d = Math.hypot(dx, dy);
      if (d <= L) return;
      this.rx += dx * (d - L) / d; this.ry += dy * (d - L) / d; tx = this.rx; ty = this.ry;
    }
    const tau = b.smooth * 42, k = tau < 0.5 ? 1 : 1 - Math.exp(-dt / tau);
    this.sx += (tx - this.sx) * k; this.sy += (ty - this.sy) * k;
    this._add(this.sx, this.sy, this.sp, pt.tilt || 0);
  }
  _add(x, y, p, tilt) {
    const last = this.pts[this.pts.length - 1];
    if (Math.hypot(x - last.x, y - last.y) < 0.12) { last.p = Math.max(last.p, p); return; }
    this.pts.push({ x, y, p, tilt }); this.rawPts.push(x, y);
    const n = this.pts.length, P = this.pts;
    if (n === 2) { const m = Stroke.mid(P[0], P[1]); this._curve(P[0], Stroke.mid(P[0], m), m); }
    else this._curve(Stroke.mid(P[n - 3], P[n - 2]), P[n - 2], Stroke.mid(P[n - 2], P[n - 1]));
  }
  _curve(a, c, e) {
    const L = (Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(e.x - c.x, e.y - c.y) + Math.hypot(e.x - a.x, e.y - a.y)) / 2;
    const step = clamp(this.b.sp * this.lastR, 0.25, 0.75);
    const N = clamp(Math.ceil(L / step), 1, 8000);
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
          while (this.acc <= 0 && guard++ < 8) this.acc += Math.max(0.3, this.b.sp * 2 * this._emit(x, y, p, tilt));
          if (this.acc <= 0) this.acc = 0.3;
        }
      }
      px = x; py = y;
    }
    this.tipX = e.x; this.tipY = e.y;
  }
  _emit(x, y, p, tilt) {
    const b = this.b, R = this.rng;
    if (this.sim && b.sizeP > 0.3) p *= Math.min(1, 0.3 + this.len / (this.size * 1.2 + 4));
    const pr = Math.pow(clamp(p, 0, 1), b.pg);
    let r0 = this.size * 0.5 * (1 - b.sizeP + b.sizeP * pr);
    if (b.tiltS) r0 *= 1 + b.tiltS * tilt;
    r0 = Math.max(r0, 0.45);            // el roce más leve deja al menos un hilo visible
    let flow0 = b.flow * (1 - b.flowP + b.flowP * pr);
    if (b.tiltF) flow0 *= 1 - b.tiltF * tilt;
    const contact = 1 - b.grainP + b.grainP * pr;
    const tilted = b.taz && tilt > 0.08, wet = this.p.st && this.p.st.wet;
    if (b.bris > 0) {                 // cerdas: cada pelo deja su propio hilo, se abre con la presión y se va quedando sin pintura
      if (!this.bo) { this.bo = []; this.bl = []; this.bn = []; for (let i = 0; i < b.bris; i++) { this.bo.push(((i + 0.5) / b.bris * 2 - 1) + (R() - 0.5) * 1.2 / b.bris); this.bl.push(0.75 + R() * 0.25); this.bn.push(R() * 100); } }
      const dir = this.dir || 0, nx = -Math.sin(dir), ny = Math.cos(dir), rb = Math.max(0.6, r0 * b.brisW / b.bris), spread = 0.55 + 0.45 * pr, c0 = this.color, step = Math.max(0.3, b.sp * 2 * r0);
      for (let i = 0; i < b.bris; i++) {
        const o = this.bo[i]; if (Math.abs(o) > 0.35 + 0.75 * pr) continue;
        const load = this.bl[i] = Math.max(0.04, this.bl[i] - b.brisDry * 0.0009 * step * (0.6 + R() * 0.8));
        if (R() < (1 - load) * 0.55) continue;
        const wob = Math.sin(this.len * 0.021 + this.bn[i]) * 0.06, f = flow0 * load * (0.72 + 0.28 * Math.sin(this.len * 0.05 + this.bn[i] * 3.1)), v = 0.9 + 0.2 * ((this.bn[i] * 7.3) % 1);
        this.p.dab(x + nx * (o + wob) * r0 * spread, y + ny * (o + wob) * r0 * spread, rb, 0, 1, f, contact, Math.min(1, c0[0] * v), Math.min(1, c0[1] * v), Math.min(1, c0[2] * v), dir);
        this.count++;
      }
      if (this.p.st) this.p.st.len = this.len;
      this.lastR = r0; return r0;
    }
    for (let k = 0; k < b.cnt; k++) {
      let r = r0, flow = flow0, px = x, py = y, round = b.round;
      if (b.sizeJ) r *= 1 + (R() - 0.5) * 1.8 * b.sizeJ;
      if (b.flowJ) flow *= 1 - R() * b.flowJ;
      let ang = b.ang * Math.PI / 180;
      if (tilted) { ang = this.az; round = b.round * lerp(1, 0.5, tilt); }   // lápiz tumbado: mancha alargada hacia donde apunta
      else {
        if (this.tw != null && (TIP_PERP[b.tip] || b.round < 0.8)) ang += this.tw + (TIP_PERP[b.tip] ? Math.PI / 2 : 0);   // punta plana orientada por el giro del lápiz
        else if (b.follow) ang += this.dir + (TIP_PERP[b.tip] ? Math.PI / 2 : 0);
        if (b.angJ) ang += (R() - 0.5) * TAU * b.angJ;
      }
      if (b.scat) { const a = R() * TAU, d = R() * b.scat * r0 * 2; px += Math.cos(a) * d; py += Math.sin(a) * d; }
      let c = this.color;
      if (b.duo && !wet) { const t = R() * b.duo, c2 = this.color2; c = [lerp(c[0], c2[0], t), lerp(c[1], c2[1], t), lerp(c[2], c2[2], t)]; }
      if (b.hueJ || b.satJ || b.valJ) {
        const h = (b.duo && !wet) ? rgb2hsv(c[0], c[1], c[2]) : this.hsv;
        c = hsv2rgb(h[0] + (R() - 0.5) * 2 * b.hueJ, clamp(h[1] + (R() - 0.5) * 2 * b.satJ, 0, 1), clamp(h[2] + (R() - 0.5) * 2 * b.valJ, 0, 1));
      }
      if (r < 0.6) { flow *= (r / 0.6) * (r / 0.6); r = 0.6; }
      this.p.dab(px, py, r, ang, round, flow, contact, c[0], c[1], c[2], this.dir);
      this.count++;
      // goteo proporcional a lo recorrido: con el goteo al máximo cae una gota cada tamaño y medio de pincel
      if (b.drip && R() < b.drip * Math.min(1, flow0 * 1.6) * Math.min(0.5, Math.max(0.3, b.sp * 2 * r0) / (this.size * 1.5))) this._drip(px, py, r0, flow0, c);
    }
    if (this.p.st) this.p.st.len = this.len;
    this.lastR = r0;
    return r0;
  }
  _drip(x, y, r0, flow, c) {              // la pintura cargada escurre hacia abajo
    const R = this.rng, len = r0 * (2 + R() * 9), rr0 = Math.max(0.8, r0 * (0.2 + R() * 0.2)), n = Math.ceil(len / Math.max(0.5, rr0 * 0.4));
    let dx = x + (R() - 0.5) * r0; const y0 = y + r0 * 0.3, f = Math.min(1, flow * 1.6);
    for (let i = 0; i <= n; i++) {
      const t = i / n, rr = rr0 * (1 - 0.5 * t) * (i === n ? 1.45 : 1);
      dx += (R() - 0.5) * 0.3;
      this.p.dab(dx, y0 + len * t, Math.max(rr, 0.6), 0, 1, f, 1, c[0], c[1], c[2], Math.PI / 2);
    }
  }
  end() {
    if (!this.ok) return;
    const P = this.pts, raw = this.raw, b = this.b;
    if (raw && P.length > 1 && !(b.rope > 0)) {         // alcanza la posición real del lápiz
      for (let i = 0; i < 2; i++) {
        this.sx += (raw.x - this.sx) * 0.6; this.sy += (raw.y - this.sy) * 0.6;
        this._add(this.sx, this.sy, this.sp, raw.tilt || 0);
      }
      this.sx = raw.x; this.sy = raw.y; this._add(raw.x, raw.y, this.sp, raw.tilt || 0);   // termina justo donde se levantó
    }
    const n = P.length;
    if (n >= 2) {
      const a = Stroke.mid(P[n - 2], P[n - 1]), e = P[n - 1];
      this._curve(a, Stroke.mid(a, e), e);
      if (this.sim && b.sizeP > 0.3 && this.len > this.size * 0.8) {
        const d = clamp(this.size * 0.9, 3, 60), t = { x: e.x + Math.cos(this.dir) * d, y: e.y + Math.sin(this.dir) * d, p: 0.02, tilt: e.tilt };
        this._curve(e, Stroke.mid(e, t), t);
      }
    }
    // un toque breve deja un punto con la presión máxima que tuvo
    if (this.len < Math.max(1.5, this.size * 0.35)) { const q = P[0]; this.len = this.size * 2; this._emit(q.x, q.y, Math.max(this.maxP, this.sim ? 0.5 : 0.12), q.tilt); }
    this.p.endStroke();
  }
  avgP() { return this.nP ? this.sumP / this.nP : 0.5; }
}

// reconoce recta, círculo o elipse a partir del trazo a mano
function quickShape(raw) {
  const n = raw.length / 2; if (n < 6) return null;
  let per = 0;
  for (let i = 1; i < n; i++) per += Math.hypot(raw[i * 2] - raw[i * 2 - 2], raw[i * 2 + 1] - raw[i * 2 - 1]);
  if (per < 24) return null;
  const x0 = raw[0], y0 = raw[1], x1 = raw[n * 2 - 2], y1 = raw[n * 2 - 1], chord = Math.hypot(x1 - x0, y1 - y0);
  const out = [];
  if (chord < per * 0.2) {
    let cx = 0, cy = 0; for (let i = 0; i < n; i++) { cx += raw[i * 2]; cy += raw[i * 2 + 1]; } cx /= n; cy /= n;
    let sxx = 0, syy = 0, sxy = 0;
    for (let i = 0; i < n; i++) { const dx = raw[i * 2] - cx, dy = raw[i * 2 + 1] - cy; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    sxx /= n; syy /= n; sxy /= n;
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), tr = sxx + syy, df = Math.sqrt(Math.max(0, (sxx - syy) * (sxx - syy) / 4 + sxy * sxy));
    let a = Math.sqrt(2 * (tr / 2 + df)), b = Math.sqrt(2 * Math.max(1e-6, tr / 2 - df));
    let name = 'Elipse';
    if (b / a > 0.86) { a = b = (a + b) / 2; name = 'Círculo'; }
    const c = Math.cos(th), s = Math.sin(th), t0 = Math.atan2((-(x0 - cx) * s + (y0 - cy) * c) / b, ((x0 - cx) * c + (y0 - cy) * s) / a);
    const N = clamp(Math.ceil((a + b) * Math.PI / 3), 48, 720);
    for (let i = 0; i <= N; i++) { const t = t0 + i / N * TAU, ex = a * Math.cos(t), ey = b * Math.sin(t); out.push(cx + ex * c - ey * s, cy + ex * s + ey * c); }
    return { name, pts: out };
  }
  let dev = 0;
  for (let i = 0; i < n; i++) dev = Math.max(dev, Math.abs((raw[i * 2] - x0) * (y1 - y0) - (raw[i * 2 + 1] - y0) * (x1 - x0)) / (chord || 1));
  if (dev > chord * 0.14) return null;
  const N = Math.max(2, Math.ceil(chord / 3));
  for (let i = 0; i <= N; i++) out.push(lerp(x0, x1, i / N), lerp(y0, y1, i / N));
  return { name: 'Recta', pts: out };
}

// dibuja una lista de puntos [x0,y0,...] con presión constante
function strokePath(painter, b, color, pts, p, opt) {
  const s = new Stroke(painter, Object.assign({}, b, { smooth: 0, rope: 0 }), color, false, opt);
  if (!s.ok) return false;
  for (let i = 0; i < pts.length; i += 2) { const pt = { x: pts[i], y: pts[i + 1], p, tilt: 0, t: i * 2 }; if (i === 0) s.begin(pt); else s.move(pt); }
  s.end();
  return true;
}

// trazo de muestra para vistas previas y pruebas
function sampleStroke(painter, b, color, x0, y0, x1, y1, amp, n) {
  const s = new Stroke(painter, b, color, false);
  if (!s.ok) return;
  n = n || 44;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = lerp(x0, x1, t), y = lerp(y0, y1, t) + Math.sin(t * TAU) * amp;
    const pt = { x, y, p: 0.06 + 0.94 * Math.pow(Math.sin(Math.PI * t), 0.7), tilt: 0, t: i * 8 };
    if (i === 0) s.begin(pt); else s.move(pt);
  }
  s.end();
  painter.finishPending();
}
