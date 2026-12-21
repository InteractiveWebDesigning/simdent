// Enthalpy and heat flow simulation. Copyright Interactive Web Designing Pvt. Ltd.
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

  var DEFAULTS = { hr: 150, hp: 50, ea: 60 };
  var PL = 92;
  var PR = 560;
  var PT = 78;
  var PB = 392;
  var DURATION = 6;

  var state = 'idle';
  var loopId = 0;
  var prog = 0;
  var cfg = null;

  function smooth(x) { return x * x * (3 - 2 * x); }
  function bump(x) { var z = (x - 0.42) / 0.15; return Math.exp(-z * z); }
  function energy(c, x) { return c.hr + (c.hp - c.hr) * smooth(x) + c.B * bump(x); }

  function highest(hr, hp, B) {
    var best = -1e9;
    for (var i = 0; i <= 200; i++) {
      var x = i / 200;
      var e = hr + (hp - hr) * smooth(x) + B * bump(x);
      if (e > best) best = e;
    }
    return best;
  }

  function compute() {
    var hr = val('hr');
    var hp = val('hp');
    var ea = val('ea');
    var cat = byId('catalyst').checked;
    var eaEff = cat ? ea * 0.6 : ea;
    var peak = Math.max(hr + eaEff, hp + 8, hr + 8);
    var lo = 0;
    var hi = peak * 4 + 50;
    for (var it = 0; it < 40; it++) {
      var mid = (lo + hi) / 2;
      if (highest(hr, hp, mid) < peak) lo = mid; else hi = mid;
    }
    return { hr: hr, hp: hp, ea: ea, eaEff: eaEff, cat: cat, B: (lo + hi) / 2, peak: peak, dH: hp - hr, top: peak * 1.2 };
  }

  function gx(x) { return PL + x * (PR - PL); }
  function gy(e) { return PB - e / cfg.top * (PB - PT); }

  function temperature() {
    return clamp(25 - cfg.dH * 0.08 * smooth(prog), 0, 60);
  }

  function dashed(x1, y1, x2, y2) {
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function draw() {
    var acc = accent();
    ctx.fillStyle = canvasBg();
    ctx.fillRect(0, 0, W, H);

    ctx.lineWidth = 1;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    for (var g = 0; g <= 4; g++) {
      var yy = PT + g / 4 * (PB - PT);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.moveTo(PL, yy);
      ctx.lineTo(PR, yy);
      ctx.stroke();
      ctx.fillStyle = '#9aa6b8';
      ctx.fillText((cfg.top * (1 - g / 4)).toFixed(0), PL - 8, yy + 4);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(PL, PT);
    ctx.lineTo(PL, PB);
    ctx.lineTo(PR, PB);
    ctx.stroke();

    ctx.save();
    ctx.translate(30, (PT + PB) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9aa6b8';
    ctx.fillText('Enthalpy (kJ)', 0, 0);
    ctx.restore();
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9aa6b8';
    ctx.fillText('Reaction progress', PR, PB + 30);

    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    dashed(PL, gy(cfg.hr), PR, gy(cfg.hr));
    dashed(PL, gy(cfg.hp), PR, gy(cfg.hp));

    ctx.fillStyle = '#dbe4f2';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Reactants', PL + 8, gy(cfg.hr) - 8);
    ctx.textAlign = 'right';
    ctx.fillText('Products', PR - 8, gy(cfg.hp) + (cfg.hp <= cfg.hr ? 18 : -8));

    ctx.save();
    ctx.shadowColor = acc;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = acc;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (var i = 0; i <= 200; i++) {
      var x = i / 200;
      if (i === 0) ctx.moveTo(gx(x), gy(energy(cfg, x)));
      else ctx.lineTo(gx(x), gy(energy(cfg, x)));
    }
    ctx.stroke();
    ctx.restore();

    var ax = gx(0.42);
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ax - 38, gy(cfg.hr));
    ctx.lineTo(ax - 38, gy(cfg.hr + cfg.eaEff) + 6);
    ctx.stroke();
    arrowHead(ax - 38, gy(cfg.hr + cfg.eaEff), 1, 9);
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Ea = ' + cfg.eaEff.toFixed(0) + ' kJ', ax - 46, (gy(cfg.hr) + gy(cfg.hr + cfg.eaEff)) / 2 + 4);

    var dx = PR + 16;
    var up = cfg.dH < 0 ? 1 : -1;
    if (Math.abs(cfg.dH) > 1) {
      ctx.beginPath();
      ctx.moveTo(dx, gy(cfg.hr));
      ctx.lineTo(dx, gy(cfg.hp) + up * 6);
      ctx.stroke();
      arrowHead(dx, gy(cfg.hp), cfg.dH < 0 ? -1 : 1, 9);
    }
    ctx.textAlign = 'left';
    ctx.fillText('\u0394H', dx + 8, (gy(cfg.hr) + gy(cfg.hp)) / 2 + 4);

    var e = energy(cfg, prog);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(gx(prog), gy(e), 9, 0, Math.PI * 2);
    ctx.fill();

    var T = temperature();
    var frac = smooth(prog);
    var bx = 624;
    var by = 276;
    var bw = 96;
    var bh = 104;

    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    roundRect(bx, by, bw, bh, 12);
    ctx.stroke();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = acc;
    roundRect(bx + 3, by + 30, bw - 6, bh - 33, 9);
    ctx.fill();
    ctx.globalAlpha = 1;

    var th = (PB - 140) * clamp(T / 60, 0, 1);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    roundRect(737, 138, 16, 244, 8);
    ctx.stroke();
    ctx.fillStyle = acc;
    roundRect(739, 380 - th, 12, th, 5);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(745, 386, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(T.toFixed(1) + ' \u00b0C', 745, 124);

    var flowAlpha = Math.min(1, Math.abs(cfg.dH) / 150) * (0.3 + 0.7 * frac);
    var label = 'No heat flow';
    if (cfg.dH < -1) label = 'Heat released';
    if (cfg.dH > 1) label = 'Heat absorbed';
    if (Math.abs(cfg.dH) > 1) {
      ctx.globalAlpha = flowAlpha;
      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 2;
      [648, 672, 696].forEach(function (x0) {
        var y1 = cfg.dH < 0 ? 262 : 214;
        var y2 = cfg.dH < 0 ? 214 : 262;
        ctx.beginPath();
        ctx.moveTo(x0, y1);
        ctx.lineTo(x0, y2);
        ctx.stroke();
        arrowHead(x0, y2, y2 < y1 ? 1 : -1, 8);
      });
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#dbe4f2';
    ctx.fillText(label, 672, 198);

    var sign = cfg.dH > 0 ? '+' : '';
    hudBar([
      'progress ' + Math.round(prog * 100) + '%',
      'energy ' + e.toFixed(0) + ' kJ',
      '\u0394H = ' + sign + cfg.dH.toFixed(0) + ' kJ',
      'Ea = ' + cfg.eaEff.toFixed(0) + ' kJ',
      'surroundings ' + T.toFixed(1) + ' \u00b0C'
    ], 14, 18);
  }

  function readouts() {
    var sign = cfg.dH > 0 ? '+' : '';
    var type = 'No net heat change';
    if (cfg.dH < -1) type = 'Exothermic';
    if (cfg.dH > 1) type = 'Endothermic';
    setText('out-dh', sign + cfg.dH.toFixed(0) + ' kJ');
    setText('out-ea', cfg.eaEff.toFixed(0) + ' kJ');
    setText('out-e', energy(cfg, prog).toFixed(0) + ' kJ');
    setText('out-temp', temperature().toFixed(1) + ' \u00b0C');
    setText('out-type', type);
  }

  function changed() {
    loopId++;
    state = 'idle';
    prog = 0;
    cfg = compute();
    readouts();
    draw();
  }

  function start() {
    loopId++;
    var id = loopId;
    cfg = compute();
    prog = 0;
    state = 'running';
    var last = performance.now();

    function frame(now) {
      if (id !== loopId || state !== 'running') return;
      prog += clamp((now - last) / 1000, 0, 0.05) / DURATION;
      last = now;
      if (prog >= 1) {
        prog = 1;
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
    byId('catalyst').checked = false;
    changed();
  }

  Object.keys(DEFAULTS).forEach(bind);
  byId('catalyst').addEventListener('change', changed);
  byId('start').addEventListener('click', start);
  byId('reset').addEventListener('click', reset);
  window.addEventListener('simdent-theme', function () { draw(); });
  changed();
})();
