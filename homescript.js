// Simdent shared script. Copyright Interactive Web Designing Pvt. Ltd.
// Handles the three-dot menu, the class chooser, the contact pop-up,
// the homepage sphere, and the scroll animation. Each part runs only if
// the elements it needs exist on the current page.

(function () {
  'use strict';

  var STORAGE_KEY = 'simdent-class';

  function readSaved() {
    try {
      return window.localStorage.getItem(STORAGE_KEY);
    } catch (err) {
      return null;
    }
  }

  function writeSaved(value) {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch (err) {
      /* Storage can be blocked; the page still works without it. */
    }
  }

  /* Three-dot menu */
  function initMenu() {
    var toggle = document.getElementById('menu-toggle');
    var menu = document.getElementById('site-menu');
    if (!toggle || !menu) return;

    function setOpen(open) {
      menu.hidden = !open;
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    toggle.addEventListener('click', function () {
      setOpen(menu.hidden);
    });

    document.addEventListener('click', function (event) {
      if (menu.hidden) return;
      if (menu.contains(event.target) || toggle.contains(event.target)) return;
      setOpen(false);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !menu.hidden) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  /* Class chooser (homepage) */
  function initChooser() {
    var buttons = document.querySelectorAll('[data-class-btn]');
    var views = document.querySelectorAll('[data-class-view]');
    if (!buttons.length || !views.length) return;

    function select(value, save) {
      if (value !== '11' && value !== '12') value = '11';

      views.forEach(function (view) {
        view.hidden = view.getAttribute('data-class-view') !== value;
      });

      buttons.forEach(function (button) {
        var active = button.getAttribute('data-class-btn') === value;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      if (save) writeSaved(value);
    }

    buttons.forEach(function (button) {
      button.addEventListener('click', function () {
        select(button.getAttribute('data-class-btn'), true);
      });
    });

    select(readSaved(), false);
  }

  /* Contact pop-up */
  function initModal() {
    var modal = document.getElementById('contact-modal');
    var openButton = document.getElementById('open-contact');
    if (!modal) return;

    function open() { modal.classList.add('open'); }
    function close() { modal.classList.remove('open'); }

    if (openButton) openButton.addEventListener('click', open);

    modal.addEventListener('click', function (event) {
      if (event.target === modal || event.target.hasAttribute('data-close')) {
        close();
      }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') close();
    });
  }

  /* Rotating sphere of blue dots behind the homepage title.
     It stays in the centre and does not react to the pointer or touch. */
  /* Give every page without a hero sphere one behind its title */
  function addTitleSpheres() {
    if (document.getElementById('sphere')) return;
    var holders = document.querySelectorAll('.page-hero, .sim-info');
    Array.prototype.forEach.call(holders, function (holder) {
      if (holder.querySelector('canvas.sphere-bg')) return;
      var canvas = document.createElement('canvas');
      canvas.className = 'sphere-bg';
      canvas.setAttribute('aria-hidden', 'true');
      holder.insertBefore(canvas, holder.firstChild);
    });
  }

  function initSphere() {
    var list = document.querySelectorAll('#sphere, canvas.sphere-bg');
    Array.prototype.forEach.call(list, buildSphere);
  }

  function buildSphere(canvas) {
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');

    var COUNT = 720;
    var golden = Math.PI * (3 - Math.sqrt(5));
    var points = [];
    for (var i = 0; i < COUNT; i++) {
      var y = 1 - (i / (COUNT - 1)) * 2;
      var radius = Math.sqrt(1 - y * y);
      var theta = golden * i;
      points.push([Math.cos(theta) * radius, y, Math.sin(theta) * radius]);
    }

    var tilt = 0.4;
    var cosT = Math.cos(tilt);
    var sinT = Math.sin(tilt);
    var angle = 0;
    var w = 0;
    var h = 0;
    var dpr = 1;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function resize() {
      var rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      var cx = w / 2;
      var cy = h / 2;
      var R = Math.min(w, h * 1.15) * 0.4;
      var cosA = Math.cos(angle);
      var sinA = Math.sin(angle);

      for (var k = 0; k < points.length; k++) {
        var p = points[k];
        var x = p[0] * cosA + p[2] * sinA;
        var z = -p[0] * sinA + p[2] * cosA;
        var y2 = p[1] * cosT - z * sinT;
        var z2 = p[1] * sinT + z * cosT;
        var depth = (z2 + 1) / 2;

        var dark = document.documentElement.getAttribute('data-theme') === 'dark';
        var r, g, b, alpha;
        if (dark) {
          r = Math.round(150 + 70 * depth);
          g = Math.round(100 + 70 * depth);
          b = Math.round(235 + 20 * depth);
          alpha = (0.16 + 0.84 * depth).toFixed(2);
        } else {
          r = Math.round(100 + 40 * depth);
          g = Math.round(50 + 30 * depth);
          b = Math.round(190 + 45 * depth);
          alpha = (0.2 + 0.7 * depth).toFixed(2);
        }

        ctx.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
        ctx.beginPath();
        ctx.arc(cx + x * R, cy + y2 * R, 0.8 + 1.9 * depth, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function frame() {
      angle += 0.004;
      draw();
      requestAnimationFrame(frame);
    }

    resize();

    window.addEventListener('resize', function () {
      resize();
      if (reduced) draw();
    });

    if (reduced) {
      draw();
    } else {
      requestAnimationFrame(frame);
    }
  }

  /* Scroll animation */
  function initReveal() {
    var items = document.querySelectorAll('.card, .block');
    if (!items.length) return;

    items.forEach(function (item) {
      item.classList.add('reveal');
    });

    if (!('IntersectionObserver' in window)) {
      items.forEach(function (item) {
        item.classList.add('visible');
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );

    items.forEach(function (item) {
      observer.observe(item);
    });
  }

  /* Light and dark themes with a toggle button in the title bar */
  function initTheme() {
    var root = document.documentElement;
    var KEY = 'simdent-theme';
    var SUN = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
    var MOON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

    function current() { return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }

    function apply(theme) {
      if (theme === 'dark') root.setAttribute('data-theme', 'dark');
      else root.removeAttribute('data-theme');
      var meta = document.querySelector('meta[name=theme-color]');
      if (meta) meta.setAttribute('content', theme === 'dark' ? '#0B0D10' : '#F7F8FA');
    }

    var saved = null;
    try { saved = window.localStorage.getItem(KEY); } catch (err) { saved = null; }
    apply(saved === 'dark' ? 'dark' : 'light');

    var header = document.querySelector('.site-header');
    var menuWrap = document.querySelector('.menu-wrap');
    if (!header || !menuWrap) return;

    if (document.querySelector('.header-actions')) return;
    var actions = document.createElement('div');
    actions.className = 'header-actions';
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'theme-btn';

    function paint() {
      var dark = current() === 'dark';
      var label = dark ? 'Switch to light theme' : 'Switch to dark theme';
      button.setAttribute('aria-label', label);
      button.setAttribute('title', label);
      button.innerHTML = dark ? SUN : MOON;
    }

    button.addEventListener('click', function () {
      var next = current() === 'dark' ? 'light' : 'dark';
      apply(next);
      try { window.localStorage.setItem(KEY, next); } catch (err) { /* Storage can be blocked. */ }
      paint();
      window.dispatchEvent(new Event('simdent-theme'));
    });

    header.insertBefore(actions, menuWrap);
    actions.appendChild(button);
    actions.appendChild(menuWrap);
    paint();
  }

  /* Soft aurora behind every page */
  function initAurora() {
    if (document.querySelector('.aurora')) return;
    var wrap = document.createElement('div');
    wrap.className = 'aurora';
    wrap.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 4; i++) wrap.appendChild(document.createElement('i'));
    document.body.insertBefore(wrap, document.body.firstChild);
  }

  /* Fill the left part of each slider track */
  function initRanges() {
    var ranges = document.querySelectorAll('input[type=range]');
    if (!ranges.length) return;

    function paint(el) {
      var min = parseFloat(el.min) || 0;
      var max = parseFloat(el.max) || 100;
      var v = parseFloat(el.value) || 0;
      var pct = max > min ? ((v - min) / (max - min)) * 100 : 0;
      var text = pct.toFixed(1) + '%';
      if (el.getAttribute('data-fill') !== text) {
        el.setAttribute('data-fill', text);
        el.style.setProperty('--fill', text);
      }
    }

    Array.prototype.forEach.call(ranges, function (el) {
      el.addEventListener('input', function () { paint(el); });
      paint(el);
    });
    setInterval(function () {
      Array.prototype.forEach.call(ranges, paint);
    }, 250);
  }

  /* Phones: a play screen, then fullscreen landscape for the simulation */
  function initSimGate() {
    var page = document.querySelector('.sim-page');
    if (!page) return;
    var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    var small = Math.min(window.screen.width, window.screen.height) <= 600;
    if (!(coarse && small)) return;

    var heading = document.querySelector('.sim-info h1');
    var title = heading ? heading.textContent : document.title;
    var backLink = document.querySelector('.back');
    var home = backLink ? backLink.getAttribute('href') : 'index.html';
    var logo = document.querySelector('.brand img');
    var logoSrc = logo ? logo.getAttribute('src') : '';

    var playing = false;
    var skipped = false;

    var gate = document.createElement('div');
    gate.className = 'play-gate';
    gate.innerHTML =
      (logoSrc ? '<img src="' + logoSrc + '" alt="">' : '') +
      '<h2></h2>' +
      '<p>Tap play. Your phone switches to landscape so the simulation is bigger.</p>' +
      '<button class="play-btn" type="button" aria-label="Play simulation">' +
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></button>' +
      '<a class="gate-link" href="' + home + '">All simulations</a>';
    gate.querySelector('h2').textContent = title;

    var rotate = document.createElement('div');
    rotate.className = 'rotate-screen';
    rotate.hidden = true;
    rotate.innerHTML =
      '<svg class="rotate-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">' +
      '<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><line x1="11" y1="18.5" x2="13" y2="18.5" stroke-linecap="round"/></svg>' +
      '<h2>Rotate your phone</h2>' +
      '<p>Turn your phone sideways and the simulation will load in landscape.</p>' +
      '<button class="gate-link" type="button">Continue in portrait</button>';

    var exitButton = document.createElement('button');
    exitButton.className = 'exit-btn';
    exitButton.type = 'button';
    exitButton.setAttribute('aria-label', 'Exit landscape view');
    exitButton.textContent = '\u2715';

    document.body.appendChild(gate);
    document.body.appendChild(rotate);
    document.body.appendChild(exitButton);
    document.body.classList.add('gated');

    function isLandscape() {
      return window.matchMedia('(orientation: landscape)').matches;
    }

    function check() {
      if (!playing) return;
      var waiting = !isLandscape() && !skipped;
      rotate.hidden = !waiting;
      document.body.classList.toggle('gated', waiting);
    }

    function lockLandscape() {
      try {
        if (screen.orientation && screen.orientation.lock) {
          var result = screen.orientation.lock('landscape');
          if (result && result.catch) result.catch(function () {});
        }
      } catch (err) { /* Not supported on this phone. */ }
    }

    function play() {
      var el = document.documentElement;
      var request = el.requestFullscreen || el.webkitRequestFullscreen;
      var pending = null;
      try { pending = request ? request.call(el) : null; } catch (err) { pending = null; }
      if (pending && pending.then) {
        pending.then(lockLandscape, function () {});
      } else {
        lockLandscape();
      }
      playing = true;
      skipped = false;
      gate.hidden = true;
      document.body.classList.add('playing');
      document.body.classList.remove('gated');
      check();
    }

    function leave() {
      playing = false;
      skipped = false;
      try {
        if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
      } catch (err) { /* Ignore. */ }
      try {
        if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
      } catch (err) { /* Ignore. */ }
      rotate.hidden = true;
      gate.hidden = false;
      document.body.classList.remove('playing');
      document.body.classList.add('gated');
    }

    gate.querySelector('.play-btn').addEventListener('click', play);
    rotate.querySelector('button').addEventListener('click', function () {
      skipped = true;
      check();
    });
    exitButton.addEventListener('click', leave);
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
  }

  /* Ask visitors to accept the terms before they use the site */
  function initTerms() {
    var KEY = 'simdent-terms';
    var root = document.documentElement;

    function accepted() {
      try { if (window.localStorage.getItem(KEY) === 'accepted') return true; } catch (err) { /* ignore */ }
      try { if (window.sessionStorage.getItem(KEY) === 'accepted') return true; } catch (err) { /* ignore */ }
      return false;
    }

    function remember() {
      try { window.localStorage.setItem(KEY, 'accepted'); } catch (err) { /* ignore */ }
      try { window.sessionStorage.setItem(KEY, 'accepted'); } catch (err) { /* ignore */ }
    }

    function brandLink(name) {
      var brand = document.querySelector('.brand');
      var href = brand ? (brand.getAttribute('href') || 'index.html') : 'index.html';
      return href.replace('index.html', name);
    }

    function make(tag, className, text) {
      var node = document.createElement(tag);
      if (className) node.className = className;
      if (text) node.textContent = text;
      return node;
    }

    var acceptOnPage = document.getElementById('accept-terms');
    if (acceptOnPage) {
      root.classList.remove('terms-pending');
      if (accepted()) {
        var acceptRow = document.querySelector('.accept-row') || acceptOnPage;
        acceptRow.hidden = true;
        return;
      }
      acceptOnPage.addEventListener('click', function () {
        remember();
        window.location.href = brandLink('index.html');
      });
      return;
    }

    if (accepted()) {
      root.classList.remove('terms-pending');
      return;
    }

    var gate = make('div', 'modal open terms-gate');
    gate.setAttribute('role', 'dialog');
    gate.setAttribute('aria-modal', 'true');
    gate.setAttribute('aria-labelledby', 'terms-title');

    var box = make('div', 'modal-box');
    var title = make('h2', '', 'Welcome to SimDent');
    title.setAttribute('id', 'terms-title');
    box.appendChild(title);
    box.appendChild(make('p', '', 'Please accept our terms to continue.'));

    var list = make('ul', 'terms-list');
    list.appendChild(make('li', '', 'SimDent is for learning. The simulations are simplified.'));
    list.appendChild(make('li', '', 'Everything here belongs to Interactive Web Designing Pvt. Ltd. Please do not copy it without permission.'));
    list.appendChild(make('li', '', 'The site is provided as is, without guarantees.'));
    box.appendChild(list);

    var accept = make('button', 'btn btn-start', 'Accept and continue');
    accept.type = 'button';
    accept.setAttribute('id', 'terms-accept');
    box.appendChild(accept);

    var link = make('a', 'gate-link', 'Read the full terms');
    link.setAttribute('href', brandLink('terms.html'));
    box.appendChild(link);

    gate.appendChild(box);
    document.body.appendChild(gate);
    document.body.classList.add('terms-open');
    root.classList.remove('terms-pending');

    var locked = [];
    Array.prototype.forEach.call(document.body.children, function (el) {
      if (el !== gate && !el.classList.contains('aurora')) {
        el.setAttribute('inert', '');
        locked.push(el);
      }
    });

    accept.addEventListener('click', function () {
      remember();
      locked.forEach(function (el) { el.removeAttribute('inert'); });
      document.body.classList.remove('terms-open');
      document.body.removeChild(gate);
    });

    accept.focus();
  }

  [initTheme, initAurora, initMenu, initRanges, initSimGate, initChooser, initModal, addTitleSpheres, initSphere, initReveal, initTerms].forEach(function (fn) {
    try {
      fn();
    } catch (err) {
      if (window.console) console.error(err);
    }
  });
})();
