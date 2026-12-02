/* OPEN LAB — Electromagnet (solenoid field, compass, paperclips) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var MU0 = 4 * Math.PI * 1e-7, LEN = 0.1, EARTH = 50, AC_HZ = 0.5, BSAT = 1800;

  OL.register({
    id: 'electromagnet',
    section: 'Magnetism',
    title: 'Electromagnet',
    level: 'Intermediate',
    desc: 'Turns, current and field strength of a coil.',

    init: function (stage, ui) {
      var S = {
        src: 'dc', N: 100, I: 2, iron: false, rev: false, t: 0, flow: 0, lines: true,
        comp: { x: null, y: null, ang: -Math.PI / 2, w: 0 }, drag: false, cache: null, clips: [], hist: [], gTick: 0
      };
      for (var k = 0; k < 8; k++) S.clips.push({ k: k, x: null, y: null, rot: (k * 37 % 60 - 30) * Math.PI / 180, held: false });

      var cv = ui.canvas(function () { S.cache = null; draw(); });
      ui.hint('Drag the compass around the coil to explore the field.');

      ui.group('Power source');
      ui.select({ label: 'Source', value: 'dc', options: [{ value: 'dc', label: 'Battery (DC)' }, { value: 'ac', label: 'AC supply (slowed to 0.5 Hz)' }], onChange: function (v) { S.src = v; S.cache = null; tRev.el.style.opacity = v === 'dc' ? 1 : 0.4; } });
      ui.slider({ label: 'Current (peak for AC)', min: 0, max: 5, step: 0.1, value: S.I, decimals: 1, unit: 'A', onInput: function (v) { S.I = v; S.cache = null; } });
      var tRev = ui.toggle({ label: 'Reverse battery', value: false, onChange: function (v) { S.rev = v; S.cache = null; } });

      ui.group('Coil');
      ui.slider({ label: 'Turns of wire', min: 10, max: 200, step: 10, value: S.N, onInput: function (v) { S.N = v; S.cache = null; } });
      ui.toggle({ label: 'Iron core', value: false, onChange: function (v) { S.iron = v; S.cache = null; } });
      ui.toggle({ label: 'Field lines', value: true, onChange: function (v) { S.lines = v; } });

      ui.group('Field');
      var R = ui.readouts([
        { key: 'Bc', label: 'B at coil centre', unit: 'mT', decimals: 2 },
        { key: 'Bp', label: 'B at compass', unit: 'μT', decimals: 1 },
        { key: 'clips', label: 'Paperclips held', unit: '', decimals: 0 },
        { key: 'pole', label: 'North pole', unit: '', decimals: 0 }
      ]);
      ui.note('The compass also feels Earth’s field (about 50 μT, pointing up the screen). Far from the coil, Earth wins.');
      var graph = ui.graph({ title: 'Field at centre vs time', series: [{ color: '#ff6fae' }], xLabel: 't (s)', yLabel: 'B (mT)', height: 110, xMin: 6 });

      ui.group('Results');
      ui.table({
        filename: 'electromagnet-results',
        columns: [
          { key: 'src', label: 'Source' }, { key: 'N', label: 'Turns', decimals: 0 }, { key: 'I', label: 'Current', unit: 'A', decimals: 1 },
          { key: 'core', label: 'Core' }, { key: 'B', label: 'B centre', unit: 'mT', decimals: 2 }, { key: 'clips', label: 'Clips', decimals: 0 }
        ],
        record: function () { return { src: S.src.toUpperCase(), N: S.N, I: S.I, core: S.iron ? 'Iron' : 'Air', B: Bpeak(), clips: clipTarget() }; }
      });
