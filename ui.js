// ui.js — écrans, navigation, hidebar, boutique, cloud, IA et événements
(function () {
  const $ = id => document.getElementById(id);
  const root = document.documentElement;

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  const ICONS_BOOK = '<path d="M12 6.5C10.5 5 8 4.5 4 4.5v13c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-13c-4 0-6.5.5-8 2z"/><path d="M12 6.5v13"/>';

  function setBar(node, ratio) {
    if (node) node.style.transform = "scaleX(" + Math.max(0, Math.min(1, ratio)) + ")";
  }

  const ICONS = {
    force: '<path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12"/>',
    intellect: '<path d="M12 6.5C10.5 5 8 4.5 4 4.5v13c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-13c-4 0-6.5.5-8 2z"/><path d="M12 6.5v13"/>',
    discipline: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
    creativite: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1z"/><path d="M14.5 6.5l3 3"/>',
    vitalite: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'
  };
  const ITEM_ICONS = {
    feather: '<path d="M20 4c-8 0-14 5-14 12v4M6 20l8-8M20 4c0 8-4 12-10 12"/>',
    flame: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
    shield: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3z"/>',
    crown: '<path d="M4 8l4 4 4-6 4 6 4-4-2 10H6L4 8z"/>',
    star: '<path d="m12 3 2.7 5.5 6 .9-4.4 4.2 1 6-5.3-2.8-5.3 2.8 1-6-4.4-4.2 6-.9L12 3z"/>',
    sword: '<path d="M14 4h6v6L9 21l-3-3L14 4zM6 18l-3 3M8 14l4 4"/>',
    gem: '<path d="M6 4h12l3 5-9 11L3 9l3-5zM3 9h18M9 4l-1 5 4 11M15 4l1 5-4 11"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H4c0 3 1.5 5 4 5M16 6h4c0 3-1.5 5-4 5M12 13v4M8 20h8M10 17h4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    medal: '<circle cx="12" cy="9" r="5"/><path d="M8.5 13 7 21l5-3 5 3-1.5-8"/>',
    tree: '<circle cx="12" cy="5" r="2.2"/><circle cx="6" cy="19" r="2.2"/><circle cx="18" cy="19" r="2.2"/><path d="M12 7.2V12M12 12l-5 5M12 12l5 5"/>',
    book: ICONS_BOOK
  };
  window.RPG_ICONS = { stat: ICONS, item: ITEM_ICONS };
  const LOCK = '<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11"/>';
  const svg = inner => '<svg viewBox="0 0 24 24" aria-hidden="true">' + inner + "</svg>";

  function statDef(id) { return RPG.STATS.find(d => d.id === id); }
  function statLabel(id) { const d = statDef(id); return d ? d.label : id; }
  function statVar(id) { return "var(--c-" + id + ")"; }

  let cloudStatus = {
    configured: false,
    user: null,
    isAdmin: false,
    account: { plan: "free", trialUsed: false },
    isPro: false,
    trialDaysLeft: 0,
    proDaysLeft: null,
    syncStatus: "local",
    publicConfig: { aiConfigured: true, checkoutUrl: "", priceLabel: "", momoAirtel: "", momoMoov: "", contactUrl: "" }
  };
  const paymentsEnabled = () => Boolean(window.Payments && window.Payments.isEnabled());
  root.dataset.payments = paymentsEnabled() ? "on" : "off";
  const isProUser = () => Boolean(cloudStatus && cloudStatus.isPro);
  const hasProAccess = () => !paymentsEnabled() || isProUser();
  function safeHttpsUrl(raw) {
    const s = typeof raw === "string" ? raw.trim() : "";
    if (!/^https:\/\//i.test(s)) return "";
    try {
      const u = new URL(s);
      return u.protocol === "https:" ? u.toString() : "";
    } catch (e) {
      return "";
    }
  }

  const photoLoadState = new Map();
  function getGooglePhotoUrl() {
    if (!cloudStatus || !cloudStatus.user) return "";
    return safeHttpsUrl(cloudStatus.user.photoURL);
  }
  function currentAvatarLook(s) {
    if (!s || !s.player) return null;
    const info = RPG.levelInfo(s.player.xp);
    const klass = RPG.classOf(s);
    const a = s.player.avatar || {};
    return {
      skin: a.skin,
      hair: a.hair,
      color: a.color,
      classId: klass ? klass.id : null,
      level: info.level,
      cosmetics: s.player.cosmetics
    };
  }
  function preloadGooglePhoto(url) {
    if (!url || photoLoadState.has(url)) return;
    photoLoadState.set(url, "loading");
    const pre = new Image();
    pre.referrerPolicy = "no-referrer";
    pre.decoding = "async";
    pre.onload = () => {
      photoLoadState.set(url, pre.naturalWidth > 0 ? "loaded" : "error");
      syncProfileAvatars();
    };
    pre.onerror = () => {
      photoLoadState.set(url, "error");
      syncProfileAvatars();
    };
    pre.src = url;
  }
  function renderProfileAvatarNode(container, avSvg, look, useRealPhoto) {
    if (!container) return;
    const photoUrl = useRealPhoto !== false ? getGooglePhotoUrl() : "";
    const state = photoUrl ? photoLoadState.get(photoUrl) : "";
    const overlaySvg = (look && window.Avatar && Avatar.frameOverlaySvg)
      ? Avatar.frameOverlaySvg(look.level, look.cosmetics && look.cosmetics.frame)
      : "";
    const curImg = container.querySelector("img.google-av-img");
    const curFrame = container.dataset.frameKey || "";
    const nextFrame = (look && look.cosmetics && look.cosmetics.frame) || "default";
    if (photoUrl && state !== "error") {
      preloadGooglePhoto(photoUrl);
      if (curImg && curImg.dataset.src === photoUrl && curFrame === nextFrame) {
        if (state === "loaded") curImg.classList.add("is-loaded");
        return;
      }
      container.dataset.frameKey = nextFrame;
      container.innerHTML = avSvg;
      const img = document.createElement("img");
      img.className = "google-av-img" + (state === "loaded" ? " is-loaded" : "");
      img.alt = "Photo de profil Google";
      img.referrerPolicy = "no-referrer";
      img.decoding = "async";
      img.dataset.src = photoUrl;
      img.addEventListener("load", () => {
        if (img.naturalWidth > 0) {
          photoLoadState.set(photoUrl, "loaded");
          img.classList.add("is-loaded");
        } else {
          photoLoadState.set(photoUrl, "error");
          img.remove();
        }
      });
      img.addEventListener("error", () => {
        photoLoadState.set(photoUrl, "error");
        img.remove();
      });
      container.appendChild(img);
      if (overlaySvg) {
        const frameWrap = document.createElement("span");
        frameWrap.className = "av-frame-wrap";
        frameWrap.innerHTML = overlaySvg;
        container.appendChild(frameWrap);
      }
      img.src = photoUrl;
      return;
    }
    container.dataset.frameKey = nextFrame;
    container.innerHTML = avSvg;
  }
  function syncProfileAvatars(state) {
    const s = state || (window.RPG && RPG.state);
    if (!s) return;
    const look = currentAvatarLook(s);
    if (!look) return;
    const avSvg = Avatar.svg(look);
    renderProfileAvatarNode($("p-avatar"), avSvg, look, true);
    renderProfileAvatarNode($("hud-avatar"), avSvg, look, true);
    renderProfileAvatarNode($("hg-chip-av"), avSvg, look, true);
  }

  // ---------- Toast ----------
  let toastTimer = null;
  function toast(text) {
    const t = $("toast");
    t.textContent = text;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 3400);
  }

  function xpMessage(r) {
    const fancy = FX.isFx();
    let t = "+" + r.amount + " XP · +" + (r.gold || 0) + " Or · " + statLabel(r.statId);
    if (r.perfectGold > 0) t += " · +" + r.perfectGold + " Or (journée parfaite !)";
    if (r.statUp > 0) t += " · " + statLabel(r.statId) + " niv. " + r.statLevel + " !";
    if (r.playerUp > 0) { if (!fancy) t += " · NIVEAU " + r.playerLevel + " ! Vie restaurée."; }
    else if (r.heal > 0) t += " · +" + r.heal + " PV";
    if (r.boss && r.boss.dmg > 0) t += " · Boss −" + r.boss.dmg + " PV";
    if (!fancy) {
      if (r.boss && r.boss.defeated) t += " · BOSS VAINCU ! +" + r.boss.reward + " XP" + (r.boss.gold ? " · +" + r.boss.gold + " Or" : "");
      if (r.achievements && r.achievements.length) {
        t += " · Succès : " + r.achievements.map(a => a.name).join(", ");
      }
      if (r.talents && r.talents.length) t += " · Talent débloqué : " + r.talents.map(x => x.name).join(", ");
      if (r.classChanged) t += " · Nouvelle classe : " + r.classChanged.label + " !";
    }
    return t;
  }

  // ---------- Apparence, verre, skins studio & hidebar ----------
  const THEME_KEY = "liferpg.theme", GLASS_KEY = "liferpg.glass", HIDEBAR_KEY = "liferpg.hidebar", SKIN_KEY = "liferpg.skin";
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function load(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }
  const BAR_COLORS = { light: "#F5F7FB", dark: "#0D0F14" };
  function syncThemeColor(t) {
    const autoIsLight = window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches;
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => {
      if (!m.dataset.auto) m.dataset.auto = m.getAttribute("content");
      if (t === "light" || t === "dark") {
        m.setAttribute("content", BAR_COLORS[t]);
      } else if (m.getAttribute("media")) {
        m.setAttribute("content", m.dataset.auto);
      } else {
        m.setAttribute("content", autoIsLight ? BAR_COLORS.light : BAR_COLORS.dark);
      }
    });
  }
  function applyTheme(t) {
    root.dataset.theme = (t === "light" || t === "dark" || t === "auto") ? t : "dark";
    syncThemeColor(t);
  }
  function applyGlass(g) { if (g === "off") root.dataset.glass = "off"; else delete root.dataset.glass; }
  function applySkin(skinId) {
    const val = skinId && skinId !== "studio" ? skinId : "";
    if (val) root.dataset.skin = val;
    else delete root.dataset.skin;
    store(SKIN_KEY, skinId || "studio");
  }

  // ---------- Radar & Graphiques ----------
  let chart = null, xpChart = null, weekChart = null, radarLevels = [];
  function cssVar(name) { return getComputedStyle(root).getPropertyValue(name).trim(); }
  function rgba(hex, a) {
    const m = /^#([0-9a-f]{6})$/i.exec(hex);
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }
  const reducedMotion = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function renderRadar(s) {
    if (typeof Chart === "undefined" || !$("radar")) return;
    const r = RPG.radarData(s);
    radarLevels = r.levels;
    if (!chart) {
      const tint = cssVar("--tint");
      Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
      Chart.defaults.color = cssVar("--label2");
      chart = new Chart($("radar"), {
        type: "radar",
        data: {
          labels: r.labels,
          datasets: [{
            data: r.values,
            backgroundColor: rgba(tint, .2),
            borderColor: tint,
            borderWidth: 2,
            pointBackgroundColor: RPG.STATS.map(d => cssVar("--c-" + d.id)),
            pointBorderColor: cssVar("--card"),
            pointBorderWidth: 2,
            pointRadius: 5
          }]
        },
        options: {
          responsive: true,
          aspectRatio: 1,
          animation: reducedMotion() ? false : { duration: 500 },
          plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => "Niv. " + radarLevels[c.dataIndex] } } },
          scales: {
            r: {
              min: 0, max: r.max,
              ticks: { display: false, stepSize: 1 },
              grid: { color: cssVar("--sep") },
              angleLines: { color: cssVar("--sep") },
              pointLabels: { color: cssVar("--label"), font: { size: 13, weight: "500" } }
            }
          }
        }
      });
    } else {
      chart.data.datasets[0].data = r.values;
      chart.options.scales.r.max = r.max;
      chart.update();
    }
  }

  function rebuildRadar() {
    [chart, xpChart, weekChart].forEach(c => { if (c) c.destroy(); });
    chart = xpChart = weekChart = null;
    if (RPG.state) { renderRadar(RPG.state); renderActivity(RPG.state); }
  }
  function resizeCharts() { [chart, xpChart, weekChart].forEach(c => { if (c) c.resize(); }); }

  function chartAxes(stacked) {
    const tick = { color: cssVar("--label2"), font: { size: 11 } };
    return {
      x: { stacked: stacked, grid: { display: false }, border: { display: false }, ticks: Object.assign({ maxTicksLimit: stacked ? 8 : 6 }, tick) },
      y: { stacked: stacked, beginAtZero: true, grid: { color: cssVar("--sep") }, border: { display: false }, ticks: Object.assign({ maxTicksLimit: 4 }, tick) }
    };
  }

  function renderXpChart() {
    if (typeof Chart === "undefined" || !$("chart-xp")) return;
    const list = RPG.dayList(30);
    const labels = list.map(d => shortDate(d.day)), data = list.map(d => d.xp);
    $("chart-xp").setAttribute("aria-label", "Courbe d'XP sur 30 jours : " + data.reduce((a, b) => a + b, 0) + " XP au total");
    if (!xpChart) {
      xpChart = new Chart($("chart-xp"), {
        type: "line",
        data: { labels: labels, datasets: [{
          data: data, borderColor: cssVar("--tint"), borderWidth: 2.5, cubicInterpolationMode: "monotone", fill: true, pointRadius: 0,
          pointHoverRadius: 5, pointHoverBackgroundColor: cssVar("--tint"), pointHoverBorderColor: cssVar("--card"), pointHoverBorderWidth: 2,
          backgroundColor: c => {
            const a = c.chart.chartArea;
            if (!a) return rgba(cssVar("--tint"), .14);
            const g = c.chart.ctx.createLinearGradient(0, a.top, 0, a.bottom);
            g.addColorStop(0, rgba(cssVar("--tint"), .26)); g.addColorStop(1, rgba(cssVar("--tint"), .01));
            return g;
          }
        }] },
        options: {
          responsive: true, maintainAspectRatio: false, animation: reducedMotion() ? false : { duration: 500 },
          interaction: { mode: "index", intersect: false },
          plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => c.parsed.y + " XP" } } },
          scales: chartAxes(false)
        }
      });
    } else {
      xpChart.data.labels = labels;
      xpChart.data.datasets[0].data = data;
      xpChart.update();
    }
  }

  function renderWeekChart() {
    if (typeof Chart === "undefined" || !$("chart-week")) return;
    const weeks = RPG.weekly(8);
    const labels = weeks.map(w => Number(w.weekKey.slice(8)) + "/" + Number(w.weekKey.slice(5, 7)));
    const sets = RPG.STATS.map(d => ({ label: d.label, data: weeks.map(w => w.byStat[d.id]), backgroundColor: cssVar("--c-" + d.id), borderRadius: 4, borderSkipped: false, stack: "s" }));
    if (weeks.some(w => w.other > 0)) sets.push({ label: "Autres", data: weeks.map(w => w.other), backgroundColor: cssVar("--label3"), borderRadius: 4, borderSkipped: false, stack: "s" });
    const leg = $("week-legend");
    leg.textContent = "";
    sets.forEach(ds => { const li = el("li", "", ds.label); li.style.setProperty("--c", ds.backgroundColor); leg.appendChild(li); });
    $("chart-week").setAttribute("aria-label", "XP par stat sur 8 semaines : " + weeks.reduce((n, w) => n + w.xp, 0) + " XP au total");
    if (!weekChart) {
      weekChart = new Chart($("chart-week"), {
        type: "bar",
        data: { labels: labels, datasets: sets },
        options: {
          responsive: true, maintainAspectRatio: false, animation: reducedMotion() ? false : { duration: 500 },
          interaction: { mode: "index", intersect: false },
          plugins: { legend: { display: false }, tooltip: { callbacks: {
            label: c => c.dataset.label + " : " + c.parsed.y + " XP",
            footer: items => "Total : " + items.reduce((n, i) => n + i.parsed.y, 0) + " XP"
          } } },
          scales: chartAxes(true)
        }
      });
    } else {
      weekChart.data.labels = labels;
      weekChart.data.datasets = sets;
      weekChart.update();
    }
  }

  function renderHeat() {
    const box = $("heat");
    if (!box) return;
    box.textContent = "";
    const cells = RPG.heatmap(12);
    cells.forEach(c => {
      const i = el("i", "hc" + (c.future ? " future" : "") + (c.today ? " today" : "") + (c.perfect ? " perfect" : ""));
      i.dataset.l = c.level;
      if (!c.future) i.title = shortDate(c.day) + " · " + c.done + " quête" + (c.done > 1 ? "s" : "") + " · " + c.xp + " XP" + (c.perfect ? " · journée parfaite" : "");
      box.appendChild(i);
    });
    const active = cells.filter(c => c.done > 0).length;
    box.setAttribute("aria-label", "Carte de régularité : " + active + " jour" + (active > 1 ? "s" : "") + " actif" + (active > 1 ? "s" : "") + " sur les 12 dernières semaines");
  }

  function renderActivity(s) {
    const sum = RPG.activitySummary(30);
    $("k-xp").textContent = sum.xp;
    $("k-xp-s").textContent = "sur " + sum.days + " jours";
    $("k-active").textContent = sum.activeDays + "/" + sum.days;
    $("k-active-s").textContent = sum.activeDays ? Math.round(100 * sum.activeDays / sum.days) + " % des jours" : "Aucune activité";
    $("k-best").textContent = sum.best ? sum.best.xp + " XP" : "–";
    $("k-best-s").textContent = sum.best ? shortDate(sum.best.day) : "";
    $("k-avg").textContent = sum.avg;
    renderHeat();
    renderXpChart();
    renderWeekChart();
  }

  function setTheme(t) {
    applyTheme(t);
    store(THEME_KEY, t);
    setTimeout(rebuildRadar, 30);
  }

  // ---------- Héros ----------
  let heroView = "overview";
  function setHeroView(view) {
    const valid = ["overview", "arena", "activity"];
    heroView = valid.indexOf(view) >= 0 ? view : "overview";
    valid.forEach(v => {
      const pane = $("hero-pane-" + v);
      if (pane) pane.hidden = v !== heroView;
    });
    document.querySelectorAll("#hero-subtabs button").forEach(b => {
      const on = b.dataset.hview === heroView;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    });
    if (window.scrollY > 40) resetScroll();
    if (heroView === "overview" || heroView === "activity") {
      setTimeout(resizeCharts, 40);
    }
    if (RPG.state) renderHidebar(RPG.state);
  }

  function renderHero(s) {
    const info = RPG.levelInfo(s.player.xp);
    const klass = RPG.classOf(s);
    const title = RPG.titleFor(info.level);
    const label = klass ? klass.label + " · " + title : title;
    const hpRatio = s.player.hp / s.player.maxHp;
    const gold = s.player.gold || 0;

    $("p-name").textContent = s.player.name;
    $("q-greet-name").textContent = s.player.name;
    $("p-class").textContent = label;
    $("p-level").textContent = info.level;
    $("p-xp").textContent = info.into + "/" + info.need + (info.level > 1 ? " · Total " + s.player.xp : "");
    if ($("p-gold")) $("p-gold").textContent = gold;
    if ($("hg-gold-val")) $("hg-gold-val").textContent = gold;
    if ($("shop-gold-val")) $("shop-gold-val").textContent = gold + " Or";
    $("p-hp").textContent = s.player.hp;
    $("p-maxhp").textContent = s.player.maxHp;
    $("xp-ring").style.strokeDashoffset = 100 - Math.round(info.pct * 100);
    setBar($("hp-fill"), hpRatio);

    if ($("hg-chip-lvl")) $("hg-chip-lvl").textContent = "Niv. " + info.level + " · " + s.player.hp + " PV";

    if (klass) {
      $("p-classdesc").textContent = klass.desc + " Bonus : +" + Math.round(RPG.CLASS_BONUS * 100) +
        " % d'XP en " + statLabel(klass.stat) + ".";
    } else {
      $("p-classdesc").textContent = "Gagne " + RPG.CLASS_MIN_XP + " XP pour débloquer ta classe.";
    }
    const badge = s.player.badge && RPG.achById(s.player.badge);
    $("p-badge").hidden = !badge;
    if (badge) {
      $("p-badge").textContent = badge.name;
      $("p-badge").className = "badge r-" + badge.rarity;
    }
    $("p-streak").textContent = "Série : " + RPG.streak() + " · Record : " + (s.player.bestStreak || 0);
    const cos = s.player.cosmetics || {};
    applySkin(cos.themeSkin || "studio");
    if ($("hero-profile-card")) {
      if (cos.nameplate && cos.nameplate !== "none") $("hero-profile-card").dataset.nameplate = cos.nameplate;
      else delete $("hero-profile-card").dataset.nameplate;
    }
    if ($("hero-pfx-layer")) {
      $("hero-pfx-layer").innerHTML = (window.Avatar && Avatar.profileFxSvg) ? Avatar.profileFxSvg(cos.profileFx) : "";
    }
    syncProfileAvatars(s);
    renderRadar(s);
    renderActivity(s);

    const list = $("stats");
    list.textContent = "";
    RPG.STATS.forEach(def => {
      const si = RPG.levelInfo(s.stats[def.id].xp, RPG.xpToNextStat);
      const li = el("li", "stat" + (klass && klass.stat === def.id ? " dominant" : ""));
      li.style.setProperty("--c", statVar(def.id));
      const ico = el("span", "stat-ico");
      ico.innerHTML = svg(ICONS[def.id] || "");
      const main = el("div", "stat-main");
      const top = el("div", "stat-top");
      top.append(el("span", "stat-name", def.label), el("span", "stat-val", "Niv. " + si.level + " · " + si.into + "/" + si.need + " (" + s.stats[def.id].xp + " XP)"));
      const mini = el("div", "mini");
      const fill = el("span");
      setBar(fill, si.pct);
      mini.appendChild(fill);
      main.append(top, mini);
      li.append(ico, main);
      list.appendChild(li);
    });
    renderBossLog(s);
  }

  // ---------- Écran Quêtes ----------
  let popId = null, bossHit = false;
  let questFilter = "all", questSearch = "", questStat = "all";

  function renderQuests(s) {
    const day = RPG.todayKey();
    const d = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    $("q-date").textContent = d.charAt(0).toUpperCase() + d.slice(1);

    if ($("q-quota")) {
      const payOn = paymentsEnabled();
      $("q-quota").hidden = !payOn;
      if (payOn) {
        const count = RPG.activeQuestCount(s);
        $("q-quota").textContent = isProUser() ? "Pro · Illimité" : count + "/" + RPG.FREE_QUEST_LIMIT;
        $("q-quota").classList.toggle("pro", isProUser());
      }
    }

    const qTerm = questSearch.trim().toLowerCase();
    const activeQuests = (s.quests || []).filter(q => !q.archived);
    const visible = activeQuests.filter(q => {
      const scheduled = RPG.isQuestScheduledFor(q, day);
      const done = RPG.isDone(q, day);
      if (questFilter === "todo" && (!scheduled || done)) return false;
      if (questFilter === "done" && !done) return false;
      if (questStat !== "all" && q.stat !== questStat) return false;
      if (qTerm && q.title.toLowerCase().indexOf(qTerm) === -1) return false;
      return true;
    }).sort((a, b) => {
      const sa = RPG.isQuestScheduledFor(a, day) ? 0 : 1;
      const sb = RPG.isQuestScheduledFor(b, day) ? 0 : 1;
      return sa - sb;
    });

    const list = $("quest-list");
    const isGrid = $("q-main").dataset.qview === "grid";
    list.textContent = "";
    if (!isGrid && visible.length) {
      const head = el("li", "qhead");
      head.setAttribute("aria-hidden", "true");
      ["", "Quête", "Stat", "Rythme", "Gain", ""].forEach(t => head.appendChild(el("span", "", t)));
      list.appendChild(head);
    }
    visible.forEach(q => {
      const done = RPG.isDone(q, day);
      const scheduled = RPG.isQuestScheduledFor(q, day);
      const li = el("li", "quest" + (done ? " done" : "") + (!scheduled ? " offday" : "") + (q.id === popId ? " pop" : ""));
      li.dataset.id = q.id;
      li.style.setProperty("--c", statVar(q.stat));

      const chk = el("button", "check");
      chk.type = "button";
      chk.dataset.act = "toggle";
      chk.setAttribute("aria-pressed", String(done));
      chk.setAttribute("aria-label", (done ? "Annuler : " : "Terminer : ") + q.title);

      const xp = done ? q.done[day].xp : RPG.xpPreview(q);
      const gold = done && q.done[day].gold !== undefined ? q.done[day].gold : RPG.goldPreview(q);
      const recLabel = RPG.recurrenceLabel(q);
      const diff = RPG.diffOf(q.difficulty).label;
      const body = el("div", "qbody");
      body.dataset.act = "edit";
      const metaParts = [statLabel(q.stat), diff, recLabel, "+" + xp + " XP · +" + gold + " Or"];
      if (!scheduled && !done) metaParts.push("Hors jour");
      body.append(el("span", "qtitle", q.title), el("span", "qmeta", metaParts.join(" · ")));

      const edit = el("button", "edit");
      edit.type = "button";
      edit.dataset.act = "edit";
      edit.setAttribute("aria-label", "Modifier la quête : " + q.title);

      li.append(
        chk,
        body,
        el("span", "qstat", statLabel(q.stat)),
        el("span", "qdiff", scheduled ? recLabel : "Repos · " + recLabel),
        el("span", "qxp", "+" + xp + " · " + gold + " Or"),
        edit
      );
      list.appendChild(li);
    });
    popId = null;

    const p = RPG.todayProgress();
    const pct = p.total ? Math.round(100 * p.done / p.total) : 0;
    $("q-progress").textContent = p.total ? p.done + "/" + p.total + " quêtes faites aujourd'hui" : "Aucune quête prévue aujourd'hui";
    $("q-pct").textContent = pct + "%";
    $("q-ring").style.strokeDashoffset = 100 - pct;
    $("q-toolbar").hidden = activeQuests.length === 0;
    $("q-empty").hidden = activeQuests.length > 0;
    $("q-filter-empty").hidden = !(activeQuests.length > 0 && visible.length === 0);
    list.hidden = visible.length === 0;

    const streak = RPG.streak();
    const bonus = Math.round(RPG.streakBonus() * 100);
    $("c-streak").textContent = streak + (streak > 1 ? " jours" : " jour");
    $("c-streak").className = "tile-v" + (streak > 0 ? " hot" : "");
    $("c-streak-sub").textContent = bonus > 0 ? "+" + bonus + " % d'XP grâce à ta série" : streak > 0 ? "Le bonus d'XP démarre demain" : "Termine une quête pour la lancer";
    const tired = s.player.hp <= 0;
    $("c-hp").textContent = tired ? "Épuisé" : s.player.hp + "/" + s.player.maxHp;
    $("c-hp").className = "tile-v" + (tired ? " warn" : "");
    $("c-hp-sub").textContent = tired ? "XP ÷2 : termine des quêtes pour te soigner" : "points de vie";
    setBar($("c-hp-bar"), s.player.hp / s.player.maxHp);
    $("q-sub").textContent = !p.total ? "Crée ou planifie une quête" : p.done === p.total ? "Journée parfaite ! +15 Or" : "Encore " + (p.total - p.done) + " à faire";
    renderBoss(s);
  }

  function renderBoss(s) {
    const b = s.boss, card = $("boss-card");
    card.hidden = !b;
    const pill = $("hg-top-pill"), pillText = $("hg-pill-text");
    if (pill && pillText) {
      pill.hidden = !b;
      if (b) {
        pillText.textContent = b.defeated
          ? "Boss vaincu : " + b.name + " (+" + b.rewardXP + " XP)"
          : b.name + " · " + b.hp + "/" + b.maxHp + " PV restants";
      }
    }
    if (!b) return;
    $("b-name").textContent = b.name;
    $("b-line").textContent = b.line || "";
    setBar($("b-fill"), b.hp / b.maxHp);
    card.classList.toggle("defeated", b.defeated);
    $("b-hp").textContent = b.defeated ? "Vaincu · +" + b.rewardXP + " XP · +" + (b.rewardGold || 0) + " Or" : b.hp + "/" + b.maxHp + " PV";
    const left = RPG.daysLeftInWeek(RPG.todayKey());
    $("b-days").textContent = b.defeated ? "Victoire" : (left <= 1 ? "Dernier jour" : left + " jours");
    if (bossHit) {
      bossHit = false;
      card.classList.remove("hit");
      void card.offsetWidth;
      card.classList.add("hit");
    }
  }

  function weekLabel(key) {
    const a = key.split("-").map(Number);
    return "Semaine du " + new Date(a[0], a[1] - 1, a[2]).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  }

  function renderBossLog(s) {
    const list = $("boss-log");
    list.textContent = "";
    const rows = s.bossLog.slice(-5).reverse();
    rows.forEach(x => {
      const win = x.result === "win";
      const li = el("li", "stat");
      li.style.setProperty("--c", win ? "var(--green)" : "var(--red)");
      const ico = el("span", "stat-ico");
      ico.innerHTML = svg(win ? '<path d="m6 12.5 4 4 8-9"/>' : '<path d="M7 7l10 10M17 7 7 17"/>');
      const main = el("div", "stat-main");
      const top = el("div", "stat-top");
      top.append(el("span", "stat-name", x.name), el("span", "stat-val", win ? "Vaincu" : "Échec"));
      main.append(top, el("span", "qmeta", weekLabel(x.weekKey)));
      li.append(ico, main);
      list.appendChild(li);
    });
    list.hidden = rows.length === 0;
    const wins = RPG.bossWins();
    $("boss-total").textContent = rows.length || wins
      ? "Boss vaincus : " + wins + ". Le boss de la semaine apparaît dans l'onglet Quêtes."
      : "Aucun boss terminé pour l'instant. Le boss de la semaine apparaît dans l'onglet Quêtes.";
  }

  // ---------- Boutique & Packs ----------
  let cosFilter = "all";
  function renderBoutique(s) {
    if (!$("rw-list")) return;
    const gold = s.player.gold || 0;
    if ($("shop-gold-val")) $("shop-gold-val").textContent = gold + " Or";

    // Idées rapides
    const presets = $("rw-presets");
    presets.textContent = "";
    const existingRwTitles = (s.shopRewards || []).map(r => r.title.toLowerCase());
    (RPG.PRESET_REWARDS || []).forEach(pr => {
      const already = existingRwTitles.indexOf(pr.title.toLowerCase()) !== -1;
      const b = el("button", "rw-preset-chip" + (already ? " added" : ""), (already ? "✓ " : "+ ") + pr.title + " · " + pr.cost + " Or");
      b.type = "button";
      b.disabled = already;
      b.addEventListener("click", () => {
        try {
          RPG.addReward(pr);
          toast("Récompense ajoutée à ta boutique !");
        } catch (err) { toast(err.message); }
      });
      presets.appendChild(b);
    });

    // Récompenses personnalisées
    const rwList = $("rw-list");
    rwList.textContent = "";
    const rewards = s.shopRewards || [];
    $("rw-empty").hidden = rewards.length > 0;
    rewards.forEach(rw => {
      const canBuy = gold >= rw.cost;
      const li = el("li", "card rw-card");
      const top = el("div", "rw-top");
      const ico = el("span", "rw-ico");
      ico.innerHTML = svg(ITEM_ICONS[rw.icon] || ITEM_ICONS.star);
      const info = el("div", "rw-info");
      info.append(el("b", "rw-title", rw.title));
      if (rw.note) info.append(el("small", "rw-note", rw.note));
      const del = el("button", "rw-del", "×");
      del.type = "button";
      del.title = "Supprimer cette récompense";
      del.setAttribute("aria-label", "Supprimer " + rw.title);
      del.addEventListener("click", () => {
        RPG.deleteReward(rw.id);
        toast("Récompense supprimée.");
      });
      top.append(ico, info, del);

      const foot = el("div", "rw-foot");
      const meta = el("span", "rw-count", rw.redeemedCount > 0 ? "Utilisée " + rw.redeemedCount + "×" : "Prête");
      const buyBtn = el("button", "rw-buy" + (canBuy ? "" : " off"), "Échanger · " + rw.cost + " Or");
      buyBtn.type = "button";
      buyBtn.addEventListener("click", () => {
        try {
          const out = RPG.redeemReward(rw.id);
          FX.sound("unlock");
          FX.burst(innerWidth / 2, innerHeight * 0.35, { count: 45, power: 8, angle: -Math.PI / 2, spread: Math.PI });
          toast("Récompense débloquée : " + out.title + " (−" + out.cost + " Or)");
        } catch (err) {
          toast(err.message);
        }
      });
      foot.append(meta, buyBtn);
      li.append(top, foot);
      rwList.appendChild(li);
    });

    // Cosmétiques, Plaques, Effets & Thèmes Studio
    const cosGrid = $("cos-grid");
    cosGrid.textContent = "";
    const slotLabels = {
      frame: "Cadre",
      acc: "Accessoire",
      nameplate: "Plaque",
      profileFx: "Effet profil",
      themeSkin: "Thème Studio"
    };
    const equipped = s.player.cosmetics || {};
    const payOn = paymentsEnabled();
    const proAccess = hasProAccess();
    (RPG.COSMETICS || []).filter(c => cosFilter === "all" || c.slot === cosFilter).forEach(c => {
      const unlocked = RPG.hasCosmetic(c.id, s);
      const isEq = equipped[c.slot] === c.id;
      const lockedByPro = Boolean(payOn && c.proOnly && !proAccess);
      const li = el("li", "card cos-card" + (isEq ? " equipped" : "") + (unlocked ? " owned" : ""));

      const stageBtn = el("button", "cos-stage");
      stageBtn.type = "button";
      stageBtn.title = "Aperçu : " + c.name;
      stageBtn.setAttribute("aria-label", "Voir l'aperçu de " + c.name);
      stageBtn.appendChild(buildCosmeticStageThumb(c, s));
      const eyeTag = el("span", "cos-stage-eye", "Aperçu");
      stageBtn.appendChild(eyeTag);
      stageBtn.addEventListener("click", () => openCosmeticPreview(c.id));

      const body = el("div", "cos-body");
      const slotText = (slotLabels[c.slot] || c.slot) + (isEq ? " · Équipé" : unlocked ? " · Débloqué" : " · " + c.cost + " Or");
      body.append(el("b", "cos-name", c.name), el("span", "cos-slot", slotText), el("p", "cos-desc", c.desc));
      if (payOn && c.proOnly) body.appendChild(el("span", "rar r-legendary", "Pro"));

      const actions = el("div", "cos-actions");
      const previewBtn = el("button", "cos-preview-btn", "Aperçu");
      previewBtn.type = "button";
      previewBtn.setAttribute("aria-label", "Voir l'aperçu de " + c.name);
      previewBtn.addEventListener("click", () => openCosmeticPreview(c.id));

      const btn = el("button", "cos-btn" + (isEq ? " on" : ""),
        lockedByPro ? "Pro" : isEq ? "Retirer" : unlocked ? "Équiper" : c.cost + " Or");
      btn.type = "button";
      btn.setAttribute("aria-label", (lockedByPro ? "Réservé Pro : " : isEq ? "Retirer " : unlocked ? "Équiper " : "Débloquer ") + c.name);
      btn.addEventListener("click", () => handleCosmeticAction(c));

      actions.append(previewBtn, btn);
      li.append(stageBtn, body, actions);
      cosGrid.appendChild(li);
    });

    // Packs de défis guidés
    const packsGrid = $("packs-grid");
    packsGrid.textContent = "";
    const existingQ = new Set((s.quests || []).map(q => q.title));
    (RPG.CHALLENGE_PACKS || []).forEach(pack => {
      const li = el("li", "card pack-card");
      const head = el("div", "pack-head");
      head.append(el("b", "pack-name", pack.name));
      if (payOn) {
        head.appendChild(el("span", "rar " + (pack.proOnly ? "r-legendary" : "r-rare"), pack.proOnly ? "Pro" : "Gratuit"));
      } else {
        head.appendChild(el("span", "rar r-rare", pack.quests.length + " quêtes"));
      }
      const desc = el("p", "pack-desc", pack.desc);
      const qPreview = el("ul", "pack-qlist");
      let allAdded = true;
      pack.quests.forEach(pq => {
        if (!existingQ.has(pq.title)) allAdded = false;
        qPreview.appendChild(el("li", "", pq.title + " · " + statLabel(pq.stat)));
      });
      const btn = el("button", "pack-btn" + (allAdded ? " done" : ""),
        allAdded ? "Déjà ajouté" : (payOn && pack.proOnly && !proAccess) ? "Débloquer avec Pro" : "Ajouter ces 3 quêtes");
      btn.type = "button";
      btn.disabled = allAdded;
      btn.addEventListener("click", () => {
        try {
          const out = RPG.addChallengePack(pack.id, proAccess);
          toast(out.added > 0 ? out.added + " quêtes ajoutées depuis « " + pack.name + " » !" : "Ces quêtes sont déjà actives.");
        } catch (err) {
          toast(err.message);
          if ((err.code === "PRO_REQUIRED" || err.code === "FREE_LIMIT_QUESTS") && payOn) openProModal();
        }
      });
      li.append(head, desc, qPreview, btn);
      packsGrid.appendChild(li);
    });
  }

  // ---------- Talents ----------
  let talentFilter = "all";
  function renderTalents(s) {
    const tree = $("tree");
    tree.textContent = "";
    let unlocked = 0;
    RPG.STATS.forEach(def => {
      const lvl = s.stats[def.id].level;
      const matching = RPG.TALENTS.filter(t => {
        const on = lvl >= t.level;
        if (on && t.stat === def.id) unlocked++;
        if (t.stat !== def.id) return false;
        if (talentFilter === "on") return on;
        if (talentFilter === "locked") return !on;
        return true;
      });
      if (!matching.length) return;
      const group = el("section", "tgroup card");
      group.style.setProperty("--c", statVar(def.id));
      const head = el("div", "tgroup-head");
      const ico = el("span", "stat-ico");
      ico.innerHTML = svg(ICONS[def.id] || "");
      const ttl = el("div");
      ttl.append(el("p", "tgroup-name", def.label), el("p", "tgroup-lvl", "Niveau " + lvl));
      head.append(ico, ttl);
      const chain = el("ol", "tchain");
      matching.forEach(t => {
        const on = lvl >= t.level;
        const li = el("li", "talent" + (on ? " on" : ""));
        li.title = t.name + " : " + t.desc;
        const node = el("span", "t-node");
        node.innerHTML = svg(on ? (ICONS[def.id] || "") : LOCK);
        const body = el("div", "t-body");
        body.append(el("p", "t-name", t.name), el("p", "t-desc", t.desc), el("p", "t-req", on ? "Débloqué" : "Niveau " + t.level + " requis"));
        li.append(node, body);
        chain.appendChild(li);
      });
      group.append(head, chain);
      tree.appendChild(group);
    });
    $("t-count").textContent = unlocked + " talent" + (unlocked > 1 ? "s" : "") + " débloqué" + (unlocked > 1 ? "s" : "") + " sur " + RPG.TALENTS.length;
    const lines = RPG.fxLines(RPG.talentFx());
    const fl = $("fx-list");
    fl.textContent = "";
    lines.forEach(t => fl.appendChild(el("li", "", t)));
    $("fx-empty").textContent = lines.length ? "" : "Aucun bonus pour l'instant : monte une stat au niveau 2 pour débloquer ton premier talent.";
  }

  // ---------- Célébrations ----------
  function popEl(node) {
    if (!node) return;
    node.classList.remove("pop");
    void node.offsetWidth;
    node.classList.add("pop");
  }

  function celebrateResult(r, pos) {
    const x = pos ? pos.x : innerWidth / 2, y = pos ? pos.y : innerHeight / 2;
    const boss = r.boss, bc = $("boss-card");

    if (boss && boss.defeated) FX.sound("boss");
    else if (r.playerUp > 0) FX.sound("levelup");
    else if ((r.achievements && r.achievements.length) || (r.talents && r.talents.length)) FX.sound("unlock");
    else FX.sound("check");
    if (boss && boss.dmg > 0 && !boss.defeated) setTimeout(() => FX.sound("hit"), 110);

    const totalGold = (r.gold || 0) + (r.perfectGold || 0);
    FX.floatText("+" + r.amount + " XP · +" + totalGold + " Or", x, y - 6, cssVar("--c-" + r.statId));
    FX.burst(x, y, { count: 14, power: 5, angle: -Math.PI / 2, spread: Math.PI * 0.8 });
    if (FX.isFx() && !FX.reduced()) popEl(document.querySelector(".t-progress .ring-wrap"));
    if (boss && boss.dmg > 0 && bc && !bc.hidden) {
      const bb = bc.getBoundingClientRect();
      setTimeout(() => FX.floatText("−" + boss.dmg + " PV", bb.left + bb.width / 2, bb.top + 24, cssVar("--red")), 140);
    }

    const cards = [];
    if (r.playerUp > 0) cards.push({ kind: "level", k: "Niveau supérieur", big: String(r.playerLevel), sub: RPG.titleFor(r.playerLevel), icon: svg(ITEM_ICONS.crown) });
    if (boss && boss.defeated) cards.push({ kind: "boss", k: "Boss vaincu", big: RPG.state.boss.name, sub: "+" + boss.reward + " XP · +" + (boss.gold || 0) + " Or", icon: svg(ITEM_ICONS.trophy) });
    if (r.classChanged) cards.push({ kind: "class", k: "Nouvelle classe", big: r.classChanged.label, sub: r.classChanged.desc, icon: svg(ICONS[r.classChanged.stat]) });
    (r.talents || []).forEach(t => cards.push({ kind: "talent", k: "Talent débloqué", big: t.name, sub: t.desc, icon: svg(ICONS[t.stat]) }));
    (r.achievements || []).forEach(a => cards.push({ kind: "ach", rarity: a.rarity, k: "Succès débloqué", big: a.name, sub: "Objet : " + a.item.name, icon: svg(ITEM_ICONS[a.item.icon] || ITEM_ICONS.star) }));
    if (cards.length > 4) {
      const extra = cards.length - 3;
      cards.length = 3;
      cards.push({ kind: "ach", rarity: "common", k: "Et aussi", big: "+" + extra + " nouveautés", sub: "Regarde les onglets Talents et Succès", icon: svg(ITEM_ICONS.star) });
    }
    cards.forEach(c => FX.celebrate(c));

    if (r.playerUp > 0) {
      FX.burst(innerWidth / 2, 70, { count: 110, power: 10, angle: Math.PI / 2, spread: Math.PI * 1.2 });
      if (navigator.vibrate && !FX.reduced()) navigator.vibrate([20, 40, 20]);
    }
    if (boss && boss.defeated && bc) {
      const bb = bc.getBoundingClientRect();
      FX.burst(bb.left + bb.width * 0.2, bb.top + 30, { count: 70, power: 10, angle: -Math.PI / 3, spread: Math.PI * 0.7 });
      FX.burst(bb.left + bb.width * 0.8, bb.top + 30, { count: 70, power: 10, angle: -2 * Math.PI / 3, spread: Math.PI * 0.7 });
      if (navigator.vibrate && !FX.reduced()) navigator.vibrate([30, 50, 30, 50, 60]);
    }
  }

  // ---------- Succès ----------
  const RANK = { common: 0, rare: 1, epic: 2, legendary: 3 };
  const rarLabel = id => RPG.RARITIES.find(r => r.id === id).label;
  function shortDate(key) {
    const a = key.split("-").map(Number);
    return new Date(a[0], a[1] - 1, a[2]).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  }

  let achFilter = "all";
  function renderAchievements(s) {
    const total = RPG.ACHIEVEMENTS.length, got = s.achievements.length;
    const pct = Math.round(100 * got / total);
    const items = s.loot.reduce((n, l) => n + l.count, 0);
    $("a-count").textContent = got + " succès débloqué" + (got > 1 ? "s" : "") + " sur " + total;
    $("a-pct").textContent = pct + "%";
    $("a-ring").style.strokeDashoffset = 100 - pct;
    $("a-big").textContent = got + "/" + total + " succès";
    $("a-sub").textContent = items + (items > 1 ? " objets" : " objet") + " dans l'inventaire";

    const grid = $("loot-grid");
    grid.textContent = "";
    s.loot.map(l => ({ l: l, def: RPG.itemDef(l.id) })).filter(x => x.def)
      .sort((a, b) => RANK[b.def.rarity] - RANK[a.def.rarity] || a.def.name.localeCompare(b.def.name, "fr"))
      .forEach(x => {
        const li = el("li", "item r-" + x.def.rarity);
        const ico = el("span", "ico");
        ico.innerHTML = svg(ITEM_ICONS[x.def.icon] || ITEM_ICONS.star);
        li.append(ico, el("p", "item-name", x.def.name), el("p", "item-from", x.def.from));
        li.appendChild(el("span", "rar", rarLabel(x.def.rarity)));
        if (x.l.count > 1) li.appendChild(el("span", "item-count", "×" + x.l.count));
        grid.appendChild(li);
      });
    grid.hidden = s.loot.length === 0;
    $("loot-empty").textContent = s.loot.length ? "" : "Aucun objet pour l'instant : débloque un succès ou vaincs un boss pour en gagner.";

    const main = $("a-main");
    main.textContent = "";
    RPG.ACH_CATEGORIES.forEach(cat => {
      const allInCat = RPG.ACHIEVEMENTS.filter(a => a.cat === cat);
      const done = allInCat.filter(a => RPG.hasAch(a.id)).length;
      const list = allInCat.filter(a => {
        const has = RPG.hasAch(a.id);
        if (achFilter === "on") return has;
        if (achFilter === "todo") return !has;
        return true;
      });
      if (!list.length) return;
      main.appendChild(el("h2", "section", cat + " · " + done + "/" + allInCat.length));
      const ul = el("ul", "alist");
      list.forEach(a => {
        const rec = s.achievements.find(x => x.id === a.id);
        const li = el("li", "ach r-" + a.rarity + (rec ? " on" : ""));
        li.dataset.id = a.id;
        const ico = el("span", "ach-ico");
        ico.innerHTML = svg(rec ? (ITEM_ICONS[a.item.icon] || ITEM_ICONS.star) : LOCK);
        const body = el("div", "ach-body");
        const name = el("p", "ach-name", a.name);
        name.appendChild(el("span", "rar", rarLabel(a.rarity)));
        body.append(name, el("p", "ach-desc", a.desc));
        if (rec) {
          body.appendChild(el("p", "ach-meta", "Débloqué le " + shortDate(rec.date) + " · Objet : " + a.item.name));
          const pin = el("button", "pin", s.player.badge === a.id ? "Affiché sur le profil" : "Afficher sur le profil");
          pin.type = "button";
          pin.dataset.pin = a.id;
          pin.setAttribute("aria-pressed", String(s.player.badge === a.id));
          body.appendChild(pin);
        } else {
          const pg = RPG.achProgress(a);
          const bar = el("div", "progress");
          const fill = el("span");
          setBar(fill, pg.value / pg.n);
          bar.appendChild(fill);
          body.append(bar, el("p", "ach-prog", pg.value + "/" + pg.n));
        }
        li.append(ico, body);
        ul.appendChild(li);
      });
      main.appendChild(ul);
    });
    if (!main.childNodes.length) {
      main.appendChild(el("p", "note", achFilter === "on" ? "Aucun succès débloqué pour l'instant." : "Tous les succès de cette vue sont débloqués !"));
    }
  }

  // ---------- Mon personnage & Réglages ----------
  function buildAvatarForm() {
    const sw = (name, i, color, label) => {
      const l = el("label", "sw"), r = el("input"), s = el("span");
      r.type = "radio"; r.name = name; r.value = i; r.setAttribute("aria-label", label);
      s.style.setProperty("--sw", color);
      l.append(r, s);
      return l;
    };
    Avatar.SKINS.forEach((c, i) => $("av-skins").appendChild(sw("av-skin", i, c, "Teint " + (i + 1))));
    Avatar.HAIRS.forEach((c, i) => $("av-colors").appendChild(sw("av-color", i, c, "Couleur " + (i + 1))));
    Avatar.HAIR_STYLES.forEach((n, i) => {
      const l = el("label"), r = el("input");
      r.type = "radio"; r.name = "av-hair"; r.value = i;
      l.append(r, el("span", "", n));
      $("av-hair-seg").appendChild(l);
    });
    $("avatar-box").addEventListener("change", e => {
      if (!e.target.name || e.target.name.indexOf("av-") !== 0) return;
      const v = n => { const c = document.querySelector('#avatar-box input[name="' + n + '"]:checked'); return c ? Number(c.value) : 0; };
      const next = { skin: v("av-skin"), hair: v("av-hair"), color: v("av-color") };
      if (RPG.state) {
        const klass = RPG.classOf(RPG.state), lvl = RPG.levelInfo(RPG.state.player.xp).level;
        const avSvg = Avatar.svg({
          skin: next.skin, hair: next.hair, color: next.color,
          classId: klass ? klass.id : null, level: lvl, cosmetics: RPG.state.player.cosmetics
        });
        $("av-preview").innerHTML = avSvg;
      }
      RPG.setAvatar(next);
    });
  }

  function renderAvatarSettings(s) {
    const a = s.player.avatar, klass = RPG.classOf(s), lvl = RPG.levelInfo(s.player.xp).level;
    const avSvg = Avatar.svg({
      skin: a.skin, hair: a.hair, color: a.color,
      classId: klass ? klass.id : null, level: lvl, cosmetics: s.player.cosmetics
    });
    $("av-preview").innerHTML = avSvg;
    syncProfileAvatars(s);
    [["av-skin", a.skin], ["av-hair", a.hair], ["av-color", a.color]].forEach(p => {
      const i = document.querySelector('#avatar-box input[name="' + p[0] + '"][value="' + p[1] + '"]');
      if (i) i.checked = true;
    });
    if ($("av-hair-seg").firstChild && $("av-hair-seg").querySelector(".thumb")) syncSeg($("av-hair-seg"));
    const googlePhoto = getGooglePhotoUrl();
    const hasPhotoActive = Boolean(googlePhoto && photoLoadState.get(googlePhoto) !== "error");
    $("av-note").textContent = (klass ? "Classe actuelle : " + klass.label + ". " : "Pas encore de classe. ") +
      (hasPhotoActive
        ? "Ta photo Google est affichée sur ton profil ; personnalise ici ton avatar RPG et ses cosmétiques."
        : "Débloque des cadres et accessoires dans la Boutique avec ton Or.");
  }

  function renderAvatarOnly(s) {
    renderAvatarSettings(s);
  }

  function renderSettings(s) {
    renderAvatarSettings(s);
    if (document.activeElement !== $("in-name")) $("in-name").value = s.player.name;
  }

  // ---------- Hidebar contextuelle (PC) ----------
  let activeScreen = "quetes";
  function setHidebar(open) {
    if (open) root.dataset.hidebar = "open";
    else delete root.dataset.hidebar;
    store(HIDEBAR_KEY, open ? "open" : "closed");
    setTimeout(resizeCharts, 220);
  }
  function toggleHidebar() { setHidebar(root.dataset.hidebar !== "open"); }

  function renderHidebar(s) {
    const body = $("hb-body"), titleEl = $("hb-title"), kEl = $("hb-k");
    if (!body || !s) return;
    body.textContent = "";

    const statBtn = (label, val, onClick, accent) => {
      const b = el("button", "hb-item" + (accent ? " accent" : ""));
      b.type = "button";
      b.append(el("span", "", label), el("strong", "num", val));
      b.addEventListener("click", onClick);
      return b;
    };

    if (activeScreen === "quetes") {
      kEl.textContent = "Poste de quête";
      titleEl.textContent = "Quêtes du jour";
      const p = RPG.todayProgress();
      const left = Math.max(0, p.total - p.done);
      body.appendChild(statBtn("Progression", p.done + "/" + p.total, () => {}, true));
      body.appendChild(statBtn("Or en poche", (s.player.gold || 0) + " Or", () => { location.hash = "#boutique"; }));
      body.appendChild(statBtn("Nouvelle quête", "+", () => openDialog(null)));
      body.appendChild(statBtn("Coach IA Gemini", paymentsEnabled() ? (isProUser() ? "Prêt" : "Pro") : (cloudStatus.user ? "Prêt" : "Google"), () => openAiModal()));
      if (s.boss) {
        const bcard = el("div", "hb-mini-card");
        bcard.append(el("small", "", "Boss hebdomadaire"), el("b", "", s.boss.name), el("span", "num", s.boss.defeated ? "Vaincu !" : s.boss.hp + " / " + s.boss.maxHp + " PV"));
        body.appendChild(bcard);
      }
      if (left > 0) body.appendChild(el("p", "hb-tip", "Termine toutes tes quêtes du jour pour gagner +15 Or bonus."));
    } else if (activeScreen === "boutique") {
      kEl.textContent = "Économie";
      titleEl.textContent = "Boutique & Défis";
      body.appendChild(statBtn("Solde disponible", (s.player.gold || 0) + " Or", () => {}, true));
      body.appendChild(statBtn("Récompenses actives", String((s.shopRewards || []).length), () => {}));
      body.appendChild(statBtn("Cosmétiques", (s.player.unlockedCosmetics || []).length + "/" + RPG.COSMETICS.length, () => {}));
      body.appendChild(statBtn("Retour aux quêtes", "→", () => { location.hash = "#quetes"; }));
    } else if (activeScreen === "perso") {
      kEl.textContent = "Personnage";
      titleEl.textContent = s.player.name;
      body.appendChild(statBtn("Vue d'ensemble", heroView === "overview" ? "Actif" : "Voir", () => setHeroView("overview"), heroView === "overview"));
      body.appendChild(statBtn("Arène & Boss", heroView === "arena" ? "Actif" : "Voir", () => setHeroView("arena"), heroView === "arena"));
      body.appendChild(statBtn("Activité & Graphes", heroView === "activity" ? "Actif" : "Voir", () => setHeroView("activity"), heroView === "activity"));
      body.appendChild(statBtn("Succès & Trophées", (s.achievements || []).length + "/" + RPG.ACHIEVEMENTS.length, () => { location.hash = "#succes"; }));
    } else if (activeScreen === "talents") {
      kEl.textContent = "Maîtrise";
      titleEl.textContent = "Talents";
      const fxCount = RPG.fxLines(RPG.talentFx()).length;
      body.appendChild(statBtn("Bonus actifs", String(fxCount), () => {}, true));
      body.appendChild(statBtn("Tous", talentFilter === "all" ? "✓" : "", () => { talentFilter = "all"; renderTalents(s); }));
      body.appendChild(statBtn("Débloqués", talentFilter === "on" ? "✓" : "", () => { talentFilter = "on"; renderTalents(s); }));
    } else if (activeScreen === "succes") {
      kEl.textContent = "Collection";
      titleEl.textContent = "Succès & Objets";
      body.appendChild(statBtn("Succès", s.achievements.length + "/" + RPG.ACHIEVEMENTS.length, () => {}, true));
      body.appendChild(statBtn("Objets", String(s.loot.reduce((n, l) => n + l.count, 0)), () => {}));
    } else {
      kEl.textContent = "Paramètres";
      titleEl.textContent = "Réglages";
      body.appendChild(statBtn("Compte Cloud", cloudStatus.user ? "Connecté" : "Local", () => { if (!cloudStatus.user && window.Cloud) Cloud.signInWithGoogle().catch(e => toast(e.message)); }, Boolean(cloudStatus.user)));
      body.appendChild(statBtn("Exporter JSON", "↓", () => { RPG.exportJSON(); toast("Sauvegarde exportée."); }));
    }

    // Carte d'état abonnement / synchronisation en pied de Hidebar
    if ($("hb-plan-name")) {
      const payOn = paymentsEnabled();
      const pro = isProUser();
      const syncLabels = { local: "Mode local", syncing: "Sync…", synced: "Cloud synchronisé", offline: "Hors-ligne", error: "Erreur sync", conflict: "Choix requis" };
      const qCount = RPG.activeQuestCount(s);
      $("hb-sync-dot").dataset.state = cloudStatus.syncStatus || "local";
      if (!payOn) {
        $("hb-plan-name").textContent = cloudStatus.user ? "Compte Google" : "Sauvegarde locale";
        $("hb-plan-sub").textContent = (syncLabels[cloudStatus.syncStatus] || "Local") + " · " + qCount + (qCount > 1 ? " quêtes" : " quête");
        $("hb-plan-btn").textContent = cloudStatus.user ? "Ouvrir Coach IA" : "Connecter Google";
      } else {
        $("hb-plan-name").textContent = pro ? (cloudStatus.account.plan === "pro_trial" ? "Essai Pro (" + cloudStatus.trialDaysLeft + " j)" : "Life RPG Pro") : "Aventurier";
        $("hb-plan-sub").textContent = (syncLabels[cloudStatus.syncStatus] || "Local") + (pro ? " · Illimité" : " · " + qCount + "/" + RPG.FREE_QUEST_LIMIT + " quêtes");
        $("hb-plan-btn").textContent = pro ? "Ouvrir Coach IA" : "Passer à Life RPG Pro";
      }
    }
  }

  // ---------- Cloud, Pass Pro Gabon & Admin ----------
  let lastAdminListUid = "";
  async function refreshAdminCodeList() {
    const listEl = $("admin-code-list");
    if (!listEl || !window.Cloud || !cloudStatus.isAdmin) return;
    listEl.textContent = "";
    try {
      const items = await Cloud.listProCodes();
      if (!items.length) {
        listEl.appendChild(el("li", "admin-code-empty", "Aucun code Pass Pro généré pour l'instant."));
        return;
      }
      items.slice(0, 20).forEach(item => {
        const li = el("li", "admin-code-item");
        const info = el("div", "admin-code-info");
        const durLabel = item.durationDays === 0 ? "À vie" : item.durationDays + " jours";
        info.append(
          el("b", "", item.label || "Pass Pro"),
          el("small", "", durLabel + " · " + (item.status === "used" ? "Utilisé" : "Disponible"))
        );
        const actions = el("div", "admin-code-act");
        actions.appendChild(el("span", "rar " + (item.status === "used" ? "r-common" : "r-rare"), item.status === "used" ? "Utilisé" : "Actif"));
        if (item.status === "unused") {
          const rev = el("button", "admin-code-del", "Révoquer");
          rev.type = "button";
          rev.addEventListener("click", async () => {
            try {
              await Cloud.revokeProCode(item.codeHash || item.id);
              toast("Code révoqué.");
              refreshAdminCodeList();
            } catch (err) { toast(err.message); }
          });
          actions.appendChild(rev);
        }
        li.append(info, actions);
        listEl.appendChild(li);
      });
    } catch (err) {
      listEl.appendChild(el("li", "admin-code-empty", "Impossible de charger les codes."));
    }
  }

  function renderCloudUI(status) {
    cloudStatus = status || cloudStatus;
    const payOn = paymentsEnabled();
    root.dataset.payments = payOn ? "on" : "off";
    const signedIn = Boolean(cloudStatus.user);
    if ($("acct-signed-out")) {
      $("acct-signed-out").hidden = signedIn;
      const lastBenefit = $("acct-signed-out").querySelector(".acct-list li:last-child");
      if (lastBenefit) {
        lastBenefit.textContent = payOn
          ? "Accès à l'essai gratuit Life RPG Pro (14 jours) & Coach IA"
          : "Coach IA Gemini & boutique d'Or inclus avec ton compte";
      }
    }
    if ($("acct-signed-in")) $("acct-signed-in").hidden = !signedIn;
    if ($("btn-open-pro")) $("btn-open-pro").hidden = !payOn;
    if ($("rail-pro-btn")) $("rail-pro-btn").hidden = !payOn;

    if (signedIn && cloudStatus.user) {
      $("acct-name").textContent = cloudStatus.user.displayName || "Aventurier";
      $("acct-email").textContent = cloudStatus.user.email || "";
      const av = $("acct-avatar");
      const fallbackLetter = (cloudStatus.user.displayName || "J").charAt(0).toUpperCase();
      const photoUrl = safeHttpsUrl(cloudStatus.user.photoURL);
      av.textContent = "";
      if (photoUrl && photoLoadState.get(photoUrl) !== "error") {
        preloadGooglePhoto(photoUrl);
        const img = document.createElement("img");
        img.src = photoUrl;
        img.alt = "Photo de profil Google";
        img.referrerPolicy = "no-referrer";
        img.decoding = "async";
        img.addEventListener("error", () => {
          photoLoadState.set(photoUrl, "error");
          av.textContent = fallbackLetter;
          syncProfileAvatars();
        });
        av.appendChild(img);
      } else {
        av.textContent = fallbackLetter;
      }
      const planText = !payOn
        ? "Compte Google"
        : isProUser()
          ? (cloudStatus.account.plan === "pro_trial"
              ? "Essai Pro · " + cloudStatus.trialDaysLeft + " j"
              : (cloudStatus.proDaysLeft !== null ? "Pass Pro · " + cloudStatus.proDaysLeft + " j" : "Life RPG Pro"))
          : "Aventurier · Gratuit";
      $("acct-plan-badge").textContent = planText;
      const statusMap = {
        syncing: "Synchronisation…",
        synced: "Synchronisé en temps réel",
        offline: "Hors-ligne (sauvé localement)",
        error: cloudStatus.lastErrorMsg || "Erreur de synchronisation",
        conflict: "Choix de fusion en attente"
      };
      $("acct-sync-status").textContent = statusMap[cloudStatus.syncStatus] || "Connecté";
      $("acct-sync-status").dataset.state = cloudStatus.syncStatus;
    }

    // Panneau créateur Pass Pro (visible uniquement si paiements activés et administrateur vérifié)
    if ($("admin-pro-wrap")) {
      const showAdmin = Boolean(payOn && signedIn && cloudStatus.isAdmin);
      $("admin-pro-wrap").hidden = !showAdmin;
      if (showAdmin) {
        if ($("btn-admin-self-pro")) {
          const selfPro = cloudStatus.account && cloudStatus.account.plan === "pro";
          $("btn-admin-self-pro").textContent = selfPro ? "Repasser en Gratuit" : "Activer Pro";
        }
        if (cloudStatus.user && lastAdminListUid !== cloudStatus.user.uid) {
          lastAdminListUid = cloudStatus.user.uid;
          refreshAdminCodeList();
        }
      } else {
        lastAdminListUid = "";
      }
    }

    // Configuration publique paiements (masquée si PAYMENTS_ENABLED = false)
    const pub = payOn ? (cloudStatus.publicConfig || {}) : {};
    if ($("pro-price-pill")) {
      const priceLabel = typeof pub.priceLabel === "string" ? pub.priceLabel.trim() : "";
      $("pro-price-pill").hidden = !priceLabel;
      $("pro-price-pill").textContent = priceLabel;
    }
    if ($("btn-checkout-pro")) {
      const url = payOn ? safeHttpsUrl(pub.checkoutUrl) : "";
      $("btn-checkout-pro").hidden = !url;
      if (url) $("btn-checkout-pro").href = url;
    }
    if ($("pro-momo-nums")) {
      const nums = $("pro-momo-nums");
      nums.textContent = "";
      if (payOn && pub.momoAirtel) {
        const chip = el("span", "pro-momo-chip");
        chip.append(el("small", "", "Airtel Money"), el("b", "num", pub.momoAirtel));
        nums.appendChild(chip);
      }
      if (payOn && pub.momoMoov) {
        const chip = el("span", "pro-momo-chip");
        chip.append(el("small", "", "Moov Money"), el("b", "num", pub.momoMoov));
        nums.appendChild(chip);
      }
      nums.hidden = nums.childNodes.length === 0;
    }
    if ($("btn-pro-contact")) {
      const contactUrl = payOn ? safeHttpsUrl(pub.contactUrl) : "";
      $("btn-pro-contact").hidden = !contactUrl;
      if (contactUrl) $("btn-pro-contact").href = contactUrl;
    }
    if ($("pro-momo-desc")) {
      $("pro-momo-desc").textContent = (pub.momoAirtel || pub.momoMoov)
        ? "Effectue le transfert Mobile Money ci-dessous puis saisis le code Pass Pro reçu."
        : "Sans carte bancaire : règle par Airtel Money, Moov Money ou lien local (SingPay, CinetPay, Chariow) puis active ton Pass Pro ci-dessous.";
    }

    // Statut essai / abonnement Pro
    if (payOn && $("btn-start-trial") && $("pro-trial-note") && $("pro-status-pill")) {
      const pro = isProUser();
      const trialUsed = Boolean(cloudStatus.account && cloudStatus.account.trialUsed);
      $("pro-status-pill").textContent = pro ? "Pro actif" : "Freemium";
      if (pro) {
        $("btn-start-trial").hidden = true;
        if (cloudStatus.account.plan === "pro_trial") {
          $("pro-trial-note").textContent = "Ton essai gratuit Life RPG Pro est actif (" + cloudStatus.trialDaysLeft + " jours restants).";
        } else if (cloudStatus.proDaysLeft !== null) {
          $("pro-trial-note").textContent = "Ton Pass Life RPG Pro est actif (" + cloudStatus.proDaysLeft + " jours restants).";
        } else {
          $("pro-trial-note").textContent = "Ton Pass Life RPG Pro illimité est actif.";
        }
      } else if (trialUsed) {
        $("btn-start-trial").hidden = true;
        $("pro-trial-note").textContent = "Ton essai gratuit de 14 jours a déjà été utilisé sur ce compte.";
      } else {
        $("btn-start-trial").hidden = false;
        $("pro-trial-note").textContent = cloudStatus.user
          ? "Active 14 jours gratuits en 1 clic, sans carte bancaire."
          : "Connecte-toi d'abord avec Google (dans Réglages) pour activer ton essai gratuit de 14 jours.";
      }
    }

    // Modale de conflit Cloud / Local (rendu DOM sécurisé sans innerHTML)
    if (cloudStatus.mergePending && $("dlg-merge") && !$("dlg-merge").open) {
      const m = cloudStatus.mergePending;
      const box = $("merge-cards");
      box.textContent = "";
      const makeCard = (cls, title, row) => {
        const card = el("div", cls);
        card.append(
          el("b", "", title),
          el("span", "", row.name + " · Niv. " + row.level),
          el("small", "", row.xp + " XP · " + row.gold + " Or · " + row.questsCount + " quêtes")
        );
        return card;
      };
      box.append(
        makeCard("merge-card", "Cet appareil", m.local),
        makeCard("merge-card cloud", "Compte Google", m.cloud)
      );
      $("dlg-merge").showModal();
    }

    if (RPG.state) {
      renderQuests(RPG.state);
      renderBoutique(RPG.state);
      renderAvatarSettings(RPG.state);
      renderHidebar(RPG.state);
    }
  }

  let shownDay = null, saveWarned = false;
  function render(s) {
    shownDay = RPG.todayKey();
    if (RPG.saveFailed && !saveWarned) {
      saveWarned = true;
      toast("Sauvegarde impossible sur cet appareil. Pense à exporter tes données.");
    }
    renderQuests(s);
    renderBoutique(s);
    renderHero(s);
    renderTalents(s);
    renderAchievements(s);
    renderSettings(s);
    renderHidebar(s);
    if (window.Arena) Arena.render(s);
    if (window.Notify) Notify.refresh();
  }

  // ---------- Navigation ----------
  const SCREENS = ["quetes", "boutique", "perso", "talents", "succes", "reglages"];
  const TITLES = { quetes: "Quêtes", boutique: "Boutique", perso: "Héros", talents: "Talents", succes: "Succès", reglages: "Réglages" };

  function resetScroll() {
    if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  function updateNavbar() { $("navbar").classList.toggle("on", window.scrollY > 40); }

  function show() {
    let name = location.hash.slice(1);
    if (SCREENS.indexOf(name) === -1) name = "quetes";
    activeScreen = name;
    SCREENS.forEach(n => { if ($("screen-" + n)) $("screen-" + n).hidden = n !== name; });
    document.querySelectorAll(".tabs a[data-tab]").forEach(a => {
      if (a.dataset.tab === name) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    $("nav-title").textContent = TITLES[name];
    resetScroll();
    updateNavbar();
    if (RPG.state) renderHidebar(RPG.state);
    requestAnimationFrame(() => {
      resetScroll();
      updateNavbar();
      if (name === "perso") resizeCharts();
    });
  }

  // ---------- Segmented controls ----------
  function syncSeg(seg) {
    const inputs = Array.prototype.slice.call(seg.querySelectorAll("input"));
    seg.style.setProperty("--n", inputs.length);
    seg.style.setProperty("--i", Math.max(0, inputs.findIndex(i => i.checked)));
  }
  function initSegs() {
    document.querySelectorAll(".seg").forEach(seg => {
      if (!seg.classList.contains("seg-wrap")) {
        const thumb = el("i", "thumb");
        thumb.setAttribute("aria-hidden", "true");
        seg.insertBefore(thumb, seg.firstChild);
        syncSeg(seg);
        seg.addEventListener("change", () => syncSeg(seg));
      }
      requestAnimationFrame(() => requestAnimationFrame(() => seg.classList.add("ready")));
    });
    requestAnimationFrame(() => requestAnimationFrame(() => $("tabs").classList.add("ready")));
  }

  // ---------- Modale Quête (avec récurrence & jours précis) ----------
  let editingId = null;
  function getDiff() { const c = document.querySelector("#f-diff input:checked"); return c ? c.value : "moyen"; }
  function setDiff(v) {
    const i = document.querySelector('#f-diff input[value="' + v + '"]');
    if (i) i.checked = true;
    syncSeg($("f-diff"));
    showReward();
  }
  function showReward() {
    const d = RPG.diffOf(getDiff());
    const statId = $("f-stat") ? $("f-stat").value : RPG.STATS[0].id;
    const previewXp = RPG.xpPreview({ stat: statId, difficulty: getDiff() });
    const previewGold = RPG.goldPreview({ difficulty: getDiff() });
    const tired = RPG.state && RPG.state.player && RPG.state.player.hp <= 0;
    let txt = "Gain estimé : +" + previewXp + " XP · +" + previewGold + " Or";
    if (previewXp !== d.xp || previewGold !== (d.gold || 10)) {
      txt += " (base " + d.xp + " XP · " + (d.gold || 10) + " Or)";
    }
    if (tired) txt += " · Épuisé : XP ÷2";
    $("f-xp").textContent = txt;
  }
  function syncWeekdayVisibility() {
    if ($("f-weekdays")) $("f-weekdays").hidden = $("f-rec").value !== "custom";
  }
  function getSelectedWeekdays() {
    return Array.prototype.slice.call(document.querySelectorAll("#f-weekdays input:checked")).map(i => Number(i.value));
  }
  function setSelectedWeekdays(arr) {
    const set = new Set(arr || []);
    document.querySelectorAll("#f-weekdays input").forEach(i => { i.checked = set.has(Number(i.value)); });
  }

  function openDialog(id, opts) {
    editingId = id || null;
    $("dlg").classList.toggle("instant", !!(opts && opts.instant));
    const q = id ? RPG.findQuest(id) : null;
    $("dlg-title").textContent = q ? "Modifier la quête" : "Nouvelle quête";
    $("f-save").textContent = q ? "Enregistrer" : "Ajouter";
    $("f-title").value = q ? q.title : "";
    $("f-stat").value = q ? q.stat : RPG.STATS[0].id;
    $("f-rec").value = q ? (q.recurrence || "daily") : "daily";
    setSelectedWeekdays(q ? q.daysOfWeek : [0, 2, 4]);
    syncWeekdayVisibility();
    setDiff(q ? q.difficulty : "moyen");
    $("f-delete-wrap").hidden = !q;
    $("dlg").showModal();
    if (!q) $("f-title").focus();
  }

  // ---------- Modales Pro & Coach IA ----------
  function openProModal() {
    if (!paymentsEnabled()) return;
    if ($("dlg-pro")) $("dlg-pro").showModal();
  }

  let aiMode = "suggest_quests";
  function openAiModal() {
    if (!cloudStatus.user) {
      toast("Connecte-toi avec Google (Réglages) pour utiliser le Coach IA.");
      location.hash = "#reglages";
      return;
    }
    if (paymentsEnabled() && !isProUser()) {
      openProModal();
      return;
    }
    if ($("dlg-ai")) $("dlg-ai").showModal();
  }

  function setAiMode(m) {
    aiMode = m === "weekly_review" ? "weekly_review" : "suggest_quests";
    $("ai-pane-suggest").hidden = aiMode !== "suggest_quests";
    $("ai-pane-review").hidden = aiMode !== "weekly_review";
    document.querySelectorAll("#ai-mode-tabs button").forEach(b => {
      const on = b.dataset.aimode === aiMode;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    });
  }

  async function runAiCoach(mode) {
    if (!window.Cloud) return;
    const out = $("ai-output");
    out.hidden = false;
    out.textContent = "";
    out.appendChild(el("p", "ai-loading", "Le Coach IA analyse ton profil…"));
    try {
      const res = await Cloud.askAiCoach({ mode: mode, goalText: $("ai-goal").value });
      out.textContent = "";
      if (res.mode === "weekly_review" && res.review) {
        const card = el("div", "ai-review-card");
        card.append(
          el("p", "eyebrow", "Stat à prioriser : " + statLabel(res.review.focusStat)),
          el("h3", "", res.review.headline),
          el("p", "ai-summary", res.review.summary),
          el("p", "ai-tip", "Action demain : " + res.review.tip)
        );
        out.appendChild(card);
      } else if (Array.isArray(res.quests)) {
        out.appendChild(el("p", "ai-advice", res.advice || ""));
        const ul = el("ul", "ai-quest-list");
        res.quests.forEach(q => {
          const li = el("li", "ai-q-item");
          const info = el("div", "ai-q-info");
          info.append(el("b", "", q.title), el("small", "", statLabel(q.stat) + " · " + RPG.diffOf(q.difficulty).label + " · " + RPG.recurrenceLabel(q)));
          const addBtn = el("button", "hg-comp-btn", "Ajouter");
          addBtn.type = "button";
          addBtn.addEventListener("click", () => {
            try {
              RPG.addQuest(q, { enforceFreeLimit: paymentsEnabled(), isPro: hasProAccess() });
              addBtn.textContent = "Ajoutée ✓";
              addBtn.disabled = true;
              toast("Quête ajoutée !");
            } catch (err) {
              toast(err.message);
            }
          });
          li.append(info, addBtn);
          ul.appendChild(li);
        });
        out.appendChild(ul);
      }
    } catch (err) {
      out.textContent = "";
      out.appendChild(el("p", "ai-error", err.message || "Erreur lors de la réponse du Coach IA."));
      if (err.code === "PRO_REQUIRED" && paymentsEnabled()) openProModal();
    }
  }

  // ---------- Détection PC / Mobile ----------
  function placeNewButton() {
    const target = root.dataset.device === "desktop" ? $("tb-actions") : $("q-main");
    if ($("btn-new") && $("btn-new").parentNode !== target) target.appendChild($("btn-new"));
  }
  function detectDevice() {
    const fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
    const mode = fine && window.innerWidth >= 860 ? "desktop" : "mobile";
    if (root.dataset.device !== mode) {
      root.dataset.device = mode;
      if (!load(QVIEW_KEY, "") && typeof applyQView === "function") {
        applyQView(mode === "desktop" ? "grid" : "list");
      }
      setTimeout(resizeCharts, 60);
    }
    placeNewButton();
  }

  // ---------- Initialisation des contrôles ----------
  RPG.STATS.forEach(d => {
    $("f-stat").add(new Option(d.label, d.id));
    $("q-stat-filter").add(new Option(d.label, d.id));
    $("quick-stat").add(new Option(d.label, d.id));
  });
  RPG.DIFFICULTIES.forEach(d => {
    $("quick-diff").add(new Option(d.label + " (+" + d.xp + " XP · +" + (d.gold || 10) + " Or)", d.id));
  });
  $("quick-diff").value = "moyen";

  RPG.RECURRENCES.forEach(r => {
    $("f-rec").add(new Option(r.label, r.id));
    if (r.id !== "custom") $("quick-rec").add(new Option(r.label, r.id));
  });
  $("f-rec").addEventListener("change", syncWeekdayVisibility);
  $("f-stat").addEventListener("change", showReward);

  RPG.WEEK_DAYS.forEach((lbl, idx) => {
    const label = el("label", "wd-chip");
    const inp = el("input");
    inp.type = "checkbox"; inp.value = idx;
    label.append(inp, el("span", "", lbl));
    $("f-weekdays").appendChild(label);
  });

  $("quick-form").addEventListener("submit", e => {
    e.preventDefault();
    const title = $("quick-title").value;
    try {
      RPG.addQuest(
        { title: title, stat: $("quick-stat").value, difficulty: $("quick-diff").value, recurrence: $("quick-rec").value },
        { enforceFreeLimit: paymentsEnabled(), isPro: hasProAccess() }
      );
      $("quick-title").value = "";
      toast("Quête ajoutée !");
    } catch (err) {
      toast(err.message);
      if (err.code === "FREE_LIMIT_QUESTS" && paymentsEnabled()) openProModal();
      else $("quick-title").focus();
    }
  });

  if ($("rw-form")) {
    $("rw-form").addEventListener("submit", e => {
      e.preventDefault();
      try {
        RPG.addReward({
          title: $("rw-title").value,
          cost: $("rw-cost").value,
          note: $("rw-note").value,
          icon: $("rw-icon").value
        });
        $("rw-title").value = "";
        $("rw-note").value = "";
        toast("Récompense ajoutée à la boutique !");
      } catch (err) {
        toast(err.message);
      }
    });
  }

  const QVIEW_KEY = "liferpg.qview";
  function applyQView(v) {
    const mode = v === "grid" ? "grid" : "list";
    $("q-main").dataset.qview = mode;
    document.querySelectorAll("#q-view button").forEach(b => {
      const on = b.dataset.view === mode;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    if (RPG.state) renderQuests(RPG.state);
  }
  applyQView(load(QVIEW_KEY, root.dataset.device === "desktop" ? "grid" : "list"));
  $("q-view").addEventListener("click", e => {
    const b = e.target.closest("button[data-view]");
    if (!b) return;
    applyQView(b.dataset.view);
    store(QVIEW_KEY, b.dataset.view);
  });

  function syncQuestFilterUI() {
    document.querySelectorAll("#q-filter button").forEach(b => {
      const on = b.dataset.filter === questFilter;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    });
  }
  $("q-filter").addEventListener("click", e => {
    const b = e.target.closest("button[data-filter]");
    if (!b) return;
    questFilter = b.dataset.filter;
    syncQuestFilterUI();
    if (RPG.state) renderQuests(RPG.state);
  });
  $("q-search").addEventListener("input", e => {
    questSearch = e.target.value;
    if (RPG.state) renderQuests(RPG.state);
  });
  $("q-stat-filter").addEventListener("change", e => {
    questStat = e.target.value;
    if (RPG.state) renderQuests(RPG.state);
  });
  $("btn-clear-filters").addEventListener("click", () => {
    questFilter = "all"; questSearch = ""; questStat = "all";
    $("q-search").value = "";
    $("q-stat-filter").value = "all";
    syncQuestFilterUI();
    if (RPG.state) renderQuests(RPG.state);
  });

  if ($("cos-filter")) {
    $("cos-filter").addEventListener("click", e => {
      const b = e.target.closest("button[data-cfilter]");
      if (!b) return;
      cosFilter = b.dataset.cfilter;
      document.querySelectorAll("#cos-filter button").forEach(x => {
        const on = x.dataset.cfilter === cosFilter;
        x.classList.toggle("active", on);
        x.setAttribute("aria-selected", String(on));
      });
      if (RPG.state) renderBoutique(RPG.state);
    });
  }

  if ($("hero-subtabs")) {
    $("hero-subtabs").addEventListener("click", e => {
      const b = e.target.closest("button[data-hview]");
      if (!b) return;
      setHeroView(b.dataset.hview);
    });
  }

  if ($("t-filter")) {
    $("t-filter").addEventListener("click", e => {
      const b = e.target.closest("button[data-tfilter]");
      if (!b) return;
      talentFilter = b.dataset.tfilter;
      document.querySelectorAll("#t-filter button").forEach(x => {
        const on = x.dataset.tfilter === talentFilter;
        x.classList.toggle("active", on);
        x.setAttribute("aria-selected", String(on));
      });
      if (RPG.state) renderTalents(RPG.state);
    });
  }
  if ($("a-filter")) {
    $("a-filter").addEventListener("click", e => {
      const b = e.target.closest("button[data-afilter]");
      if (!b) return;
      achFilter = b.dataset.afilter;
      document.querySelectorAll("#a-filter button").forEach(x => {
        const on = x.dataset.afilter === achFilter;
        x.classList.toggle("active", on);
        x.setAttribute("aria-selected", String(on));
      });
      if (RPG.state) renderAchievements(RPG.state);
    });
  }

  RPG.DIFFICULTIES.forEach(d => {
    const label = el("label");
    const input = el("input");
    input.type = "radio"; input.name = "diff"; input.value = d.id;
    label.append(input, el("span", "", d.label));
    $("f-diff").appendChild(label);
  });
  $("f-diff").addEventListener("change", showReward);

  detectDevice();
  window.addEventListener("resize", detectDevice);
  window.addEventListener("orientationchange", () => {
    setTimeout(() => {
      detectDevice();
      resizeCharts();
      updateNavbar();
    }, 120);
  });

  const savedTheme = load(THEME_KEY, "dark");
  applyTheme(savedTheme);
  const ti = document.querySelector('#theme-seg input[value="' + savedTheme + '"]');
  if (ti) ti.checked = true;
  const savedGlass = load(GLASS_KEY, "on");
  applyGlass(savedGlass);
  const gi = document.querySelector('#glass-seg input[value="' + savedGlass + '"]');
  if (gi) gi.checked = true;
  buildAvatarForm();
  initSegs();
  $("theme-seg").addEventListener("change", e => setTheme(e.target.value));
  const fxIn = document.querySelector('#fx-seg input[value="' + (FX.isFx() ? "on" : "off") + '"]');
  if (fxIn) fxIn.checked = true;
  const sndIn = document.querySelector('#sound-seg input[value="' + (FX.isSound() ? "on" : "off") + '"]');
  if (sndIn) sndIn.checked = true;
  $("fx-seg").addEventListener("change", e => FX.setFx(e.target.value === "on"));
  $("sound-seg").addEventListener("change", e => FX.setSound(e.target.value === "on"));
  $("glass-seg").addEventListener("change", e => { applyGlass(e.target.value); store(GLASS_KEY, e.target.value); });
  if (window.matchMedia) {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    if (mq.addEventListener) mq.addEventListener("change", () => {
      if (load(THEME_KEY, "dark") === "auto") {
        syncThemeColor("auto");
        setTimeout(rebuildRadar, 30);
      }
    });
  }

  // ---------- Hidebar listeners ----------
  if ($("hidebar-toggle")) $("hidebar-toggle").addEventListener("click", toggleHidebar);
  if ($("hb-close")) $("hb-close").addEventListener("click", () => setHidebar(false));
  if ($("hb-plan-btn")) $("hb-plan-btn").addEventListener("click", () => {
    if (!paymentsEnabled()) {
      if (cloudStatus.user) openAiModal();
      else if (window.Cloud) Cloud.signInWithGoogle().then(() => toast("Connecté avec Google !")).catch(e => toast(e.message || "Connexion annulée."));
      return;
    }
    if (isProUser()) openAiModal();
    else openProModal();
  });

  // ---------- Notifications ----------
  function notifyErrorMessage(reason) {
    if (reason === "ios-install") return "Sur iPhone/iPad, ajoute d'abord Life RPG à l'écran d'accueil pour activer les notifications.";
    if (reason === "denied") return "Notifications bloquées. Autorise-les dans les réglages de ton navigateur ou de l'app.";
    if (reason === "dismissed") return "Autorisation annulée. Réessaie en touchant « Activés ».";
    if (reason === "unsupported") return "Ce navigateur ne prend pas en charge les notifications.";
    return "Impossible d'envoyer la notification pour le moment.";
  }

  function renderNotifySettings(st) {
    if (!window.Notify) return;
    st = st || Notify.getStatus();
    const on = Boolean(st.enabled && st.permission === "granted");
    const ni = document.querySelector('#notify-seg input[value="' + (on ? "on" : "off") + '"]');
    if (ni) {
      ni.checked = true;
      if ($("notify-seg").querySelector(".thumb")) syncSeg($("notify-seg"));
    }
    if ($("in-notify-time") && document.activeElement !== $("in-notify-time")) $("in-notify-time").value = st.time || "19:00";
    if ($("notify-status")) {
      let label = "Désactivés";
      if (st.iosNeedsInstall && !st.supported) label = "À installer sur l'écran d'accueil";
      else if (!st.supported) label = "Non pris en charge";
      else if (st.permission === "denied") label = "Bloqués dans le navigateur";
      else if (on) {
        const today = Notify.localDayKey(new Date());
        label = st.lastSentDay === today ? "Actifs · " + st.time + " (envoyé aujourd'hui)" : "Actifs · " + st.time;
      }
      $("notify-status").textContent = label;
    }
  }
  if ($("notify-seg")) {
    $("notify-seg").addEventListener("change", async e => {
      if (!window.Notify) return;
      const want = e.target.value === "on";
      const res = await Notify.setEnabled(want);
      renderNotifySettings(res.status);
      if (want && !res.ok) toast(notifyErrorMessage(res.reason));
      else toast(want ? "Rappel quotidien activé à " + res.status.time + "." : "Rappels quotidiens désactivés.");
    });
  }
  if ($("in-notify-time")) {
    $("in-notify-time").addEventListener("change", async e => {
      if (!window.Notify) return;
      const t = await Notify.setTime(e.target.value);
      renderNotifySettings();
      toast("Heure du rappel réglée sur " + t + ".");
    });
  }
  if ($("btn-notify-test")) {
    $("btn-notify-test").addEventListener("click", async () => {
      if (!window.Notify) return;
      const res = await Notify.sendTestNotification();
      toast(res.ok ? "Notification envoyée !" : notifyErrorMessage(res.reason));
    });
  }

  function announce(r) {
    if (!r) return;
    const msg = [];
    if (r.hpLost > 0) msg.push("−" + r.hpLost + " PV (" + r.missed + " quête" + (r.missed > 1 ? "s" : "") + " manquée" + (r.missed > 1 ? "s" : "") + ")");
    if (r.newBoss && RPG.state.boss) msg.push("Nouveau boss : " + RPG.state.boss.name);
    if (msg.length) toast(msg.join(" · "));
  }

  RPG.onChange((s, opts) => {
    if (opts && opts.avatarOnly) {
      renderAvatarOnly(s);
      return;
    }
    render(s);
  });
  RPG.init();
  if (window.Notify) {
    Notify.init({
      getState: () => {
        const p = RPG.todayProgress();
        return {
          totalCount: p.total,
          pendingCount: Math.max(0, p.total - p.done),
          streak: RPG.streak(),
          bossName: RPG.state && RPG.state.boss ? RPG.state.boss.name : "",
          bossActive: !!(RPG.state && RPG.state.boss && !RPG.state.boss.defeated),
          todayKey: RPG.todayKey()
        };
      },
      onStatusChange: renderNotifySettings
    });
    renderNotifySettings();
  }

  // Connexion au module Cloud ESM une fois le DOM chargé
  function bindCloud() {
    if (window.Cloud) {
      Cloud.onChange(renderCloudUI);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindCloud);
  else setTimeout(bindCloud, 0);

  window.addEventListener("hashchange", show);
  document.querySelectorAll(".tabs a[data-tab]").forEach(a => {
    a.addEventListener("click", () => {
      if (location.hash === a.getAttribute("href")) {
        resetScroll();
        updateNavbar();
      }
    });
  });
  window.addEventListener("scroll", updateNavbar, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) announce(RPG.refreshDay());
  });
  show();
  announce(RPG.lastReport);
  if (window.Tour) Tour.maybe();
  setInterval(() => { if (shownDay && RPG.todayKey() !== shownDay) announce(RPG.refreshDay()); }, 30000);

  // ---------- Cloud, IA, Pro & Merge buttons ----------
  if ($("btn-google-signin")) {
    $("btn-google-signin").addEventListener("click", async () => {
      if (!window.Cloud) return;
      try {
        await Cloud.signInWithGoogle();
        toast("Connecté avec Google !");
      } catch (err) {
        toast(err.message || "Connexion annulée.");
      }
    });
  }
  if ($("btn-signout")) {
    $("btn-signout").addEventListener("click", async () => {
      if (!window.Cloud) return;
      await Cloud.signOut();
      toast("Déconnecté. Mode local actif.");
    });
  }
  if ($("btn-sync-now")) {
    $("btn-sync-now").addEventListener("click", async () => {
      if (!window.Cloud) return;
      try { await Cloud.forceSyncNow(); toast("Sauvegarde cloud à jour !"); }
      catch (err) { toast(err.message); }
    });
  }
  if ($("btn-open-pro")) $("btn-open-pro").addEventListener("click", openProModal);
  if ($("rail-pro-btn")) $("rail-pro-btn").addEventListener("click", openProModal);
  if ($("pro-close")) $("pro-close").addEventListener("click", () => $("dlg-pro").close());
  if ($("btn-start-trial")) {
    $("btn-start-trial").addEventListener("click", async () => {
      if (!window.Cloud) return;
      if (!cloudStatus.user) {
        $("dlg-pro").close();
        toast("Connecte-toi d'abord avec Google dans Réglages.");
        location.hash = "#reglages";
        return;
      }
      try {
        await Cloud.activateTrial();
        toast("Essai Life RPG Pro 14 jours activé !");
        $("dlg-pro").close();
      } catch (err) {
        toast(err.message);
      }
    });
  }
  if ($("pro-code-form")) {
    $("pro-code-form").addEventListener("submit", async e => {
      e.preventDefault();
      if (!window.Cloud) return;
      if (!cloudStatus.user) {
        $("dlg-pro").close();
        toast("Connecte-toi d'abord avec Google dans Réglages.");
        location.hash = "#reglages";
        return;
      }
      const btn = $("btn-redeem-pro");
      const raw = $("pro-code-input").value;
      if (btn) btn.disabled = true;
      try {
        const res = await Cloud.redeemProCode(raw);
        $("pro-code-input").value = "";
        FX.sound("unlock");
        FX.burst(innerWidth / 2, innerHeight * 0.35, { count: 45, power: 8, angle: -Math.PI / 2, spread: Math.PI });
        toast("Pass Pro activé (" + (res.durationDays === 0 ? "à vie" : res.durationDays + " jours") + ") !");
        $("dlg-pro").close();
      } catch (err) {
        toast(err.message || "Impossible d'activer ce code.");
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }
  if ($("btn-admin-self-pro")) {
    $("btn-admin-self-pro").addEventListener("click", async () => {
      if (!window.Cloud || !cloudStatus.isAdmin) return;
      const next = !(cloudStatus.account && cloudStatus.account.plan === "pro");
      try {
        await Cloud.setAdminSelfPro(next);
        toast(next ? "Mode Pro activé sur ton compte !" : "Compte repassé en mode Gratuit.");
      } catch (err) { toast(err.message); }
    });
  }
  if ($("admin-code-form")) {
    $("admin-code-form").addEventListener("submit", async e => {
      e.preventDefault();
      if (!window.Cloud || !cloudStatus.isAdmin) return;
      const days = Number($("admin-code-duration").value || 30);
      const label = $("admin-code-label").value;
      try {
        const created = await Cloud.createProCode({ durationDays: days, label: label });
        $("admin-code-label").value = "";
        $("admin-gen-code").textContent = created.code;
        $("admin-code-result").hidden = false;
        toast("Code Pass Pro généré : " + created.code);
        refreshAdminCodeList();
      } catch (err) {
        toast(err.message);
      }
    });
  }
  if ($("btn-copy-gen-code")) {
    $("btn-copy-gen-code").addEventListener("click", async () => {
      const code = $("admin-gen-code") ? $("admin-gen-code").textContent : "";
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code);
        toast("Code copié : " + code);
      } catch (e) {
        toast("Copie ce code manuellement : " + code);
      }
    });
  }

  if ($("btn-ai-coach")) $("btn-ai-coach").addEventListener("click", openAiModal);
  if ($("ai-close")) $("ai-close").addEventListener("click", () => $("dlg-ai").close());
  document.querySelectorAll("#ai-mode-tabs button").forEach(b => b.addEventListener("click", () => setAiMode(b.dataset.aimode)));
  if ($("ai-run-suggest")) $("ai-run-suggest").addEventListener("click", () => runAiCoach("suggest_quests"));
  if ($("ai-run-review")) $("ai-run-review").addEventListener("click", () => runAiCoach("weekly_review"));

  if ($("merge-both")) $("merge-both").addEventListener("click", async () => { $("dlg-merge").close(); await Cloud.resolveMerge("merge"); toast("Sauvegardes fusionnées !"); });
  if ($("merge-cloud")) $("merge-cloud").addEventListener("click", async () => { $("dlg-merge").close(); await Cloud.resolveMerge("cloud"); toast("Compte cloud chargé !"); });
  if ($("merge-local")) $("merge-local").addEventListener("click", async () => { $("dlg-merge").close(); await Cloud.resolveMerge("local"); toast("Partie locale envoyée !"); });

  // ---------- Aperçu des cosmétiques, plaques, effets & thèmes ----------
  let previewCosmeticId = null;
  let livePreviewSkinActive = false;
  let previewUseRealProfile = true;

  function cosmeticLookWithItem(s, item, neutral) {
    const base = (!neutral && s)
      ? (currentAvatarLook(s) || { skin: 2, hair: 0, color: 1, classId: null, level: 1, cosmetics: {} })
      : { skin: 2, hair: 0, color: 1, classId: null, level: 1, cosmetics: {} };
    const nextCos = Object.assign({}, base.cosmetics || {});
    if (item.slot === "frame") nextCos.frame = item.id;
    else if (item.slot === "acc") nextCos.acc = item.id;
    return Object.assign({}, base, { cosmetics: nextCos });
  }

  function buildSkinPreviewCard(skinId, large, s, useReal) {
    const box = el("div", "cos-skin-demo" + (large ? " large" : ""));
    box.dataset.previewSkin = skinId;
    const name = (useReal && s && s.player && s.player.name) ? s.player.name : "Aventurier";
    const lvl = (useReal && s && s.player) ? RPG.levelInfo(s.player.xp).level : 12;
    const top = el("div", "cos-skin-top");
    top.append(el("span", "cos-skin-dot"), el("span", "cos-skin-pill", large ? name + " · Niv. " + lvl : "Thème Studio"));
    const bar = el("div", "cos-skin-bar");
    bar.appendChild(el("span", "cos-skin-fill"));
    const cta = el("span", "cos-skin-cta", large ? "Compléter une quête" : "");
    box.append(top, bar, cta);
    return box;
  }

  function buildNameplateStrip(plateId, s, useReal, compact) {
    const strip = el("div", "pv-plate-row" + (compact ? " compact" : ""));
    strip.dataset.nameplate = plateId;
    const av = el("span", "pv-mini-av");
    const look = (useReal && s) ? currentAvatarLook(s) : { skin: 2, hair: 0, color: 1, classId: null, level: 5, cosmetics: {} };
    renderProfileAvatarNode(av, Avatar.svg(look), look, useReal);
    const txt = el("div", "pv-plate-txt");
    const who = (useReal && s && s.player && s.player.name) ? s.player.name : "Joueur";
    const lvl = (useReal && s && s.player) ? RPG.levelInfo(s.player.xp).level : 8;
    txt.append(el("b", "", who), el("small", "", "Niv. " + lvl));
    strip.append(av, txt);
    return strip;
  }

  function buildProfileEffectCard(fxId, s, useReal, compact) {
    const card = el("div", "pv-profile-card" + (compact ? " compact" : ""));
    const layer = el("div", "pv-pfx-layer");
    layer.innerHTML = (window.Avatar && Avatar.profileFxSvg) ? Avatar.profileFxSvg(fxId) : "";
    const banner = el("div", "pv-banner-top");
    const row = el("div", "pv-banner-row");
    const av = el("span", "pv-banner-av");
    const look = (useReal && s) ? currentAvatarLook(s) : { skin: 2, hair: 0, color: 1, classId: null, level: 8, cosmetics: {} };
    renderProfileAvatarNode(av, Avatar.svg(look), look, useReal);
    const info = el("div", "pv-banner-meta");
    const who = (useReal && s && s.player && s.player.name) ? s.player.name : "Joueur";
    const klass = (useReal && s) ? RPG.classOf(s) : null;
    const lvl = (useReal && s && s.player) ? RPG.levelInfo(s.player.xp).level : 8;
    info.append(el("b", "", who), el("small", "", (klass ? klass.label : "Aventurier") + " · Niv. " + lvl));
    row.append(av, info);
    card.append(banner, row, layer);
    return card;
  }

  function buildCosmeticStageThumb(c, s) {
    if (c.slot === "themeSkin") return buildSkinPreviewCard(c.id, false, s, true);
    if (c.slot === "nameplate") return buildNameplateStrip(c.id, s, true, true);
    if (c.slot === "profileFx") return buildProfileEffectCard(c.id, s, true, true);
    const wrap = el("span", "cos-thumb-av");
    const look = cosmeticLookWithItem(s, c, false);
    const usePhoto = c.slot === "frame";
    renderProfileAvatarNode(wrap, Avatar.svg(look), look, usePhoto);
    return wrap;
  }

  function restoreRealSkin() {
    livePreviewSkinActive = false;
    const realSkin = (RPG.state && RPG.state.player && RPG.state.player.cosmetics && RPG.state.player.cosmetics.themeSkin) || "studio";
    applySkin(realSkin);
  }

  function handleCosmeticAction(c) {
    if (!c) return false;
    const payOn = paymentsEnabled();
    const proAccess = hasProAccess();
    try {
      const r = RPG.buyOrEquipCosmetic(c.id, proAccess);
      if (r.bought) {
        FX.sound("unlock");
        toast(c.name + " débloqué et équipé !");
      } else {
        toast(r.equipped ? c.name + " équipé !" : c.name + " retiré.");
      }
      return true;
    } catch (err) {
      toast(err.message);
      if (err.code === "PRO_REQUIRED" && payOn) openProModal();
      return false;
    }
  }

  function renderCosmeticPreview() {
    if (!previewCosmeticId || !RPG.state) return;
    const c = RPG.cosmeticById(previewCosmeticId);
    if (!c) return;
    const s = RPG.state;
    const slotLabels = {
      frame: "Décoration d'avatar",
      acc: "Accessoire du personnage",
      nameplate: "Plaque nominative",
      profileFx: "Effet de profil",
      themeSkin: "Thème Studio"
    };
    const unlocked = RPG.hasCosmetic(c.id, s);
    const equipped = s.player.cosmetics || {};
    const isEq = equipped[c.slot] === c.id;
    const payOn = paymentsEnabled();
    const proAccess = hasProAccess();
    const lockedByPro = Boolean(payOn && c.proOnly && !proAccess);
    const gold = s.player.gold || 0;

    $("pv-title").textContent = c.name;
    $("pv-slot").textContent = (slotLabels[c.slot] || c.slot) + " · " + c.cost + " Or";
    $("pv-desc").textContent = c.desc;
    if ($("pv-eye-btn")) {
      $("pv-eye-btn").setAttribute("aria-pressed", String(previewUseRealProfile));
      $("pv-eye-btn").title = previewUseRealProfile ? "Voir avec un avatar neutre" : "Voir avec ton profil";
    }

    const stage = $("pv-stage");
    stage.textContent = "";
    const tryRow = $("pv-try-row");
    const tryBtn = $("pv-try-btn");

    if (c.slot === "themeSkin") {
      stage.appendChild(buildSkinPreviewCard(c.id, true, s, previewUseRealProfile));
      tryRow.hidden = false;
      tryBtn.textContent = livePreviewSkinActive ? "Arrêter l'essai en direct" : "Essayer sur toute l'interface";
      tryBtn.setAttribute("aria-pressed", String(livePreviewSkinActive));
    } else if (c.slot === "nameplate") {
      tryRow.hidden = true;
      const listDemo = el("div", "pv-plate-list");
      const mate = el("div", "pv-plate-row ghost");
      const mAv = el("span", "pv-mini-av");
      mAv.innerHTML = Avatar.svg({ skin: 1, hair: 1, color: 0, level: 6, cosmetics: {} });
      const mTxt = el("div", "pv-plate-txt");
      mTxt.append(el("b", "", "Lina"), el("small", "", "Érudit · Niv. 6"));
      mate.append(mAv, mTxt);
      listDemo.append(mate, buildNameplateStrip(c.id, s, previewUseRealProfile, false));
      stage.appendChild(listDemo);
    } else if (c.slot === "profileFx") {
      stage.appendChild(buildProfileEffectCard(c.id, s, previewUseRealProfile, false));
      tryRow.hidden = false;
      tryBtn.textContent = "Rejouer l'effet";
      tryBtn.setAttribute("aria-pressed", "false");
    } else if (c.slot === "frame") {
      tryRow.hidden = true;
      const comp = el("div", "pv-compare");
      const beforeCol = el("div", "pv-col");
      const beforeAv = el("div", "pv-av-box");
      const curLook = previewUseRealProfile ? currentAvatarLook(s) : { skin: 2, hair: 0, color: 1, classId: null, level: 1, cosmetics: {} };
      renderProfileAvatarNode(beforeAv, Avatar.svg(curLook), curLook, previewUseRealProfile);
      beforeCol.append(el("span", "pv-col-lbl", previewUseRealProfile ? "Ton profil actuel" : "Base"), beforeAv);

      const arrow = el("span", "pv-arrow", "→");
      arrow.setAttribute("aria-hidden", "true");

      const afterCol = el("div", "pv-col after");
      const afterAv = el("div", "pv-av-box");
      const nextLook = cosmeticLookWithItem(s, c, !previewUseRealProfile);
      renderProfileAvatarNode(afterAv, Avatar.svg(nextLook), nextLook, previewUseRealProfile);
      afterCol.append(el("span", "pv-col-lbl", "Avec cet objet"), afterAv);

      comp.append(beforeCol, arrow, afterCol);
      stage.appendChild(comp);
    } else {
      tryRow.hidden = true;
      const comp = el("div", "pv-compare");
      const beforeCol = el("div", "pv-col");
      const beforeAv = el("div", "pv-av-box");
      const curLook = previewUseRealProfile ? currentAvatarLook(s) : { skin: 2, hair: 0, color: 1, classId: null, level: 1, cosmetics: {} };
      beforeAv.innerHTML = Avatar.svg(curLook);
      beforeCol.append(el("span", "pv-col-lbl", "Avatar actuel"), beforeAv);

      const arrow = el("span", "pv-arrow", "→");
      arrow.setAttribute("aria-hidden", "true");

      const afterCol = el("div", "pv-col after");
      const afterAv = el("div", "pv-av-box");
      afterAv.innerHTML = Avatar.svg(cosmeticLookWithItem(s, c, !previewUseRealProfile));
      afterCol.append(el("span", "pv-col-lbl", "Avec cet objet"), afterAv);

      comp.append(beforeCol, arrow, afterCol);
      stage.appendChild(comp);
    }

    const budgetEl = $("pv-budget");
    budgetEl.className = "pv-budget num";
    if (isEq) {
      budgetEl.textContent = "Actuellement équipé sur ton profil.";
      budgetEl.classList.add("ok");
    } else if (unlocked) {
      budgetEl.textContent = "Déjà débloqué dans ta collection · Prêt à équiper.";
      budgetEl.classList.add("ok");
    } else if (lockedByPro) {
      budgetEl.textContent = "Coût : " + c.cost + " Or · Nécessite Life RPG Pro.";
    } else if (gold >= c.cost) {
      budgetEl.textContent = "Coût : " + c.cost + " Or · Solde : " + gold + " Or (il te restera " + (gold - c.cost) + " Or)";
      budgetEl.classList.add("ok");
    } else {
      budgetEl.textContent = "Coût : " + c.cost + " Or · Solde : " + gold + " Or (il manque " + (c.cost - gold) + " Or)";
      budgetEl.classList.add("warn");
    }

    const googlePhoto = getGooglePhotoUrl();
    const hasPhotoActive = Boolean(googlePhoto && photoLoadState.get(googlePhoto) !== "error");
    if (c.slot === "acc" && hasPhotoActive) {
      $("pv-note").textContent = "Les accessoires décorent ton avatar RPG (personnalisable dans Réglages). Les cadres, plaques et effets s'appliquent aussi sur ta fiche Google.";
      $("pv-note").hidden = false;
    } else {
      $("pv-note").hidden = true;
    }

    const actBtn = $("pv-action");
    actBtn.textContent = lockedByPro ? "Réservé Pro" : isEq ? "Retirer" : unlocked ? "Équiper maintenant" : "Débloquer · " + c.cost + " Or";
    actBtn.classList.toggle("off", !unlocked && !lockedByPro && gold < c.cost);
  }

  function openCosmeticPreview(id) {
    const c = RPG.cosmeticById(id);
    if (!c || !$("dlg-preview")) return;
    restoreRealSkin();
    previewUseRealProfile = true;
    previewCosmeticId = id;
    renderCosmeticPreview();
    $("dlg-preview").showModal();
  }

  function closeCosmeticPreview() {
    previewCosmeticId = null;
    restoreRealSkin();
    if ($("dlg-preview") && $("dlg-preview").open) $("dlg-preview").close();
  }

  if ($("pv-close")) $("pv-close").addEventListener("click", closeCosmeticPreview);
  if ($("pv-cancel")) $("pv-cancel").addEventListener("click", closeCosmeticPreview);
  if ($("pv-eye-btn")) {
    $("pv-eye-btn").addEventListener("click", () => {
      previewUseRealProfile = !previewUseRealProfile;
      renderCosmeticPreview();
    });
  }
  if ($("dlg-preview")) {
    $("dlg-preview").addEventListener("cancel", e => { e.preventDefault(); closeCosmeticPreview(); });
    $("dlg-preview").addEventListener("click", e => {
      const r = $("dlg-preview").getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeCosmeticPreview();
    });
  }
  if ($("pv-try-btn")) {
    $("pv-try-btn").addEventListener("click", () => {
      const c = previewCosmeticId && RPG.cosmeticById(previewCosmeticId);
      if (!c) return;
      if (c.slot === "themeSkin") {
        if (livePreviewSkinActive) {
          restoreRealSkin();
        } else {
          livePreviewSkinActive = true;
          root.dataset.skin = c.id;
        }
        renderCosmeticPreview();
      } else if (c.slot === "profileFx") {
        const layer = $("pv-stage") && $("pv-stage").querySelector(".pv-pfx-layer");
        if (layer) {
          const clone = layer.cloneNode(true);
          layer.replaceWith(clone);
        }
      }
    });
  }
  if ($("pv-action")) {
    $("pv-action").addEventListener("click", () => {
      const c = previewCosmeticId && RPG.cosmeticById(previewCosmeticId);
      if (!c) return;
      const ok = handleCosmeticAction(c);
      if (ok) {
        livePreviewSkinActive = false;
        renderCosmeticPreview();
      }
    });
  }

  // ---------- Modale Quête drag & fermeture ----------
  const dlg = $("dlg");
  let springRaf = null;
  function sheetY() { const m = /translateY\(([-\d.]+)px\)/.exec(dlg.style.transform || ""); return m ? parseFloat(m[1]) : 0; }
  function setSheetY(y) {
    dlg.style.transform = y ? "translateY(" + y + "px)" : "";
    dlg.style.setProperty("--bd", String(Math.max(0, Math.min(1, 1 - y / (dlg.offsetHeight || 1)))));
  }
  function cancelSpring() { if (springRaf) { cancelAnimationFrame(springRaf); springRaf = null; } }
  function finishClose() {
    cancelSpring();
    if (dlg.open) dlg.close();
    dlg.style.transform = ""; dlg.style.removeProperty("--bd"); dlg.style.willChange = "";
    dlg.classList.remove("instant");
  }
  function closeSheet(opts) {
    if (!dlg.open) return;
    if ((opts && opts.instant) || reducedMotion() || root.dataset.device === "desktop") { finishClose(); return; }
    const a = dlg.animate([{ transform: "translateY(" + sheetY() + "px)" }, { transform: "translateY(100%)" }], { duration: 220, easing: "cubic-bezier(.22, 1, .36, 1)" });
    a.onfinish = finishClose;
  }

  dlg.addEventListener("cancel", e => { e.preventDefault(); closeSheet({ instant: true }); });
  $("btn-new").addEventListener("click", () => openDialog(null));
  if ($("hg-hero-cta")) $("hg-hero-cta").addEventListener("click", () => {
    const nextChk = document.querySelector("#quest-list .quest:not(.done) .check");
    if (nextChk) {
      const card = nextChk.closest(".quest");
      card.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
      popEl(card);
      nextChk.focus({ preventScroll: true });
    } else openDialog(null);
  });
  if ($("hg-pill-btn")) $("hg-pill-btn").addEventListener("click", () => {
    const bc = $("boss-card");
    if (bc && !bc.hidden) {
      bc.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
      popEl(bc);
    } else location.hash = "#perso";
  });
  if ($("qa-arena")) $("qa-arena").addEventListener("click", () => {
    setHeroView("arena");
  });
  $("btn-examples").addEventListener("click", () => RPG.addPresetQuests());
  $("f-cancel").addEventListener("click", () => closeSheet());
  $("dlg").addEventListener("click", e => {
    const r = $("dlg").getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeSheet();
  });

  $("q-form").addEventListener("submit", e => {
    e.preventDefault();
    const rec = $("f-rec").value;
    const data = {
      title: $("f-title").value,
      stat: $("f-stat").value,
      difficulty: getDiff(),
      recurrence: rec,
      daysOfWeek: rec === "custom" ? getSelectedWeekdays() : []
    };
    try {
      if (editingId) RPG.updateQuest(editingId, data);
      else RPG.addQuest(data, { enforceFreeLimit: paymentsEnabled(), isPro: hasProAccess() });
      closeSheet();
    } catch (err) {
      toast(err.message);
      if (err.code === "FREE_LIMIT_QUESTS" && paymentsEnabled()) { closeSheet({ instant: true }); openProModal(); }
    }
  });

  $("f-delete").addEventListener("click", () => {
    if (editingId && confirm("Supprimer cette quête ? L'XP déjà gagnée est conservée.")) {
      RPG.deleteQuest(editingId);
      closeSheet();
    }
  });

  $("quest-list").addEventListener("click", e => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    if (btn.dataset.act === "create") { openDialog(null); return; }
    const id = btn.closest("li").dataset.id;
    if (btn.dataset.act === "edit") { openDialog(id); return; }
    const q = RPG.findQuest(id);
    if (RPG.isDone(q)) {
      const xp = RPG.undoQuest(id);
      toast("Quête annulée · −" + xp + " XP");
      FX.sound("undo");
    } else {
      const box = btn.getBoundingClientRect();
      const pos = { x: box.left + box.width / 2, y: box.top };
      popId = id;
      bossHit = !!(RPG.state.boss && !RPG.state.boss.defeated);
      const r = RPG.completeQuest(id);
      if (r) {
        toast(xpMessage(r));
        if (navigator.vibrate) navigator.vibrate(8);
        celebrateResult(r, pos);
      }
    }
  });

  $("a-main").addEventListener("click", e => {
    const b = e.target.closest("[data-pin]");
    if (b) RPG.setBadge(b.dataset.pin);
  });

  $("in-name").addEventListener("change", e => RPG.setName(e.target.value));

  document.addEventListener("keydown", e => {
    if ((e.metaKey || e.ctrlKey) && (e.key === "b" || e.key === "B")) {
      if (root.dataset.device === "desktop") { e.preventDefault(); toggleHidebar(); }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || $("dlg").open) return;
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "select" || tag === "textarea") return;
    if (e.key === "n" || e.key === "N") { e.preventDefault(); location.hash = "#quetes"; show(); openDialog(null, { instant: true }); }
    else if (e.key >= "1" && e.key <= "6") location.hash = "#" + SCREENS[Number(e.key) - 1];
  });

  $("btn-tour").addEventListener("click", () => { if (window.Tour) Tour.start({ replay: true }); });
  $("btn-export").addEventListener("click", () => { RPG.exportJSON(); toast("Sauvegarde exportée."); });
  $("file-import").addEventListener("change", e => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > RPG.MAX_IMPORT_BYTES) {
      toast("Import impossible : fichier trop volumineux (" + Math.round(RPG.MAX_IMPORT_BYTES / 1048576) + " Mo maximum).");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try { RPG.importJSON(reader.result); toast("Sauvegarde importée."); }
      catch (err) { toast("Import impossible : " + err.message); }
    };
    reader.readAsText(file);
    e.target.value = "";
  });
  $("btn-reset").addEventListener("click", () => {
    if (confirm("Effacer toute ta progression ?")) { RPG.reset(); toast("Nouvelle partie."); }
  });
})();
