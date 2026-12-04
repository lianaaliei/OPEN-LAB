/* OPEN LAB — Ray Optics Bench (thin lenses & mirrors, paraxial principal rays) */
(function () {
  'use strict';
  var OL = window.OpenLab;

  var ELEMENTS = {
    'convex-lens': { label: 'Convex lens', lens: true, sign: 1 },
    'concave-lens': { label: 'Concave lens', lens: true, sign: -1 },
    'concave-mirror': { label: 'Concave mirror', lens: false, sign: 1 },
    'convex-mirror': { label: 'Convex mirror', lens: false, sign: -1 },
    'plane-mirror': { label: 'Plane mirror', lens: false, sign: 0 }
  };
  var RAY_COLORS = ['#ffb547', '#4fe0c6', '#ff6fae'];

  OL.register({
    id: 'ray-optics',
    section: 'Optics',
    title: 'Ray Optics Bench',
    level: 'Intermediate',
    desc: 'Lenses and mirrors on an optical bench, with images and focal points.',

    init: function (stage, ui) {
      var S = { el: 'convex-lens', fmag: 20, d: 45, ho: 10, obj: 'arrow', drag: null, showF: true };

      var cv = ui.canvas(function () { draw(); });
      ui.hint('Drag the object along the bench. Drag its tip to change its height.');

      ui.group('Optical element');
      ui.select({
        label: 'Element', value: S.el,
        options: Object.keys(ELEMENTS).map(function (k) { return { value: k, label: ELEMENTS[k].label }; }),
        onChange: function (v) { S.el = v; sF.setDisabled(v === 'plane-mirror'); update(); }
      });
      var sF = ui.slider({ label: 'Focal length |f|', min: 5, max: 40, step: 1, value: S.fmag, unit: 'cm', onInput: function (v) { S.fmag = v; update(); } });

      ui.group('Object');
      ui.select({
        label: 'Object', value: S.obj,
        options: [{ value: 'arrow', label: 'Arrow' }, { value: 'candle', label: 'Candle' }],
        onChange: function (v) { S.obj = v; draw(); }
      });
      var sD = ui.slider({ label: 'Object distance', min: 2, max: 95, step: 0.5, value: S.d, decimals: 1, unit: 'cm', onInput: function (v) { S.d = v; update(); } });
      var sH = ui.slider({ label: 'Object height', min: 3, max: 20, step: 0.5, value: S.ho, decimals: 1, unit: 'cm', onInput: function (v) { S.ho = v; update(); } });
      ui.toggle({ label: 'Show focal points', value: true, onChange: function (v) { S.showF = v; draw(); } });
