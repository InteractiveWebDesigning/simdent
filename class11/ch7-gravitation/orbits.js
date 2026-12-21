// Planetary orbits simulation. Copyright Interactive Web Designing Pvt. Ltd.
// Units: solar masses, AU, years. Two-body motion around the centre of mass.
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
  var DEFAULTS = { starmass: 1, planetmass: 0.000003, peri: 1, ecc: 0 };
  var KMS = 4.74047;

  var state = 'idle';
  var loopId = 0;
  var cfg = null;
  var sim = { x: 0, y: 0, vx: 0, vy: 0, t: 0 };
  var scale = 1;
  var cx = W / 2;
  var cy = H / 2;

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

  function val(id) {
    var range = byId(id);
    var n = parseFloat(byId(id + '-num').value);
    if (!isFinite(n)) return parseFloat(range.value);
    return clamp(n, parseFloat(range.min), parseFloat(range.max));
  }

  function setValue(id, v) {
    byId(id).value = v;
    byId(id + '-num').value = v;
  }

  function bind(id) {
    var range = byId(id);
    var num = byId(id + '-num');
    range.addEventListener('input', function () {
      num.value = range.value;
      changed();
    });
    num.addEventListener('input', function () {
      var n = parseFloat(num.value);
      if (isFinite(n)) {
        range.value = clamp(n, parseFloat(range.min), parseFloat(range.max));
        changed();
      }
    });
    num.addEventListener('change', function () {
      setValue(id, val(id));
      changed();
    });
  }

  function compute() {
    var M = val('starmass');
    var m = Math.max(val('planetmass'), 1e-9);
    var r = val('peri');
    var e = val('ecc');
    var a = r / (1 - e);
    var mu = 4 * Math.PI * Math.PI * (M + m);
    return {
      M: M, m: m, r: r, e: e, a: a, mu: mu,
      f: M / (M + m),
      T: Math.sqrt(a * a * a / (M + m)),
      apo: a * (1 + e)
    };
  }

  function mapping() {
    var b = cfg.a * Math.sqrt(1 - cfg.e * cfg.e);
    scale = Math.min((W / 2 - 50) / (cfg.a * cfg.f), (H / 2 - 40) / (b * cfg.f));
    cx = W / 2 + (cfg.apo - cfg.r) * cfg.f * scale / 2;
    cy = H / 2;
  }

  function resetBodies() {
    sim.x = cfg.r;
    sim.y = 0;
    sim.vx = 0;
    sim.vy = Math.sqrt(cfg.mu * (1 + cfg.e) / cfg.r);
    sim.t = 0;
  }

  function accel(x, y) {
    var d2 = x * x + y * y;
    var k = -cfg.mu / (d2 * Math.sqrt(d2));
    return [k * x, k * y];
  }

  function rk4(h) {
    var x = sim.x, y = sim.y, vx = sim.vx, vy = sim.vy;
    var a1 = accel(x, y);
    var x2 = x + 0.5 * h * vx, y2 = y + 0.5 * h * vy;
    var vx2 = vx + 0.5 * h * a1[0], vy2 = vy + 0.5 * h * a1[1];
    var a2 = accel(x2, y2);
    var x3 = x + 0.5 * h * vx2, y3 = y + 0.5 * h * vy2;
    var vx3 = vx + 0.5 * h * a2[0], vy3 = vy + 0.5 * h * a2[1];
    var a3 = accel(x3, y3);
    var x4 = x + h * vx3, y4 = y + h * vy3;
    var vx4 = vx + h * a3[0], vy4 = vy + h * a3[1];
    var a4 = accel(x4, y4);
    sim.x = x + h / 6 * (vx + 2 * vx2 + 2 * vx3 + vx4);
    sim.y = y + h / 6 * (vy + 2 * vy2 + 2 * vy3 + vy4);
    sim.vx = vx + h / 6 * (a1[0] + 2 * a2[0] + 2 * a3[0] + a4[0]);
    sim.vy = vy + h / 6 * (a1[1] + 2 * a2[1] + 2 * a3[1] + a4[1]);
  }

  function advance(span) {
    var steps = 0;
    while (span > 1e-12 && steps < 4000) {
      var d = Math.sqrt(sim.x * sim.x + sim.y * sim.y);
      var h = Math.min(span, cfg.T / 2000, 0.012 * Math.pow(d, 1.5) / Math.sqrt(cfg.mu));
      rk4(h);
      span -= h;
      sim.t += h;
      steps++;
    }
  }

  function drawScene() {
    ctx.fillStyle = canvasBg();
    ctx.fillRect(0, 0, W, H);

    var p = 1 - cfg.e * cfg.e;
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    for (var i = 0; i <= 240; i++) {
      var th = i / 240 * Math.PI * 2;
      var rr = cfg.a * p / (1 + cfg.e * Math.cos(th));
      var X = cx + cfg.f * rr * Math.cos(th) * scale;
      var Y = cy - cfg.f * rr * Math.sin(th) * scale;
      if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    var starX = cx - (1 - cfg.f) * sim.x * scale;
    var starY = cy + (1 - cfg.f) * sim.y * scale;
    var plX = cx + cfg.f * sim.x * scale;
    var plY = cy - cfg.f * sim.y * scale;

    ctx.fillStyle = '#f3f7ff';
    ctx.beginPath();
    ctx.arc(starX, starY, 6 + 4 * Math.cbrt(cfg.M), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#6cb6ff';
    ctx.beginPath();
    ctx.arc(plX, plY, 3 + 5 * Math.pow(cfg.m, 0.2), 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHud() {
    var d = Math.sqrt(sim.x * sim.x + sim.y * sim.y);
    var v = Math.sqrt(sim.vx * sim.vx + sim.vy * sim.vy) * cfg.f * KMS;
    hud(['t = ' + sim.t.toFixed(2) + ' yr', 'distance = ' + d.toFixed(3) + ' AU', 'speed = ' + v.toFixed(2) + ' km/s']);
  }

  function draw() {
    drawScene();
    drawHud();
  }

  function readouts() {
    var d = Math.sqrt(sim.x * sim.x + sim.y * sim.y);
    var v = Math.sqrt(sim.vx * sim.vx + sim.vy * sim.vy) * cfg.f * KMS;
    setText('out-period', (cfg.T < 10 ? cfg.T.toFixed(3) : cfg.T.toFixed(1)) + ' yr');
    setText('out-a', cfg.a.toFixed(3) + ' AU');
    setText('out-dist', d.toFixed(3) + ' AU');
    setText('out-speed', v.toFixed(2) + ' km/s');
    setText('out-now', sim.t.toFixed(2) + ' yr');
  }

  function changed() {
    loopId++;
    state = 'idle';
    cfg = compute();
    mapping();
    resetBodies();
    readouts();
    draw();
  }

  function start() {
    loopId++;
    var id = loopId;
    cfg = compute();
    mapping();
    resetBodies();
    state = 'running';
    var last = performance.now();

    function frame(now) {
      if (id !== loopId || state !== 'running') return;
      var dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;
      advance(cfg.T / 10 * dt);
      readouts();
      draw();
      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  function reset() {
    Object.keys(DEFAULTS).forEach(function (id) { setValue(id, DEFAULTS[id]); });
    changed();
  }

  function loadPreset(button) {
    setValue('starmass', button.getAttribute('data-star'));
    setValue('planetmass', button.getAttribute('data-planet'));
    setValue('peri', button.getAttribute('data-r'));
    setValue('ecc', button.getAttribute('data-e'));
    changed();
  }

  Object.keys(DEFAULTS).forEach(bind);
  Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (button) {
    button.addEventListener('click', function () { loadPreset(button); });
  });
  byId('start').addEventListener('click', start);
  byId('reset').addEventListener('click', reset);
  changed();
}

  window.addEventListener('simdent-theme', function () { draw(); });
})();
