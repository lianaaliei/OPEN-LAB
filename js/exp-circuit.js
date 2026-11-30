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
