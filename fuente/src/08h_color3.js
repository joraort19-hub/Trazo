// ---------- 0.3: máscara de gama, paleta limitada, paletas de maestros y modos de vista ----------
const GAMUTS = [['', 'Libre'], ['ana', 'Análogos'], ['comp', 'Complementarios'], ['tri', 'Tríada'], ['warm', 'Cálidos'], ['cool', 'Fríos']];
const VIEW_MODES = [[0, 'Normal'], [1, 'Grises (valores)'], [5, 'Como impreso'], [2, 'Protanopia'], [3, 'Deuteranopia'], [4, 'Tritanopia']];
const MASTERS = [
  ['Zorn: cuatro colores', ['#c9a14a', '#b3261e', '#1b1a1a', '#f1ead8']],
  ['Rembrandt: tierras', ['#2a1c12', '#5b3a1e', '#8a5a24', '#c08a3c', '#e3c68a', '#7a1f14', '#f0e2c0']],
  ['Monet: jardín', ['#5b7fbf', '#8fb4d9', '#c7b6e0', '#e8a3b4', '#f2d37a', '#7aa85c', '#3f6b4a', '#f4efe0']],
  ['Sorolla: luz de playa', ['#f6efe1', '#f3d9a4', '#e9b872', '#6fa7c9', '#2f6f9e', '#c96a4a', '#7a5a8c', '#e9eef2']],
  ['Van Gogh: noche', ['#0f2a5e', '#1f4f9e', '#3d7bc4', '#f2c230', '#f7e27a', '#2e5d3a', '#14181f']],
  ['Hokusai: grabado', ['#1d3557', '#3f6ea5', '#a9c6d9', '#efe6cf', '#c8553d', '#2b2a28', '#d9b87a']],
  ['Kahlo: México', ['#b3261e', '#e36f1e', '#f2b705', '#2f7d4f', '#1f6f8b', '#7a2f6b', '#2a1c12', '#f4e7cf']],
  ['Acuarela botánica', ['#8fae5f', '#4f7a3a', '#c9d98a', '#e7a6b0', '#c75f7a', '#8a5a3c', '#f4eedc', '#6e8aa8']]
];
App.gamut = Object.assign({ mode: '', h0: 0, lim: null }, LS.get('gamut', {}));
App.saveGamut = () => LS.set('gamut', App.gamut);
App.gamutArcs = () => {
  const G = App.gamut, h = G.h0;
  switch (G.mode) {
    case 'ana': return [[h, 1 / 12]];
    case 'comp': return [[h, 1 / 18], [h + 0.5, 1 / 18]];
    case 'tri': return [[h, 1 / 24], [h + 1 / 3, 1 / 24], [h + 2 / 3, 1 / 24]];
    case 'warm': return [[0.06, 0.16]];
    case 'cool': return [[0.6, 0.17]];
    default: return null;
  }
};
// ajusta un color a lo permitido: la paleta limitada primero y, si no hay, la gama elegida
App.fitColor = c => {
  const G = App.gamut;
  if (G.lim && G.lim.length) {
    let best = c, bd = 1e9;
    for (const hx of G.lim) { const p = hex2rgb(hx), d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; best = p; } }
    return best;
  }
  const arcs = App.gamutArcs(); if (!arcs) return c;
  const h = rgb2hsv(c[0], c[1], c[2]); if (h[1] < 0.04 || h[2] < 0.03) return c;             // grises, blanco y negro pasan siempre
  let edge = null, bd = 9;
  for (const [ctr, hw] of arcs) {
    const d = (((h[0] - ctr) % 1) + 1.5) % 1 - 0.5;
    if (Math.abs(d) <= hw + 1e-6) return c;
    if (Math.abs(d) - hw < bd) { bd = Math.abs(d) - hw; edge = ctr + Math.sign(d) * hw; }
  }
  return hsv2rgb(((edge % 1) + 1) % 1, h[1], h[2]);
};
App.setGamut = m => { const G = App.gamut, h = rgb2hsv(App.color[0], App.color[1], App.color[2]); G.mode = m || ''; if (m && m !== 'warm' && m !== 'cool') G.h0 = h[0]; App.saveGamut(); App.setColor(App.color); };
App.setLimit = cols => { App.gamut.lim = cols && cols.length ? cols.slice(0, 24) : null; App.saveGamut(); if (App.gamut.lim) App.setColor(App.color); };
App.viewMode = 0;
App.setViewMode = v => { App.viewMode = v | 0; requestFrame(); };
