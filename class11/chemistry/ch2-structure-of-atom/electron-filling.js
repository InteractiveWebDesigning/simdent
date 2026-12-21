// Electron filling simulation. Copyright Interactive Web Designing Pvt. Ltd.
(function () {
  'use strict';

  var ORDER = [
    ['1s', 2, 1], ['2s', 2, 1], ['2p', 6, 3], ['3s', 2, 1], ['3p', 6, 3],
    ['4s', 2, 1], ['3d', 10, 5], ['4p', 6, 3], ['5s', 2, 1], ['4d', 10, 5], ['5p', 6, 3]
  ];

  var EXCEPTIONS = {
    24: { '4s': 1, '3d': 5 },
    29: { '4s': 1, '3d': 10 },
    41: { '5s': 1, '4d': 4 },
    42: { '5s': 1, '4d': 5 },
    44: { '5s': 1, '4d': 7 },
    45: { '5s': 1, '4d': 8 },
    46: { '5s': 0, '4d': 10 },
    47: { '5s': 1, '4d': 10 }
  };

  var CORES = [
    [36, 'Kr', ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p']],
    [18, 'Ar', ['1s', '2s', '2p', '3s', '3p']],
    [10, 'Ne', ['1s', '2s', '2p']],
    [2, 'He', ['1s']]
  ];

  var SYMBOLS = 'H,He,Li,Be,B,C,N,O,F,Ne,Na,Mg,Al,Si,P,S,Cl,Ar,K,Ca,Sc,Ti,V,Cr,Mn,Fe,Co,Ni,Cu,Zn,Ga,Ge,As,Se,Br,Kr,Rb,Sr,Y,Zr,Nb,Mo,Tc,Ru,Rh,Pd,Ag,Cd,In,Sn,Sb,Te,I,Xe'.split(',');
  var NAMES = 'Hydrogen,Helium,Lithium,Beryllium,Boron,Carbon,Nitrogen,Oxygen,Fluorine,Neon,Sodium,Magnesium,Aluminium,Silicon,Phosphorus,Sulfur,Chlorine,Argon,Potassium,Calcium,Scandium,Titanium,Vanadium,Chromium,Manganese,Iron,Cobalt,Nickel,Copper,Zinc,Gallium,Germanium,Arsenic,Selenium,Bromine,Krypton,Rubidium,Strontium,Yttrium,Zirconium,Niobium,Molybdenum,Technetium,Ruthenium,Rhodium,Palladium,Silver,Cadmium,Indium,Tin,Antimony,Tellurium,Iodine,Xenon'.split(',');
  var SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  var DEFAULT_Z = 6;

  var diagram = document.getElementById('diagram');
  var hudBox = document.createElement('div');
  hudBox.className = 'hud';
  diagram.parentNode.insertBefore(hudBox, diagram);
  var Z = DEFAULT_Z;
  var finalCounts = {};
  var sequence = [];
  var timer = null;
  var shown = 0;

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function byId(id) { return document.getElementById(id); }
  function setText(id, text) { byId(id).textContent = text; }

  function val(id) {
    var range = byId(id);
    var n = parseFloat(byId(id + '-num').value);
    if (!isFinite(n)) return parseFloat(range.value);
    return Math.round(clamp(n, parseFloat(range.min), parseFloat(range.max)));
  }

  function setValue(id, v) {
    byId(id).value = v;
    byId(id + '-num').value = v;
  }

  function sup(n) {
    return String(n).split('').map(function (d) { return SUP.charAt(+d); }).join('');
  }

  function finalConfig(z) {
    var left = z;
    var counts = {};
    ORDER.forEach(function (s) {
      var n = Math.min(s[1], left);
      counts[s[0]] = n;
      left -= n;
    });
    var ex = EXCEPTIONS[z];
    if (ex) {
      Object.keys(ex).forEach(function (k) { counts[k] = ex[k]; });
    }
    return counts;
  }

  function buildSequence(counts) {
    var seq = [];
    ORDER.forEach(function (s) {
      for (var i = 0; i < counts[s[0]]; i++) seq.push(s[0]);
    });
    return seq;
  }

  function countsAt(k) {
    var c = {};
    for (var i = 0; i < k; i++) c[sequence[i]] = (c[sequence[i]] || 0) + 1;
    return c;
  }

  function configText(counts, skip) {
    var labels = Object.keys(counts).filter(function (l) {
      return counts[l] > 0 && skip.indexOf(l) < 0;
    });
    labels.sort(function (a, b) {
      var na = parseInt(a.charAt(0), 10);
      var nb = parseInt(b.charAt(0), 10);
      if (na !== nb) return na - nb;
      return 'spdf'.indexOf(a.charAt(1)) - 'spdf'.indexOf(b.charAt(1));
    });
    return labels.map(function (l) { return l + sup(counts[l]); }).join(' ');
  }

  function shortForm(counts, z) {
    for (var i = 0; i < CORES.length; i++) {
      if (CORES[i][0] < z) {
        return '[' + CORES[i][1] + '] ' + configText(counts, CORES[i][2]);
      }
    }
    return 'Same as the full configuration';
  }

  function unpaired(counts) {
    var total = 0;
    ORDER.forEach(function (s) {
      var n = counts[s[0]] || 0;
      var o = s[2];
      total += n <= o ? n : 2 * o - n;
    });
    return total;
  }

  function render(k, highlight) {
    var current = countsAt(k);
    var newLabel = null;
    var newIndex = -1;
    if (highlight && k > 0) {
      newLabel = sequence[k - 1];
      newIndex = current[newLabel] - 1;
    }

    var html = '';
    for (var i = ORDER.length - 1; i >= 0; i--) {
      var label = ORDER[i][0];
      var orbitals = ORDER[i][2];
      if (!(finalCounts[label] > 0)) continue;
      var n = current[label] || 0;
      var boxes = '';
      for (var b = 0; b < orbitals; b++) {
        var up = b < n;
        var down = b < n - orbitals;
        var upNew = label === newLabel && newIndex < orbitals && newIndex === b;
        var downNew = label === newLabel && newIndex >= orbitals && newIndex - orbitals === b;
        boxes += `<div class='orb'>`
          + (up ? `<span class='arrow${upNew ? ' new' : ''}'>↑</span>` : '')
          + (down ? `<span class='arrow${downNew ? ' new' : ''}'>↓</span>` : '')
          + `</div>`;
      }
      html += `<div class='shell'><span class='lbl'>${label}</span><div class='boxes'>${boxes}</div></div>`;
    }
    diagram.innerHTML = html;
    setText('out-count', k + ' of ' + Z);
    updateHud(k);
  }

  function updateHud(k) {
    hudBox.innerHTML = '<div>Z = ' + Z + ' \u00b7 ' + SYMBOLS[Z - 1] + '</div>'
      + '<div>Placed: ' + k + ' / ' + Z + '</div>'
      + '<div>Unpaired: ' + unpaired(countsAt(k)) + '</div>';
  }

  function info() {
    setText('out-element', SYMBOLS[Z - 1] + ' – ' + NAMES[Z - 1]);
    setText('out-unpaired', String(unpaired(finalCounts)));
    setText('out-config', configText(finalCounts, []));
    setText('out-short', shortForm(finalCounts, Z));
  }

  function stopTimer() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function changed() {
    stopTimer();
    Z = val('z');
    finalCounts = finalConfig(Z);
    sequence = buildSequence(finalCounts);
    info();
    render(Z, false);
  }

  function stepFill() {
    render(shown, true);
    if (shown < Z) {
      shown++;
      timer = setTimeout(stepFill, 260);
    } else {
      timer = null;
    }
  }

  function start() {
    stopTimer();
    shown = 0;
    stepFill();
  }

  function reset() {
    setValue('z', DEFAULT_Z);
    changed();
  }

  var range = byId('z');
  var num = byId('z-num');
  range.addEventListener('input', function () {
    num.value = range.value;
    changed();
  });
  num.addEventListener('input', function () {
    var n = parseFloat(num.value);
    if (isFinite(n)) {
      range.value = clamp(Math.round(n), 1, 54);
      changed();
    }
  });
  num.addEventListener('change', function () {
    setValue('z', val('z'));
    changed();
  });

  byId('start').addEventListener('click', start);
  byId('reset').addEventListener('click', reset);
  changed();
})();
