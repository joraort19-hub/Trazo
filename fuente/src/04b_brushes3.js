// ---------- 0.3: cerdas, estampados, tramas, puntas dobles y color variable ----------
{
  const ST = k => BASE_TIPS + CUSTOM_TIPS + k + 1;                    // puntas de estampado (se dibujan al arrancar)
  const CER = { tip: 0, hard: .55, sp: .035, sizeP: .35, flowP: .35, flow: .8, bris: 20, brisW: 2.4, brisDry: .35, size: 60, smooth: .15, grain: .2, grainP: .5 };
  const EST = { hard: .9, sp: 1.25, sizeP: .25, flowP: 0, flow: 1, blend: 'max', angJ: .12, sizeJ: .15, size: 70, smooth: .1 };
  const TRA = { tip: 0, hard: .5, sp: .06, sizeP: .2, flowP: .7, flow: .9, blend: 'max', size: 90, smooth: .15, tone: 1 };
  const L = [
    ['Brocha de cerdas', 'cer', CER, {}],
    ['Brocha seca de cerdas', 'cer', CER, { brisDry: 1, flow: .7, size: 70 }],
    ['Cerdas finas', 'cer', CER, { bris: 12, size: 26, brisW: 2.1, brisDry: .25 }],
    ['Cerdas gruesas', 'cer', CER, { bris: 14, brisW: 3.2, size: 90, brisDry: .5 }],
    ['Brocha ancha de barniz', 'cer', CER, { bris: 34, size: 150, brisW: 2.6, brisDry: .15, flow: .6 }],
    ['Pincel gastado', 'cer', CER, { bris: 9, size: 40, brisW: 2.8, brisDry: 1.4, flow: .75 }],
    ['Sello de estrellas', 'est', EST, { tip: ST(0), angJ: 1, hueJ: .03 }],
    ['Sello de corazones', 'est', EST, { tip: ST(1) }],
    ['Sello de hojas', 'est', EST, { tip: ST(2), follow: 1, angJ: .2, hueJ: .04, valJ: .1 }],
    ['Sello de flores', 'est', EST, { tip: ST(3), angJ: 1 }],
    ['Sello de copos', 'est', EST, { tip: ST(4), angJ: 1, sizeJ: .5 }],
    ['Costura', 'est', EST, { tip: ST(5), follow: 1, angJ: 0, sizeJ: 0, sp: 1.5, size: 34 }],
    ['Cadena', 'est', EST, { tip: ST(6), follow: 1, angJ: 0, sizeJ: 0, sp: .82, size: 44 }],
    ['Burbujas', 'est', EST, { tip: ST(7), angJ: 1, sizeJ: .7, scat: .8, sp: .9 }],
    ['Semitono de puntos fino', 'est', TRA, { toneP: 6 }],
    ['Semitono de puntos medio', 'est', TRA, { toneP: 10 }],
    ['Semitono de puntos grueso', 'est', TRA, { toneP: 18 }],
    ['Semitono de líneas', 'est', TRA, { tone: 2, toneP: 8 }],
    ['Semitono cruzado', 'est', TRA, { tone: 3, toneP: 10, toneA: 0 }],
    ['Semitono para sombras', 'est', TRA, { toneP: 8, hard: 0, size: 160, flow: .7 }],
    ['Esponja de doble punta', 'est', { tip: 0, hard: .3, sp: .08, sizeP: .3, flowP: .5, flow: .9, size: 110, smooth: .15, dual: 8, dualS: 58, dualK: 1 }, {}],
    ['Tiza de doble punta', 'est', { tip: 0, hard: .45, sp: .07, sizeP: .25, flowP: .5, flow: .95, size: 60, smooth: .1, dual: 7, dualS: 30, dualK: 1 }, {}],
    ['Rodillo con textura', 'est', { tip: 18, sp: .06, sizeP: 0, flowP: .3, flow: .9, size: 120, follow: 1, smooth: .15, dual: 6, dualS: 64, dualK: 1 }, {}],
    ['Hojas de otoño', 'est', EST, { tip: ST(2), angJ: 1, hueJ: .09, valJ: .18, satJ: .1, scat: 1, sp: .7, sizeJ: .5 }],
    ['Confeti de colores', 'est', { tip: 0, hard: .9, sp: .9, sizeP: .2, flowP: 0, flow: 1, blend: 'max', size: 22, scat: 2.4, cnt: 2, sizeJ: .7, hueJ: .5, satJ: .1, smooth: .1 }, {}],
    ['Pradera', 'est', { tip: 4, sp: .3, sizeP: .4, flowP: .1, flow: 1, size: 70, angJ: .12, hueJ: .06, valJ: .25, sizeJ: .4, scat: .4, smooth: .1 }, {}]
  ];
  const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  BRUSH_CATS.splice(8, 0, ['cer', 'Cerdas'], ['est', 'Estampados y tramas']);
  CAT_PV.cer = '#8a3b1e'; CAT_PV.est = '#1f5f8a';
  for (const a of L) {
    const b = Object.assign({}, BR_DEF, a[2], a[3], { name: a[0], cat: a[1] }); b.id = slug(a[0]);
    if (BRUSH_BY_ID[b.id]) throw new Error('Pincel repetido: ' + b.id);
    b.pv = CAT_PV[b.cat]; BRUSHES.push(b); BRUSH_BY_ID[b.id] = b;
  }
}
