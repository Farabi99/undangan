/**
 * Shared progressive-enhancement helpers for native <dialog> modals:
 * 1. Top-layer exit transition fallback for browsers without `overlay` or discrete `display` transition (Firefox/Safari).
 * 2. Light-dismiss fallback for browsers without `closedby="any"` support (Safari).
 */
(function () {
  var supportsDisplayTransition;

  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS || !window.CSS.supports || !window.CSS.supports('transition-behavior', 'allow-discrete') || !document.body) {
      return false;
    }
    var probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return !!(window.CSS && window.CSS.supports && window.CSS.supports('overlay', 'auto') && canTransitionDisplay());
  }

  function closeTopLayer(dialog) {
    if (!dialog || !dialog.open) return Promise.resolve();
    if (supportsTopLayerExit()) {
      dialog.close();
      return Promise.resolve();
    }
    dialog.setAttribute('data-closing', '');
    var animations = dialog.getAnimations ? dialog.getAnimations({ subtree: true }) : [];
    var done = animations.length > 0
      ? Promise.race([
          Promise.allSettled(animations.map(function (a) { return a.finished; })),
          new Promise(function (resolve) { setTimeout(resolve, 600); })
        ])
      : Promise.resolve();

    return done.then(function () {
      if (!dialog.hasAttribute('data-closing')) return;
      dialog.removeAttribute('data-closing');
      dialog.close();
    });
  }

  function initAdminDialogs() {
    var dialogs = document.querySelectorAll('dialog.admin-dialog');
    var hasClosedBy = 'closedBy' in HTMLDialogElement.prototype;

    dialogs.forEach(function (dialog) {
      // Animate native close requests (Esc / back gesture) through closeTopLayer
      dialog.addEventListener('cancel', function (event) {
        if (!supportsTopLayerExit()) {
          event.preventDefault();
          closeTopLayer(dialog);
        }
      });

      // Fallback light-dismiss for browsers without closedby="any"
      if (!hasClosedBy && dialog.getAttribute('closedby') === 'any') {
        var pressedOutside = false;
        var isOutside = function (event) {
          var rect = dialog.getBoundingClientRect();
          return (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          );
        };
        dialog.addEventListener('pointerdown', function (event) {
          pressedOutside = isOutside(event);
        });
        dialog.addEventListener('pointerup', function (event) {
          if (pressedOutside && isOutside(event)) {
            closeTopLayer(dialog);
          }
          pressedOutside = false;
        });
      }
    });
  }

  window.AdminDialog = {
    open: function (id) {
      var dialog = typeof id === 'string' ? document.getElementById(id) : id;
      if (!dialog) return;
      dialog.removeAttribute('data-closing');
      if (!dialog.open) dialog.showModal();
    },
    close: function (id) {
      var dialog = typeof id === 'string' ? document.getElementById(id) : id;
      return closeTopLayer(dialog);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAdminDialogs);
  } else {
    initAdminDialogs();
  }
})();
