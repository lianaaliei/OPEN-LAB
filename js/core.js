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
