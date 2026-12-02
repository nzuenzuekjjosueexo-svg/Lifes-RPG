// notifications.js — rappels locaux quotidiens via le Service Worker (logique pure + intégration PWA)
(function (root) {
  const KEY = "liferpg.notify";
  const STATE_URL = "./__notify_state__";
  const DEFAULT_TIME = "19:00";

  function pad2(n) { return n < 10 ? "0" + n : String(n); }

  function localDayKey(date) {
    const d = date instanceof Date ? date : new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function parseTime(str) {
    if (typeof str !== "string") return { hours: 19, minutes: 0, text: DEFAULT_TIME };
    const m = /^(\d{1,2}):(\d{2})$/.exec(str.trim());
    if (!m) return { hours: 19, minutes: 0, text: DEFAULT_TIME };
    const h = Number(m[1]), min = Number(m[2]);
    if (!Number.isInteger(h) || !Number.isInteger(min) || h < 0 || h > 23 || min < 0 || min > 59) {
      return { hours: 19, minutes: 0, text: DEFAULT_TIME };
    }
    return { hours: h, minutes: min, text: pad2(h) + ":" + pad2(min) };
  }

  function isPastTargetTime(now, timeStr) {
    const d = now instanceof Date ? now : new Date();
    const t = parseTime(timeStr);
    const nowMins = d.getHours() * 60 + d.getMinutes();
    const targetMins = t.hours * 60 + t.minutes;
    return nowMins >= targetMins;
  }

  function nextTriggerDate(now, timeStr) {
    const d = now instanceof Date ? new Date(now.getTime()) : new Date();
    const t = parseTime(timeStr);
    const target = new Date(d.getFullYear(), d.getMonth(), d.getDate(), t.hours, t.minutes, 0, 0);
    if (target.getTime() <= d.getTime()) {
      target.setDate(target.getDate() + 1);
    }
    return target;
  }

  function shouldNotifyToday(opts) {
    if (!opts || !opts.enabled) return false;
    if (opts.permission !== "granted") return false;
    if (!(opts.totalCount > 0) || !(opts.pendingCount > 0)) return false;
    const now = opts.now instanceof Date ? opts.now : new Date();
    const today = opts.todayKey || localDayKey(now);
    if (opts.lastSentDay === today) return false;
    return isPastTargetTime(now, opts.time);
  }

  function buildReminderPayload(info) {
    const pending = Math.max(0, Number(info && info.pendingCount) || 0);
    const total = Math.max(0, Number(info && info.totalCount) || 0);
    const streak = Math.max(0, Number(info && info.streak) || 0);
    const bossName = info && info.bossName ? String(info.bossName) : "";
    const bossActive = !!(info && info.bossActive && bossName);
    const today = (info && info.todayKey) || localDayKey(new Date());

    let title;
    if (pending === 0) {
      title = "Toutes tes quêtes sont terminées !";
    } else if (pending === 1) {
      title = "1 quête t'attend encore aujourd'hui";
    } else {
      title = pending + " quêtes t'attendent encore aujourd'hui";
    }

    const parts = [];
    if (pending > 0 && total > 0) {
      parts.push("Progression du jour : " + (total - pending) + "/" + total + ".");
    } else {
      parts.push("Bravo, ta journée Life RPG est complète !");
    }
    if (pending > 0 && streak > 0) {
      parts.push("Protège ta série de " + streak + (streak > 1 ? " jours" : " jour") + ".");
    }
    if (pending > 0 && bossActive) {
      parts.push("Frappe " + bossName + " avant minuit.");
    }

    return {
      title: title,
      body: parts.join(" "),
      icon: "icons/icon-192.png",
      badge: "icons/icon-192.png",
      tag: "liferpg-daily-" + today,
      renotify: false,
      data: { url: "./#quetes", dayKey: today },
      actions: [{ action: "open", title: "Voir mes quêtes" }]
    };
  }

  function loadSettings() {
    try {
      const raw = root.localStorage && root.localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          enabled: !!parsed.enabled,
          time: parseTime(parsed.time).text,
          lastSentDay: typeof parsed.lastSentDay === "string" ? parsed.lastSentDay : null
        };
      }
    } catch (e) {}
    return { enabled: false, time: DEFAULT_TIME, lastSentDay: null };
  }

  function saveSettings(s) {
    try {
      if (root.localStorage) root.localStorage.setItem(KEY, JSON.stringify(s));
    } catch (e) {}
  }

  function isSupported() {
    return typeof root !== "undefined" && "Notification" in root;
  }

  function hasServiceWorker() {
    return typeof navigator !== "undefined" && "serviceWorker" in navigator;
  }

  function permissionState() {
    if (typeof root === "undefined" || !("Notification" in root)) return "unsupported";
    return root.Notification.permission || "default";
  }

  function isIOSUninstalled() {
    if (typeof navigator === "undefined") return false;
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent || "") ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const standalone = (root.matchMedia && root.matchMedia("(display-mode: standalone)").matches) ||
      navigator.standalone === true;
    return isIOS && !standalone;
  }

  let timerId = null;
  let intervalId = null;
  let onStatusChange = null;
  let stateProvider = null;
  let notifyInFlight = false;

  function emitStatus() {
    if (typeof onStatusChange === "function") onStatusChange(getStatus());
  }

  function getSnapshot() {
    const s = loadSettings();
    const info = typeof stateProvider === "function" ? stateProvider() : null;
    const total = info ? info.totalCount : 0;
    const pending = info ? info.pendingCount : 0;
    const today = info && info.todayKey ? info.todayKey : localDayKey(new Date());
    const payload = buildReminderPayload({
      pendingCount: pending,
      totalCount: total,
      streak: info ? info.streak : 0,
      bossName: info ? info.bossName : "",
      bossActive: info ? info.bossActive : false,
      todayKey: today
    });
    return {
      enabled: s.enabled,
      time: s.time,
      lastSentDay: s.lastSentDay,
      todayKey: today,
      totalCount: total,
      pendingCount: pending,
      payload: payload
    };
  }

  async function getSwRegistration(timeoutMs) {
    if (!hasServiceWorker()) return null;
    try {
      const existing = typeof navigator.serviceWorker.getRegistration === "function"
        ? await navigator.serviceWorker.getRegistration()
        : null;
      if (existing && existing.active) return existing;
      if (!navigator.serviceWorker.ready) return existing || null;
      let timer = null;
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise(resolve => {
          timer = setTimeout(() => resolve(existing || null), timeoutMs || 1500);
        })
      ]);
      if (timer) clearTimeout(timer);
      return reg || existing || null;
    } catch (e) {
      return null;
    }
  }

  async function postToSW(message) {
    const reg = await getSwRegistration(1500);
    if (!reg && (!hasServiceWorker() || !navigator.serviceWorker.controller)) return false;
    try {
      const target = (reg && reg.active) || (hasServiceWorker() && navigator.serviceWorker.controller);
      if (target) {
        target.postMessage(message);
        return true;
      }
    } catch (e) {}
    return false;
  }

  function showDirectNotification(payload, opts) {
    if (typeof root === "undefined" || !("Notification" in root) || permissionState() !== "granted") {
      return false;
    }
    try {
      new root.Notification(payload.title, {
        body: payload.body,
        icon: payload.icon || "icons/icon-192.png",
        tag: (opts && opts.tag) || payload.tag,
        data: payload.data || { url: "./#quetes" }
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  async function showViaServiceWorker(payload, opts) {
    const hasTrigger = !!(opts && opts.timestamp && typeof root.TimestampTrigger === "function");
    const reg = await getSwRegistration(1500);
    if (reg && typeof reg.showNotification === "function") {
      try {
        const showOpts = {
          body: payload.body,
          icon: payload.icon || "icons/icon-192.png",
          badge: payload.badge || "icons/icon-192.png",
          tag: (opts && opts.tag) || payload.tag,
          renotify: !!(opts && opts.renotify),
          data: payload.data || { url: "./#quetes" },
          actions: payload.actions || [{ action: "open", title: "Voir mes quêtes" }]
        };
        if (hasTrigger) {
          showOpts.showTrigger = new root.TimestampTrigger(opts.timestamp);
        }
        await reg.showNotification(payload.title, showOpts);
        return true;
      } catch (e) {}
    }
    if (hasTrigger) return false;
    if (await postToSW({ type: "SHOW_REMINDER", payload: payload })) return true;
    return showDirectNotification(payload, opts);
  }

  async function registerPeriodicSync(enabled) {
    const reg = await getSwRegistration(1500);
    if (!reg || !reg.periodicSync) return;
    try {
      if (enabled && permissionState() === "granted") {
        await reg.periodicSync.register("daily-quest-reminder", { minInterval: 12 * 60 * 60 * 1000 });
      } else if (!enabled) {
        await reg.periodicSync.unregister("daily-quest-reminder");
      }
    } catch (e) {}
  }

  async function syncReminderState() {
    const snap = getSnapshot();
    await postToSW({ type: "SYNC_REMINDER_STATE", state: snap, url: STATE_URL });
    if (hasServiceWorker() && typeof root.TimestampTrigger === "function") {
      try {
        const reg = await getSwRegistration(1500);
        if (!reg || typeof reg.getNotifications !== "function") return;
        const existing = await reg.getNotifications({ includeTriggered: true });
        existing.forEach(n => {
          if (n.tag && n.tag.indexOf("liferpg-scheduled-") === 0) n.close();
        });
        if (snap.enabled && permissionState() === "granted" && snap.pendingCount > 0) {
          const next = nextTriggerDate(new Date(), snap.time);
          await showViaServiceWorker(snap.payload, {
            tag: "liferpg-scheduled-" + localDayKey(next),
            timestamp: next.getTime()
          });
        }
      } catch (e) {}
    }
  }

  function clearTimer() {
    if (timerId) { clearTimeout(timerId); timerId = null; }
  }

  function scheduleForegroundCheck() {
    clearTimer();
    const s = loadSettings();
    if (!s.enabled || permissionState() !== "granted") return;
    const now = new Date();
    const target = nextTriggerDate(now, s.time);
    const delay = Math.min(target.getTime() - now.getTime() + 1500, 2147483647);
    timerId = setTimeout(() => { checkAndNotify(); }, delay);
    if (timerId && typeof timerId.unref === "function") timerId.unref();
  }

  async function checkAndNotify() {
    if (notifyInFlight) return;
    notifyInFlight = true;
    try {
      const snap = getSnapshot();
      const perm = permissionState();
      const now = new Date();
      const ok = shouldNotifyToday({
        enabled: snap.enabled,
        permission: perm,
        time: snap.time,
        now: now,
        todayKey: snap.todayKey,
        lastSentDay: snap.lastSentDay,
        pendingCount: snap.pendingCount,
        totalCount: snap.totalCount
      });
      if (ok) {
        const sent = await showViaServiceWorker(snap.payload);
        if (sent) {
          const cur = loadSettings();
          cur.lastSentDay = snap.todayKey;
          saveSettings(cur);
          await syncReminderState();
          emitStatus();
        }
      }
      scheduleForegroundCheck();
    } finally {
      notifyInFlight = false;
    }
  }

  function getStatus() {
    const s = loadSettings();
    const perm = permissionState();
    return {
      supported: isSupported(),
      iosNeedsInstall: isIOSUninstalled(),
      permission: perm,
      enabled: s.enabled && perm === "granted",
      rawEnabled: s.enabled,
      time: s.time,
      lastSentDay: s.lastSentDay
    };
  }

  async function setEnabled(want) {
    const s = loadSettings();
    if (!want) {
      s.enabled = false;
      saveSettings(s);
      clearTimer();
      await syncReminderState();
      await registerPeriodicSync(false);
      emitStatus();
      return { ok: true, status: getStatus() };
    }
    if (!isSupported()) {
      s.enabled = false;
      saveSettings(s);
      emitStatus();
      return { ok: false, reason: isIOSUninstalled() ? "ios-install" : "unsupported", status: getStatus() };
    }
    let perm = permissionState();
    if (perm === "default") {
      try { perm = await root.Notification.requestPermission(); } catch (e) { perm = permissionState(); }
    }
    if (perm !== "granted") {
      s.enabled = false;
      saveSettings(s);
      emitStatus();
      return { ok: false, reason: perm === "denied" ? "denied" : "dismissed", status: getStatus() };
    }
    s.enabled = true;
    saveSettings(s);
    await syncReminderState();
    await registerPeriodicSync(true);
    scheduleForegroundCheck();
    await checkAndNotify();
    emitStatus();
    return { ok: true, status: getStatus() };
  }

  async function setTime(timeStr) {
    const s = loadSettings();
    const nextTime = parseTime(timeStr).text;
    const now = new Date();
    const today = localDayKey(now);
    s.time = nextTime;
    if (s.lastSentDay === today && !isPastTargetTime(now, nextTime)) {
      s.lastSentDay = null;
    }
    saveSettings(s);
    await syncReminderState();
    scheduleForegroundCheck();
    await checkAndNotify();
    emitStatus();
    return s.time;
  }

  async function sendTestNotification() {
    if (!isSupported()) {
      return { ok: false, reason: isIOSUninstalled() ? "ios-install" : "unsupported" };
    }
    let perm = permissionState();
    if (perm === "default") {
      try { perm = await root.Notification.requestPermission(); } catch (e) { perm = permissionState(); }
    }
    if (perm !== "granted") {
      emitStatus();
      return { ok: false, reason: perm === "denied" ? "denied" : "dismissed" };
    }
    const snap = getSnapshot();
    const payload = snap.pendingCount > 0
      ? snap.payload
      : {
          title: "Life RPG · Rappel actif !",
          body: "Les notifications locales fonctionnent. Tu recevras un rappel dès qu'il te restera des quêtes.",
          icon: "icons/icon-192.png",
          badge: "icons/icon-192.png",
          tag: "liferpg-test",
          data: { url: "./#quetes" },
          actions: [{ action: "open", title: "Ouvrir Life RPG" }]
        };
    const ok = await showViaServiceWorker(payload, { tag: "liferpg-test", renotify: true });
    emitStatus();
    return { ok: ok, reason: ok ? "sent" : "unavailable" };
  }

  function init(options) {
    stateProvider = options && options.getState;
    onStatusChange = options && options.onStatusChange;
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) checkAndNotify();
      });
    }
    if (typeof root !== "undefined" && root.addEventListener) {
      root.addEventListener("focus", () => checkAndNotify());
    }
    if (intervalId) clearInterval(intervalId);
    if (typeof setInterval === "function" && typeof document !== "undefined") {
      intervalId = setInterval(() => checkAndNotify(), 60000);
    }
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", ev => {
        if (ev && ev.data && ev.data.type === "REMINDER_SENT" && ev.data.dayKey) {
          const cur = loadSettings();
          cur.lastSentDay = ev.data.dayKey;
          saveSettings(cur);
          emitStatus();
        }
      });
    }
    syncReminderState();
    scheduleForegroundCheck();
    checkAndNotify();
    emitStatus();
  }

  function refresh() {
    syncReminderState();
    checkAndNotify();
  }

  const api = {
    KEY: KEY,
    DEFAULT_TIME: DEFAULT_TIME,
    localDayKey: localDayKey,
    parseTime: parseTime,
    isPastTargetTime: isPastTargetTime,
    nextTriggerDate: nextTriggerDate,
    shouldNotifyToday: shouldNotifyToday,
    buildReminderPayload: buildReminderPayload,
    getStatus: getStatus,
    setEnabled: setEnabled,
    setTime: setTime,
    sendTestNotification: sendTestNotification,
    init: init,
    refresh: refresh
  };

  root.Notify = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
