// arena.js — carte « Arène » (rivaux du jour) et scène de duel animée
window.Arena = (function () {
  const $ = id => document.getElementById(id);
  const svg = inner => '<svg viewBox="0 0 24 24" aria-hidden="true">' + inner + "</svg>";
  const icons = () => window.RPG_ICONS;             // renseigné par ui.js
  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  const classLabel = id => { const c = RPG.CLASSES.find(x => x.id === id); return c ? c.label : "Sans classe"; };
  const say = text => window.dispatchEvent(new CustomEvent("pwa-message", { detail: text }));
  const setBar = (n, r) => { n.style.transform = "scaleX(" + Math.max(0, Math.min(1, r)) + ")"; };

  let overlay = null, busy = false, timer = null, opener = null, finish = null;

  // ---------- carte dans l'écran Héros ----------
  function render(s) {
    const box = $("arena");
    if (!box || busy) return;
    RPG.arenaSync();
    box.textContent = "";
    box.appendChild(el("p", "tile-k", "Rivaux du jour"));
    const list = el("ul", "rivals");
    let open = 0;
    RPG.rivalsOfDay().forEach(r => {
      const li = el("li", "rival");
      const av = el("span", "rv-av");
      av.innerHTML = Avatar.svg({ skin: r.look.skin, hair: r.look.hair, color: r.look.color, classId: r.classId, level: r.level });
      const body = el("div", "rv-body");
      body.append(el("b", "", r.name), el("small", "", "Niv. " + r.level + " · " + classLabel(r.classId)));
      const tags = el("div", "rv-tags");
      tags.append(
        el("span", "rv-tier t-" + r.id, r.tier.label),
        el("span", "rv-gain", "+" + r.tier.reward + " XP"),
        el("span", "rv-gold", "+" + (r.tier.gold || 10) + " Or")
      );
      body.appendChild(tags);
      const act = el("div", "rv-act");
      const done = s.arena.fought[r.id];
      if (done) act.appendChild(el("span", "rv-res " + (done.won ? "win" : "lose"), done.won ? "Victoire" : "Défaite"));
      else {
        const chk = RPG.canDuel(r.id);
        if (chk.ok) open++;
        const b = el("button", "rv-fight" + (chk.ok ? "" : " off"), "Combattre");
        b.type = "button"; b.dataset.id = r.id;
        if (!chk.ok) { b.setAttribute("aria-disabled", "true"); b.title = chk.reason; }
        act.appendChild(b);
      }
      li.append(av, body, act);
      list.appendChild(li);
    });
    box.appendChild(list);
    let msg;
    if (RPG.todayProgress().done < 1) msg = "Termine une quête aujourd'hui pour entrer dans l'arène.";
    else if (open === 0) msg = "Reviens demain : de nouveaux rivaux t'attendent.";
    else msg = open + (open > 1 ? " duels disponibles" : " duel disponible") + " aujourd'hui. Chaque victoire rapporte XP et Or.";
    box.appendChild(el("p", "arena-msg", msg));
    const a = s.arena;
    box.appendChild(el("p", "arena-score", "Victoires " + a.wins + " · Défaites " + a.losses));
    if (a.log.length) {
      const log = el("ul", "arena-log");
      a.log.slice(0, 3).forEach(l => log.appendChild(el("li", l.won ? "win" : "lose", l.name + " : " + (l.won ? "victoire +" + l.xp + " XP" : "défaite"))));
      box.appendChild(log);
    }
    box.appendChild(el("p", "arena-note", "Rivaux calibrés sur tes stats. Les succès d'arène comptent pour tes trophées."));
  }

  // ---------- scène de duel ----------
  function fighterEl(name, look, classId, level, cls) {
    const f = el("div", "fighter " + cls);
    const av = el("span", "f-av");
    av.innerHTML = Avatar.svg({ skin: look.skin, hair: look.hair, color: look.color, classId: classId, level: level });
    const hp = el("div", "progress f-hp"), fill = el("span"); hp.appendChild(fill);
    f.append(av, el("b", "", name), hp, el("small", "f-hpt"));
    return f;
  }

  function open(id) {
    if (busy) return;
    let res;
    try { res = RPG.duel(id); } catch (e) { say(e.message); return; }
    busy = true;
    opener = document.activeElement;
    overlay = el("div", "duel");
    overlay.setAttribute("role", "dialog"); overlay.setAttribute("aria-modal", "true"); overlay.setAttribute("aria-label", "Duel dans l'arène");
    const card = el("div", "duel-card");
    card.appendChild(el("p", "tour-k", "Arène · " + res.rival.tier.label));
    const scene = el("div", "duel-scene");
    const me = fighterEl(res.me.name, res.me.look || {}, res.me.classId, res.me.level, "me");
    const foe = fighterEl(res.rival.name, res.rival.look, res.rival.classId, res.rival.level, "foe");
    scene.append(me, el("span", "vs", "VS"), foe);
    const log = el("p", "duel-log"); log.setAttribute("aria-live", "polite");
    const result = el("div", "duel-result"); result.hidden = true;
    const actions = el("div", "duel-actions");
    const skip = el("button", "tour-back", "Passer l'animation"); skip.type = "button";
    const close = el("button", "primary", "Fermer"); close.type = "button"; close.hidden = true;
    actions.append(skip, close);
    card.append(scene, log, result, actions);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
    ["tabs", "toast"].forEach(n => { if ($(n)) $(n).inert = true; });
    document.querySelector(".app").inert = true;

    const sim = res.sim, hpMe = me.querySelector(".f-hp span"), hpFoe = foe.querySelector(".f-hp span");
    const tMe = me.querySelector(".f-hpt"), tFoe = foe.querySelector(".f-hpt");
    const showHp = (a, b) => { setBar(hpMe, a / sim.maxA); setBar(hpFoe, b / sim.maxB); tMe.textContent = a + " / " + sim.maxA + " PV"; tFoe.textContent = b + " / " + sim.maxB + " PV"; };
    showHp(sim.maxA, sim.maxB);
    let i = 0, done = false;
    const fast = !FX.isFx() || FX.reduced();

    function over() {
      if (done) return; done = true; clearTimeout(timer);
      showHp(sim.hpA, sim.hpB);
      skip.hidden = true; close.hidden = false;
      overlay.classList.add(res.won ? "won" : "lost");
      (res.won ? foe : me).classList.add("down");
      result.hidden = false;
      result.textContent = "";
      result.appendChild(el("p", "duel-title", res.won ? "Victoire !" : "Défaite"));
      result.appendChild(el("p", "duel-sub", res.won
        ? res.me.name + " l'emporte contre " + res.rival.name + " : +" + res.reward + " XP · +" + (res.goldReward || 0) + " Or."
        : res.rival.name + " était plus fort aujourd'hui. Monte tes stats et retente ta chance demain."));
      if (res.won) { FX.sound("unlock"); FX.burst(innerWidth / 2, innerHeight * 0.3, { count: 90, power: 10, angle: Math.PI / 2, spread: Math.PI * 1.1 }); }
      close.focus({ preventScroll: true });
      // niveau et succès gagnés pendant le duel
      if (res.playerUp > 0) FX.celebrate({ kind: "level", k: "Niveau supérieur", big: String(res.playerLevel), sub: RPG.titleFor(res.playerLevel), icon: svg(icons().item.crown) });
      (res.achievements || []).forEach(a => FX.celebrate({ kind: "ach", rarity: a.rarity, k: "Succès débloqué", big: a.name, sub: "Objet : " + a.item.name, icon: svg(icons().item[a.item.icon] || icons().item.star) }));
    }

    function step() {
      if (done) return;
      if (i >= sim.rounds.length) { over(); return; }
      const r = sim.rounds[i++];
      showHp(r.hpA, r.hpB);
      const atk = r.who === "a" ? me : foe, def = r.who === "a" ? foe : me;
      const atkName = r.who === "a" ? res.me.name : res.rival.name, defName = r.who === "a" ? res.rival.name : res.me.name;
      log.textContent = atkName + " frappe " + defName + " : −" + r.dmg + (r.crit ? " (coup critique !)" : "");
      def.classList.remove("hit"); void def.offsetWidth; def.classList.add("hit");
      atk.classList.remove("lunge"); void atk.offsetWidth; atk.classList.add("lunge");
      const b = def.getBoundingClientRect();
      FX.floatText((r.crit ? "✦ −" : "−") + r.dmg, b.left + b.width / 2, b.top + 20, getComputedStyle(document.documentElement).getPropertyValue(r.who === "a" ? "--c-intellect" : "--red").trim());
      FX.sound("hit");
      timer = setTimeout(step, r.crit ? 620 : 460);
    }

    finish = () => { done = false; i = sim.rounds.length; over(); };
    skip.addEventListener("click", () => { i = sim.rounds.length; over(); });
    close.addEventListener("click", closeOverlay);
    overlay.addEventListener("keydown", e => {
      if (e.key === "Escape") { e.preventDefault(); if (done) closeOverlay(); else { i = sim.rounds.length; over(); } }
      else if (e.key === "Tab") {
        const f = Array.prototype.slice.call(overlay.querySelectorAll("button")).filter(n => !n.hidden);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    skip.focus({ preventScroll: true });
    if (fast) { i = sim.rounds.length; log.textContent = sim.rounds.length + " échanges de coups."; over(); }
    else timer = setTimeout(step, 700);
  }

  function closeOverlay() {
    clearTimeout(timer);
    if (overlay) overlay.remove();
    overlay = null; busy = false;
    ["tabs", "toast"].forEach(n => { if ($(n)) $(n).inert = false; });
    document.querySelector(".app").inert = false;
    if (opener && opener.focus) { try { opener.focus({ preventScroll: true }); } catch (e) {} }
    if (window.RPG && RPG.state) render(RPG.state);
  }

  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest(".rv-fight");
    if (!b) return;
    if (b.getAttribute("aria-disabled") === "true") { say(b.title || "Duel indisponible pour le moment."); return; }
    open(b.dataset.id);
  });

  return { render: render, isOpen: () => busy, close: closeOverlay };
})();
