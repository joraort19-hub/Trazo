// ---------- texturas procedurales: ruido, puntas de pincel y superficies ----------
function vnoise(seed, PX, PY) {
  const r = mulberry32(seed), g = new Float32Array(PX * PY);
  for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => {
    let xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    xi = ((xi % PX) + PX) % PX; yi = ((yi % PY) + PY) % PY;
    const x1 = (xi + 1) % PX, y1 = (yi + 1) % PY;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = g[yi * PX + xi], b = g[yi * PX + x1], c = g[y1 * PX + xi], d = g[y1 * PX + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
// campo fractal en mosaico, normalizado 0..1
function fbmField(S, seed, PX, PY, oct, gain) {
  const out = new Float32Array(S * S);
  let amp = 1;
  for (let o = 0; o < oct; o++) {
    const px = PX << o, py = PY << o, n = vnoise(seed + o * 131, px, py);
    const kx = px / S, ky = py / S;
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) out[i] += amp * n(x * kx, y * ky);
    amp *= gain;
  }
  return normField(out);
}
function normField(f) {
  let mn = Infinity, mx = -Infinity;
  for (let i = 0; i < f.length; i++) { if (f[i] < mn) mn = f[i]; if (f[i] > mx) mx = f[i]; }
  const k = mx > mn ? 1 / (mx - mn) : 1;
  for (let i = 0; i < f.length; i++) f[i] = (f[i] - mn) * k;
  return f;
}
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Voronoi en mosaico (rejilla con puntos desplazados): devuelve F1 y F2 en unidades de celda
function voronoiField(S, seed, N, jit) {
  const r = mulberry32(seed), px = new Float32Array(N * N), py = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { px[i] = 0.5 + (r() - 0.5) * jit; py[i] = 0.5 + (r() - 0.5) * jit; }
  const f1 = new Float32Array(S * S), f2 = new Float32Array(S * S), id = new Float32Array(S * S);
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
    const u = x / S * N, v = y / S * N, cu = Math.floor(u), cv = Math.floor(v);
    let d1 = 9, d2 = 9, best = 0;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const gx = cu + ox, gy = cv + oy, c = (((gy % N) + N) % N) * N + (((gx % N) + N) % N);
      const dx = gx + px[c] - u, dy = gy + py[c] - v, d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) { d2 = d1; d1 = d; best = c; } else if (d < d2) d2 = d;
    }
    f1[i] = d1; f2[i] = d2; id[i] = (best * 0.6180339) % 1;
  }
  return { f1, f2, id };
}

// ---------- puntas de pincel (256², canal R = forma, G = variación por cerda) ----------
const TIP_NAMES = ['redonda', 'cerdas redondas', 'cerdas planas', 'abanico', 'cerdas ralas', 'carbón', 'tiza', 'esponja',
  'salpicado', 'rocío', 'mancha de agua', 'espátula', 'hoja', 'hierba', 'polvo de estrellas', 'trama', 'punteado', 'nube',
  'cuadrada', 'rastrillo', 'grafito'];
function genTips() {
  const S = 256, list = [];
  const mk = () => ({ a: new Float32Array(S * S), v: new Float32Array(S * S) });
  const dot = (T, cx, cy, r, al, va, hard) => {
    const x0 = Math.max(0, Math.floor(cx - r - 1)), x1 = Math.min(S - 1, Math.ceil(cx + r + 1));
    const y0 = Math.max(0, Math.floor(cy - r - 1)), y1 = Math.min(S - 1, Math.ceil(cy + r + 1));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.sqrt(dx * dx + dy * dy) / r;
      if (d >= 1) continue;
      const f = hard ? sstep(1, hard, d) : (1 - d * d) * (1 - d * d);
      const val = al * f, i = y * S + x;
      if (val > T.a[i]) { T.a[i] = val; T.v[i] = va; }
    }
  };
  const pack = T => {
    const o = new Uint8Array(S * S * 2);
    for (let i = 0; i < S * S; i++) { o[i * 2] = Math.round(clamp(T.a[i], 0, 1) * 255); o[i * 2 + 1] = Math.round(clamp(T.v[i], 0, 1) * 255); }
    list.push(o);
  };
  const C = S / 2;
  const radial = (x, y) => Math.hypot(x + 0.5 - C, y + 0.5 - C) / C;
  let R, T;

  // 1 cerdas redondas
  T = mk(); R = mulberry32(11);
  for (let k = 0; k < 190; k++) { const a = R() * TAU, d = Math.sqrt(R()) * 0.86; dot(T, C + Math.cos(a) * d * C, C + Math.sin(a) * d * C, 7 + R() * 9, 0.45 + R() * 0.55, R()); }
  pack(T);
  // 2 cerdas planas
  T = mk(); R = mulberry32(12);
  for (let k = 0; k < 150; k++) { const x = (R() * 2 - 1) * 0.86, y = (R() * 2 - 1) * 0.36; dot(T, C + x * C, C + y * C, 6 + R() * 8, 0.45 + R() * 0.55, R()); }
  pack(T);
  // 3 abanico
  T = mk(); R = mulberry32(13);
  for (let k = 0; k < 110; k++) { const a = (R() * 2 - 1) * 1.15, d = 0.7 + (R() - 0.5) * 0.3; dot(T, C + Math.sin(a) * d * C * 0.95, C + 0.5 * C - Math.cos(a) * d * C * 0.95, 4 + R() * 6, 0.4 + R() * 0.6, R()); }
  pack(T);
  // 4 cerdas ralas
  T = mk(); R = mulberry32(14);
  for (let k = 0; k < 60; k++) { const a = R() * TAU, d = Math.sqrt(R()) * 0.86; dot(T, C + Math.cos(a) * d * C, C + Math.sin(a) * d * C, 8 + R() * 10, 0.5 + R() * 0.5, R()); }
  pack(T);
  // 5 carbón
  T = mk();
  { const f = fbmField(S, 15, 5, 5, 5, 0.6), e = fbmField(S, 16, 3, 3, 3, 0.5);
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const d = radial(x, y), edge = 0.78 + (e[i] - 0.5) * 0.4;
      T.a[i] = sstep(edge, edge - 0.18, d) * sstep(0.28, 0.62, f[i] + 0.25); T.v[i] = f[i];
    } }
  pack(T);
  // 6 tiza
  T = mk();
  { const f = fbmField(S, 17, 24, 24, 3, 0.6);
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const d = radial(x, y); T.a[i] = sstep(0.95, 0.72, d) * (0.35 + 0.65 * sstep(0.3, 0.7, f[i])); T.v[i] = f[i];
    } }
  pack(T);
  // 7 esponja
  T = mk();
  { const vo = voronoiField(S, 18, 9, 1), f = fbmField(S, 19, 8, 8, 3, 0.5);
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const d = radial(x, y); T.a[i] = sstep(0.95, 0.7, d + (f[i] - 0.5) * 0.3) * sstep(0.04, 0.2, vo.f2[i] - vo.f1[i]) * (0.6 + 0.4 * f[i]); T.v[i] = vo.id[i];
    } }
  pack(T);
  // 8 salpicado
  T = mk(); R = mulberry32(20);
  for (let k = 0; k < 26; k++) { const a = R() * TAU, d = Math.pow(R(), 0.7) * 0.85; dot(T, C + Math.cos(a) * d * C, C + Math.sin(a) * d * C, 3 + Math.pow(R(), 3) * 22, 0.7 + R() * 0.3, R(), 0.7); }
  pack(T);
  // 9 rocío
  T = mk(); R = mulberry32(21);
  for (let k = 0; k < 330; k++) { const a = R() * TAU, d = Math.pow(R(), 0.6) * 0.92; dot(T, C + Math.cos(a) * d * C, C + Math.sin(a) * d * C, 1.4 + R() * 2.6, 0.5 + R() * 0.5, R(), 0.5); }
  pack(T);
  // 10 mancha de agua
  T = mk();
  { const e = fbmField(S, 22, 4, 4, 4, 0.55), f = fbmField(S, 23, 6, 6, 3, 0.5);
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const d = radial(x, y), edge = 0.74 + (e[i] - 0.5) * 0.36;
      T.a[i] = sstep(edge + 0.1, edge - 0.22, d) * (0.85 + 0.15 * f[i]); T.v[i] = f[i];
    } }
  pack(T);
  // 11 espátula
  T = mk();
  { const f = fbmField(S, 24, 2, 48, 3, 0.6), e = fbmField(S, 25, 8, 2, 2, 0.5);
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const u = Math.abs(x + 0.5 - C) / C, v = Math.abs(y + 0.5 - C) / C;
      T.a[i] = sstep(0.96, 0.88, u) * sstep(0.4 + (e[i] - 0.5) * 0.12, 0.3, v) * (0.8 + 0.2 * f[i]); T.v[i] = f[i];
    } }
  pack(T);
  // 12 hoja
  T = mk();
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
    const u = (x + 0.5 - C) / C, v = (y + 0.5 - C) / C, w = 0.42 * (1 - u * u) * (1 - 0.35 * u);
    T.a[i] = Math.abs(u) < 0.94 ? sstep(w, w - 0.07, Math.abs(v)) * (0.8 + 0.2 * sstep(0, 0.05, Math.abs(v))) : 0; T.v[i] = 0.5 + u * 0.5;
  }
  pack(T);
  // 13 hierba
  T = mk(); R = mulberry32(26);
  for (let k = 0; k < 7; k++) {
    const bx = C + (R() - 0.5) * C * 0.9, lean = (R() - 0.5) * 1.1, hgt = 0.9 + R() * 0.75, va = R();
    for (let s = 0; s <= 60; s++) { const t = s / 60; dot(T, bx + lean * t * t * C * 0.8, S * 0.95 - t * hgt * C, 5.5 * (1 - t) + 0.9, 1, va, 0.55); }
  }
  pack(T);
  // 14 polvo de estrellas
  T = mk(); R = mulberry32(27);
  for (let k = 0; k < 34; k++) { const a = R() * TAU, d = Math.sqrt(R()) * 0.88; dot(T, C + Math.cos(a) * d * C, C + Math.sin(a) * d * C, 1.5 + Math.pow(R(), 4) * 11, 0.6 + R() * 0.4, R()); }
  pack(T);
  // 15 trama
  T = mk(); R = mulberry32(28);
  for (let k = -6; k <= 6; k++) { const va = R(), wob = (R() - 0.5) * 6;
    for (let s = 0; s <= 90; s++) { const t = s / 90 * 2 - 1; if (Math.hypot(t, k / 7) > 0.92) continue; dot(T, C + t * C, C + k * (C / 7) + wob * t, 2.6, 0.75 + R() * 0.25, va, 0.4); } }
  pack(T);
  // 16 punteado
  T = mk(); R = mulberry32(29);
  for (let gy = -5; gy <= 5; gy++) for (let gx = -5; gx <= 5; gx++) {
    const x = (gx + (gy & 1) * 0.5) / 5.6, y = gy / 5.6 * 0.9; if (Math.hypot(x, y) > 0.9) continue;
    dot(T, C + (x + (R() - 0.5) * 0.05) * C, C + (y + (R() - 0.5) * 0.05) * C, 5 + R() * 3.5, 0.75 + R() * 0.25, R(), 0.6);
  }
  pack(T);
  // 17 nube
  T = mk();
  { const f = fbmField(S, 30, 4, 4, 5, 0.55);
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const d = radial(x, y); T.a[i] = sstep(0.98, 0.2, d) * sstep(0.25, 0.75, f[i] + 0.35 * (1 - d)); T.v[i] = f[i];
    } }
  pack(T);
  // 18 cuadrada
  T = mk();
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
    const u = Math.abs(x + 0.5 - C) / C, v = Math.abs(y + 0.5 - C) / C; T.a[i] = sstep(0.94, 0.9, Math.max(u, v)); T.v[i] = 0.5;
  }
  pack(T);
  // 19 rastrillo
  T = mk(); R = mulberry32(31);
  for (let k = -4; k <= 4; k++) dot(T, C + k * (C / 4.7), C + (R() - 0.5) * 6, 8 + R() * 4, 0.7 + R() * 0.3, R(), 0.45);
  pack(T);
  // 20 grafito
  T = mk();
  { const f = fbmField(S, 32, 40, 40, 2, 0.6);
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const d = radial(x, y); T.a[i] = sstep(0.97, 0.55, d) * (0.62 + 0.38 * f[i]); T.v[i] = f[i];
    } }
  pack(T);
  return { size: S, list };
}

// ---------- superficies (lienzos y papeles) ----------
function genSurface(p, S) {
  const seed = p.seed || 1, g = p.gen;
  let h;
  const fine = (amt, per) => { const f = fbmField(S, seed + 77, per || 64, per || 64, 2, 0.6); for (let i = 0; i < S * S; i++) h[i] += (f[i] - 0.5) * amt; };
  if (g === 'fbm') {
    h = fbmField(S, seed, p.per, p.per, p.oct || 4, p.gain || 0.5);
    if (p.con) for (let i = 0; i < S * S; i++) h[i] = sstep(0.5 - 0.5 / p.con, 0.5 + 0.5 / p.con, h[i]);
    if (p.fine) fine(p.fine, p.fper);
  } else if (g === 'ridge') {
    h = fbmField(S, seed, p.per, p.per, p.oct || 4, 0.55);
    for (let i = 0; i < S * S; i++) h[i] = 1 - Math.abs(2 * h[i] - 1);
    if (p.pow) for (let i = 0; i < S * S; i++) h[i] = Math.pow(h[i], p.pow);
    if (p.fine) fine(p.fine, p.fper);
  } else if (g === 'weave') {
    const T = p.t, irr = p.irr || 0, R = mulberry32(seed);
    const wx = fbmField(S, seed + 3, 5, 5, 3, 0.5), wy = fbmField(S, seed + 4, 5, 5, 3, 0.5);
    const tw = new Float32Array(T), th = new Float32Array(T);
    for (let i = 0; i < T; i++) { tw[i] = 1 - R() * (p.slub || 0.15); th[i] = 1 - R() * (p.slub || 0.15); }
    h = new Float32Array(S * S);
    const kind = p.kind || 0;
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const u = x / S * T + (wy[i] - 0.5) * irr * 1.6, v = y / S * T + (wx[i] - 0.5) * irr * 1.6;
      const iu0 = Math.floor(u), iv0 = Math.floor(v), fu = u - iu0, fv = v - iv0;
      const iu = ((iu0 % T) + T) % T, iv = ((iv0 % T) + T) % T;
      let over;
      if (kind === 1) over = (((iu - iv) % 4) + 4) % 4 < 2;
      else if (kind === 2) { const z = (iv >> 3) & 1 ? iu + iv : iu - iv; over = ((z % 4) + 4) % 4 < 2; }
      else if (kind === 3) over = (((iu >> 1) + (iv >> 1)) & 1) === 0;
      else over = ((iu + iv) & 1) === 0;
      const su = Math.sin(Math.PI * fu), sv = Math.sin(Math.PI * fv), pw = Math.sqrt(su), ph = Math.sqrt(sv);
      const hw = pw * (over ? 0.6 + 0.4 * sv : 0.42 - 0.12 * sv) * tw[iu];
      const hh = ph * (over ? 0.42 - 0.12 * su : 0.6 + 0.4 * su) * th[iv];
      h[i] = 0.2 + 0.8 * Math.max(hw, hh);
    }
    fine(p.fine == null ? 0.14 : p.fine, 96);
    if (p.fill) { const f = fbmField(S, seed + 9, 20, 20, 3, 0.5); for (let i = 0; i < S * S; i++) h[i] = lerp(h[i], 0.55 + (f[i] - 0.5) * 0.5, p.fill); }
    if (p.crack) { const vo = voronoiField(S, seed + 5, p.crackN || 7, 0.95); for (let i = 0; i < S * S; i++) h[i] -= sstep(0.06, 0, vo.f2[i] - vo.f1[i]) * p.crack; }
  } else if (g === 'laid') {
    h = fbmField(S, seed, 40, 40, 3, 0.55);
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const l = 0.5 + 0.5 * Math.sin(TAU * y * p.lines / S), c = Math.pow(0.5 + 0.5 * Math.cos(TAU * x * (p.chain || 4) / S), 14);
      h[i] = h[i] * (p.tooth || 0.4) + l * (p.str || 0.5) + c * 0.25;
    }
  } else if (g === 'fiber') {
    h = fbmField(S, seed, p.per || 30, p.per || 30, 3, 0.55);
    for (let i = 0; i < S * S; i++) h[i] = 0.18 + h[i] * 0.6;
    const famp = 0.3 * (1.2 - (p.base == null ? 0.5 : p.base));
    const R = mulberry32(seed + 1), n = p.n || 600;
    for (let k = 0; k < n; k++) {
      let x = R() * S, y = R() * S, a = p.dir != null ? p.dir + (R() - 0.5) * (p.spread || 1) : R() * TAU;
      const len = (p.len || 60) * (0.4 + R() * 1.2), amp = (p.amp || 0.5) * (0.5 + R() * 0.5), cur = (R() - 0.5) * (p.curl || 0.04);
      for (let s = 0; s < len; s++) {
        x += Math.cos(a); y += Math.sin(a); a += cur;
        const xi = ((Math.floor(x) % S) + S) % S, yi = ((Math.floor(y) % S) + S) % S, e = Math.sin(Math.PI * s / len);
        h[yi * S + xi] += amp * e * famp; h[yi * S + (xi + 1) % S] += amp * e * famp * 0.5; h[((yi + 1) % S) * S + xi] += amp * e * famp * 0.5;
      }
    }
    for (let i = 0; i < S * S; i++) h[i] = Math.min(h[i], 1.05);
    if (p.fine) fine(p.fine, 80);
  } else if (g === 'cells') {
    const T = p.t; h = new Float32Array(S * S);
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const v = y / S * T, row = Math.floor(v), u = x / S * T + (row & 1) * 0.5;
      const fu = u - Math.floor(u) - 0.5, fv = v - row - 0.5;
      h[i] = sstep(0.5, 0.18, Math.sqrt(fu * fu + fv * fv));
    }
    if (p.invert) for (let i = 0; i < S * S; i++) h[i] = 1 - h[i];
    fine(p.fine || 0.2, 72);
  } else if (g === 'wood') {
    const w = fbmField(S, seed, 2, 5, 3, 0.5), f = fbmField(S, seed + 2, 3, 80, 3, 0.6);
    h = new Float32Array(S * S);
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const ring = 0.5 + 0.5 * Math.sin(TAU * (y / S * p.rings + w[i] * (p.warp || 1.5)));
      h[i] = Math.pow(ring, 0.7) * 0.6 + f[i] * 0.4;
    }
  } else if (g === 'streak') {
    const a = p.vert ? fbmField(S, seed, 64, 3, 4, 0.55) : fbmField(S, seed, 3, 64, 4, 0.55);
    const b = fbmField(S, seed + 6, 10, 10, 3, 0.5);
    h = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) h[i] = a[i] * 0.75 + b[i] * 0.25;
    if (p.fine) fine(p.fine, 80);
  } else if (g === 'voro') {
    const vo = voronoiField(S, seed, p.n, p.jit == null ? 1 : p.jit), f = fbmField(S, seed + 8, 24, 24, 3, 0.55);
    h = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) {
      const e = vo.f2[i] - vo.f1[i];
      if (p.mode === 'crack') h[i] = 0.7 + (f[i] - 0.5) * 0.4 - sstep(p.w || 0.07, 0, e) * 0.7;
      else if (p.mode === 'pits') h[i] = 0.6 + (f[i] - 0.5) * 0.5 - sstep(p.w || 0.25, 0, vo.f1[i]) * (vo.id[i] > (p.dens || 0.5) ? 0.6 : 0);
      else h[i] = sstep(0, p.w || 0.35, e) * (0.75 + 0.25 * vo.id[i]) + (f[i] - 0.5) * (p.fine || 0.2);
    }
  } else if (g === 'rib') {
    h = new Float32Array(S * S);
    const f = fbmField(S, seed, 30, 30, 3, 0.5);
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++)
      h[i] = Math.pow(0.5 + 0.5 * Math.sin(TAU * y * p.lines / S), p.pow || 1) * 0.8 + f[i] * 0.2;
  } else {
    h = fbmField(S, seed, 32, 32, 4, 0.5);
  }
  normField(h);
  const d = p.depth == null ? 1 : p.depth;
  if (d !== 1) for (let i = 0; i < S * S; i++) h[i] = 0.5 + (h[i] - 0.5) * d;
  return h;
}

// 40 superficies. rel = relieve visible, k = contraste del grano al pintar
const SURFACE_GROUPS = [['lienzo', 'Lienzos'], ['acuarela', 'Papeles de acuarela'], ['dibujo', 'Papeles de dibujo'], ['tabla', 'Tablas y muros']];
const SURFACES = [
  ['lino-fino', 'Lino fino', 'lienzo', '#efe6d2', { gen: 'weave', t: 128, irr: .3, seed: 3 }, 1.5, 5],
  ['lino-medio', 'Lino medio', 'lienzo', '#e9dfc8', { gen: 'weave', t: 96, irr: .4, seed: 4 }, 1.8, 5],
  ['lino-grueso', 'Lino grueso', 'lienzo', '#e3d7bb', { gen: 'weave', t: 64, irr: .55, slub: .35, seed: 5 }, 2.2, 5],
  ['algodon-fino', 'Algodón fino', 'lienzo', '#f4efe4', { gen: 'weave', t: 140, irr: .1, seed: 6, fine: .08 }, 1.3, 5],
  ['algodon-medio', 'Algodón medio', 'lienzo', '#f2ede1', { gen: 'weave', t: 104, irr: .14, seed: 7, fine: .08 }, 1.6, 5],
  ['algodon-grueso', 'Algodón grueso', 'lienzo', '#efe9da', { gen: 'weave', t: 72, irr: .18, seed: 8, fine: .1 }, 2.0, 5],
  ['arpillera', 'Arpillera de yute', 'lienzo', '#c8ad7f', { gen: 'weave', t: 40, irr: .8, slub: .5, seed: 9, fine: .25 }, 2.6, 4],
  ['sarga', 'Sarga diagonal', 'lienzo', '#ece6d8', { gen: 'weave', t: 112, kind: 1, irr: .12, seed: 10 }, 1.7, 5],
  ['espiga', 'Espiga', 'lienzo', '#e8e2d2', { gen: 'weave', t: 112, kind: 2, irr: .12, seed: 11 }, 1.7, 5],
  ['panama', 'Panamá', 'lienzo', '#eee8d8', { gen: 'weave', t: 80, kind: 3, irr: .18, seed: 12 }, 1.9, 5],
  ['imprimado', 'Lienzo imprimado', 'lienzo', '#f6f3ea', { gen: 'weave', t: 96, irr: .25, seed: 13, fill: .55 }, 1.2, 4],
  ['antiguo', 'Lienzo antiguo craquelado', 'lienzo', '#d9c9a3', { gen: 'weave', t: 88, irr: .4, seed: 14, fill: .3, crack: .8, crackN: 9 }, 1.8, 4],
  ['acu-satinado', 'Acuarela satinado', 'acuarela', '#f7f3e8', { gen: 'fbm', per: 48, oct: 3, depth: .5, fine: .2, seed: 15 }, 0.7, 3],
  ['acu-fino', 'Acuarela grano fino', 'acuarela', '#f5f1e6', { gen: 'fbm', per: 44, oct: 3, con: 1.6, fine: .15, seed: 16 }, 1.6, 4],
  ['acu-grueso', 'Acuarela grano grueso', 'acuarela', '#f3eee0', { gen: 'fbm', per: 26, oct: 4, con: 2.2, fine: .15, seed: 17 }, 2.4, 5],
  ['acu-torchon', 'Acuarela torchón', 'acuarela', '#f2ecdd', { gen: 'voro', n: 46, jit: 1, w: .5, fine: .45, seed: 18 }, 1.5, 4],
  ['acu-algodon', 'Acuarela 100 % algodón', 'acuarela', '#f8f4ea', { gen: 'fiber', per: 36, n: 500, len: 34, amp: .35, base: .7, fine: .15, seed: 19 }, 1.8, 4],
  ['arroz', 'Papel de arroz', 'acuarela', '#f4efe2', { gen: 'fiber', per: 60, n: 260, len: 120, amp: .55, base: .35, curl: .03, seed: 20 }, 1.1, 3],
  ['bristol', 'Bristol liso', 'dibujo', '#f8f6ef', { gen: 'fbm', per: 80, oct: 2, depth: .35, seed: 21 }, 0.35, 3],
  ['boceto', 'Papel de boceto', 'dibujo', '#f3efe3', { gen: 'fbm', per: 56, oct: 3, con: 1.3, fine: .2, seed: 22 }, 1.0, 5],
  ['ingres', 'Ingres verjurado', 'dibujo', '#efe8d6', { gen: 'laid', lines: 64, chain: 5, str: .5, tooth: .5, seed: 23 }, 1.4, 5],
  ['miteintes', 'Panal para pastel', 'dibujo', '#d8cfc0', { gen: 'cells', t: 46, invert: 1, fine: .25, seed: 24 }, 1.8, 5],
  ['carbon', 'Papel para carboncillo', 'dibujo', '#e6e0d0', { gen: 'laid', lines: 90, chain: 3, str: .3, tooth: .8, seed: 25 }, 1.5, 6],
  ['lija', 'Pastel lija', 'dibujo', '#b9b2a3', { gen: 'fbm', per: 128, oct: 2, con: 2.5, seed: 26 }, 1.6, 7],
  ['kraft', 'Kraft', 'dibujo', '#b98f5f', { gen: 'fiber', per: 40, n: 900, len: 26, amp: .3, base: .7, fine: .2, seed: 27 }, 1.3, 5],
  ['reciclado', 'Papel reciclado', 'dibujo', '#d9d2c1', { gen: 'fiber', per: 22, n: 420, len: 16, amp: .8, base: .6, fine: .3, seed: 28 }, 1.6, 5],
  ['washi', 'Washi de fibras largas', 'dibujo', '#efe9da', { gen: 'fiber', per: 50, n: 180, len: 200, amp: .7, base: .3, curl: .02, seed: 29 }, 1.4, 4],
  ['pergamino', 'Pergamino', 'dibujo', '#ead9b0', { gen: 'fbm', per: 7, oct: 5, gain: .55, depth: .7, fine: .12, seed: 30 }, 0.8, 3],
  ['negra', 'Cartulina negra', 'dibujo', '#1e1d1c', { gen: 'fbm', per: 60, oct: 3, con: 1.4, fine: .2, seed: 31 }, 1.0, 5],
  ['gris', 'Papel gris tonal', 'dibujo', '#8f8f8c', { gen: 'fbm', per: 52, oct: 3, con: 1.5, fine: .2, seed: 32 }, 1.1, 5],
  ['madera', 'Madera con veta', 'tabla', '#c9a877', { gen: 'wood', rings: 11, warp: 1.6, seed: 33 }, 1.3, 4],
  ['tabla', 'Tabla imprimada a brocha', 'tabla', '#f3efe6', { gen: 'streak', fine: .15, seed: 34 }, 1.5, 4],
  ['yeso', 'Yeso', 'tabla', '#e9e4d8', { gen: 'ridge', per: 9, oct: 5, pow: 1.4, fine: .15, seed: 35 }, 1.7, 4],
  ['fresco', 'Muro de fresco', 'tabla', '#e2d6bf', { gen: 'voro', mode: 'pits', n: 26, w: .28, dens: .45, seed: 36 }, 2.0, 4],
  ['piedra', 'Piedra', 'tabla', '#b5b0a6', { gen: 'ridge', per: 5, oct: 6, pow: .7, fine: .3, seed: 37 }, 2.2, 5],
  ['pizarra', 'Pizarra', 'tabla', '#2b3236', { gen: 'streak', vert: 1, fine: .35, seed: 38 }, 1.2, 6],
  ['hormigon', 'Hormigón', 'tabla', '#a9a7a1', { gen: 'voro', mode: 'pits', n: 40, w: .2, dens: .6, seed: 39 }, 1.6, 5],
  ['cuero', 'Cuero', 'tabla', '#7a4e2d', { gen: 'voro', n: 60, jit: 1, w: .35, fine: .3, seed: 40 }, 1.5, 4],
  ['corrugado', 'Cartón corrugado', 'tabla', '#b89465', { gen: 'rib', lines: 22, pow: .8, seed: 41 }, 2.4, 4],
  ['corcho', 'Corcho', 'tabla', '#b88a55', { gen: 'voro', mode: 'crack', n: 64, w: .16, seed: 42 }, 1.3, 5]
].map(a => ({ id: a[0], name: a[1], cat: a[2], color: a[3], p: a[4], rel: a[5], k: a[6] }));
const SURFACE_BY_ID = {}; SURFACES.forEach(s => SURFACE_BY_ID[s.id] = s);

// miniatura iluminada de una superficie
function surfaceThumb(s, size) {
  const S = 512, h = genSurface(s.p, S), c = hex2rgb(s.color);
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d'), im = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * S + x, h0 = h[i], hx = h[y * S + (x + 1) % S], hy = h[((y + 1) % S) * S + x];
    const gx = (hx - h0) * s.rel * 0.5, gy = (hy - h0) * s.rel * 0.5;
    const nl = 1 / Math.sqrt(gx * gx + gy * gy + 1);
    const sh = clamp(((gx * 0.5 + gy * 0.62) * nl + 0.6 * nl) / 0.6, 0.5, 1.6) * (1 - 0.07 * (0.5 - h0));
    const o = (y * size + x) * 4;
    im.data[o] = clamp(c[0] * sh, 0, 1) * 255; im.data[o + 1] = clamp(c[1] * sh, 0, 1) * 255; im.data[o + 2] = clamp(c[2] * sh, 0, 1) * 255; im.data[o + 3] = 255;
  }
  ctx.putImageData(im, 0, 0);
  return cv;
}
