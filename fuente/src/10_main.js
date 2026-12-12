// ---------- arranque ----------
window.__trazo = { App, UI, Painter, Stroke, sampleStroke, BRUSHES, BRUSH_BY_ID, BRUSH_CATS, SURFACES, SURFACE_BY_ID, Store, hex2rgb, pxToCanvas, brushPreview, surfaceThumb, saveDocument, openDoc, newDoc, flushSave, fitView, requestFrame };
if (!window.__TEST) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
}
