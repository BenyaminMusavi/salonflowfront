// Capture a prompt that arrives before the root client component hydrates.
export const INSTALL_CAPTURE_SCRIPT = `(function () {
  var capture = { event: null, stop: function () {
    window.removeEventListener("beforeinstallprompt", remember);
  } };
  function remember(event) {
    if (typeof event.prompt !== "function") return;
    event.preventDefault();
    capture.event = event;
  }
  window.__saffaInstallCapture = capture;
  window.addEventListener("beforeinstallprompt", remember);
})();`;
