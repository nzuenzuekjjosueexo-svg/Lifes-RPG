// pwa.js — installation et mode hors-ligne
(function () {
  const $ = id => document.getElementById(id);
  const standalone = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const secure = window.isSecureContext && location.protocol !== "file:";   // https ou localhost
  let deferred = null;
  const state = { offline: "pending", installable: false, installed: standalone() };
  window.PWA = { state: state };

  function say(text) { window.dispatchEvent(new CustomEvent("pwa-message", { detail: text })); }

  function render() {
    const val = $("pwa-offline"), btn = $("btn-install"), note = $("pwa-note");
    if (!val || !btn || !note) return;
    const labels = { pending: "Préparation…", ready: "Prêt", off: "Indisponible" };
    val.textContent = labels[state.offline];
    val.className = "cell-val" + (state.offline === "ready" ? " ok" : "");
    btn.hidden = !(state.installable && !state.installed);
    let msg = "";
    if (!secure) msg = "Pour installer l'appli et l'utiliser hors-ligne, ouvre-la depuis son adresse web (https) et non depuis un fichier.";
    else if (state.installed) msg = "Life RPG est installée sur cet appareil.";
    else if (isIOS) msg = "Sur iPhone et iPad : touche le bouton Partager, puis « Sur l'écran d'accueil ».";
    else if (state.installable) msg = "Installe l'appli pour l'ouvrir comme une application, en plein écran.";
    else msg = "Tu peux aussi l'installer depuis le menu de ton navigateur (« Installer l'application » ou « Ajouter à l'écran d'accueil »).";
    note.textContent = msg;
  }

  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();                          // on propose notre propre bouton, au bon moment
    deferred = e;
    state.installable = true;
    render();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null; state.installable = false; state.installed = true;
    render();
    say("Life RPG est installée !");
  });
  window.addEventListener("online", () => say("Connexion rétablie."));
  window.addEventListener("offline", () => say("Hors-ligne : tout continue de marcher, tes données restent sur l'appareil."));

  document.addEventListener("DOMContentLoaded", () => {
    const btn = $("btn-install");
    if (btn) btn.addEventListener("click", async () => {
      if (!deferred) return;
      deferred.prompt();
      try { await deferred.userChoice; } catch (e) {}
      deferred = null; state.installable = false;
      render();
    });
    render();
  });

  if (secure && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready).then(() => {
      state.offline = "ready"; render();
    }).catch(() => { state.offline = "off"; render(); });
  } else {
    state.offline = "off";
  }
})();
