// ---------- arranque ----------
window.__trazo = { App, UI, Painter, Stroke, sampleStroke, BRUSHES, BRUSH_BY_ID, BRUSH_CATS, SURFACES, SURFACE_BY_ID, Store, hex2rgb, pxToCanvas, brushPreview, surfaceThumb, saveDocument, openDoc, newDoc, flushSave, fitView, requestFrame,
  strokePath, quickShape, pressureMap, mkPoint, Tools, Xf, CanvasOps, Mine, Anim, Lapse, exportAs, importProject, projectBlob, zipStore, zipRead, psdBuild, gifEncode, floodFill, addText, addTemplate, TEMPLATES, FONTS, BLEND_NAMES, SURFACE_GROUPS, deliverFile, In, boot, CAT_PV, TIP_NAMES, docCanvas, crc32, d2s, s2d, pxToBlob, blobToImg, PIGMENTS, Man, MAN_POSES };
if (!window.__TEST) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
}
