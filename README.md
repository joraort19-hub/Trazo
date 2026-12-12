# Trazo, estudio de pintura

App web de dibujo y pintura para iPad con Apple Pencil. Versión 0.1.

- 160 pinceles en 10 familias: lápices, carbón y pastel, tintas, óleos, acrílico y gouache, acuarelas, aerógrafos, texturas, mezcla y borradores.
- 40 lienzos y papeles.
- Capas, deshacer y rehacer, galería con guardado automático, exportar a PNG.
- Los dibujos se guardan solo en el dispositivo; no se suben a ningún servidor.

## Instalar en el iPad

1. Abre en Safari la dirección de esta página (GitHub Pages).
2. Toca Compartir y elige "Agregar a pantalla de inicio".
3. Ábrela desde el icono: queda a pantalla completa y funciona sin conexión.

## Archivos

- `index.html`, `manifest.webmanifest`, `sw.js` e iconos: la app lista para usar.
- `fuente/`: código fuente. `python3 build.py app` vuelve a armar `index.html`.

## Licencias

La mezcla de pigmentos usa [Mixbox 2.0](https://scrtwpns.com/mixbox/), © 2022 Secret Weapons, con licencia CC BY-NC 4.0 (uso personal y no comercial). Su licencia completa está en `fuente/vendor/package/LICENSE`.
