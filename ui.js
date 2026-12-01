// ui.js — écrans, navigation, événements (liquid glass · mobile et PC)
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

  // jauge : on anime transform (GPU) et non width
  function setBar(node, ratio) { node.style.transform = "scaleX(" + Math.max(0, Math.min(1, ratio)) + ")"; }

  // Pictogrammes (tracés fixes)
  const ICONS = {
    force: '<path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12"/>',
    intellect: '<path d="M12 6.5C10.5 5 8 4.5 4 4.5v13c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-13c-4 0-6.5.5-8 2z"/><path d="M12 6.5v13"/>',
    discipline: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
    creativite: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1z"/><path d="M14.5 6.5l3 3"/>',
    vitalite: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'
  };
  // pictogrammes des objets de loot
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
  window.RPG_ICONS = { stat: ICONS, item: ITEM_ICONS };   // utilisés par le tutoriel
  const LOCK = '<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11"/>';
  const svg = inner => '<svg viewBox="0 0 24 24" aria-hidden="true">' + inner + "</svg>";

  function statDef(id) { return RPG.STATS.find(d => d.id === id); }
  function statLabel(id) { const d = statDef(id); return d ? d.label : id; }
  function statVar(id) { return "var(--c-" + id + ")"; }

  // ---------- Message (toast) ----------
  let toastTimer = null;
  function toast(text) {
    const t = $("toast");
    t.textContent = text;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 3400);
  }

  // Message court quand les effets de fête sont actifs (les cartes de célébration donnent le détail),
  // complet quand ils sont désactivés.
  function xpMessage(r) {
    const fancy = FX.isFx();
    let t = "+" + r.amount + " XP · " + statLabel(r.statId);
    if (r.statUp > 0) t += " · " + statLabel(r.statId) + " niv. " + r.statLevel + " !";
    if (r.playerUp > 0) { if (!fancy) t += " · NIVEAU " + r.playerLevel + " ! Vie restaurée."; }
    else if (r.heal > 0) t += " · +" + r.heal + " PV";
    if (r.boss && r.boss.dmg > 0) t += " · Boss −" + r.boss.dmg + " PV";
    if (!fancy) {
      if (r.boss && r.boss.defeated) t += " · BOSS VAINCU ! +" + r.boss.reward + " XP";
      if (r.achievements && r.achievements.length) {
        t += " · Succès : " + r.achievements.map(a => a.name).join(", ");
        t += " · Objet : " + r.achievements.map(a => a.item.name).join(", ");
      }
      if (r.boss && r.boss.loot) t += " · Trophée : " + r.boss.loot.name.replace("Trophée : ", "");
      if (r.talents && r.talents.length) t += " · Talent débloqué : " + r.talents.map(x => x.name).join(", ");
      if (r.classChanged) t += " · Nouvelle classe : " + r.classChanged.label + " !";
    }
    return t;
  }

  // ---------- Réglages d'affichage : thème et effet verre ----------
  const THEME_KEY = "liferpg.theme", GLASS_KEY = "liferpg.glass";
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function load(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }
  const BAR_COLORS = { light: "#F6F7FB", dark: "#0D0F14" };
  function syncThemeColor(t) {
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => {
      if (!m.dataset.auto) m.dataset.auto = m.getAttribute("content");
      m.setAttribute("content", t === "light" || t === "dark" ? BAR_COLORS[t] : m.dataset.auto);
    });
  }
  function applyTheme(t) {
    root.dataset.theme = (t === "light" || t === "dark" || t === "auto") ? t : "dark";
    syncThemeColor(t);
  }
  function applyGlass(g) { if (g === "off") root.dataset.glass = "off"; else delete root.dataset.glass; }

  // ---------- Radar (Chart.js local) ----------
  let chart = null;
  let xpChart = null, weekChart = null;
  let radarLevels = [];

  function cssVar(name) { return getComputedStyle(root).getPropertyValue(name).trim(); }
  function rgba(hex, a) {
    const m = /^#([0-9a-f]{6})$/i.exec(hex);
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }

  function renderRadar(s) {
    if (typeof Chart === "undefined") return;
    const r = RPG.radarData(s);
    radarLevels = r.levels;
    if (!chart) {
      const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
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
          animation: reduce ? false : { duration: 500 },
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: c => "Niv. " + radarLevels[c.dataIndex] } }
          },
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

  // les graphiques lisent les couleurs du thème : on les reconstruit quand il change
  function rebuildRadar() {
    [chart, xpChart, weekChart].forEach(c => { if (c) c.destroy(); });
    chart = xpChart = weekChart = null;
    if (RPG.state) { renderRadar(RPG.state); renderActivity(RPG.state); }
  }
  function resizeCharts() { [chart, xpChart, weekChart].forEach(c => { if (c) c.resize(); }); }

  // ---------- Activité : chiffres clés, courbe d'XP, XP par stat et par semaine, carte de régularité ----------
  function chartAxes(stacked) {
    const tick = { color: cssVar("--label2"), font: { size: 11 } };
    return {
      x: { stacked: stacked, grid: { display: false }, border: { display: false }, ticks: Object.assign({ maxTicksLimit: stacked ? 8 : 6 }, tick) },
      y: { stacked: stacked, beginAtZero: true, grid: { color: cssVar("--sep") }, border: { display: false }, ticks: Object.assign({ maxTicksLimit: 4 }, tick) }
    };
  }
  const reducedMotion = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function renderXpChart() {
    if (typeof Chart === "undefined") return;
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
    if (typeof Chart === "undefined") return;
    const weeks = RPG.weekly(8);
    const labels = weeks.map(w => Number(w.weekKey.slice(8)) + "/" + Number(w.weekKey.slice(5, 7)));   // « 9/11 » : tient sans pivoter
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
    root.classList.add("theme-anim");                 // fondu des couleurs pendant 0,45 s
    setTimeout(() => root.classList.remove("theme-anim"), 450);
    applyTheme(t);
    store(THEME_KEY, t);
    setTimeout(rebuildRadar, 30);
  }

  // ---------- Écran Héros + fiche du joueur (barre latérale PC) ----------
  function renderHero(s) {
    const info = RPG.levelInfo(s.player.xp);
    const klass = RPG.classOf(s);
    const title = RPG.titleFor(info.level);
    const label = klass ? klass.label + " · " + title : title;
    const hpRatio = s.player.hp / s.player.maxHp;

    $("p-name").textContent = s.player.name;
    $("q-greet-name").textContent = s.player.name;
    $("p-class").textContent = label;
    $("p-level").textContent = info.level;
    $("p-xp").textContent = info.into + "/" + info.need;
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
    const look = { skin: s.player.avatar.skin, hair: s.player.avatar.hair, color: s.player.avatar.color, classId: klass ? klass.id : null, level: info.level };
    const avSvg = Avatar.svg(look);
    $("p-avatar").innerHTML = avSvg;
    $("hud-avatar").innerHTML = avSvg;
    if ($("hg-chip-av")) $("hg-chip-av").innerHTML = avSvg;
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
      top.append(el("span", "stat-name", def.label), el("span", "stat-val", "Niv. " + si.level + " · " + si.into + "/" + si.need));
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
  let popId = null;      // quête qu'on vient de cocher : seule elle joue l'animation
  let bossHit = false;   // le boss vient d'encaisser un coup : il tremble
  let questFilter = "all", questSearch = "", questStat = "all";

  function renderQuests(s) {
    const day = RPG.todayKey();
    const d = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    $("q-date").textContent = d.charAt(0).toUpperCase() + d.slice(1);

    const qTerm = questSearch.trim().toLowerCase();
    const visible = s.quests.filter(q => {
      const done = RPG.isDone(q, day);
      if (questFilter === "todo" && done) return false;
      if (questFilter === "done" && !done) return false;
      if (questStat !== "all" && q.stat !== questStat) return false;
      if (qTerm && q.title.toLowerCase().indexOf(qTerm) === -1) return false;
      return true;
    });

    const list = $("quest-list");
    const isGrid = $("q-main").dataset.qview === "grid";
    list.textContent = "";
    if (isGrid && visible.length) {
      const createLi = el("li", "hg-create-card");
      const createBtn = el("button", "hg-create-inner");
      createBtn.type = "button";
      createBtn.dataset.act = "create";
      createBtn.id = "hg-grid-create";
      const plus = el("span", "hg-create-ico");
      plus.innerHTML = svg('<circle cx="12" cy="12" r="10"/><path d="M12 8v8M8 12h8"/>');
      const pill = el("span", "hg-create-pill", "Créer une nouvelle quête");
      createBtn.append(plus, pill);
      createLi.appendChild(createBtn);
      list.appendChild(createLi);
    } else if (visible.length) {                      // en-tête du tableau (visible sur PC en mode liste)
      const head = el("li", "qhead");
      head.setAttribute("aria-hidden", "true");
      ["", "Quête", "Stat", "Difficulté", "XP", ""].forEach(t => head.appendChild(el("span", "", t)));
      list.appendChild(head);
    }
    visible.forEach(q => {
      const done = RPG.isDone(q, day);
      const li = el("li", "quest" + (done ? " done" : "") + (q.id === popId ? " pop" : ""));
      li.dataset.id = q.id;
      li.style.setProperty("--c", statVar(q.stat));

      const chk = el("button", "check");
      chk.type = "button";
      chk.dataset.act = "toggle";
      chk.setAttribute("aria-pressed", String(done));
      chk.setAttribute("aria-label", (done ? "Annuler : " : "Terminer : ") + q.title);

      const xp = done ? q.done[day].xp : RPG.xpPreview(q);
      const diff = RPG.diffOf(q.difficulty).label;
      const body = el("div", "qbody");
      body.dataset.act = "edit";
      body.append(el("span", "qtitle", q.title), el("span", "qmeta", statLabel(q.stat) + " · " + diff + " · +" + xp + " XP"));

      const edit = el("button", "edit");
      edit.type = "button";
      edit.dataset.act = "edit";
      edit.setAttribute("aria-label", "Modifier la quête : " + q.title);

      li.append(chk, body, el("span", "qstat", statLabel(q.stat)), el("span", "qdiff", diff), el("span", "qxp", "+" + xp), edit);
      list.appendChild(li);
    });
    popId = null;

    const p = RPG.todayProgress();
    const pct = p.total ? Math.round(100 * p.done / p.total) : 0;
    $("q-progress").textContent = p.total ? p.done + "/" + p.total + " quêtes faites aujourd'hui" : "Aucune quête pour l'instant";
    $("q-pct").textContent = pct + "%";
    $("q-ring").style.strokeDashoffset = 100 - pct;
    $("q-toolbar").hidden = p.total === 0;
    $("q-empty").hidden = p.total > 0;
    $("q-filter-empty").hidden = !(p.total > 0 && visible.length === 0);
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
    $("q-sub").textContent = !p.total ? "Crée ta première quête" : p.done === p.total ? "Journée terminée !" : "Encore " + (p.total - p.done) + " à faire";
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
    $("b-hp").textContent = b.defeated ? "Vaincu · +" + b.rewardXP + " XP gagnés" : b.hp + "/" + b.maxHp + " PV";
    const left = RPG.daysLeftInWeek(RPG.todayKey());
    $("b-days").textContent = b.defeated ? "Victoire" : (left <= 1 ? "Dernier jour" : left + " jours");
    if (bossHit) {
      bossHit = false;
      card.classList.remove("hit");
      void card.offsetWidth;                       // relance l'animation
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

  // ---------- Écran Talents ----------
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
        body.append(
          el("p", "t-name", t.name),
          el("p", "t-desc", t.desc),
          el("p", "t-req", on ? "Débloqué" : "Niveau " + t.level + " requis")
        );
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
    $("fx-empty").textContent = lines.length ? "" : "Aucun bonus pour l'instant : monte une stat au niveau 3 pour débloquer ton premier talent.";
  }

  // ---------- Effets de fête : XP qui s'envole, confettis, cartes de célébration, sons ----------
  function popEl(node) {
    if (!node) return;
    node.classList.remove("pop");
    void node.offsetWidth;
    node.classList.add("pop");
  }

  function celebrateResult(r, pos) {
    const x = pos ? pos.x : innerWidth / 2, y = pos ? pos.y : innerHeight / 2;
    const boss = r.boss, bc = $("boss-card");

    // son : le plus important gagne
    if (boss && boss.defeated) FX.sound("boss");
    else if (r.playerUp > 0) FX.sound("levelup");
    else if ((r.achievements && r.achievements.length) || (r.talents && r.talents.length)) FX.sound("unlock");
    else FX.sound("check");
    if (boss && boss.dmg > 0 && !boss.defeated) setTimeout(() => FX.sound("hit"), 110);

    // XP qui s'envole, petite gerbe, anneau qui pulse
    FX.floatText("+" + r.amount + " XP", x, y - 6, cssVar("--c-" + r.statId));
    FX.burst(x, y, { count: 14, power: 5, angle: -Math.PI / 2, spread: Math.PI * 0.8 });
    if (FX.isFx() && !FX.reduced()) popEl(document.querySelector(".t-progress .ring-wrap"));
    if (boss && boss.dmg > 0 && bc && !bc.hidden) {
      const bb = bc.getBoundingClientRect();
      setTimeout(() => FX.floatText("−" + boss.dmg + " PV", bb.left + bb.width / 2, bb.top + 24, cssVar("--red")), 140);
    }

    // cartes de célébration, dans l'ordre d'importance
    const cards = [];
    if (r.playerUp > 0) cards.push({ kind: "level", k: "Niveau supérieur", big: String(r.playerLevel), sub: RPG.titleFor(r.playerLevel), icon: svg(ITEM_ICONS.crown) });
    if (boss && boss.defeated) cards.push({ kind: "boss", k: "Boss vaincu", big: RPG.state.boss.name, sub: "+" + boss.reward + " XP" + (boss.loot ? " · " + boss.loot.name : ""), icon: svg(ITEM_ICONS.trophy) });
    if (r.classChanged) cards.push({ kind: "class", k: "Nouvelle classe", big: r.classChanged.label, sub: r.classChanged.desc, icon: svg(ICONS[r.classChanged.stat]) });
    (r.talents || []).forEach(t => cards.push({ kind: "talent", k: "Talent débloqué", big: t.name, sub: t.desc, icon: svg(ICONS[t.stat]) }));
    (r.achievements || []).forEach(a => cards.push({ kind: "ach", rarity: a.rarity, k: "Succès débloqué", big: a.name, sub: "Objet : " + a.item.name, icon: svg(ITEM_ICONS[a.item.icon] || ITEM_ICONS.star) }));
    if (cards.length > 4) {
      const extra = cards.length - 3;
      cards.length = 3;
      cards.push({ kind: "ach", rarity: "common", k: "Et aussi", big: "+" + extra + " nouveautés", sub: "Regarde les onglets Talents et Succès", icon: svg(ITEM_ICONS.star) });
    }
    cards.forEach(c => FX.celebrate(c));

    // gros confettis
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

  // ---------- Écran Succès : collection, inventaire, liste par catégorie ----------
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

    // inventaire (les plus rares d'abord)
    const grid = $("loot-grid");
    grid.textContent = "";
    s.loot.map(l => ({ l: l, def: RPG.itemDef(l.id) })).filter(x => x.def)
      .sort((a, b) => RANK[b.def.rarity] - RANK[a.def.rarity] || a.def.name.localeCompare(b.def.name, "fr"))
      .forEach(x => {
        const li = el("li", "item r-" + x.def.rarity);
        const ico = el("span", "ico");
        ico.innerHTML = svg(ITEM_ICONS[x.def.icon] || ITEM_ICONS.star);
        li.append(ico, el("p", "item-name", x.def.name), el("p", "item-from", x.def.from));
        const r = el("span", "rar", rarLabel(x.def.rarity));
        li.appendChild(r);
        if (x.l.count > 1) li.appendChild(el("span", "item-count", "×" + x.l.count));
        grid.appendChild(li);
      });
    grid.hidden = s.loot.length === 0;
    $("loot-empty").textContent = s.loot.length ? "" : "Aucun objet pour l'instant : débloque un succès ou vaincs un boss pour en gagner.";

    // succès par catégorie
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

  // ---------- Mon personnage (Réglages) ----------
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
      RPG.setAvatar({ skin: v("av-skin"), hair: v("av-hair"), color: v("av-color") });
    });
  }

  function renderAvatarSettings(s) {
    const a = s.player.avatar, klass = RPG.classOf(s), lvl = RPG.levelInfo(s.player.xp).level;
    $("av-preview").innerHTML = Avatar.svg({ skin: a.skin, hair: a.hair, color: a.color, classId: klass ? klass.id : null, level: lvl });
    [["av-skin", a.skin], ["av-hair", a.hair], ["av-color", a.color]].forEach(p => {
      const i = document.querySelector('#avatar-box input[name="' + p[0] + '"][value="' + p[1] + '"]');
      if (i) i.checked = true;
    });
    if ($("av-hair-seg").firstChild && $("av-hair-seg").querySelector(".thumb")) syncSeg($("av-hair-seg"));
    $("av-note").textContent = (klass ? "Classe actuelle : " + klass.label + ". " : "Pas encore de classe. ") +
      "Ta classe change la tenue et l'accessoire de ton personnage. Son cadre évolue avec ton niveau : argent dès le niveau 5, or dès 10, dégradé dès 20.";
  }

  function renderSettings(s) {
    renderAvatarSettings(s);
    if (document.activeElement !== $("in-name")) $("in-name").value = s.player.name;
  }

  let shownDay = null;
  let saveWarned = false;

  function render(s) {
    shownDay = RPG.todayKey();
    if (RPG.saveFailed && !saveWarned) {
      saveWarned = true;
      toast("Sauvegarde impossible sur cet appareil. Pense à exporter tes données.");
    }
    renderQuests(s);
    renderHero(s);
    renderTalents(s);
    renderAchievements(s);
    renderSettings(s);
    if (window.Arena) Arena.render(s);
  }

  // ---------- Navigation ----------
  const SCREENS = ["quetes", "perso", "talents", "succes", "reglages"];
  const TITLES = { quetes: "Quêtes", perso: "Héros", talents: "Talents", succes: "Succès", reglages: "Réglages" };

  function updateNavbar() { $("navbar").classList.toggle("on", window.scrollY > 40); }

  function show() {
    let name = location.hash.slice(1);
    if (SCREENS.indexOf(name) === -1) name = "quetes";
    SCREENS.forEach(n => { $("screen-" + n).hidden = n !== name; });
    document.querySelectorAll(".tabs a").forEach(a => {
      if (a.dataset.tab === name) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    $("tab-links").style.setProperty("--n", SCREENS.length);
    $("tab-links").style.setProperty("--i", SCREENS.indexOf(name));
    $("nav-title").textContent = TITLES[name];
    if (name === "perso") resizeCharts();
    window.scrollTo(0, 0);
    updateNavbar();
  }

  // ---------- Contrôles segmentés : le curseur glisse vers l'option choisie ----------
  function syncSeg(seg) {
    const inputs = Array.prototype.slice.call(seg.querySelectorAll("input"));
    seg.style.setProperty("--n", inputs.length);
    seg.style.setProperty("--i", Math.max(0, inputs.findIndex(i => i.checked)));
  }

  function initSegs() {
    document.querySelectorAll(".seg").forEach(seg => {
      const thumb = el("i", "thumb");
      thumb.setAttribute("aria-hidden", "true");
      seg.insertBefore(thumb, seg.firstChild);
      syncSeg(seg);
      seg.addEventListener("change", () => syncSeg(seg));
      requestAnimationFrame(() => requestAnimationFrame(() => seg.classList.add("ready")));
    });
    requestAnimationFrame(() => requestAnimationFrame(() => $("tabs").classList.add("ready")));
  }

  // ---------- Feuille de création / édition ----------
  let editingId = null;

  function getDiff() { const c = document.querySelector("#f-diff input:checked"); return c ? c.value : "moyen"; }
  function setDiff(v) {
    const i = document.querySelector('#f-diff input[value="' + v + '"]');
    if (i) i.checked = true;
    syncSeg($("f-diff"));
    showReward();
  }
  function showReward() {
    $("f-xp").textContent = "Récompense : " + RPG.diffOf(getDiff()).xp + " XP (avant bonus).";
  }

  function openDialog(id, opts) {
    editingId = id || null;
    $("dlg").classList.toggle("instant", !!(opts && opts.instant));   // pas d'animation pour une action au clavier
    const q = id ? RPG.findQuest(id) : null;
    $("dlg-title").textContent = q ? "Modifier la quête" : "Nouvelle quête";
    $("f-save").textContent = q ? "Enregistrer" : "Ajouter";
    $("f-title").value = q ? q.title : "";
    $("f-stat").value = q ? q.stat : RPG.STATS[0].id;
    setDiff(q ? q.difficulty : "moyen");
    $("f-delete-wrap").hidden = !q;
    $("dlg").showModal();
    if (!q) $("f-title").focus();
  }

  // ---------- Détection PC : interface bureau si souris précise + grand écran ----------
  function placeNewButton() {            // sur PC le bouton vit dans la barre d'outils, sur mobile sous la liste
    const target = root.dataset.device === "desktop" ? $("tb-actions") : $("q-main");
    if ($("btn-new").parentNode !== target) target.appendChild($("btn-new"));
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

  // ---------- Démarrage ----------
  RPG.STATS.forEach(d => {
    $("f-stat").add(new Option(d.label, d.id));
    $("q-stat-filter").add(new Option(d.label, d.id));
    $("quick-stat").add(new Option(d.label, d.id));
  });
  RPG.DIFFICULTIES.forEach(d => {
    $("quick-diff").add(new Option(d.label + " (+" + d.xp + " XP)", d.id));
  });
  $("quick-diff").value = "moyen";
  $("quick-form").addEventListener("submit", e => {
    e.preventDefault();
    const title = $("quick-title").value;
    try {
      RPG.addQuest({ title: title, stat: $("quick-stat").value, difficulty: $("quick-diff").value });
      $("quick-title").value = "";
      toast("Quête ajoutée !");
    } catch (err) {
      toast(err.message);
      $("quick-title").focus();
    }
  });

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
    if (mq.addEventListener) mq.addEventListener("change", () => setTimeout(rebuildRadar, 30));
  }

  function announce(rep) {
    if (!rep) return;
    const parts = [];
    if (rep.hpLost > 0) {
      parts.push("Quêtes manquées : " + rep.missed + " · −" + rep.hpLost + " PV" + (RPG.state.player.hp <= 0 ? " · Épuisé !" : ""));
    }
    if (rep.bossHeal > 0) parts.push("Le boss regagne " + rep.bossHeal + " PV");
    if (rep.newBoss && RPG.state.boss) parts.push("Nouveau boss : " + RPG.state.boss.name);
    if (rep.unlocked && rep.unlocked.length) parts.push(rep.unlocked.length === 1 ? "Succès débloqué : " + rep.unlocked[0].name : rep.unlocked.length + " succès débloqués");
    if (parts.length) toast(parts.join(" · "));
  }

  window.addEventListener("pwa-message", e => toast(e.detail));

  RPG.onChange(render);
  RPG.init();
  window.addEventListener("hashchange", show);
  window.addEventListener("scroll", updateNavbar, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) announce(RPG.refreshDay());
  });
  show();
  announce(RPG.lastReport);
  if (window.Tour) Tour.maybe();                          // premier lancement : tutoriel

  // si l'appli reste ouverte à minuit, on passe au nouveau jour
  setInterval(() => { if (shownDay && RPG.todayKey() !== shownDay) announce(RPG.refreshDay()); }, 30000);

  // reflet du verre qui suit la souris (PC)
  document.addEventListener("pointermove", e => {
    if (e.pointerType && e.pointerType !== "mouse") return;
    const t = e.target.closest ? e.target.closest(".card, .list") : null;
    if (!t) return;
    const r = t.getBoundingClientRect();
    t.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%");
    t.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100).toFixed(1) + "%");
  }, { passive: true });

  // ---------- Feuille du bas : fermeture animée, glisser pour fermer (ressort, élan, rebond) ----------
  const dlg = $("dlg");
  let springRaf = null;
  const reduceMotion = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function sheetY() { const m = /translateY\(([-\d.]+)px\)/.exec(dlg.style.transform || ""); return m ? parseFloat(m[1]) : 0; }
  function setSheetY(y) {
    dlg.style.transform = y ? "translateY(" + y + "px)" : "";
    dlg.style.setProperty("--bd", String(Math.max(0, Math.min(1, 1 - y / (dlg.offsetHeight || 1)))));
  }
  function cancelSpring() { if (springRaf) { cancelAnimationFrame(springRaf); springRaf = null; } }

  // ressort : amortissement (1 = sans rebond), réponse en secondes, vitesse initiale = celle du doigt (px/s)
  function springTo(from, target, velocity, damping, response, onFrame, onDone) {
    cancelSpring();
    const w = 2 * Math.PI / response, k = w * w, c = 2 * damping * w;
    let x = from, v = velocity, last = performance.now();
    function step(now) {
      const dt = Math.min(0.032, (now - last) / 1000); last = now;
      const n = Math.max(1, Math.ceil(dt / 0.004));
      for (let i = 0; i < n; i++) { const h = dt / n; v += (-k * (x - target) - c * v) * h; x += v * h; }
      onFrame(x);
      if (Math.abs(x - target) < 0.4 && Math.abs(v) < 8) { onFrame(target); springRaf = null; if (onDone) onDone(); return; }
      springRaf = requestAnimationFrame(step);
    }
    springRaf = requestAnimationFrame(step);
  }

  // projette où le geste « allait » s'arrêter (décélération exponentielle, comme le défilement iOS)
  function project(v, rate) { rate = rate || 0.998; return (v / 1000) * rate / (1 - rate); }
  // résistance progressive au-delà d'une limite
  function rubberband(over, dim, k) { k = k || 0.55; return (over * dim * k) / (dim + k * Math.abs(over)); }

  function finishClose() {
    cancelSpring();
    if (dlg.open) dlg.close();
    dlg.style.transform = ""; dlg.style.removeProperty("--bd"); dlg.style.willChange = "";
    dlg.classList.remove("instant");
  }

  function closeSheet(opts) {
    if (!dlg.open) return;
    if ((opts && opts.instant) || reduceMotion()) { finishClose(); return; }
    if (root.dataset.device === "desktop") {           // PC : fondu rapide, le système répond vite
      const a = dlg.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.97)" }],
                            { duration: 140, easing: "cubic-bezier(.23, 1, .32, 1)" });
      a.onfinish = finishClose;
      return;
    }
    springTo(sheetY(), dlg.offsetHeight, 0, 1, 0.28, setSheetY, finishClose);
  }

  let noClickUntil = 0;     // après un glissé, le navigateur envoie un clic : on l'ignore (sinon il ferme la feuille)

  (function initSheetDrag() {
    const zone = document.querySelector(".sheet-drag");
    let drag = null;

    function move(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const dy = e.clientY - drag.y0, dx = e.clientX - drag.x0;
      if (!drag.engaged) {
        if (Math.abs(dy) < 10 && Math.abs(dx) < 10) return;           // petite tolérance avant de décider
        if (Math.abs(dx) > Math.abs(dy)) { stop(); return; }           // geste horizontal : on ne le prend pas
        drag.engaged = true;
        dlg.style.willChange = "transform";
      }
      drag.pts.push({ t: e.timeStamp, y: e.clientY });
      if (drag.pts.length > 6) drag.pts.shift();
      const raw = drag.base + dy;
      setSheetY(raw >= 0 ? raw : -rubberband(-raw, dlg.offsetHeight));  // vers le haut : résistance progressive
    }

    function stop() {
      drag = null;
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", end);
      document.removeEventListener("pointercancel", end);
    }

    function end(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      stop();
      if (!d.engaged) return;
      dlg.style.willChange = "";
      noClickUntil = performance.now() + 120;
      const swallow = ev => ev.stopPropagation();                        // pas de clic « fantôme » après un glissé
      zone.addEventListener("click", swallow, true);
      setTimeout(() => zone.removeEventListener("click", swallow, true), 60);
      const a = d.pts[0], b = d.pts[d.pts.length - 1];
      const v = b.t > a.t ? (b.y - a.y) / (b.t - a.t) * 1000 : 0;        // vitesse de relâchement (px/s)
      const y = sheetY(), h = dlg.offsetHeight;
      if (y + project(v) > h * 0.45 && v > -200) springTo(y, h, v, 1, 0.28, setSheetY, finishClose);   // ferme sans rebond
      else springTo(y, 0, v, 0.8, 0.3, setSheetY);                       // revient, avec un léger rebond si on l'a lancée
    }

    zone.addEventListener("pointerdown", e => {
      if (root.dataset.device === "desktop" || e.button > 0) return;
      cancelSpring();                                    // on peut attraper la feuille en plein mouvement
      drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, base: sheetY(), engaged: false, pts: [{ t: e.timeStamp, y: e.clientY }] };
      document.addEventListener("pointermove", move);    // suivi sur tout le document : le doigt ou la souris peut sortir de la zone
      document.addEventListener("pointerup", end);
      document.addEventListener("pointercancel", end);
    });
  })();

  dlg.addEventListener("cancel", e => { e.preventDefault(); closeSheet({ instant: true }); });   // Échap : instantané

  $("btn-new").addEventListener("click", () => openDialog(null));
  if ($("hg-hero-cta")) $("hg-hero-cta").addEventListener("click", () => {
    const nextChk = document.querySelector("#quest-list .quest:not(.done) .check");
    if (nextChk) {
      const card = nextChk.closest(".quest");
      card.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
      popEl(card);
      nextChk.focus({ preventScroll: true });
    } else {
      openDialog(null);
    }
  });
  if ($("hg-pill-btn")) $("hg-pill-btn").addEventListener("click", () => {
    const bc = $("boss-card");
    if (bc && !bc.hidden) {
      bc.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
      popEl(bc);
    } else {
      location.hash = "#perso";
    }
  });
  if ($("qa-arena")) $("qa-arena").addEventListener("click", () => {
    setTimeout(() => { const a = $("arena-section"); if (a) a.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" }); }, 60);
  });
  $("btn-examples").addEventListener("click", () => RPG.addPresetQuests());
  $("f-cancel").addEventListener("click", () => closeSheet());
  $("dlg").addEventListener("click", e => {            // toucher en dehors de la feuille la ferme
    if (performance.now() < noClickUntil) return;
    const r = $("dlg").getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeSheet();
  });

  $("q-form").addEventListener("submit", e => {
    e.preventDefault();
    const data = { title: $("f-title").value, stat: $("f-stat").value, difficulty: getDiff() };
    try {
      if (editingId) RPG.updateQuest(editingId, data); else RPG.addQuest(data);
      closeSheet();
    } catch (err) {
      toast(err.message);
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
      const box = btn.getBoundingClientRect();                       // position du rond, AVANT que la liste soit redessinée
      const pos = { x: box.left + box.width / 2, y: box.top };
      popId = id;
      bossHit = !!(RPG.state.boss && !RPG.state.boss.defeated);
      const r = RPG.completeQuest(id);
      if (r) {
        toast(xpMessage(r));
        if (navigator.vibrate) navigator.vibrate(8);   // léger retour haptique (Android)
        celebrateResult(r, pos);
      }
    }
  });

  $("a-main").addEventListener("click", e => {
    const b = e.target.closest("[data-pin]");
    if (b) RPG.setBadge(b.dataset.pin);
  });

  $("in-name").addEventListener("change", e => RPG.setName(e.target.value));

  // raccourcis clavier : N = nouvelle quête, 1 à 5 = changer d'écran
  document.addEventListener("keydown", e => {
    if (e.metaKey || e.ctrlKey || e.altKey || $("dlg").open) return;
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "select" || tag === "textarea") return;
    if (e.key === "n" || e.key === "N") { e.preventDefault(); location.hash = "#quetes"; show(); openDialog(null, { instant: true }); }
    else if (e.key >= "1" && e.key <= "5") location.hash = "#" + SCREENS[Number(e.key) - 1];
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
