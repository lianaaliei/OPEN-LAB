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

      ui.group('Image');
      var R = ui.readouts([
        { key: 'f', label: 'Focal length f', unit: 'cm', decimals: 1 },
        { key: 'di', label: 'Image distance', unit: 'cm', decimals: 1 },
        { key: 'm', label: 'Magnification', unit: '×', decimals: 2 },
        { key: 'hi', label: 'Image height', unit: 'cm', decimals: 1 }
      ]);
      var nature = ui.note('');
      ui.note('Solid image = real (light really meets there; a screen would show it). Dashed image = virtual (only seen by looking into the element).');

      ui.group('Results');
      ui.table({
        filename: 'ray-optics-results',
        columns: [
          { key: 'el', label: 'Element' },
          { key: 'f', label: 'f', unit: 'cm', decimals: 1 },
          { key: 'd', label: 'dₒ', unit: 'cm', decimals: 1 },
          { key: 'di', label: 'dᵢ', unit: 'cm', decimals: 1 },
          { key: 'm', label: 'm', decimals: 2 },
          { key: 'type', label: 'Image' }
        ],
        record: function () {
          var o = optics();
          return { el: ELEMENTS[S.el].label, f: o.f, d: S.d, di: o.inf ? '∞' : o.di, m: o.inf ? '∞' : o.m, type: o.desc };
        }
      });

      ui.learn({
        title: 'Lenses and mirrors',
        theory: [
          'Lenses bend (refract) light and curved mirrors reflect it so that rays from one point on an object meet again, or seem to come from, one point: the image.',
          { h: 'Thin lens / mirror equation' },
          { f: '1/f = 1/dₒ + 1/dᵢ' },
          { f: 'm = hᵢ / hₒ = −dᵢ / dₒ' },
          'Sign convention used here: f is positive for convex lenses and concave mirrors, negative for concave lenses and convex mirrors. A positive dᵢ means a real image; negative means virtual. A negative m means the image is upside down.',
          { h: 'The three principal rays' },
          { ul: ['Parallel ray: travels parallel to the axis, then passes through (or appears to come from) the focal point.', 'Central ray: through the centre of a lens goes straight on; at the vertex of a mirror it reflects at an equal angle.', 'Focal ray: passes through (or heads toward) the focal point, then leaves parallel to the axis.'] },
          { ul: ['Convex lens with the object beyond 2F: real, inverted, smaller image (a camera).', 'Object inside F: virtual, upright, magnified image (a magnifying glass).', 'Concave lenses and convex mirrors always make virtual, upright, smaller images.', 'A plane mirror makes a virtual image as far behind it as the object is in front, with m = 1.'] }
        ],
        quiz: [
          { q: 'An object is 30 cm from a convex lens with f = 10 cm. Where is the image?', options: ['7.5 cm', '15 cm', '20 cm', '30 cm'], answer: 1, why: '1/dᵢ = 1/10 − 1/30 = 2/30, so dᵢ = 15 cm (real).' },
          { q: 'What kind of image does a concave (diverging) lens always form of a real object?', options: ['Real and inverted', 'Virtual and upright, smaller', 'Virtual and magnified', 'No image at all'], answer: 1, why: 'Diverging rays only appear to meet, on the object side, closer than the object.' },
          { q: 'You stand 2 m in front of a plane mirror. How far are you from your image?', options: ['1 m', '2 m', '4 m', 'It depends on the mirror size'], answer: 2, why: 'The image is 2 m behind the mirror, so 4 m from you.' }
        ]
      });

      /* Optics */
      function optics() {
        var E = ELEMENTS[S.el], f = E.sign === 0 ? Infinity : E.sign * S.fmag, d = S.d, o = { f: f, lens: E.lens };
        var inv = (E.sign === 0 ? 0 : 1 / f) - 1 / d;
        if (Math.abs(inv) < 1e-4) { o.inf = true; o.di = Infinity; o.m = Infinity; o.desc = 'At infinity (no image)'; return o; }
        o.di = 1 / inv; o.m = -o.di / d; o.hi = o.m * S.ho; o.real = o.di > 0;
        // world position of the image: lenses put real images on the far side, mirrors on the near side
        o.xi = E.lens ? o.di : -o.di;
        var size = Math.abs(o.m) > 1.005 ? 'magnified' : Math.abs(o.m) < 0.995 ? 'smaller' : 'same size';
        o.desc = (o.real ? 'Real' : 'Virtual') + ', ' + (o.m < 0 ? 'inverted' : 'upright') + ', ' + size;
        return o;
      }
      function update() {
        var o = optics();
        R.f(o.f === Infinity ? '∞' : o.f);
        if (o.inf) { R.di('∞'); R.m('∞'); R.hi('∞'); }
        else { R.di(o.di); R.m(o.m); R.hi(o.hi); }
        nature.textContent = 'Image: ' + o.desc + '.';
        draw();
      }

      /* Layout: world in cm, element at x = 0 */
      function layout() {
        var w = cv.w, h = cv.h, ex = w * 0.56, ay = h * 0.55;
        var sc = Math.min((w - 30) / 200, (h * 0.42) / 22);
        sc = Math.max(1.5, sc);
        return { ex: ex, ay: ay, sc: sc, X: function (x) { return ex + x * sc; }, Y: function (y) { return ay - y * sc; } };
      }

      /* Dragging */
      function ptr(e) { var r = cv.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      cv.cv.addEventListener('pointerdown', function (e) {
        var p = ptr(e), L = layout(), ox = L.X(-S.d), top = L.Y(S.ho);
        if (Math.abs(p.x - ox) < 26 && p.y > top - 22 && p.y < L.ay + 26) {
          S.drag = Math.abs(p.y - top) < 18 ? 'tip' : 'body';
          cv.cv.setPointerCapture(e.pointerId); dragTo(p);
        }
      });
      cv.cv.addEventListener('pointermove', function (e) {
        var p = ptr(e);
        if (S.drag) { dragTo(p); return; }
        var L = layout(), near = Math.abs(p.x - L.X(-S.d)) < 26 && p.y > L.Y(S.ho) - 22 && p.y < L.ay + 26;
        cv.cv.style.cursor = near ? 'grab' : '';
      });
      function endDrag() { S.drag = null; }
      cv.cv.addEventListener('pointerup', endDrag);
      cv.cv.addEventListener('pointercancel', endDrag);
      function dragTo(p) {
        var L = layout();
        S.d = Math.round(OL.clamp((L.ex - p.x) / L.sc, 2, 95) * 2) / 2; sD.set(S.d);
        if (S.drag === 'tip') { S.ho = Math.round(OL.clamp((L.ay - p.y) / L.sc, 3, 20) * 2) / 2; sH.set(S.ho); }
        update();
      }

      /* Drawing */
      function draw() {
        var c = cv.ctx, w = cv.w, h = cv.h, L = layout(), o = optics(), E = ELEMENTS[S.el];
        c.fillStyle = '#0b1020'; c.fillRect(0, 0, w, h);
        // bench grid every 10 cm
        c.font = '10px ui-monospace, Menlo, monospace'; c.textAlign = 'center';
        for (var x = -200; x <= 200; x += 10) {
          var X = L.X(x); if (X < 0 || X > w) continue;
          c.strokeStyle = x === 0 ? 'rgba(147,160,196,0.18)' : 'rgba(147,160,196,0.07)';
          c.beginPath(); c.moveTo(X, 0); c.lineTo(X, h); c.stroke();
          if (x % 20 === 0) { c.fillStyle = 'rgba(147,160,196,0.55)'; c.fillText(String(x), X, h - 8); }
        }
        c.fillStyle = 'rgba(147,160,196,0.55)'; c.textAlign = 'right'; c.fillText('cm', w - 6, h - 20);
        // optical axis
        c.strokeStyle = 'rgba(230,236,255,0.45)'; c.lineWidth = 1; c.setLineDash([8, 4, 2, 4]);
        c.beginPath(); c.moveTo(0, L.ay); c.lineTo(w, L.ay); c.stroke(); c.setLineDash([]);
        if (S.showF && E.sign !== 0) focalMarks(c, L, o);
        drawRays(c, L, o);
        drawElement(c, L, E);
        drawThing(c, L.X(-S.d), L.ay, S.ho * L.sc, false);
        if (!o.inf) drawThing(c, L.X(o.xi), L.ay, o.hi * L.sc, !o.real);
        // labels
        c.font = '600 12px system-ui, sans-serif'; c.textAlign = 'left'; c.fillStyle = '#e6ecff';
        c.fillText(E.label + (E.sign ? '  f = ' + OL.fmt(o.f, 0) + ' cm' : ''), 12, 20);
        c.fillStyle = o.inf ? '#93a0c4' : o.real ? '#4fe0c6' : '#b98bff';
        c.fillText('Image: ' + o.desc, 12, 38);
      }
      function focalMarks(c, L, o) {
        var f = Math.abs(o.f), pts = o.lens ? [[-f, 'F'], [f, 'F′'], [-2 * f, '2F'], [2 * f, '2F′']] : [[-o.f, 'F'], [-2 * o.f, 'C']];
        c.font = '600 11px system-ui, sans-serif'; c.textAlign = 'center';
        pts.forEach(function (p) {
          var X = L.X(p[0]);
          c.fillStyle = p[1].indexOf('F') === 0 ? '#ffd84d' : 'rgba(255,216,77,0.55)';
          c.beginPath(); c.arc(X, L.ay, 3.5, 0, 7); c.fill();
          c.fillText(p[1], X, L.ay + 18);
        });
      }
      function drawRays(c, L, o) {
        var P = [-S.d, S.ho], hits;
        if (o.lens) hits = [S.ho, 0, Math.abs(S.d - o.f) > 0.3 ? -o.f * S.ho / (S.d - o.f) : null];
        else if (o.f === Infinity) hits = [S.ho, 0, S.ho / 2];
        else hits = [S.ho, 0, Math.abs(S.d - o.f) > 0.3 ? -o.f * S.ho / (S.d - o.f) : null];
        var big = 4000;
        hits.forEach(function (yk, i) {
          if (yk == null || Math.abs(yk) > 60) return;
          var col = RAY_COLORS[i], H = [0, yk], dir;
          c.strokeStyle = col; c.lineWidth = 1.6; c.globalAlpha = 0.95;
          // incoming
          line(c, L, P, H, false);
          // for lens focal ray when object is inside F, show the construction line back to F
          if (i === 2 && o.f !== Infinity && S.d < o.f) { c.globalAlpha = 0.45; line(c, L, [-o.f, 0], P, true); c.globalAlpha = 0.95; }
          if (o.inf) {
            dir = o.lens ? [S.d, -S.ho] : [-S.d, -S.ho];
          } else if (o.real) {
            dir = [o.xi - H[0], o.hi - H[1]];
          } else {
            dir = [H[0] - o.xi, H[1] - o.hi];
            c.globalAlpha = 0.5; line(c, L, [o.xi, o.hi], H, true); c.globalAlpha = 0.95;
          }
          // make sure outgoing light travels the right way (right for lenses, left for mirrors)
          if ((o.lens && dir[0] < 0) || (!o.lens && dir[0] > 0)) { dir[0] = -dir[0]; dir[1] = -dir[1]; }
          var n = Math.hypot(dir[0], dir[1]) || 1;
          var end = [H[0] + (dir[0] / n) * big, H[1] + (dir[1] / n) * big];
