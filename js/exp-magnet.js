/* OPEN LAB — Magnetic Field & Compass (two-pole bar magnet model + optional Earth field) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var PX_PER_CM = 10;           // drawing scale
  var B_EARTH = 50;             // µT, horizontal component idealised, pointing "up" (north) on screen

  OL.register({
    id: 'magnetic-field',
    section: 'Magnetism',
    title: 'Magnetic Field & Compass',
    level: 'Beginner',
    desc: 'Map the field around a bar magnet with a compass.',

    init: function (stage, ui) {
      var S = {
        mx: 0, my: 0, flip: false, strength: 0.75, earth: false,
        cx: 0, cy: 0, ang: -Math.PI / 2, angV: 0,
        showLines: true, showGrid: true, drag: null, off: { x: 0, y: 0 }, placed: false
      };
      var ML = 140, MW = 36; // magnet length / width in px

      var cv = ui.canvas(function (w, h) { if (!S.placed) place(w, h); draw(); });
      ui.hint('Drag the magnet and the compass. The compass needle swings to follow the field.');

      function place(w, h) {
        S.mx = w * 0.42; S.my = h * 0.5; S.cx = w * 0.42 + 190; S.cy = h * 0.5 - 90; S.placed = true;
        if (S.cx > w - 40) S.cx = w - 50;
      }

      /* Controls */
      ui.group('Bar magnet');
      ui.slider({ label: 'Strength', min: 0, max: 100, step: 1, value: 75, unit: '%', onInput: function (v) { S.strength = v / 100; } });
      var rowM = ui.row();
      ui.button('⇄ Flip polarity', function () { S.flip = !S.flip; }, 'btn--accent', rowM);
      ui.button('Centre', function () { place(cv.w, cv.h); }, '', rowM);

      ui.group('Show');
      ui.toggle({ label: 'Field lines', value: true, onChange: function (v) { S.showLines = v; } });
      ui.toggle({ label: 'Grid of compass needles', value: true, onChange: function (v) { S.showGrid = v; } });
      ui.toggle({ label: 'Earth’s field (≈ 50 µT, north is up)', value: false, onChange: function (v) { S.earth = v; } });
