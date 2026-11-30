/* Progressive web app support.
   - Registers the service worker so the map works offline.
   - Shows an install banner suited to the visitor's browser:
       Chrome, Edge and Android get a one-tap Install button.
       iPhone and iPad Safari get Share menu steps.
       Safari on a Mac gets the Add to Dock steps.
   - Waits until the visitor has used the page before asking, and snoozes for
     24 hours after "Close". The footer "Install app" button always works.
   - Offers a Reload button when a new version is ready, and notes when the
     map is saved for offline use or the connection drops. */
(function () {
  "use strict";
  var SNOOZE_KEY = "my-maps-install-snoozed-until";
  var SNOOZE_HOURS = 24;
  var banner = document.getElementById("install-banner");
  var title = document.getElementById("install-title");
  var acceptBtn = document.getElementById("install-accept");
  var instructions = document.getElementById("install-instructions");
  var openBtn = document.getElementById("install-open");
  var toast = document.getElementById("app-toast");
  var deferred = null;

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var media = window.matchMedia ? window.matchMedia("(display-mode: standalone)") : null;
  function standalone() { return (media && media.matches) || window.navigator.standalone === true; }

  var ua = navigator.userAgent;
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isIPad = /iPad/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isSafari = /Safari/.test(ua) && !/Chrome|CriOS|FxiOS|EdgiOS|OPiOS|Edg\//.test(ua);
  var isMacSafari = isSafari && !isIOS && /Macintosh/.test(ua);
  var isInAppBrowser = /FBAN|FBAV|Instagram|Line\/|GSA\//.test(ua);

  // Which install route this browser supports, if any.
  function method() {
    if (deferred) return "prompt";
    if (isIOS && isSafari && !isInAppBrowser) return "ios";
    if (isIOS) return "ios-other";
    if (isMacSafari) return "mac";
    return null;
  }

  function shareGlyph() { var s = document.createElement("span"); s.className = "share-glyph"; s.setAttribute("aria-hidden", "true"); return s; }
  function fill() {
    var m = method();
    acceptBtn.hidden = m !== "prompt";
    if (m === "prompt") {
      title.textContent = "Install My Maps";
      instructions.textContent = "Open it like an app and use it offline.";
    } else if (m === "ios") {
      title.textContent = "Add My Maps to your Home Screen";
      instructions.replaceChildren("Tap ", shareGlyph(), " Share " + (isIPad ? "at the top of the screen" : "below") +
        ', then "Add to Home Screen".');
    } else if (m === "ios-other") {
      title.textContent = "Add My Maps to your Home Screen";
      instructions.textContent = "Open this page in Safari, then tap Share and \"Add to Home Screen\".";
    } else if (m === "mac") {
      title.textContent = "Add My Maps to your Dock";
      instructions.textContent = "In the menu bar, choose File, then \"Add to Dock\".";
    }
  }

  function setHeight() { document.body.style.setProperty("--install-banner-height", banner.offsetHeight + "px"); }
  function show() {
    if (standalone() || !method()) return;
    fill();
    banner.hidden = false;
    document.body.classList.add("has-install-banner");
    setHeight();
  }
  function hide(snooze) {
    banner.hidden = true;
    document.body.classList.remove("has-install-banner");
    if (snooze) set(SNOOZE_KEY, String(Date.now() + SNOOZE_HOURS * 36e5));
  }
  function snoozed() { return Number(get(SNOOZE_KEY) || 0) > Date.now(); }
  // Lets other parts of the page open the install steps, for example when a download is not possible.
  window.MyMapsInstall = { available: function () { return !standalone() && !!method(); }, show: show };
  function syncOpenBtn() { if (openBtn) openBtn.hidden = standalone() || !method(); }

  // Ask only after the visitor has spent some time on the page or marked a country.
  var asked = false;
  function maybeAsk() {
    if (asked || snoozed() || standalone() || !method()) return;
    asked = true; show();
  }
  var askReady = false;
  setTimeout(function () { askReady = true; maybeAsk(); }, 20000);
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest(".status-btn")) setTimeout(function () { askReady = true; maybeAsk(); }, 600);
  });

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    syncOpenBtn();
    if (!banner.hidden) fill();
    // The install event can arrive after the first ask; ask then, if the visitor has been here a while.
    else if (asked === false && askReady) maybeAsk();
  });
  acceptBtn.addEventListener("click", function () {
    if (!deferred) return;
    var d = deferred; deferred = null;
    d.prompt();
    d.userChoice.then(function (choice) { hide(choice.outcome !== "accepted"); syncOpenBtn(); });
  });
  document.getElementById("install-dismiss").addEventListener("click", function () { hide(true); });
  if (openBtn) openBtn.addEventListener("click", function () {
    if (deferred) acceptBtn.click(); else show();
  });
  window.addEventListener("appinstalled", function () { hide(false); syncOpenBtn(); showToast("My Maps is installed."); });
  if (media && media.addEventListener) media.addEventListener("change", function () { if (standalone()) hide(false); syncOpenBtn(); });
  window.addEventListener("resize", function () { if (!banner.hidden) setHeight(); });
  syncOpenBtn();

  // Small status messages at the bottom of the screen. Every script uses this one helper and its
  // one timer, so a short message can never hide a newer one that is waiting for a tap.
  var toastTimer;
  window.MyMapsToast = function (text, actions, ms) {
    if (!toast) return;
    clearTimeout(toastTimer);
    if (!text) { toast.hidden = true; return; }
    toast.replaceChildren();
    var span = document.createElement("span"); span.textContent = text; toast.appendChild(span);
    (actions || []).forEach(function (a) {
      var b = document.createElement("button"); b.type = "button"; b.className = a.primary ? "btn btn-primary" : "btn btn-ghost"; b.textContent = a.label;
      b.addEventListener("click", function () { clearTimeout(toastTimer); toast.hidden = true; a.run(); });
      toast.appendChild(b);
    });
    if (!(actions && actions.length) && ms !== 0) toastTimer = setTimeout(function () { toast.hidden = true; }, ms || 4000);
    toast.hidden = false;
  };
  function showToast(text, actionLabel, action) {
    window.MyMapsToast(text, actionLabel ? [{ label: actionLabel, primary: true, run: action }] : null);
  }
  window.addEventListener("offline", function () { showToast("You're offline. Your map still works, and changes are saved on this device."); });
  window.addEventListener("online", function () { showToast("You're back online."); });

  // Service worker: offline support and update prompts.
  if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
  // Reload when an update takes over. On a first visit the worker takes control of a page that is already current, so stay put.
  var reloading = false, hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (reloading || !hadController) return; reloading = true; location.reload();
  });
  window.addEventListener("load", function () {
    var firstInstall = !navigator.serviceWorker.controller;
    // Trusted Types is enforced, so the worker's address must come from a named policy that allows only sw.js.
    var swUrl = "sw.js";
    if (window.trustedTypes && trustedTypes.createPolicy) {
      swUrl = trustedTypes.createPolicy("my-maps-sw", {
        createScriptURL: function (u) { if (u === "sw.js") return u; throw new TypeError("Blocked script URL: " + u); }
      }).createScriptURL("sw.js");
    }
    navigator.serviceWorker.register(swUrl).then(function (reg) {
      function offerUpdate(worker) {
        showToast("A new version of My Maps is ready.", "Reload", function () { worker.postMessage("skip-waiting"); });
      }
      if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
      var toldOffline = false;
      function ready() { if (firstInstall && !toldOffline) { toldOffline = true; showToast("My Maps is ready to use offline."); } }
      function watch(worker) {
        if (!worker) return;
        worker.addEventListener("statechange", function () {
          if (worker.state !== "installed") return;
          if (navigator.serviceWorker.controller) offerUpdate(worker); else ready();
        });
      }
      // On a first visit the worker can finish installing before this code runs, so check where it already is.
      if (reg.installing) watch(reg.installing);
      else if (firstInstall && reg.active) ready();
      reg.addEventListener("updatefound", function () { watch(reg.installing); });
      // Check for a new version when the app comes back to the foreground.
      document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") reg.update().catch(function () {}); });
    }).catch(function () {});
  });
})();
