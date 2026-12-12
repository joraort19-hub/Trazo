// ---------- maniquí articulado: esqueleto 3D sencillo que se añade como capa guía ----------
// Ángulos en grados. Cada hueso: l = hacia el lado (+ se abre del cuerpo), f = hacia delante (+ hacia quien mira).
const MAN_DEF = { yaw: 25, pitch: 0, size: 0.8, spineL: 0, spineF: 0, headL: 0, headF: 0,
  armL: [12, 0], armR: [12, 0], elbL: 8, elbR: 8, legL: [4, 0], legR: [4, 0], kneeL: 0, kneeR: 0 };
const MAN_POSES = [
  ['De pie', {}],
  ['Caminar', { armL: [8, -28], armR: [8, 28], elbL: 20, elbR: 30, legL: [3, 26], legR: [3, -22], kneeL: 12, kneeR: 28, spineF: 4 }],
  ['Correr', { armL: [10, -55], armR: [10, 60], elbL: 85, elbR: 90, legL: [3, 58], legR: [3, -35], kneeL: 60, kneeR: 85, spineF: 14, headF: -6 }],
  ['Sentado', { legL: [6, 88], legR: [6, 88], kneeL: 90, kneeR: 90, armL: [10, 30], armR: [10, 30], elbL: 50, elbR: 50, spineF: 4 }],
  ['Saltar', { armL: [150, 0], armR: [150, 0], elbL: 15, elbR: 15, legL: [22, 20], legR: [22, -25], kneeL: 55, kneeR: 70, spineF: -6 }],
  ['Brazos en cruz', { armL: [90, 0], armR: [90, 0], elbL: 0, elbR: 0 }],
  ['Saludo', { armR: [150, 10], elbR: 35, armL: [14, 0], headL: 6, legL: [6, 0], legR: [8, 0] }],
  ['Combate', { armL: [35, 60], armR: [30, 50], elbL: 105, elbR: 95, legL: [14, 30], legR: [16, -30], kneeL: 35, kneeR: 30, spineF: 10, yaw: 40 }]
];
const Man = {
  pose: JSON.parse(JSON.stringify(MAN_DEF)),
  set(i) { this.pose = Object.assign(JSON.parse(JSON.stringify(MAN_DEF)), JSON.parse(JSON.stringify(MAN_POSES[i][1])), { size: this.pose.size, yaw: MAN_POSES[i][1].yaw != null ? MAN_POSES[i][1].yaw : this.pose.yaw, pitch: this.pose.pitch }); },
  // devuelve los huesos en el espacio de la figura (unidad: una cabeza; y hacia abajo; z hacia quien mira)
  bones() {
    const p = this.pose, R = Math.PI / 180;
    const dir = (l, f, side) => { const a = l * R, b = f * R; return [Math.sin(a) * Math.cos(b) * side, Math.cos(a) * Math.cos(b), Math.sin(b)]; };
    const add = (o, d, len) => [o[0] + d[0] * len, o[1] + d[1] * len, o[2] + d[2] * len];
    // rodilla y codo se doblan en el plano «adelante»: el codo hacia delante, la rodilla hacia atrás
    const bend = (l, f, side, k, sign) => dir(l * (1 - Math.min(1, Math.abs(k) / 140) * 0.3), f + sign * k, side);
    const pel = [0, 0, 0], up = dir(180 + p.spineL, 0, 1); up[2] = Math.sin(p.spineF * R); up[1] = -Math.cos(p.spineL * R) * Math.cos(p.spineF * R); up[0] = Math.sin(p.spineL * R);
    const chest = add(pel, up, 2.05), neck = add(chest, up, 0.3);
    const hd = [Math.sin((p.spineL + p.headL) * R), -Math.cos((p.spineL + p.headL) * R) * Math.cos((p.spineF + p.headF) * R), Math.sin((p.spineF + p.headF) * R)];
    const head = add(neck, hd, 0.55);
    const out = [];
    const sh = s => [chest[0] + 0.78 * s * Math.cos(p.spineL * R), chest[1] + 0.78 * s * Math.sin(p.spineL * R) + 0.08, chest[2]];
    const hip = s => [0.42 * s, 0.1, 0];
    [[1, p.armL, p.elbL, p.legL, p.kneeL], [-1, p.armR, p.elbR, p.legR, p.kneeR]].forEach(([s, arm, elb, leg, knee]) => {
      const S = sh(s), E = add(S, dir(arm[0], arm[1], s), 1.3), W = add(E, bend(arm[0], arm[1], s, elb, 1), 1.15), Hn = add(W, bend(arm[0], arm[1], s, elb, 1), 0.4);
      const H = hip(s), K = add(H, dir(leg[0], leg[1], s), 1.95), A = add(K, bend(leg[0], leg[1], s, knee, -1), 1.85);
      const ft = bend(leg[0], leg[1], s, knee, -1), F = [A[0] + s * 0.08, A[1] + 0.12, A[2] + 0.55 * Math.max(0.3, Math.cos(Math.atan2(ft[2], ft[1])))];
      out.push({ a: S, b: E, r0: 0.3, r1: 0.24 }, { a: E, b: W, r0: 0.22, r1: 0.16 }, { a: W, b: Hn, r0: 0.17, r1: 0.12 },
        { a: H, b: K, r0: 0.4, r1: 0.28 }, { a: K, b: A, r0: 0.26, r1: 0.15 }, { a: A, b: F, r0: 0.16, r1: 0.12 });
    });
    out.push({ a: pel, b: chest, r0: 0.62, r1: 0.8, torso: 1 }, { a: [0, 0.12, 0], b: [0, -0.25, 0], r0: 0.66, r1: 0.6, torso: 1 }, { a: chest, b: neck, r0: 0.2, r1: 0.18 });
    return { bones: out, head, hd, neck };
  },
  // dibuja en un contexto 2D centrado en (cx, cy); h = alto de la figura en píxeles
  draw(g, cx, cy, h) {
    const p = this.pose, R = Math.PI / 180, cyw = Math.cos(p.yaw * R), syw = Math.sin(p.yaw * R), cp = Math.cos(p.pitch * R), sp = Math.sin(p.pitch * R);
    const u = h / 8.2, sk = this.bones();
    const pr = v => { const x = v[0] * cyw + v[2] * syw, z0 = -v[0] * syw + v[2] * cyw, y = v[1] * cp - z0 * sp, z = v[1] * sp + z0 * cp; return [cx + x * u, cy + (y - 0.35) * u, z]; };
    const items = sk.bones.map(b => { const A = pr(b.a), B = pr(b.b); return { A, B, r0: b.r0 * u, r1: b.r1 * u, z: (A[2] + B[2]) / 2 - (b.torso ? 0.05 : 0), torso: b.torso }; });
    const H = pr(sk.head); items.push({ head: 1, A: H, z: H[2] + 0.02 });
    items.sort((a, b) => a.z - b.z);
    g.lineJoin = 'round'; g.lineCap = 'round';
    const zs = items.map(i => i.z), z0 = Math.min(...zs), z1 = Math.max(...zs) + 1e-6;
    for (const it of items) {
      const t = (it.z - z0) / (z1 - z0), L = Math.round(48 + 26 * t);
      g.fillStyle = 'hsl(212,55%,' + L + '%)'; g.strokeStyle = 'hsl(214,70%,24%)'; g.lineWidth = Math.max(1.5, u * 0.045);
      if (it.head) {
        const rx = 0.44 * u * (0.82 + 0.18 * Math.abs(syw)), ry = 0.56 * u;
        g.beginPath(); g.ellipse(it.A[0], it.A[1], rx, ry, Math.atan2(sk.hd[0] * cyw + sk.hd[2] * syw, -sk.hd[1]) , 0, TAU); g.fill(); g.stroke();
        // cruz de la cara: muestra hacia dónde mira
        const fx = syw * rx * 0.9; g.lineWidth = Math.max(1, u * 0.03);
        if (cyw > -0.25) { g.beginPath(); g.ellipse(it.A[0], it.A[1], Math.abs(fx) + 0.5, ry, 0, fx >= 0 ? -Math.PI / 2 : Math.PI / 2, fx >= 0 ? Math.PI / 2 : Math.PI * 1.5); g.stroke(); g.beginPath(); g.moveTo(it.A[0] - rx, it.A[1] - ry * 0.05); g.lineTo(it.A[0] + rx, it.A[1] - ry * 0.05); g.stroke(); }
        continue;
      }
      const dx = it.B[0] - it.A[0], dy = it.B[1] - it.A[1], d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      g.beginPath();
      if (d < 1e-3) g.arc(it.A[0], it.A[1], Math.max(it.r0, it.r1), 0, TAU);
      else { g.arc(it.A[0], it.A[1], it.r0, a + Math.PI / 2, a - Math.PI / 2); g.arc(it.B[0], it.B[1], it.r1, a - Math.PI / 2, a + Math.PI / 2); g.closePath(); }
      g.fill(); g.stroke();
    }
    // línea de suelo
    const fy = Math.max(...items.filter(i => !i.head).map(i => Math.max(i.A[1], i.B[1]))) + u * 0.14;
    g.strokeStyle = 'hsla(214,70%,24%,.55)'; g.lineWidth = Math.max(1, u * 0.03); g.setLineDash([u * 0.2, u * 0.16]);
    g.beginPath(); g.moveTo(cx - u * 2.2, fy); g.lineTo(cx + u * 2.2, fy); g.stroke(); g.setLineDash([]);
  },
  toLayer() {
    const P = App.painter, g = docCanvas();
    this.draw(g, P.w / 2, P.h / 2 - P.h * this.pose.size * 0.02, P.h * this.pose.size);
    if (!canvasToLayer('Maniquí', 0.75)) return false;
    App.startMove(); UI.toast('Maniquí añadido como capa guía. Muévelo o ajústalo y pulsa Aplicar.', 3400); return true;
  }
};
window.Man = Man;

