// Projectile motion simulation. Copyright Interactive Web Designing Pvt. Ltd.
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
  var LEFT = 70;
  var GROUND = H - 48;
  var DEFAULTS = { speed: 30, angle: 45, height: 0, gravity: 9.8 };

  var state = 'idle';
  var loopId = 0;
  var t = 0;
  var playback = 1;
  var scale = 1;
  var flight = null;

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
    var v = val('speed');
    var a = val('angle') * Math.PI / 180;
    var h = val('height');
    var g = val('gravity');
    var vx = v * Math.cos(a);
    var vy = v * Math.sin(a);
    var T = (vy + Math.sqrt(vy * vy + 2 * g * h)) / g;
    return { a: a, h: h, g: g, vx: vx, vy: vy, T: T, top: h + vy * vy / (2 * g), R: vx * T };
  }

  function fit() {
    var sx = (W - LEFT - 100) / Math.max(flight.R, 1);
    var sy = (GROUND - 40) / Math.max(flight.top, 1);
    scale = Math.min(sx, sy);
  }

  function px(x) { return LEFT + x * scale; }
  function py(y) { return GROUND - y * scale; }

  function arrow(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    var ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - 11 * Math.cos(ang - 0.4), y2 - 11 * Math.sin(ang - 0.4));
    ctx.lineTo(x2 - 11 * Math.cos(ang + 0.4), y2 - 11 * Math.sin(ang + 0.4));
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  function drawScene() {
    ctx.fillStyle = canvasBg();
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = '#4a4a4a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, GROUND);
    ctx.lineTo(W - 20, GROUND);
    ctx.stroke();

    if (flight.h > 0) {
      ctx.fillStyle = '#262626';
      ctx.fillRect(LEFT - 20, py(flight.h), 20, flight.h * scale);
    }

    var xr = px(flight.R);
    ctx.strokeStyle = '#6b6b6b';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(xr, GROUND - 14);
    ctx.lineTo(xr, GROUND + 14);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#a6a6a6';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Range ' + flight.R.toFixed(1) + ' m', xr, GROUND + 32);

    var x = 0;
    var y = flight.h;
    if (state !== 'idle') {
      x = flight.vx * t;
      y = Math.max(0, flight.h + flight.vy * t - 0.5 * flight.g * t * t);
    } else {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      arrow(px(0), py(y) - 8, px(0) + 64 * Math.cos(flight.a), py(y) - 8 - 64 * Math.sin(flight.a));
    }

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px(x), py(y) - 8, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHud() {
    var cur = state === 'idle' ? 0 : t;
    var x = flight.vx * cur;
    var y = Math.max(0, flight.h + flight.vy * cur - 0.5 * flight.g * cur * cur);
    var vy = flight.vy - flight.g * cur;
    var speed = Math.sqrt(flight.vx * flight.vx + vy * vy);
    hud(['t = ' + cur.toFixed(2) + ' s', 'x = ' + x.toFixed(1) + ' m', 'y = ' + y.toFixed(1) + ' m', 'speed = ' + speed.toFixed(1) + ' m/s']);
  }

  function draw() {
    drawScene();
    drawHud();
  }

  function readouts() {
    setText('out-time', flight.T.toFixed(2) + ' s');
    setText('out-top', flight.top.toFixed(2) + ' m');
    setText('out-range', flight.R.toFixed(2) + ' m');
    setText('out-now', (state === 'idle' ? 0 : t).toFixed(2) + ' s');
  }

  function changed() {
    loopId++;
    state = 'idle';
    t = 0;
    flight = compute();
    fit();
    readouts();
    draw();
  }

  function start() {
    loopId++;
    var id = loopId;
    flight = compute();
    fit();
    t = 0;
    playback = flight.T > 6 ? flight.T / 6 : 1;
    state = 'running';
    var last = performance.now();

    function frame(now) {
      if (id !== loopId || state !== 'running') return;
      var dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;
      t += dt * playback;
      if (t >= flight.T) {
        t = flight.T;
        state = 'done';
      }
      readouts();
      draw();
      if (state === 'running') requestAnimationFrame(frame);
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
