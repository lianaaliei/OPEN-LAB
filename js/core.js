/* OPEN LAB core: registry, UI helpers, router, home grid. */
(function () {
  'use strict';

  var OL = (window.OpenLab = { experiments: {} });

  OL.sections = [
    { name: 'Mechanics', color: '#5b9bff' },
    { name: 'Electricity', color: '#ffb547' },
    { name: 'Magnetism', color: '#ff6fae' },
    { name: 'Optics', color: '#b98bff' },
    { name: 'Thermodynamics', color: '#ff7a59' },
    { name: 'Modern Physics', color: '#4fe0c6' },
    { name: 'Waves & Sound', color: '#56c8ff' },
    { name: 'Chemistry', color: '#5be38b' },
    { name: 'Astronomy', color: '#ffd84d' }
  ];

  OL.planned = [
    ['projectile', 'Mechanics', 'Projectile Motion', 'Beginner', 'Fire a cannon on Earth, the Moon, Mars or Jupiter and measure range, height and flight time.'],
    ['pendulum', 'Mechanics', 'Pendulum Lab', 'Beginner', 'Change length, mass and gravity to see what sets a pendulum’s period.'],
    ['springs', 'Mechanics', 'Springs & Hooke’s Law', 'Beginner', 'Hang masses on springs and find the spring constant from stretch.'],
    ['collisions', 'Mechanics', 'Collisions', 'Intermediate', 'Elastic and inelastic collisions with momentum and energy meters.'],
    ['inclined-plane', 'Mechanics', 'Inclined Plane', 'Intermediate', 'Forces, friction and acceleration on a ramp.'],
    ['circuit', 'Electricity', 'Circuit Construction Kit', 'Beginner', 'Build circuits with batteries, bulbs, resistors, switches and meters.'],
    ['ohms-law', 'Electricity', 'Ohm’s Law', 'Beginner', 'See how voltage and resistance set the current: V = I·R.'],
    ['magnetic-field', 'Magnetism', 'Magnetic Field & Compass', 'Beginner', 'Map the field around a bar magnet with a compass.'],
    ['faraday', 'Magnetism', 'Faraday’s Law', 'Intermediate', 'Move a magnet through a coil and light a bulb with induced current.'],
    ['electromagnet', 'Magnetism', 'Electromagnet', 'Intermediate', 'Turns, current and field strength of a coil.'],
    ['ray-optics', 'Optics', 'Ray Optics Bench', 'Intermediate', 'Lenses and mirrors on an optical bench, with images and focal points.'],
    ['snell', 'Optics', 'Snell’s Law & Refraction', 'Beginner', 'Bend light between media and find the critical angle.'],
    ['double-slit', 'Optics', 'Double-Slit Interference', 'Advanced', 'Wavelength, slit spacing and fringe patterns.'],
    ['states-of-matter', 'Thermodynamics', 'States of Matter', 'Beginner', 'Heat and cool particles through solid, liquid and gas.'],
    ['ideal-gas', 'Thermodynamics', 'Ideal Gas Law', 'Intermediate', 'Pressure, volume and temperature in a box of particles: PV = nRT.'],
    ['heat-transfer', 'Thermodynamics', 'Heat Transfer', 'Intermediate', 'Conduction, convection and radiation between objects.'],
    ['photoelectric', 'Modern Physics', 'Photoelectric Effect', 'Advanced', 'Shine light on metals and measure electron energies.'],
    ['radioactive-decay', 'Modern Physics', 'Radioactive Decay', 'Intermediate', 'Watch nuclei decay and measure half-life.'],
    ['bohr-atom', 'Modern Physics', 'Bohr Atom & Spectra', 'Advanced', 'Electron jumps in hydrogen and the lines they emit.'],
    ['blackbody', 'Modern Physics', 'Blackbody Radiation', 'Advanced', 'Temperature, peak wavelength and the color of hot objects.'],
    ['wave-string', 'Waves & Sound', 'Wave on a String', 'Beginner', 'Amplitude, frequency, damping and standing waves.'],
    ['doppler', 'Waves & Sound', 'Doppler Effect', 'Intermediate', 'A moving source and the pitch you hear.'],
    ['ph-scale', 'Chemistry', 'pH Scale', 'Beginner', 'Test everyday liquids and dilute them with water.'],
    ['reaction-rates', 'Chemistry', 'Reaction Rates', 'Intermediate', 'Temperature, concentration and collisions that make reactions go.'],
    ['gravity-orbits', 'Astronomy', 'Gravity & Orbits', 'Beginner', 'Sun, Earth and Moon: change masses and watch orbits change.']
  ].map(function (p) { return { id: p[0], section: p[1], title: p[2], level: p[3], desc: p[4] }; });

  /* ---------- helpers ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  OL.el = el;
  OL.fmt = function (v, d) {
    if (v == null || !isFinite(v)) return '—';
    return Number(v).toFixed(d == null ? 2 : d);
  };
  OL.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  OL.dpr = function () { return Math.min(2, window.devicePixelRatio || 1); };
  var SVGNS = 'http://www.w3.org/2000/svg';
  function svgIcon(paths, vb) {
    var s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', vb || '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    paths.forEach(function (d) {
      var p = document.createElementNS(SVGNS, 'path');
      p.setAttribute('d', d);
      s.appendChild(p);
    });
    return s;
  }
  var ICON_PLAY = ['M7 4.5v15l12-7.5z'], ICON_PAUSE = ['M6 4h4v16H6zM14 4h4v16h-4z'], ICON_RESET = ['M12 5a7 7 0 1 1-6.6 4.7l1.9.6A5 5 0 1 0 12 7v3L7.5 6 12 2z'];

  var toastTimer;
  OL.toast = function (msg) {
    var t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 2200);
  };

  /* ---------- progress (stored only on this device) ---------- */
  var PKEY = 'openlab-progress-v1', memStore = null;
  function blankProgress() { return { version: 1, visited: {}, trials: {}, quiz: {} }; }
  OL.progress = {
    load: function () {
      var raw = null;
      try { raw = window.localStorage.getItem(PKEY); } catch (e) { raw = memStore; }
      try { var p = raw ? JSON.parse(raw) : null; if (p && p.visited && p.trials && p.quiz) return p; } catch (e) { /* corrupt */ }
      return blankProgress();
    },
    save: function (p) {
      var s = JSON.stringify(p);
      try { window.localStorage.setItem(PKEY, s); } catch (e) { memStore = s; }
    },
    update: function (fn) { var p = OL.progress.load(); fn(p); OL.progress.save(p); },
    reset: function () { OL.progress.save(blankProgress()); },
    isComplete: function (p, id) { return !!(p.trials[id] && p.quiz[id]); },
    blank: blankProgress
  };

  OL.register = function (def) {
    OL.experiments[def.id] = def;
    if (started) renderHome();
  };

  /* ---------- UI factory handed to experiments ---------- */
  function makeUI(stage, panel) {
    var cleanups = [], target = panel, ui = { stage: stage, panel: panel };
    function add(n) { target.appendChild(n); return n; }
    ui.onDestroy = function (f) { cleanups.push(f); };
    ui._destroy = function () { cleanups.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); cleanups = []; };
    ui.into = function (node) { target = node; return node; };

    ui.group = function (title) {
      var g = el('section', 'ctl-group');
      if (title) g.appendChild(el('h3', 'ctl-title', title));
      panel.appendChild(g);
      target = g;
      return g;
    };
    ui.note = function (text) { return add(el('p', 'ctl-note', text)); };
    ui.row = function () { return add(el('div', 'ctl-row')); };
    ui.button = function (label, onClick, cls, parent) {
      var b = el('button', 'btn ' + (cls || ''), label);
      b.type = 'button';
      b.addEventListener('click', onClick);
      (parent || target).appendChild(b);
      return b;
    };

    ui.slider = function (o) {
      var wrap = el('div', 'ctl'), row = el('div', 'ctl__row'), id = 'sl-' + Math.random().toString(36).slice(2, 8);
      var lab = el('label', null, o.label); lab.htmlFor = id;
      var out = el('span', 'ctl__val');
      var inp = el('input'); inp.type = 'range'; inp.id = id;
      inp.min = o.min; inp.max = o.max; inp.step = o.step || 1; inp.value = o.value;
      row.appendChild(lab); row.appendChild(out); wrap.appendChild(row); wrap.appendChild(inp);
      function show() {
        var v = parseFloat(inp.value);
        out.textContent = (o.format ? o.format(v) : OL.fmt(v, o.decimals == null ? 0 : o.decimals)) + (o.unit ? ' ' + o.unit : '');
        inp.style.setProperty('--fill', ((v - o.min) / (o.max - o.min)) * 100 + '%');
      }
      inp.addEventListener('input', function () { show(); if (o.onInput) o.onInput(parseFloat(inp.value)); });
      show();
      add(wrap);
      return {
        el: wrap, input: inp,
        get: function () { return parseFloat(inp.value); },
        set: function (v, fire) { inp.value = v; show(); if (fire && o.onInput) o.onInput(parseFloat(inp.value)); },
        setDisabled: function (b) { inp.disabled = b; wrap.style.opacity = b ? 0.5 : 1; }
      };
    };

    ui.select = function (o) {
      var wrap = el('div', 'ctl'), id = 'se-' + Math.random().toString(36).slice(2, 8);
      var lab = el('label', 'ctl__row', o.label); lab.htmlFor = id;
      var s = el('select'); s.id = id;
      o.options.forEach(function (op) {
        var opt = el('option', null, op.label); opt.value = op.value; s.appendChild(opt);
      });
      s.value = o.value;
      s.addEventListener('change', function () { if (o.onChange) o.onChange(s.value); });
      wrap.appendChild(lab); wrap.appendChild(s); add(wrap);
      return { el: wrap, get: function () { return s.value; }, set: function (v) { s.value = v; } };
    };

    ui.toggle = function (o) {
      var lab = el('label', 'toggle ctl'), txt = el('span', null, o.label);
      var inp = el('input'); inp.type = 'checkbox'; inp.checked = !!o.value;
      var tr = el('span', 'toggle__track');
      lab.appendChild(txt); lab.appendChild(inp); lab.appendChild(tr);
      inp.addEventListener('change', function () { if (o.onChange) o.onChange(inp.checked); });
      add(lab);
      return { el: lab, get: function () { return inp.checked; }, set: function (v) { inp.checked = !!v; } };
    };
