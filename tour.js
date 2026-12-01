// tour.js — tutoriel de démarrage (affiché une seule fois) et bulle d'aide sur la première quête
window.Tour = (function () {
  const $ = id => document.getElementById(id);
  const SKULL = '<path d="M12 3a7 7 0 0 0-7 7c0 2.4 1.2 4.4 3 5.6V19h8v-3.4c1.8-1.2 3-3.2 3-5.6a7 7 0 0 0-7-7z"/><circle cx="9.5" cy="10.5" r="1.3"/><circle cx="14.5" cy="10.5" r="1.3"/><path d="M10 19v2M14 19v2"/>';
  const MARK = '<circle cx="12" cy="12" r="7.5" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2.2"/><path d="M12 4.5a7.5 7.5 0 1 1-7.1 5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><path d="m8.6 12.4 2.4 2.4 4.4-4.8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
  const svg = inner => '<svg viewBox="0 0 24 24" aria-hidden="true">' + inner + "</svg>";
  const icons = () => window.RPG_ICONS || { stat: {}, item: {} };

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  // ---------- illustrations (construites avec les composants de l'appli) ----------
  function artWelcome() {
    const m = el("span", "art-mark");
    m.innerHTML = svg(MARK);
    return m;
  }
  function artQuest() {
    const row = el("div", "art-quest");
    const chk = el("span", "demo-check");
    const body = el("div", "art-q-body");
    body.append(el("b", "", "Étudier 30 minutes"), el("small", "", "Intellect · Moyen"));
    row.append(chk, body, el("span", "demo-xp", "+20 XP"));
    return row;
  }
  function artStats() {
    const wrap = el("div", "art-icons");
    const order = [["force", "var(--c-force)"], ["intellect", "var(--c-intellect)"], ["discipline", "var(--c-discipline)"], ["creativite", "var(--c-creativite)"], ["vitalite", "var(--c-vitalite)"]];
    order.forEach(o => {
      const i = el("span", "stat-ico");
      i.style.setProperty("--c", o[1]);
      i.innerHTML = svg(icons().stat[o[0]] || "");
      wrap.appendChild(i);
    });
    return wrap;
  }
  function artTiles() {
    const wrap = el("div", "art-tiles");
    [["Série", icons().item.flame, "var(--orange)"], ["Vie", icons().stat.vitalite, "var(--red)"], ["Boss", SKULL, "var(--purple)"]].forEach(t => {
      const tile = el("div", "art-tile");
      const i = el("span", "stat-ico");
      i.style.setProperty("--c", t[2]);
      i.innerHTML = svg(t[1] || "");
      tile.append(i, el("b", "", t[0]));
      wrap.appendChild(tile);
    });
    return wrap;
  }
  function artRewards() {
    const wrap = el("div", "art-icons");
    [["common", icons().item.tree], ["rare", icons().item.medal], ["epic", icons().item.gem], ["legendary", icons().item.crown]].forEach(r => {
      const b = el("span", "art-badge r-" + r[0]);
      b.innerHTML = svg(r[1] || "");
      wrap.appendChild(b);
    });
    return wrap;
  }

  // ---------- champs des étapes ----------
  function nameField() {
    const box = el("div", "tour-field");
    const lab = el("label", "", "Comment t'appelles-tu, héros ?");
    lab.setAttribute("for", "tour-name");
    const inp = el("input");
    inp.id = "tour-name"; inp.type = "text"; inp.maxLength = 24; inp.autocomplete = "off"; inp.placeholder = "Ton pseudo";
    inp.value = RPG.state.player.name !== "Joueur" ? RPG.state.player.name : "";
    box.append(lab, inp);
    return box;
  }
  function starterList() {
    const wrap = el("div", "tour-picks");
    RPG.PRESET_QUESTS.forEach((p, i) => {
      const lab = el("label", "tour-pick");
      const cb = el("input");
      cb.type = "checkbox"; cb.checked = true; cb.dataset.i = i;
      const box = el("span", "pick-box");
      const body = el("span", "pick-body");
      const st = RPG.STATS.find(s => s.id === p.stat), df = RPG.diffOf(p.difficulty);
      lab.style.setProperty("--c", "var(--c-" + p.stat + ")");
      body.append(el("b", "", p.title), el("small", "", st.label + " · " + df.label + " · " + df.xp + " XP"));
      lab.append(cb, box, body);
      wrap.appendChild(lab);
    });
    return wrap;
  }

  function stepsFor(replay) {
    const s = [];
    s.push({ title: replay ? "Le principe" : "Bienvenue dans Life RPG", art: artWelcome, extra: replay ? null : nameField,
      text: "Tes habitudes deviennent des quêtes. Chaque quête te rapporte de l'XP, te fait monter de niveau et te prépare à affronter un boss chaque semaine." });
    s.push({ title: "Les quêtes", art: artQuest,
      text: "Une quête, c'est une habitude à faire chaque jour. Touche le rond quand c'est fait : tu gagnes de l'XP. Tout se remet à zéro le lendemain." });
    s.push({ title: "Cinq stats, un héros", art: artStats,
      text: "Chaque quête nourrit une stat : Force, Intellect, Discipline, Créativité ou Vitalité. Ta stat dominante te donne une classe et un bonus d'XP." });
    s.push({ title: "Série, vie et boss", art: artTiles,
      text: "Enchaîne les jours pour une série et un bonus d'XP. Une quête ratée coûte des points de vie. Chaque semaine, un boss apparaît : tes quêtes lui font des dégâts." });
    s.push({ title: "Talents, succès et objets", art: artRewards,
      text: "En montant tes stats, tu débloques des talents qui te donnent des bonus. Les succès te font gagner des objets à collectionner, du commun au légendaire." });
    if (!replay) s.push({ title: "Choisis tes premières quêtes", art: null, extra: starterList,
      text: "Voici quelques idées pour commencer. Décoche ce qui ne te convient pas : tu pourras créer et modifier tes quêtes à tout moment." });
    return s;
  }

  // ---------- fenêtre du tutoriel ----------
  let root = null, steps = [], step = 0, replay = false, opener = null;
  const refs = {};

  function build() {
    if (root) return;
    root = el("div", "tour");
    root.id = "tour";
    root.hidden = true;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "tour-title");
    const card = el("div", "tour-card");
    refs.skip = el("button", "tour-skip", "Passer");
    refs.skip.type = "button";
    refs.art = el("div", "tour-art");
    refs.body = el("div", "tour-body");
    refs.body.setAttribute("aria-live", "polite");
    refs.k = el("p", "tour-k");
    refs.title = el("h2"); refs.title.id = "tour-title";
    refs.text = el("p", "tour-text");
    refs.extra = el("div", "tour-extra");
    refs.body.append(refs.k, refs.title, refs.text, refs.extra);
    refs.dots = el("div", "tour-dots");
    refs.dots.setAttribute("aria-hidden", "true");
    const actions = el("div", "tour-actions");
    refs.back = el("button", "tour-back", "Retour"); refs.back.type = "button";
    refs.next = el("button", "primary tour-next"); refs.next.type = "button";
    actions.append(refs.back, refs.next);
    card.append(refs.skip, refs.art, refs.body, refs.dots, actions);
    root.appendChild(card);
    document.body.appendChild(root);

    refs.skip.addEventListener("click", () => finish(false));
    refs.back.addEventListener("click", () => go(-1));
    refs.next.addEventListener("click", () => go(1));
    root.addEventListener("keydown", onKey);
  }

  function onKey(e) {
    if (e.key === "Escape") { e.preventDefault(); finish(false); return; }
    if (e.key === "Tab") {                                   // le focus reste dans la fenêtre
      const f = Array.prototype.slice.call(root.querySelectorAll("button, input")).filter(n => !n.hidden && !n.disabled && n.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      return;
    }
    if (e.target && e.target.tagName === "INPUT" && e.target.type === "text") {
      if (e.key === "Enter") { e.preventDefault(); go(1); }
      return;
    }
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
  }

  function setInert(on) {
    ["tabs", "toast"].forEach(id => { const n = $(id); if (n) n.inert = on; });
    const app = document.querySelector(".app");
    if (app) app.inert = on;
  }

  function render(dir) {
    const st = steps[step], last = step === steps.length - 1;
    refs.k.textContent = "Étape " + (step + 1) + " sur " + steps.length;
    refs.title.textContent = st.title;
    refs.text.textContent = st.text;
    refs.art.hidden = !st.art;
    refs.art.textContent = "";
    if (st.art) refs.art.appendChild(st.art());
    refs.extra.textContent = "";
    if (st.extra) refs.extra.appendChild(st.extra());
    refs.dots.textContent = "";
    steps.forEach((_, i) => refs.dots.appendChild(el("i", i === step ? "on" : "")));
    refs.back.hidden = step === 0;
    refs.next.textContent = last ? (replay ? "Terminer" : "Commencer") : "Suivant";
    refs.body.classList.remove("from-left", "from-right");
    void refs.body.offsetWidth;
    refs.body.classList.add(dir < 0 ? "from-left" : "from-right");
    refs.art.classList.remove("swap"); void refs.art.offsetWidth; refs.art.classList.add("swap");
    const field = refs.extra.querySelector("input[type=text]");
    (field && !replay && dir >= 0 ? field : refs.next).focus({ preventScroll: true });
  }

  function go(dir) {
    if (!root || root.hidden) return;
    if (dir > 0) {
      const field = refs.extra.querySelector("#tour-name");
      if (field && field.value.trim()) RPG.setName(field.value);          // pseudo du héros
      if (step === steps.length - 1) { finish(true); return; }
    } else if (step === 0) return;
    step += dir;
    render(dir);
  }

  function start(o) {
    if (!window.RPG || !RPG.state) return;
    replay = !!(o && o.replay);
    build();
    steps = stepsFor(replay);
    step = 0;
    opener = document.activeElement;
    setInert(true);
    root.hidden = false;
    render(1);
  }

  function close() {
    if (root) root.hidden = true;
    setInert(false);
    if (opener && opener.focus) { try { opener.focus({ preventScroll: true }); } catch (e) {} }
  }

  // add = true : on crée les quêtes cochées ; false : on ferme simplement (Passer, Échap)
  function finish(add) {
    const picked = [];
    if (add && !replay) {
      refs.extra.querySelectorAll(".tour-pick input").forEach(cb => { if (cb.checked) picked.push(RPG.PRESET_QUESTS[Number(cb.dataset.i)]); });
    }
    const wasReplay = replay;
    close();
    picked.forEach(p => { if (!RPG.state.quests.some(q => q.title === p.title)) RPG.addQuest(p); });
    if (!wasReplay) RPG.setOnboarded(true);
    if (!wasReplay) {
      location.hash = "#quetes";
      setTimeout(coach, 400);
    }
  }

  // ---------- bulle d'aide : « touche le rond » ----------
  let bubble = null;
  function targetCheck() { return document.querySelector(".quest:not(.done) .check"); }
  function place() {
    if (!bubble) return;
    const t = targetCheck();
    if (!t || RPG.todayProgress().done > 0) { dismissCoach(); return; }
    if (t.offsetParent === null) { bubble.hidden = true; return; }
    bubble.hidden = false;
    t.classList.add("coach");
    const r = t.getBoundingClientRect(), w = bubble.offsetWidth, h = bubble.offsetHeight;
    const left = Math.max(12, Math.min(innerWidth - w - 12, r.left - 6));
    let top = r.bottom + 16, below = true;
    if (top + h > innerHeight - 100) { top = r.top - h - 16; below = false; }
    bubble.style.left = left + "px";
    bubble.style.top = Math.max(8, top) + "px";
    bubble.classList.toggle("above", !below);
    bubble.style.setProperty("--ax", Math.max(18, Math.min(w - 18, r.left + r.width / 2 - left)) + "px");
  }
  function dismissCoach() {
    if (bubble) { bubble.remove(); bubble = null; }
    document.querySelectorAll(".check.coach").forEach(n => n.classList.remove("coach"));
    window.removeEventListener("resize", place);
    window.removeEventListener("scroll", place, true);
    window.removeEventListener("hashchange", place);
  }
  function coach() {
    if (bubble || !targetCheck() || RPG.todayProgress().done > 0) return;
    bubble = el("div", "coach-bubble");
    bubble.setAttribute("role", "status");
    bubble.append(el("p", "", "Touche le rond pour terminer ta première quête et gagner de l'XP."));
    const ok = el("button", "", "Compris");
    ok.type = "button";
    ok.addEventListener("click", dismissCoach);
    bubble.appendChild(ok);
    document.body.appendChild(bubble);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    window.addEventListener("hashchange", place);
    place();
    RPG.onChange(() => { if (bubble) place(); });                 // la liste est redessinée à chaque changement
  }

  return {
    start: start,
    maybe: function () { if (RPG.state && RPG.state.flags && !RPG.state.flags.onboarded) start(); },
    skip: function () { close(); if (RPG.state && !RPG.state.flags.onboarded) RPG.setOnboarded(true); dismissCoach(); },
    isOpen: () => !!root && !root.hidden,
    hasCoach: () => !!bubble
  };
})();
