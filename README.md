# Trazo, estudio de pintura

App web de dibujo y pintura para iPad con Apple Pencil. Versión 0.2.

## Qué trae

- **Lápiz preciso**: la marca aparece al tocar, las líneas finas se ven completas, el trazo termina justo donde se levanta el lápiz, curva de presión ajustable, inclinación, estabilizador de cuerda, adelanto del trazo, formas perfectas al mantener el lápiz quieto y rechazo de la mano apoyada. El panel «Lápiz y precisión» mide en vivo cómo responde el lápiz.
- **160 pinceles** en 10 familias (lápices, carbón y pastel, tintas, óleos, acrílico y gouache, acuarelas, aerógrafos, texturas, mezcla y borradores), con favoritos, recientes, buscador, pinceles propios y puntas hechas con una imagen.
- **40 lienzos y papeles**, más superficies propias a partir de una foto.
- **Capas** con 14 modos de fusión, máscaras, recorte a la capa de abajo y bloqueo de transparencia.
- **Herramientas**: relleno con tolerancia y cierre de huecos, degradados, selección (rectángulo, lazo, varita), mover y transformar, texto, importar imagen, ventana de referencia, guías de personaje y maniquí articulado.
- **Ayudas**: simetría (vertical, horizontal, en cuatro, radial), cuadrícula y perspectiva, vista en espejo.
- **Pintura**: mezcla de pigmentos, pintar sobre seco, pincel de dos colores, goteo, acuarela sobre papel húmedo.
- **Color**: segundo color, armonías, mezcla de pigmento entre dos colores, paletas guardadas y paleta desde una foto.
- **Acabado**: luz ajustable sobre el relieve, barniz, viñeta, grano, envejecido, craquelado y marco.
- **Lienzo**: girar, voltear, recortar, cambiar tamaño y tamaños para imprimir (A4, Carta, A5 a 300 ppp; A3 a 200 ppp).
- **Animación** cuadro a cuadro con papel cebolla, exportable a GIF o vídeo.
- **Exportar**: PNG (con relieve, plano o transparente), JPG, PSD con capas, un PNG por capa, copia de seguridad `.trazo.zip` y vídeo acelerado del proceso.
- **Interfaz**: modo zurdo, botones grandes y ocultar la interfaz.
- Los dibujos se guardan solo en el dispositivo; no se suben a ningún servidor.

## Pendiente

Tinta vectorial editable, grupos de capas, menú rápido configurable y lienzo A3 a 300 ppp.

## Instalar en el iPad

1. Abre en Safari la dirección de esta página (GitHub Pages).
2. Toca Compartir y elige "Agregar a pantalla de inicio".
3. Ábrela desde el icono: queda a pantalla completa y funciona sin conexión.

Si ya la tenías instalada, ábrela con conexión y ciérrala una vez: al volver a abrirla ya es la versión nueva.

## Archivos

- `index.html`, `manifest.webmanifest`, `sw.js` e iconos: la app lista para usar.
- `fuente/`: código fuente. `python3 build.py app` vuelve a armar `index.html`.
- `fuente/pruebas/`: batería de comprobaciones automáticas (`python3 battery.py`, con Chrome y Playwright) y su último informe en `informe.txt`.

## Licencias

La mezcla de pigmentos usa [Mixbox 2.0](https://scrtwpns.com/mixbox/), © 2022 Secret Weapons, con licencia CC BY-NC 4.0 (uso personal y no comercial). Su licencia completa está en `fuente/vendor/package/LICENSE`.
