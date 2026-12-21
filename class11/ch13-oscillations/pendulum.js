// Simple pendulum simulation. Copyright Interactive Web Designing Pvt. Ltd.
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
  var PX = W / 2;
  var PY = 60;
  var STEP = 1 / 240;
  var DEFAULTS = { length: 1, angle: 30, gravity: 9.8 };

  var state = 'idle';
  var loopId = 0;
  var theta = 0;
  var omega = 0;
  var t = 0;
  var lastCross = null;
  var measured = null;
  var cfg = null;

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
    var L = val('length');
    var g = val('gravity');
    return { L: L, g: g, a0: val('angle') * Math.PI / 180, T0: 2 * Math.PI * Math.sqrt(L / g) };
  }

  function rodPx(L) { return 70 + (L - 0.2) / 4.8 * 270; }

  function step(dt) {
    var k = cfg.g / cfg.L;
    function acc(th) { return -k * Math.sin(th); }
    var k1t = omega;
    var k1w = acc(theta);
    var k2t = omega + 0.5 * dt * k1w;
    var k2w = acc(theta + 0.5 * dt * k1t);
    var k3t = omega + 0.5 * dt * k2w;
    var k3w = acc(theta + 0.5 * dt * k2t);
    var k4t = omega + dt * k3w;
    var k4w = acc(theta + dt * k3t);
    theta += dt / 6 * (k1t + 2 * k2t + 2 * k3t + k4t);
    omega += dt / 6 * (k1w + 2 * k2w + 2 * k3w + k4w);
    t += dt;
  }

  function drawScene() {
    ctx.fillStyle = canvasBg();
    ctx.fillRect(0, 0, W, H);

    var len = rodPx(cfg.L);
    var th = state === 'idle' ? cfg.a0 : theta;
    var bx = PX + len * Math.sin(th);
    var by = PY + len * Math.cos(th);

    ctx.strokeStyle = '#4a4a4a';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(PX, PY);
    ctx.lineTo(PX, PY + len + 34);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#6b6b6b';
    ctx.beginPath();
    ctx.arc(PX, PY, 48, Math.min(Math.PI / 2, Math.PI / 2 - th), Math.max(Math.PI / 2, Math.PI / 2 - th));
    ctx.stroke();

    ctx.fillStyle = '#3a3a3a';
    ctx.fillRect(PX - 70, PY - 10, 140, 10);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PX, PY);
    ctx.lineTo(bx, by);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx, by, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(PX, PY, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHud() {
    var th = state === 'idle' ? cfg.a0 : theta;
    var om = state === 'idle' ? 0 : omega;
    hud(['t = ' + t.toFixed(2) + ' s', 'angle = ' + (th * 180 / Math.PI).toFixed(1) + '\u00b0', 'angular speed = ' + Math.abs(om).toFixed(2) + ' rad/s', 'bob speed = ' + (Math.abs(om) * cfg.L).toFixed(2) + ' m/s']);
  }

  function draw() {
    drawScene();
    drawHud();
  }

  function readouts() {
    var th = state === 'idle' ? cfg.a0 : theta;
    setText('out-period', cfg.T0.toFixed(3) + ' s');
    setText('out-freq', (1 / cfg.T0).toFixed(3) + ' Hz');
    setText('out-measured', measured === null ? '–' : measured.toFixed(3) + ' s');
    setText('out-angle', (th * 180 / Math.PI).toFixed(1) + '°');
    setText('out-now', t.toFixed(2) + ' s');
  }

  function changed() {
    loopId++;
    state = 'idle';
    cfg = compute();
    theta = cfg.a0;
    omega = 0;
    t = 0;
    lastCross = null;
    measured = null;
    readouts();
    draw();
  }

  function start() {
    loopId++;
    var id = loopId;
    cfg = compute();
    theta = cfg.a0;
    omega = 0;
    t = 0;
    lastCross = null;
    measured = null;
    state = 'running';
    var last = performance.now();
    var acc = 0;

    function frame(now) {
      if (id !== loopId || state !== 'running') return;
      acc += clamp((now - last) / 1000, 0, 0.05);
      last = now;
      while (acc >= STEP) {
        var prev = theta;
        step(STEP);
        acc -= STEP;
        if (prev < 0 && theta >= 0) {
          if (lastCross !== null) measured = t - lastCross;
          lastCross = t;
        }
      }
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

  Object.keys(DEFAULTS).forEach(bind);
  byId('start').addEventListener('click', start);
  byId('reset').addEventListener('click', reset);
  changed();
}

  window.addEventListener('simdent-theme', function () { draw(); });
})();
