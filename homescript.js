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
     The sphere stays in the centre. While the pointer hovers (or a finger
     touches) the top section, every dot is drawn toward that point. */
  function initSphere() {
    var canvas = document.getElementById('sphere');
    if (!canvas || !canvas.getContext) return;
    var hero = canvas.parentElement;
    var ctx = canvas.getContext('2d');

    var COUNT = 720;
    var golden = Math.PI * (3 - Math.sqrt(5));
    var points = [];
    var seeds = [];
    for (var i = 0; i < COUNT; i++) {
      var y = 1 - (i / (COUNT - 1)) * 2;
      var radius = Math.sqrt(1 - y * y);
      var theta = golden * i;
      points.push([Math.cos(theta) * radius, y, Math.sin(theta) * radius]);
      seeds.push(0.86 + 0.14 * ((i * 0.6180339887) % 1));
    }

    var tilt = 0.4;
    var cosT = Math.cos(tilt);
    var sinT = Math.sin(tilt);
    var angle = 0;
    var w = 0;
    var h = 0;
    var dpr = 1;
    var tx = 0;
    var ty = 0;
    var sx = 0;
    var sy = 0;
    var focus = 0;
    var active = false;
    var holdTimer = null;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function limit(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

    function resize() {
      var rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    function clearHold() {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    }

    function aim(event) {
      var rect = hero.getBoundingClientRect();
      tx = limit(event.clientX - rect.left, 0, w);
      ty = limit(event.clientY - rect.top, 0, h);
      if (!active) {
        sx = tx;
        sy = ty;
      }
      active = true;
      clearHold();
      if (reduced) {
        sx = tx;
        sy = ty;
        focus = 1;
        draw();
      }
    }

    function release() {
      active = false;
      clearHold();
      if (reduced) {
        focus = 0;
        draw();
      }
    }

    function releaseLater(ms) {
      clearHold();
      holdTimer = setTimeout(release, ms);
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

        var X = cx + x * R;
        var Y = cy + y2 * R;
        var pull = focus * seeds[k];
        X += (sx - X) * pull;
        Y += (sy - Y) * pull;

        var r = Math.round(30 + 4 * depth);
        var g = Math.round(70 + 130 * depth);
        var b = Math.round(200 + 45 * depth);
        var alpha = (0.14 + 0.86 * depth).toFixed(2);

        ctx.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
        ctx.beginPath();
        ctx.arc(X, Y, 0.8 + 1.9 * depth, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function frame() {
      angle += 0.004;
      focus += ((active ? 1 : 0) - focus) * 0.07;
      sx += (tx - sx) * 0.2;
      sy += (ty - sy) * 0.2;
      draw();
      requestAnimationFrame(frame);
    }

    resize();

    hero.addEventListener('pointermove', function (event) {
      if (event.pointerType === 'mouse' || event.buttons) aim(event);
    });
    hero.addEventListener('pointerdown', aim);
    hero.addEventListener('pointerup', function (event) {
      if (event.pointerType !== 'mouse') releaseLater(1200);
    });
    hero.addEventListener('pointercancel', function () {
      releaseLater(500);
    });
    hero.addEventListener('pointerleave', function (event) {
      if (event.pointerType === 'mouse') release();
    });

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

  initMenu();
  initChooser();
  initModal();
  initSphere();
  initReveal();
})();
