// Le Chatelier simulation. Copyright Interactive Web Designing Pvt. Ltd.
// All species are gases in a closed container of volume V.
(function () {
  'use strict';

  function canvasBg() {
    return getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim() || '#0b0b0b';
  }

  var canvas = document.getElementById('sim');
  var ctx = canvas.getContext('2d');
  var W = 800;
  var H = 450;
  canvas.width = W * 2;
  canvas.height = H * 2;
  ctx.scale(2, 2);

  var SIGN = [-1, -1, 1, 1];
  var COLORS = ['#ffffff', '#9ca3af', '#7dd3fc', '#6ee7b7'];
  var FALLBACK = ['A', 'B', 'C', 'D'];
  var T0 = 500;
  var GAS = 8.314;
  var RATE = 1.4;
  var WINDOW = 20;
  var SUB = '₀₁₂₃₄₅₆₇₈₉';

  var PRESETS = {
    haber: { co: [1, 3, 2, 0], nm: ['N2', 'H2', 'NH3', ''], mo: [1, 3, 0, 0], dh: -92, k0: 0.5 },
    contact: { co: [2, 1, 2, 0], nm: ['SO2', 'O2', 'SO3', ''], mo: [2, 1, 0, 0], dh: -198, k0: 2 },
    no: { co: [1, 1, 2, 0], nm: ['N2', 'O2', 'NO', ''], mo: [1, 1, 0, 0], dh: 180, k0: 0.1 },
    pcl5: { co: [1, 0, 1, 1], nm: ['PCl5', '', 'PCl3', 'Cl2'], mo: [1, 0, 0, 0], dh: 88, k0: 0.5 },
    hi: { co: [1, 1, 2, 0], nm: ['H2', 'I2', 'HI', ''], mo: [1, 1, 0, 0], dh: -10, k0: 50 }
  };

  var running = false;
  var loopId = 0;
  var eq = null;
  var valid = true;
  var n = [0, 0, 0, 0];
  var hist = [];
  var t = 0;
  var acc = 0;

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function hud(lines, right) {
    ctx.save();
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    var pad = 10;
    var lh = 22;
    var w = 0;
    lines.forEach(function (l) { w = Math.max(w, ctx.measureText(l).width); });
    var bw = w + pad * 2;
    var bh = lines.length * lh + pad * 2 - 4;
    var bx = right ? W - bw - 14 : 14;
    roundRect(bx, 14, bw, bh, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    lines.forEach(function (l, i) { ctx.fillText(l, bx + pad, 14 + pad - 2 + i * lh); });
    ctx.restore();
  }

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function byId(id) { return document.getElementById(id); }
  function setText(id, text) { byId(id).textContent = text; }

  function num(id, fallback) {
    var v = parseFloat(byId(id).value);
    return isFinite(v) ? v : fallback;
  }

  function val(id) {
    var range = byId(id);
    var v = parseFloat(byId(id + '-num').value);
    if (!isFinite(v)) return parseFloat(range.value);
    return clamp(v, parseFloat(range.min), parseFloat(range.max));
  }

  function setValue(id, v) {
    byId(id).value = v;
    byId(id + '-num').value = v;
  }

  function sub(name) {
    return name.replace(/([A-Za-z)])([0-9]+)/g, function (m, a, d) {
      return a + d.split('').map(function (x) { return SUB.charAt(+x); }).join('');
    });
  }

  function fmt(x) {
    if (!isFinite(x)) return '–';
    var a = Math.abs(x);
    if (a === 0) return '0';
    if (a >= 1000 || a < 0.001) return x.toExponential(2);
    return x.toPrecision(3);
  }

  function readEq() {
    var nu = [];
    var names = [];
    var init = [];
    for (var i = 0; i < 4; i++) {
      var c = Math.round(parseFloat(byId('co-' + i).value));
      if (!isFinite(c) || c < 0) c = 0;
      if (c > 6) c = 6;
      nu.push(c);
      var nm = byId('nm-' + i).value.trim();
      names.push(nm || FALLBACK[i]);
      var m = parseFloat(byId('mo-' + i).value);
      if (!isFinite(m) || m < 0) m = 0;
      init.push(c > 0 ? m : 0);
    }
    return { nu: nu, names: names, init: init, dh: num('dh', 0), k0: Math.max(num('k0', 1), 1e-9) };
  }

  function equationText() {
    var left = [];
    var right = [];
    for (var i = 0; i < 4; i++) {
      if (eq.nu[i] === 0) continue;
      var part = (eq.nu[i] > 1 ? eq.nu[i] : '') + sub(eq.names[i]);
      if (SIGN[i] < 0) left.push(part); else right.push(part);
    }
    return left.join(' + ') + ' ⇌ ' + right.join(' + ');
  }

  function heatText() {
    if (eq.dh < 0) return 'Exothermic (ΔH = ' + eq.dh + ' kJ). Heat is released going forward.';
    if (eq.dh > 0) return 'Endothermic (ΔH = +' + eq.dh + ' kJ). Heat is absorbed going forward.';
    return 'No heat change, so temperature does not move the equilibrium.';
  }

  function Kc() {
    return Math.exp(Math.log(eq.k0) - (eq.dh * 1000 / GAS) * (1 / val('temp') - 1 / T0));
  }

  function lnQ(arr) {
    var V = val('vol');
    var s = 0;
    for (var i = 0; i < 4; i++) {
      if (eq.nu[i] === 0) continue;
      s += SIGN[i] * eq.nu[i] * Math.log(Math.max(arr[i] / V, 1e-12));
    }
    return s;
  }

  function extent(lnK) {
    var lo = -Infinity;
    var hi = Infinity;
    for (var i = 0; i < 4; i++) {
      if (eq.nu[i] === 0) continue;
      if (SIGN[i] < 0) hi = Math.min(hi, n[i] / eq.nu[i]);
      else lo = Math.max(lo, -n[i] / eq.nu[i]);
    }
    for (var k = 0; k < 60; k++) {
      var mid = (lo + hi) / 2;
      var test = n.map(function (x, j) { return x + SIGN[j] * eq.nu[j] * mid; });
      if (lnQ(test) < lnK) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function sample() {
    var V = val('vol');
    hist.push({ t: t, c: n.map(function (x, i) { return eq.nu[i] > 0 ? x / V : null; }) });
    if (hist.length > 700) hist.shift();
  }

  function tick(dt) {
    var d = extent(Math.log(Kc()));
    var f = 1 - Math.exp(-RATE * dt);
    for (var i = 0; i < 4; i++) {
      if (eq.nu[i] > 0) n[i] = Math.max(0, n[i] + SIGN[i] * eq.nu[i] * d * f);
    }
    t += dt;
    acc += dt;
    while (acc >= 0.05) {
      acc -= 0.05;
      sample();
    }
  }

  function drawScene() {
    ctx.fillStyle = canvasBg();
    ctx.fillRect(0, 0, W, H);

    var L = 64;
    var R = 20;
    var TOP = 44;
    var B = 38;
    var pw = W - L - R;
    var ph = H - TOP - B;
    var t0 = Math.max(0, t - WINDOW);

    var vmax = 1;
    hist.forEach(function (p) {
      if (p.t < t0) return;
      p.c.forEach(function (c) { if (c !== null && c > vmax) vmax = c; });
    });
    var ymax = vmax * 1.15;

    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8a8a8a';
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1;
    for (var g = 0; g <= 4; g++) {
      var yy = TOP + ph - g / 4 * ph;
      ctx.beginPath();
      ctx.moveTo(L, yy);
      ctx.lineTo(L + pw, yy);
      ctx.stroke();
      ctx.fillText((ymax * g / 4).toFixed(2), L - 8, yy + 4);
    }

    ctx.strokeStyle = '#4a4a4a';
    ctx.beginPath();
    ctx.moveTo(L, TOP);
    ctx.lineTo(L, TOP + ph);
    ctx.lineTo(L + pw, TOP + ph);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillText('mol/L', 8, TOP - 14);
    ctx.textAlign = 'right';
    ctx.fillText('time (s)', W - R, H - 10);

    if (eq) {
      var lx = L;
      ctx.font = '13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      for (var i = 0; i < 4; i++) {
        if (eq.nu[i] === 0) continue;
        ctx.fillStyle = COLORS[i];
        ctx.fillRect(lx, 12, 12, 12);
        var label = sub(eq.names[i]);
        ctx.fillText(label, lx + 18, 23);
        lx += 18 + ctx.measureText(label).width + 22;
      }
    }

    if (eq) {
      for (var s = 0; s < 4; s++) {
        if (eq.nu[s] === 0) continue;
        ctx.strokeStyle = COLORS[s];
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        var started = false;
        for (var k = 0; k < hist.length; k++) {
          var p = hist[k];
          if (p.t < t0 || p.c[s] === null) continue;
          var X = L + (p.t - t0) / WINDOW * pw;
          var Y = TOP + ph - p.c[s] / ymax * ph;
          if (!started) { ctx.moveTo(X, Y); started = true; } else ctx.lineTo(X, Y);
        }
        ctx.stroke();
      }
    }

    if (!running && hist.length === 0) {
      ctx.fillStyle = '#a6a6a6';
      ctx.font = '16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Press Start to begin the reaction', L + pw / 2, TOP + ph / 2);
    }
  }

  function drawHud() {
    if (!eq || !valid) return;
    var V = val('vol');
    var lines = [];
    for (var j = 0; j < 4; j++) {
      if (eq.nu[j] > 0) lines.push('[' + sub(eq.names[j]) + '] = ' + fmt(n[j] / V) + ' mol/L');
    }
    lines.push('Q = ' + fmt(Math.exp(lnQ(n))) + ',  Kc = ' + fmt(Kc()));
    hud(lines, true);
  }

  function draw() {
    drawScene();
    drawHud();
  }

  function readouts() {
    if (!eq || !valid) {
      setText('out-k', '–');
      setText('out-q', '–');
      setText('out-shift', 'Fix the equation first');
      return;
    }
    var lnK = Math.log(Kc());
    var lq = lnQ(n);
    setText('out-k', fmt(Math.exp(lnK)));
    setText('out-q', fmt(Math.exp(lq)));
    if (!running) {
      setText('out-shift', 'Press Start to begin');
      return;
    }
    var diff = lq - lnK;
    if (Math.abs(diff) < 0.01) setText('out-shift', 'At equilibrium');
    else if (diff < 0) setText('out-shift', 'Shifting right, toward products');
    else setText('out-shift', 'Shifting left, toward reactants');
  }

  function updateDisturbOptions() {
    var select = byId('dist-species');
    var keep = select.value;
    select.innerHTML = '';
    for (var i = 0; i < 4; i++) {
      if (eq.nu[i] === 0) continue;
      var option = document.createElement('option');
      option.value = String(i);
      option.textContent = eq.names[i];
      select.appendChild(option);
    }
    if (keep) select.value = keep;
  }

  function refreshEquation() {
    eq = readEq();
    valid = eq.nu[0] + eq.nu[1] > 0 && eq.nu[2] + eq.nu[3] > 0;
    setText('status', valid ? '' : 'Add at least one reactant and one product (coefficient above 0).');
    setText('equation', valid ? equationText() : 'Edit the equation');
    setText('heat', valid ? heatText() : '');
    if (valid) updateDisturbOptions();
  }

  function resetSim() {
    loopId++;
    running = false;
    refreshEquation();
    n = eq.init.slice();
    hist = [];
    t = 0;
    acc = 0;
    readouts();
    draw();
  }

  function start() {
    refreshEquation();
    if (!valid) {
      readouts();
      draw();
      return;
    }
    loopId++;
    var id = loopId;
    n = eq.init.slice();
    hist = [];
    t = 0;
    acc = 0;
    running = true;
    sample();
    var last = performance.now();

    function frame(now) {
      if (id !== loopId || !running) return;
      var dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;
      tick(dt);
      readouts();
      draw();
      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  function disturb(sign) {
    if (!valid) return;
    if (!running) {
      setText('status', 'Press Start first, then add or remove a species.');
      return;
    }
    var i = parseInt(byId('dist-species').value, 10);
    var amount = Math.max(0, num('dist-amt', 0));
    if (!isFinite(i) || eq.nu[i] === 0) return;
    n[i] = Math.max(0, n[i] + sign * amount);
    setText('status', '');
  }

  function loadPreset(key) {
    var p = PRESETS[key];
    if (!p) return;
    for (var i = 0; i < 4; i++) {
      byId('co-' + i).value = p.co[i];
      byId('nm-' + i).value = p.nm[i];
      byId('mo-' + i).value = p.mo[i];
    }
    byId('dh').value = p.dh;
    byId('k0').value = p.k0;
    resetSim();
  }

  function bindSlider(id) {
    var range = byId(id);
    var box = byId(id + '-num');
    function refresh() {
      if (!running) {
        readouts();
        draw();
      }
    }
    range.addEventListener('input', function () {
      box.value = range.value;
      refresh();
    });
    box.addEventListener('input', function () {
      var v = parseFloat(box.value);
      if (isFinite(v)) {
        range.value = clamp(v, parseFloat(range.min), parseFloat(range.max));
        refresh();
      }
    });
    box.addEventListener('change', function () {
      setValue(id, val(id));
      refresh();
    });
  }

  function resetAll() {
    setValue('temp', 500);
    setValue('vol', 1);
    resetSim();
  }

  var editIds = ['dh', 'k0'];
  for (var i = 0; i < 4; i++) {
    editIds.push('co-' + i);
    editIds.push('nm-' + i);
    editIds.push('mo-' + i);
  }
  editIds.forEach(function (id) {
    byId(id).addEventListener('input', function () {
      byId('preset').value = 'custom';
      resetSim();
    });
  });

  byId('preset').addEventListener('change', function () {
    loadPreset(byId('preset').value);
  });

  bindSlider('temp');
  bindSlider('vol');
  byId('add').addEventListener('click', function () { disturb(1); });
  byId('remove').addEventListener('click', function () { disturb(-1); });
  byId('start').addEventListener('click', start);
  byId('reset').addEventListener('click', resetAll);

  loadPreset('haber');
}

  window.addEventListener('simdent-theme', function () { draw(); });
})();
