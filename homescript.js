// Simdent shared script. Copyright Interactive Web Designing Pvt. Ltd.
// Handles the three-dot menu, the class chooser, the contact pop-up,
// and the scroll animation on every page. Each part runs only if the
// elements it needs exist on the current page.

(function () {
  "use strict";

  var STORAGE_KEY = "simdent-class";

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
    var toggle = document.getElementById("menu-toggle");
    var menu = document.getElementById("site-menu");
    if (!toggle || !menu) return;

    function setOpen(open) {
      menu.hidden = !open;
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    }

    toggle.addEventListener("click", function () {
      setOpen(menu.hidden);
    });

    document.addEventListener("click", function (event) {
      if (menu.hidden) return;
      if (menu.contains(event.target) || toggle.contains(event.target)) return;
      setOpen(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !menu.hidden) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  /* Class chooser (homepage) */
  function initChooser() {
    var buttons = document.querySelectorAll("[data-class-btn]");
    var views = document.querySelectorAll("[data-class-view]");
    if (!buttons.length || !views.length) return;

    function select(value, save) {
      if (value !== "11" && value !== "12") value = "11";

      views.forEach(function (view) {
        view.hidden = view.getAttribute("data-class-view") !== value;
      });

      buttons.forEach(function (button) {
        var active = button.getAttribute("data-class-btn") === value;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
      });

      if (save) writeSaved(value);
    }

    buttons.forEach(function (button) {
      button.addEventListener("click", function () {
        select(button.getAttribute("data-class-btn"), true);
      });
    });

    select(readSaved(), false);
  }

  /* Contact pop-up */
  function initModal() {
    var modal = document.getElementById("contact-modal");
    var openButton = document.getElementById("open-contact");
    if (!modal) return;

    function open() { modal.classList.add("open"); }
    function close() { modal.classList.remove("open"); }

    if (openButton) openButton.addEventListener("click", open);

    modal.addEventListener("click", function (event) {
      if (event.target === modal || event.target.hasAttribute("data-close")) {
        close();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") close();
    });
  }

  /* Scroll animation */
  function initReveal() {
    var items = document.querySelectorAll(".card, .block");
    if (!items.length) return;

    items.forEach(function (item) {
      item.classList.add("reveal");
    });

    if (!("IntersectionObserver" in window)) {
      items.forEach(function (item) {
        item.classList.add("visible");
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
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
  initReveal();
})();
