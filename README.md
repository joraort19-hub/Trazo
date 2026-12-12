# Trazo, estudio de pintura

App web de dibujo y pintura para iPad con Apple Pencil. Versión 0.3.

## Qué trae

- **Lápiz preciso**: la marca aparece al tocar, las líneas finas se ven completas, el trazo termina justo donde se levanta el lápiz. Calibración guiada de la presión, inclinación, giro del lápiz, estabilizador, formas perfectas al mantener el lápiz quieto, regla (recta, paralelas, círculo, fuga), retoque del último trazo y rechazo de la mano apoyada. Gestos y función del dedo configurables.
- **186 pinceles** en 12 familias (lápices, carbón y pastel, tintas, óleos, cerdas, acrílico y gouache, acuarelas, aerógrafos, texturas, estampados y tramas, mezcla y borradores), con favoritos, recientes, buscador, pinceles propios y puntas hechas con una imagen.
- **40 lienzos y papeles**, más superficies propias a partir de una foto.
- **Pintura**: mezcla de pigmentos, pintar sobre seco, secado gradual, pincel de dos colores y de doble punta, goteo, acuarela sobre papel húmedo, reservas, licuar, clonar y materiales por capa (oro, plata, nácar, purpurina).
- **Capas** con 14 modos de fusión, máscaras, recorte, bloqueo de transparencia, capas de ajuste y estilos (contorno, sombra, resplandor).
- **Edición**: selección (rectángulo, lazo, varita, borde suave, expandir, contraer, por color), mover, centrar y distorsionar en perspectiva, copiar y pegar, texto que se puede volver a editar (curvo y con contorno), relleno y degradados.
- **Color**: segundo color, armonías, gamas, paletas de maestros y paleta limitada, cuentagotas con promedio, vista de valores, de daltonismo y «como impreso», niveles, curvas, balance, reemplazar color y mapa de degradado.
- **Composición y práctica**: simetría, cuadrícula, perspectiva, guías de composición (tercios, áurea, espiral, diagonales, triángulos, centro), método de cuadrícula con casillas numeradas, calco, ventana de referencia (espejo, grises, cuadrícula, zoom, tomar color), guías de personaje, maniquí articulado y diez ejercicios guiados, siete con puntuación.
- **Acabado**: luz ajustable sobre el relieve (puede seguir la inclinación del iPad), barniz, viñeta, grano, envejecido, craquelado y marco.
- **Animación** cuadro a cuadro con papel cebolla y duración por cuadro; sale en GIF, vídeo u hoja de sprites.
- **Exportar**: PNG (con relieve, plano o transparente), JPG, PSD con capas, un PNG por capa, PDF para imprimir (a la medida, A4, A3 o carta, con marcas de corte), firma automática, varios dibujos en un ZIP, copia de seguridad `.trazo.zip` y vídeo acelerado del proceso.
- **Organización**: galería con búsqueda, carpetas, etiquetas, orden y duplicar; cuaderno de varias páginas; historial con nombre en cada paso y versiones guardadas.
- **Interfaz**: tema oscuro o crema, tamaño de letra ajustable, modo zurdo, botones grandes, ocultar la interfaz y ayuda con buscador dentro de la app.
- Los dibujos se guardan solos, por zonas y en segundo plano, y solo en el dispositivo; no se suben a ningún servidor.

## Límites conocidos

- Las capas ocupan memoria completa (solo el guardado va por zonas).
- Deformar: solo por las cuatro esquinas, sin malla. Alinear: solo centrar en el lienzo.
- Los estilos de capa no se actualizan solos si el dibujo cambia.
- El PDF va en color RGB, sin CMYK ni sangrado.
- Pendiente: tinta vectorial editable, grupos de capas, menú rápido configurable y lienzo A3 a 300 ppp.

## Instalar en el iPad

1. Abre en Safari la dirección de esta página (GitHub Pages).
2. Toca Compartir y elige "Agregar a pantalla de inicio".
3. Ábrela desde el icono: queda a pantalla completa y funciona sin conexión.

Si ya la tenías instalada, ábrela con conexión y ciérrala una vez: al volver a abrirla ya es la versión nueva.

## Archivos

- `index.html`, `manifest.webmanifest`, `sw.js` e iconos: la app lista para usar.
- `fuente/`: código fuente. Dentro de esa carpeta, `python3 build.py app` vuelve a armar la app en `fuente/dist/`.
- `fuente/pruebas/`: batería de comprobaciones automáticas con Playwright. `python3 battery.py chrome` y `python3 battery.py webkit` la ejecutan en cada motor; `python3 battery.py total` suma los dos resultados. Los últimos informes están en `informe.txt`, `informe_chrome.txt` e `informe_webkit.txt`.

Las pruebas simulan el lápiz con eventos y corren en una computadora: no sustituyen la prueba en el iPad con el Apple Pencil.

## Licencias

La mezcla de pigmentos usa [Mixbox 2.0](https://scrtwpns.com/mixbox/), © 2022 Secret Weapons, con licencia CC BY-NC 4.0 (uso personal y no comercial). Su licencia completa está en `fuente/vendor/package/LICENSE`.
