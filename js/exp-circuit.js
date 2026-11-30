/* OPEN LAB — Circuit Construction Kit (DC) */
(function () {
  'use strict';
  var OL = window.OpenLab;

  var TYPES = {
    battery: { label: 'Battery', len: 110, value: 9, min: 0, max: 24, step: 0.5, unit: 'V', name: 'Voltage' },
    resistor: { label: 'Resistor', len: 110, value: 10, min: 1, max: 200, step: 1, unit: 'Ω', name: 'Resistance' },
    bulb: { label: 'Bulb', len: 110, value: 10, min: 1, max: 100, step: 1, unit: 'Ω', name: 'Resistance' },
    switch: { label: 'Switch', len: 100 },
    wire: { label: 'Wire', len: 100 },
    ammeter: { label: 'Ammeter', len: 100 },
    voltmeter: { label: 'Voltmeter', len: 100 }
  };
  var R_WIRE = 1e-3, R_INT = 0.02, R_VM = 1e9, GMIN = 1e-9, SNAP = 22, SHORT_A = 30;

  /* Solve A x = b by Gaussian elimination with partial pivoting */
  function gauss(A, b) {
    var n = b.length, i, j, k;
    for (i = 0; i < n; i++) {
      var p = i, mx = Math.abs(A[i][i]);
      for (k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > mx) { mx = Math.abs(A[k][i]); p = k; }
      if (mx < 1e-15) return null;
      if (p !== i) { var t = A[i]; A[i] = A[p]; A[p] = t; var tb = b[i]; b[i] = b[p]; b[p] = tb; }
      for (k = i + 1; k < n; k++) {
        var f = A[k][i] / A[i][i];
        if (!f) continue;
        for (j = i; j < n; j++) A[k][j] -= f * A[i][j];
        b[k] -= f * b[i];
      }
    }
    var x = new Array(n);
    for (i = n - 1; i >= 0; i--) {
      var s = b[i];
      for (j = i + 1; j < n; j++) s -= A[i][j] * x[j];
      x[i] = s / A[i][i];
    }
    return x;
  }

  var S;

  OL.register({
    id: 'circuit',
    section: 'Electricity',
    title: 'Circuit Construction Kit',
    level: 'Beginner',
    desc: 'Build circuits with batteries, bulbs, resistors, switches and meters.',

    init: function (stage, ui) {
      S = { nodes: {}, parts: [], nid: 1, pid: 1, sel: null, drag: null, values: true, short: false, time: 0 };
      var cv = ui.canvas(function () { clampAll(); draw(); });
      var banner = ui.banner();
      ui.hint('Drag parts to move. Drag an end onto another end to connect. Tap a part to edit it.');

      /* ---------- model ---------- */
      function node(x, y) { var id = 'n' + S.nid++; S.nodes[id] = { id: id, x: x, y: y }; return id; }
      function addPart(type, x1, y1, x2, y2, value) {
        var t = TYPES[type], p = { id: 'p' + S.pid++, type: type, n1: node(x1, y1), n2: node(x2, y2), value: value != null ? value : t.value, closed: true, I: 0, V: 0, phase: 0 };
        S.parts.push(p);
        return p;
      }
      function degree(nid) { var d = 0; S.parts.forEach(function (p) { if (p.n1 === nid) d++; if (p.n2 === nid) d++; }); return d; }
      function gcNodes() {
        var used = {};
        S.parts.forEach(function (p) { used[p.n1] = used[p.n2] = 1; });
        Object.keys(S.nodes).forEach(function (k) { if (!used[k]) delete S.nodes[k]; });
      }
      function neighbours(nid) {
        var out = {};
        S.parts.forEach(function (p) { if (p.n1 === nid) out[p.n2] = 1; if (p.n2 === nid) out[p.n1] = 1; });
        return out;
      }
      function tryMerge(nid) {
        var a = S.nodes[nid]; if (!a) return false;
        var nb = neighbours(nid), best = null, bd = SNAP;
        Object.keys(S.nodes).forEach(function (k) {
          if (k === nid || nb[k]) return;
          var b = S.nodes[k], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < bd) { bd = d; best = k; }
        });
        if (!best) return false;
        S.parts.forEach(function (p) { if (p.n1 === nid) p.n1 = best; if (p.n2 === nid) p.n2 = best; });
        delete S.nodes[nid];
        return true;
      }
      function detach(p) {
        ['n1', 'n2'].forEach(function (k) {
          var nid = p[k];
          if (degree(nid) > 1) {
            var n = S.nodes[nid], o = S.nodes[k === 'n1' ? p.n2 : p.n1];
            var dx = o.x - n.x, dy = o.y - n.y, d = Math.hypot(dx, dy) || 1;
            p[k] = node(n.x + (dx / d) * 18, n.y + (dy / d) * 18);
          }
        });
      }
      function removePart(p) {
        S.parts = S.parts.filter(function (q) { return q !== p; });
        if (S.sel === p) S.sel = null;
        gcNodes(); solve(); renderSel();
      }

      /* ---------- Modified Nodal Analysis ---------- */
      function solve() {
        var ids = Object.keys(S.nodes), idx = {}, i;
        ids.forEach(function (k, n) { idx[k] = n - 1; }); // first node is ground (-1)
        var nN = ids.length - 1, srcs = S.parts.filter(function (p) { return p.type === 'battery'; });
        var n = nN + srcs.length;
        S.parts.forEach(function (p) { p.I = 0; p.V = 0; });
        S.short = false;
        if (n <= 0) { renderMeters(); return; }
        var A = [], b = [];
        for (i = 0; i < n; i++) { A.push(new Float64Array(n)); b.push(0); }
        for (i = 0; i < nN; i++) A[i][i] += GMIN;
        function stamp(a, c, G) {
          if (a >= 0) A[a][a] += G;
          if (c >= 0) A[c][c] += G;
          if (a >= 0 && c >= 0) { A[a][c] -= G; A[c][a] -= G; }
        }
        S.parts.forEach(function (p) {
          var R = resistance(p);
          if (R != null) stamp(idx[p.n1], idx[p.n2], 1 / R);
        });
        srcs.forEach(function (p, k) {
