// Position-time graph simulation. Copyright Interactive Web Designing Pvt. Ltd.
(function () {
  'use strict';

  var canvas = document.getElementById('sim');
  var ctx = canvas.getContext('2d');
  var W = 800;
  var H = 450;
  canvas.width = W * 2;
  canvas.height = H * 2;
  ctx.scale(2, 2);

  function canvasBg() {
    return getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim() || '#0b0b0b';
  }

  function accent() {
    return getComputedStyle(document.documentElement).getPropertyValue('--accent-fg').trim() || '#6C93FF';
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

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function hudBar(items, size, gap) {
    ctx.save();
    ctx.font = '600 ' + size + 'px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    var pad = 14;
    var widths = [];
    var total = 0;
    items.forEach(function (s) {
      var w = ctx.measureText(s).width;
      widths.push(w);
      total += w;
    });
    total += gap * (items.length - 1);
    var bw = total + pad * 2;
    var bx = (W - bw) / 2;
    roundRect(bx, 10, bw, 34, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    var x = bx + pad;
    items.forEach(function (s, i) {
      ctx.fillText(s, x, 28);
      x += widths[i] + gap;
    });
    ctx.restore();
  }

  function arrowHead(x, y, dir, size) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - size * 0.6, y - dir * size);
    ctx.lineTo(x + size * 0.6, y - dir * size);
    ctx.closePath();
    ctx.fill();
  }

  var DURATION = 10;
  var DEFAULTS = { x0: -20, v: 5, a: 0 };
  var GL = 86;
  var GR = W - 30;
  var GT = 168;
  var GB = H - 50;
  var TL = 70;
  var TR = W - 50;
  var TRACK_Y = 108;

  var state = 'idle';
  var loopId = 0;
  var t = 0;
  var p = null;
  var lo = 0;
  var hi = 1;

  function pos(tt) { return p.x0 + p.v * tt + 0.5 * p.a * tt * tt; }
  function vel(tt) { return p.v + p.a * tt; }

  function compute() {
    p = { x0: val('x0'), v: val('v'), a: val('a') };
    var min = 0;
    var max = 0;
    for (var i = 0; i <= 100; i++) {
      var x = pos(i * DURATION / 100);
      if (x < min) min = x;
      if (x > max) max = x;
    }
    var span = max - min;
    if (span < 10) {
      var mid = (max + min) / 2;
      min = mid - 5;
      max = mid + 5;
      span = 10;
    }
    lo = min - span * 0.08;
    hi = max + span * 0.08;
  }

  function gx(tt) { return GL + tt / DURATION * (GR - GL); }
  function gy(x) { return GB - (x - lo) / (hi - lo) * (GB - GT); }
  function tx(x) { return TL + (x - lo) / (hi - lo) * (TR - TL); }

  function curve(upTo, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    var steps = Math.max(2, Math.round(upTo / DURATION * 200));
    for (var i = 0; i <= steps; i++) {
      var tt = upTo * i / steps;
      if (i === 0) ctx.moveTo(gx(tt), gy(pos(tt)));
      else ctx.lineTo(gx(tt), gy(pos(tt)));
    }
    ctx.stroke();
  }

  function draw() {
    var cur = state === 'idle' ? 0 : t;
    var acc = accent();
    ctx.fillStyle = canvasBg();
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(TL - 14, TRACK_Y + 16);
    ctx.lineTo(TR + 14, TRACK_Y + 16);
    ctx.stroke();

    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    if (lo < 0 && hi > 0) {
      var z = tx(0);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(z, TRACK_Y + 8);
      ctx.lineTo(z, TRACK_Y + 28);
      ctx.stroke();
      ctx.fillStyle = '#9aa6b8';
      ctx.fillText('0', z, TRACK_Y + 42);
    }

    var cx = tx(pos(cur));
    ctx.fillStyle = acc;
    roundRect(cx - 20, TRACK_Y - 6, 40, 20, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 11, TRACK_Y + 16, 5, 0, Math.PI * 2);
    ctx.arc(cx + 11, TRACK_Y + 16, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 1;
    ctx.textAlign = 'right';
    for (var g = 0; g <= 4; g++) {
      var yy = GT + g / 4 * (GB - GT);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.moveTo(GL, yy);
      ctx.lineTo(GR, yy);
      ctx.stroke();
      ctx.fillStyle = '#9aa6b8';
      ctx.fillText((hi - g / 4 * (hi - lo)).toFixed(0), GL - 8, yy + 4);
    }
    ctx.textAlign = 'center';
    for (var k = 0; k <= 5; k++) {
      ctx.fillStyle = '#9aa6b8';
      ctx.fillText(String(k * 2), gx(k * 2), GB + 18);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(GL, GT);
    ctx.lineTo(GL, GB);
    ctx.lineTo(GR, GB);
    ctx.stroke();

    if (lo < 0 && hi > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(GL, gy(0));
      ctx.lineTo(GR, gy(0));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = '#9aa6b8';
    ctx.textAlign = 'right';
    ctx.fillText('time (s)', GR, GB + 38);
    ctx.textAlign = 'left';
    ctx.fillText('position x (m)', GL + 6, GT - 8);

    curve(DURATION, 'rgba(255,255,255,0.22)', 2);
    if (cur > 0) curve(cur, acc, 4);

    var px = gx(cur);
    var py = gy(pos(cur));

    ctx.save();
    ctx.beginPath();
    ctx.rect(GL, GT, GR - GL, GB - GT);
    ctx.clip();
    var m = -(vel(cur) * (GB - GT) / (hi - lo)) / ((GR - GL) / DURATION);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(px - 80, py - m * 80);
    ctx.lineTo(px + 80, py + m * 80);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fill();

    hudBar(['t = ' + cur.toFixed(2) + ' s', 'x = ' + pos(cur).toFixed(1) + ' m', 'v = ' + vel(cur).toFixed(1) + ' m/s', 'a = ' + p.a.toFixed(1) + ' m/s\u00b2'], 15, 26);
  }

  function readouts() {
    var cur = state === 'idle' ? 0 : t;
    setText('out-t', cur.toFixed(2) + ' s');
    setText('out-x', pos(cur).toFixed(1) + ' m');
    setText('out-v', vel(cur).toFixed(1) + ' m/s');
    setText('out-a', p.a.toFixed(1) + ' m/s\u00b2');
  }

  function changed() {
    loopId++;
    state = 'idle';
    t = 0;
    compute();
    readouts();
    draw();
  }

  function start() {
    loopId++;
    var id = loopId;
    compute();
    t = 0;
    state = 'running';
    var last = performance.now();

    function frame(now) {
      if (id !== loopId || state !== 'running') return;
      t += clamp((now - last) / 1000, 0, 0.05);
      last = now;
      if (t >= DURATION) {
        t = DURATION;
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
  window.addEventListener('simdent-theme', function () { draw(); });
  changed();
})();
