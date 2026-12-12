// ---------- 160 pinceles y efectos de pintura ----------
// eng: 'buf' pintura por trazo · 'wc' acuarela · 'wet' mezcla en húmedo con relieve · 'erase' borrador
const BR_DEF = {
  eng: 'buf', size: 20, op: 1, flow: 1, hard: .8, tip: 0, sp: .1, sizeP: .5, flowP: .3, pg: 1,
  grain: 0, grainP: .6, gk: 0, ginv: 0, round: 1, ang: 0, follow: 0, az: 0, angJ: 0, scat: 0, cnt: 1, sizeJ: 0, flowJ: 0,
  hueJ: 0, satJ: 0, valJ: 0, smooth: .15, tiltS: 0, tiltF: 0, tiltR: 0, taz: 0, rope: 0, drip: 0, duo: 0, lock: 0, blend: 'over', pig: 0,
  load: .6, loadVar: .5, pick: .2, imp: 0, thick: .5, dep: 0,
  edge: 1, gran: .5, bloom: .5, diff: 0,
  bris: 0, brisW: 2.4, brisDry: 0, tone: 0, toneP: 8, toneA: 45, dual: 0, dualS: 48, dualK: 1
};
// puntas anchas: al seguir el trazo van atravesadas, como una brocha plana
const TIP_PERP = { 2: 1, 3: 1, 11: 1, 19: 1 };
const BRUSH_CATS = [['lap', 'Lápices'], ['car', 'Carbón y pastel'], ['tin', 'Tintas'], ['ole', 'Óleos'], ['acr', 'Acrílico y gouache'],
  ['acu', 'Acuarelas'], ['aer', 'Aerógrafos'], ['tex', 'Texturas y efectos'], ['mez', 'Mezcla'], ['bor', 'Borradores']];
const CAT_PV = { lap: '#2f2d2b', car: '#2a2726', tin: '#17171c', ole: '#1d4e9e', acr: '#c23b2c', acu: '#2566ad', aer: '#7a3f9d', tex: '#3a6a38', mez: '#000000', bor: '#000000' };

const BRUSHES = (() => {
  const LAP = { tip: 20, hard: .6, sp: .07, sizeP: .25, flowP: .75, flow: .55, grain: .85, grainP: .8, tiltS: 2.2, tiltF: .6, taz: 1, smooth: .08, size: 6, angJ: 1 };
  const CAR = { tip: 5, sp: .08, sizeP: .2, flowP: .7, flow: .5, grain: .95, grainP: .85, angJ: 1, tiltS: 1.5, taz: 1, size: 28, smooth: .1 };
  const TIN = { tip: 0, hard: .92, sp: .04, sizeP: .85, flowP: 0, flow: 1, blend: 'max', smooth: .2, size: 8 };
  const OLE = { eng: 'wet', tip: 1, sp: .045, sizeP: .25, flowP: .4, flow: .75, load: .6, loadVar: .6, pick: .25, imp: .6, thick: .6, follow: 1, size: 44, smooth: .15, grain: .25, grainP: .5 };
  const ACR = { eng: 'wet', tip: 1, sp: .045, sizeP: .25, flowP: .3, flow: .8, load: .9, loadVar: .4, pick: .08, imp: .3, thick: .4, follow: 1, size: 36, smooth: .15, grain: .2, grainP: .5 };
  const GOU = { eng: 'buf', tip: 0, hard: .7, sp: .05, sizeP: .5, flowP: .2, flow: .85, pig: 1, size: 30, smooth: .15 };
  const ACU = { eng: 'wc', tip: 10, sp: .08, sizeP: .5, flowP: .3, flow: .25, op: .6, edge: 1, gran: .6, bloom: .6, diff: 8, pig: 1, size: 60, angJ: 1, smooth: .2 };
  const AER = { tip: 0, hard: 0, sp: .06, sizeP: .1, flowP: .9, flow: .08, size: 120, smooth: .15 };
  const TEX = { tip: 7, sp: .5, sizeP: .3, flowP: .3, flow: .7, angJ: 1, size: 80, smooth: .15 };
  const MEZ = { eng: 'wet', tip: 0, hard: .3, sp: .05, sizeP: .2, flowP: .5, flow: .7, load: 0, loadVar: 0, pick: .3, imp: .3, thick: 0, size: 50, smooth: .15 };
  const BOR = { eng: 'erase', tip: 0, hard: .9, sp: .05, sizeP: .3, flowP: .2, flow: 1, size: 30, smooth: .1 };
  const L = [
    // --- Lápices (14)
    ['Lápiz 2H', 'lap', LAP, { size: 4, flow: .32, grain: .9 }],
    ['Lápiz HB', 'lap', LAP, { size: 5, flow: .5 }],
    ['Lápiz 2B', 'lap', LAP, { size: 6, flow: .65 }],
    ['Lápiz 4B', 'lap', LAP, { size: 8, flow: .8, hard: .5 }],
    ['Lápiz 6B', 'lap', LAP, { size: 11, flow: .95, hard: .4, grain: .8 }],
    ['Lápiz 8B', 'lap', LAP, { size: 14, flow: 1, hard: .3, grain: .75 }],
    ['Portaminas 0.5', 'lap', LAP, { tip: 0, hard: .85, size: 2.6, sizeP: .15, flow: .7, grain: .5, tiltS: 0, angJ: 0 }],
    ['Grafito en barra', 'lap', LAP, { size: 44, flow: .5, grain: 1, tiltS: 0, sizeP: .1, round: .45, follow: 1, angJ: 0, ang: 90 }],
    ['Grafito en polvo', 'lap', LAP, { tip: 17, size: 90, flow: .12, grain: .7, sp: .15, tiltS: 0 }],
    ['Lápiz de color', 'lap', LAP, { size: 7, flow: .6, grain: .8, pig: 1, pv: '#b3372e' }],
    ['Lápiz de color suave', 'lap', LAP, { size: 12, flow: .8, hard: .4, grain: .65, pig: 1, pv: '#2a6f4e' }],
    ['Lápiz acuarelable', 'lap', LAP, { eng: 'wc', size: 10, flow: .5, op: .8, edge: .5, gran: .9, diff: 3, grain: .6, pig: 1, pv: '#2566ad' }],
    ['Lápiz sanguina', 'lap', LAP, { size: 9, flow: .75, pv: '#8e3b2a' }],
    ['Lápiz blanco de realce', 'lap', LAP, { size: 8, flow: .8, grain: .8, pv: '#f4f1ea', pd: 1 }],
    // --- Carbón y pastel (16)
    ['Carboncillo de vid', 'car', CAR, { size: 22, flow: .45 }],
    ['Carboncillo comprimido', 'car', CAR, { size: 16, flow: .85, grain: .8 }],
    ['Carbón de lado', 'car', CAR, { tip: 6, size: 84, flow: .4, round: .4, follow: 1, angJ: 0, ang: 90, tiltS: 0 }],
    ['Carbón en polvo', 'car', CAR, { tip: 17, size: 110, flow: .1, grain: .8, tiltS: 0 }],
    ['Tiza', 'car', CAR, { tip: 6, size: 24, flow: .7, grain: .9 }],
    ['Tiza de pizarra', 'car', CAR, { tip: 6, size: 14, flow: .9, grain: 1, gk: 7, pv: '#f2f0e8', pd: 1 }],
    ['Conté negro', 'car', CAR, { tip: 18, size: 14, flow: .8, grain: .9, angJ: 0, follow: 1 }],
    ['Conté sanguina', 'car', CAR, { tip: 18, size: 16, flow: .7, grain: .9, angJ: 0, follow: 1, pv: '#9a4a32' }],
    ['Pastel seco', 'car', CAR, { tip: 6, size: 36, flow: .75, grain: .85, pig: 1, pv: '#c8553d' }],
    ['Pastel suave ancho', 'car', CAR, { tip: 6, size: 84, flow: .6, grain: .75, pig: 1, round: .5, follow: 1, angJ: 0, ang: 90, tiltS: 0, pv: '#d9a441' }],
    ['Pastel al óleo', 'car', OLE, { tip: 6, size: 30, load: .8, pick: .15, grain: .7, imp: .2, thick: .25, flow: .7, follow: 0, angJ: 1, pv: '#c8553d' }],
    ['Crayón de cera', 'car', CAR, { tip: 20, size: 16, flow: .7, grain: .95, gk: 8, pig: 1, pv: '#2a6f4e' }],
    ['Crayón grueso', 'car', CAR, { tip: 6, size: 34, flow: .85, grain: .9, gk: 8, pig: 1, pv: '#d9a441' }],
    ['Lápiz pastel', 'car', CAR, { tip: 20, size: 9, flow: .7, grain: .8, pig: 1, pv: '#6a4c93' }],
    ['Pastel en polvo', 'car', CAR, { tip: 17, size: 100, flow: .08, grain: .5, pig: 1, tiltS: 0, pv: '#c8553d' }],
    ['Pastel graso mezclable', 'car', OLE, { tip: 5, size: 40, load: .55, pick: .3, grain: .6, flow: .6, imp: .15, thick: .2, follow: 0, angJ: 1, pv: '#2566ad' }],
    // --- Tintas (18)
    ['Plumilla fina', 'tin', TIN, { size: 4, sizeP: .9, hard: .95 }],
    ['Plumilla flexible', 'tin', TIN, { size: 12, sizeP: 1, pg: 1.6 }],
    ['Estilógrafo 0.1', 'tin', TIN, { size: 1.6, sizeP: 0, hard: .9, smooth: .12 }],
    ['Estilógrafo 0.5', 'tin', TIN, { size: 4, sizeP: 0, smooth: .12 }],
    ['Estilógrafo 0.8', 'tin', TIN, { size: 7, sizeP: 0, smooth: .12 }],
    ['Bolígrafo', 'tin', TIN, { size: 2.6, sizeP: .2, flow: .7, flowP: .6, blend: 'over', grain: .25, pv: '#1f3a8a' }],
    ['Pluma fuente', 'tin', TIN, { size: 7, sizeP: .6, round: .55, ang: 35, pv: '#1b2a57' }],
    ['Caligrafía plana', 'tin', TIN, { round: .18, ang: 40, size: 26, sizeP: .15 }],
    ['Caligrafía itálica', 'tin', TIN, { round: .3, ang: 25, size: 14, sizeP: .25 }],
    ['Pincel sumi', 'tin', TIN, { hard: .7, size: 40, sizeP: 1, pg: 1.4, flowP: .3, blend: 'over', flow: .9 }],
    ['Sumi seco', 'tin', TIN, { tip: 4, size: 46, sizeP: .7, flow: .8, grain: .6, follow: 1, blend: 'over', sp: .05 }],
    ['Tinta china a pincel', 'tin', TIN, { size: 20, sizeP: 1, hard: .85, drip: .15 }],
    ['Aguada de tinta', 'tin', ACU, { size: 70, flow: .2, op: .55, edge: .8, gran: .3, diff: 6, pv: '#17171c' }],
    ['Rotulador punta fina', 'tin', TIN, { size: 5, sizeP: .3, hard: .85, op: .9, pv: '#b3372e' }],
    ['Rotulador pincel', 'tin', TIN, { size: 22, sizeP: .95, hard: .85, op: .92, pv: '#2a6f4e' }],
    ['Marcador biselado', 'tin', TIN, { tip: 18, round: .35, ang: 45, size: 30, sizeP: .05, op: .7, pig: 1, pv: '#2566ad' }],
    ['Resaltador', 'tin', TIN, { tip: 18, round: .4, ang: 80, size: 34, op: .45, sizeP: 0, pig: 1, pv: '#f2d21b' }],
    ['Gel blanco', 'tin', TIN, { size: 5, sizeP: .4, hard: .9, pv: '#ffffff', pd: 1 }],
    // --- Óleos (20)
    ['Óleo redondo', 'ole', OLE, { size: 40 }],
    ['Óleo plano', 'ole', OLE, { tip: 2, size: 60 }],
    ['Óleo lengua de gato', 'ole', OLE, { round: .6, size: 50 }],
    ['Óleo abanico', 'ole', OLE, { tip: 3, size: 84, load: .4, flow: .4, pick: .3 }],
    ['Óleo de cerda dura', 'ole', OLE, { tip: 4, size: 50, load: .7, flow: .7, grain: .5, imp: .7 }],
    ['Óleo empaste', 'ole', OLE, { size: 46, load: .9, flow: .85, pick: .12, imp: 1, thick: .9 }],
    ['Empaste grueso', 'ole', OLE, { tip: 2, size: 70, load: .95, flow: .95, pick: .08, imp: 1, thick: 1 }],
    ['Veladura al óleo', 'ole', GOU, { tip: 1, flow: .12, op: .35, size: 70, grain: .2, follow: 1 }],
    ['Óleo a pincel seco', 'ole', OLE, { tip: 4, grain: .6, gk: 5, load: .9, flow: .5, pick: .05, size: 60, imp: .3 }],
    ['Espátula', 'ole', OLE, { tip: 11, size: 80, load: .85, flow: .9, pick: .3, imp: .9, thick: .8, sp: .03, grain: 0 }],
    ['Espátula ancha', 'ole', OLE, { tip: 11, size: 150, load: .8, flow: .9, pick: .3, imp: .9, thick: .85, sp: .03, grain: 0 }],
    ['Espátula de raspado', 'ole', OLE, { tip: 11, size: 90, load: .05, pick: .5, flow: .8, imp: .9, thick: .05, sp: .03, grain: 0 }],
    ['Alla prima', 'ole', OLE, { size: 54, load: .5, pick: .4, flow: .7 }],
    ['Óleo de detalle', 'ole', OLE, { tip: 0, hard: .6, size: 10, load: .85, pick: .1, sizeP: .7, imp: .3, follow: 0 }],
    ['Óleo fundido', 'ole', OLE, { size: 70, load: .15, pick: .35, flow: .5, imp: .2 }],
    ['Pincelada impresionista', 'ole', OLE, { tip: 2, size: 46, load: .85, pick: .1, hueJ: .03, valJ: .08, satJ: .08, sp: .5, angJ: .08, imp: .8 }],
    ['Puntillismo', 'ole', OLE, { tip: 0, hard: .7, size: 14, sp: 1.6, scat: 1.2, load: 1, pick: 0, hueJ: .04, valJ: .1, imp: .7, sizeJ: .3, follow: 0 }],
    ['Óleo que se agota', 'ole', OLE, { size: 60, load: 1, pick: .02, dep: 700 }],
    ['Restregado', 'ole', OLE, { tip: 7, size: 80, angJ: 1, follow: 0, load: .7, flow: .25, grain: .7, pick: .05, imp: .2 }],
    ['Óleo rastrillado', 'ole', OLE, { tip: 19, size: 60, load: .8, flow: .8, imp: .9 }],
    // --- Acrílico y gouache (16)
    ['Acrílico redondo', 'acr', ACR, {}],
    ['Acrílico plano', 'acr', ACR, { tip: 2, size: 56 }],
    ['Acrílico seco', 'acr', ACR, { tip: 4, grain: .55, load: .95, pick: .03, flow: .6, size: 60 }],
    ['Acrílico espeso', 'acr', ACR, { tip: 2, load: 1, pick: .05, imp: .8, thick: .8, size: 60 }],
    ['Acrílico fluido', 'acr', GOU, { hard: .5, flow: .5, size: 40, sizeP: .6 }],
    ['Acrílico de detalle', 'acr', GOU, { hard: .8, size: 6, sizeP: .9 }],
    ['Acrílico con esponja', 'acr', GOU, { tip: 7, angJ: 1, sp: .5, size: 90, flow: .5, scat: .3 }],
    ['Veladura acrílica', 'acr', GOU, { tip: 1, flow: .15, op: .4, size: 80, follow: 1 }],
    ['Gouache plano', 'acr', GOU, { tip: 2, follow: 1, size: 44 }],
    ['Gouache redondo', 'acr', GOU, { hard: .75, flow: .9, size: 26, sizeP: .7 }],
    ['Gouache seco', 'acr', GOU, { tip: 4, grain: .5, flow: .7, size: 50, follow: 1 }],
    ['Gouache aguado', 'acr', ACU, { flow: .35, op: .85, edge: .4, gran: .2, diff: 4, pv: '#c23b2c' }],
    ['Témpera', 'acr', GOU, { tip: 1, flow: .7, op: .95, size: 40, valJ: .04, follow: 1 }],
    ['Témpera de trazo fino', 'acr', GOU, { tip: 19, follow: 1, size: 22, flow: .5 }],
    ['Pintura mural', 'acr', ACR, { tip: 2, size: 140, load: .9, pick: .06, grain: .5, imp: .2 }],
    ['Brocha gorda', 'acr', ACR, { tip: 2, size: 220, load: .85, pick: .1, imp: .4, loadVar: .9 }],
    // --- Acuarelas (20)
    ['Acuarela húmeda', 'acu', ACU, {}],
    ['Lavado plano', 'acu', ACU, { tip: 0, hard: .3, size: 140, flow: .18, op: .45, edge: .7, diff: 5, sizeP: .1 }],
    ['Lavado graduado', 'acu', ACU, { tip: 0, hard: .2, size: 160, flow: .1, flowP: .95, op: .6, sizeP: .1 }],
    ['Húmedo sobre húmedo', 'acu', ACU, { size: 80, flow: .3, diff: 22, edge: .5, bloom: 1, op: .55 }],
    ['Acuarela a pincel seco', 'acu', ACU, { tip: 4, grain: .55, gk: 5, diff: 0, edge: .3, flow: .8, op: .8, follow: 1, angJ: 0, size: 50 }],
    ['Borde marcado', 'acu', ACU, { diff: 3, edge: 1.8, flow: .4, size: 46, gran: .3 }],
    ['Acuarela granulada', 'acu', ACU, { gran: 1.4, diff: 6, flow: .3, size: 70, bloom: .8 }],
    ['Flor de agua', 'acu', ACU, { size: 110, flow: .5, sp: .6, diff: 26, edge: 1.6, bloom: 1 }],
    ['Acuarela de detalle', 'acu', ACU, { tip: 0, hard: .6, size: 10, sizeP: .9, flow: .6, diff: 2, edge: .9, op: .8, angJ: 0 }],
    ['Acuarela redonda n.º 8', 'acu', ACU, { tip: 0, hard: .5, size: 28, sizeP: .95, flow: .4, diff: 5, angJ: 0 }],
    ['Paletina hake', 'acu', ACU, { tip: 2, size: 150, follow: 1, angJ: 0, flow: .25, diff: 6 }],
    ['Salpicado de acuarela', 'acu', ACU, { tip: 8, size: 120, sp: .9, scat: 1.5, flow: 1, cnt: 2, diff: 3, edge: 1.3, sizeJ: .6 }],
    ['Sal sobre acuarela', 'acu', BOR, { tip: 8, size: 90, sp: .7, scat: 1, flow: .55, angJ: 1, sizeJ: .5, hard: .5 }],
    ['Levantar color', 'acu', BOR, { tip: 10, size: 50, flow: .25, op: .6, angJ: 1 }],
    ['Tinta diluida', 'acu', ACU, { tip: 0, hard: .5, size: 36, sizeP: .9, flow: .35, diff: 8, edge: 1.1, gran: .2, angJ: 0, pv: '#17171c' }],
    ['Acuarela en veladuras', 'acu', ACU, { size: 90, flow: .12, op: .3, diff: 4, edge: .9 }],
    ['Cielo de acuarela', 'acu', ACU, { tip: 17, size: 200, flow: .2, op: .5, diff: 14, edge: .3, sp: .25 }],
    ['Follaje de acuarela', 'acu', ACU, { tip: 7, size: 80, sp: .5, scat: .6, flow: .6, diff: 4, edge: 1.2, hueJ: .03, valJ: .1, pv: '#3a6a38' }],
    ['Rotulador de agua', 'acu', ACU, { tip: 0, hard: .7, size: 16, sizeP: .8, flow: .7, op: .75, diff: 3, edge: 1.4, angJ: 0 }],
    ['Gota de agua limpia', 'acu', MEZ, { tip: 10, size: 80, pick: .2, flow: .45, imp: 0, angJ: 1 }],
    // --- Aerógrafos (12)
    ['Aerógrafo suave', 'aer', AER, {}],
    ['Aerógrafo medio', 'aer', AER, { hard: .3, flow: .15, size: 70 }],
    ['Aerógrafo duro', 'aer', AER, { hard: .75, flow: .3, size: 40 }],
    ['Aerógrafo fino', 'aer', AER, { hard: .2, size: 16, flow: .2, sizeP: .4 }],
    ['Aerógrafo granulado', 'aer', AER, { tip: 9, angJ: 1, size: 110, flow: .25, sp: .12, scat: .2 }],
    ['Spray de grafiti', 'aer', AER, { tip: 9, size: 90, flow: .5, sp: .08, angJ: 1, drip: .5 }],
    ['Spray de gota gruesa', 'aer', AER, { tip: 8, size: 120, flow: .6, sp: .3, angJ: 1, scat: .4, sizeJ: .4 }],
    ['Niebla', 'aer', AER, { tip: 17, size: 260, flow: .09, angJ: 1, sp: .2 }],
    ['Salpicado con cepillo', 'aer', AER, { tip: 9, size: 160, sp: .5, scat: 1.2, angJ: 1, flow: .8, sizeJ: .5, flowP: .2 }],
    ['Aerógrafo tornasol', 'aer', AER, { size: 110, flow: .1, hueJ: .08 }],
    ['Degradado amplio', 'aer', AER, { size: 400, flow: .08, sizeP: 0 }],
    ['Resplandor', 'aer', AER, { size: 80, flow: .12, pv: '#ffe9a8', pd: 1 }],
    // --- Texturas y efectos (20)
    ['Esponja natural', 'tex', TEX, { size: 100, sp: .6, scat: .3, flow: .6, sizeJ: .3 }],
    ['Estarcido punteado', 'tex', TEX, { tip: 16, size: 70, sp: .9, flow: .8 }],
    ['Trama cruzada', 'tex', TEX, { tip: 15, size: 60, sp: .7, ang: 45, angJ: .02 }],
    ['Trama direccional', 'tex', TEX, { tip: 15, follow: 1, angJ: 0, size: 50, sp: .6 }],
    ['Nubes', 'tex', TEX, { tip: 17, size: 180, sp: .3, flow: .25, scat: .3, pv: '#5b84b1' }],
    ['Follaje', 'tex', TEX, { tip: 12, size: 36, sp: .9, scat: 1.4, sizeJ: .5, hueJ: .04, valJ: .15, cnt: 2 }],
    ['Hierba', 'tex', TEX, { tip: 13, size: 60, sp: .5, scat: .3, angJ: .06, sizeJ: .4, valJ: .12 }],
    ['Polvo de estrellas', 'tex', TEX, { tip: 14, size: 120, sp: .8, scat: 1.2, sizeJ: .6, flowJ: .5, pv: '#fff3c4', pd: 1 }],
    ['Nieve', 'tex', TEX, { tip: 9, size: 200, sp: .7, scat: 1.5, flow: .9, sizeJ: .5, pv: '#ffffff', pd: 1 }],
    ['Lluvia', 'tex', TEX, { tip: 0, hard: .5, round: .06, ang: 75, angJ: .01, size: 40, sp: 1.5, scat: 3, cnt: 2, flow: .5, sizeJ: .5, pv: '#5b84b1' }],
    ['Corteza', 'tex', TEX, { tip: 5, size: 70, follow: 1, angJ: 0, round: .5, sp: .15, flow: .6, grain: .6, valJ: .15, pv: '#5a4030' }],
    ['Roca', 'tex', TEX, { tip: 5, size: 90, sp: .35, valJ: .2, scat: .3, pv: '#6d6a64' }],
    ['Malla', 'tex', TEX, { tip: 16, size: 90, sp: 1, angJ: 0, pv: '#2f2d2b' }],
    ['Humo', 'tex', TEX, { tip: 17, size: 150, sp: .12, flow: .06, scat: .25, sizeJ: .3, pv: '#4b4b4b' }],
    ['Chispas', 'tex', TEX, { tip: 14, size: 60, sp: .3, scat: .8, hueJ: .06, sizeJ: .7, pv: '#ff9a2e', pd: 1 }],
    ['Grano de película', 'tex', TEX, { tip: 9, size: 240, sp: .4, flow: .6, scat: .5, pv: '#2f2d2b' }],
    ['Óxido', 'tex', TEX, { size: 110, sp: .4, hueJ: .05, valJ: .2, satJ: .2, flow: .5, scat: .4, grain: .5, pv: '#a04a1e' }],
    ['Vetas de mármol', 'tex', TEX, { tip: 0, hard: .3, size: 8, sizeP: 1, scat: .6, sizeJ: .8, sp: .05, flow: .5, smooth: .7, angJ: 0, pv: '#4b4b4b' }],
    ['Confeti', 'tex', TEX, { tip: 18, size: 22, sp: 1.4, scat: 3, hueJ: .5, sizeJ: .5, cnt: 2, pv: '#c23b2c' }],
    ['Lunares', 'tex', TEX, { tip: 0, hard: .9, size: 40, sp: 1.5, scat: 1.5, sizeJ: .7, flowJ: .4, angJ: 0, pv: '#c23b2c' }],
    // --- Mezcla (12)
    ['Dedo', 'mez', MEZ, {}],
    ['Difumino', 'mez', MEZ, { hard: .5, size: 22, pick: .2, flow: .6, sizeP: .6 }],
    ['Difumino ancho', 'mez', MEZ, { size: 90, hard: .1, pick: .25, flow: .5 }],
    ['Mezclador de cerdas', 'mez', MEZ, { tip: 1, size: 60, follow: 1 }],
    ['Mezclador plano', 'mez', MEZ, { tip: 2, size: 80, follow: 1, pick: .35 }],
    ['Abanico suavizador', 'mez', MEZ, { tip: 3, size: 110, follow: 1, pick: .2, flow: .45 }],
    ['Arrastre largo', 'mez', MEZ, { hard: .4, size: 70, pick: .04, flow: .95 }],
    ['Mezcla suave', 'mez', MEZ, { hard: 0, size: 120, pick: .18, flow: .5 }],
    ['Espátula mezcladora', 'mez', MEZ, { tip: 11, size: 100, follow: 1, pick: .2, flow: .9 }],
    ['Esponja mezcladora', 'mez', MEZ, { tip: 7, size: 100, angJ: 1, pick: .25, flow: .5 }],
    ['Mezclador granulado', 'mez', MEZ, { tip: 5, size: 70, angJ: 1, flow: .6, grain: .5 }],
    ['Rastrillo de mezcla', 'mez', MEZ, { tip: 19, size: 80, follow: 1, pick: .1, flow: .9 }],
    // --- Borradores (12)
    ['Goma dura', 'bor', BOR, { blend: 'max' }],
    ['Goma suave', 'bor', BOR, { hard: .1, size: 60, flow: .4, flowP: .8 }],
    ['Goma moldeable', 'bor', BOR, { tip: 17, size: 70, flow: .2, flowP: .9, angJ: 1, grain: .4 }],
    ['Goma de lápiz', 'bor', BOR, { hard: .8, size: 10, flow: .9, grain: .3 }],
    ['Borrador de precisión', 'bor', BOR, { hard: .95, size: 4, sizeP: .5, blend: 'max' }],
    ['Borrador de cerdas', 'bor', BOR, { tip: 1, size: 60, follow: 1, flow: .7 }],
    ['Borrador texturizado', 'bor', BOR, { tip: 5, size: 60, angJ: 1, flow: .7, grain: .8 }],
    ['Borrador aerógrafo', 'bor', BOR, { hard: 0, size: 160, flow: .08, flowP: .9 }],
    ['Esgrafiado', 'bor', BOR, { hard: .9, size: 3, sizeP: .8, blend: 'max' }],
    ['Esgrafiado de rastrillo', 'bor', BOR, { tip: 19, size: 40, follow: 1 }],
    ['Borrador de esponja', 'bor', BOR, { tip: 7, size: 90, sp: .5, angJ: 1, flow: .7 }],
    ['Borrador de bloque', 'bor', BOR, { tip: 18, size: 80, blend: 'max', sizeP: 0 }]
  ];
  const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const seen = {};
  return L.map(a => {
    const b = Object.assign({}, BR_DEF, a[2], a[3], { name: a[0], cat: a[1] });
    b.id = slug(a[0]);
    if (seen[b.id]) throw new Error('Pincel repetido: ' + b.id);
    seen[b.id] = 1;
    if (!b.pv) b.pv = CAT_PV[b.cat];
    return b;
  });
})();
const BRUSH_BY_ID = {}; BRUSHES.forEach(b => BRUSH_BY_ID[b.id] = b);
