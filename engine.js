// engine.js — état, sauvegarde locale, économie d'or, récurrences, boutique, arène
window.RPG = window.RPG || {};

RPG.state = null;
RPG._listeners = [];
RPG._cloudHook = null;

RPG.now = function () { return new Date(); };

RPG.dayKey = function (d) {
  const p = n => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
};

RPG.todayKey = function () { return RPG.dayKey(RPG.now()); };

RPG.addDays = function (key, n) {
  const a = key.split("-").map(Number);
  return RPG.dayKey(new Date(a[0], a[1] - 1, a[2] + n, 12));
};

RPG.cosmeticById = function (id) {
  return (RPG.COSMETICS || []).find(c => c.id === id) || null;
};

RPG.cleanDaysOfWeek = function (arr) {
  if (!Array.isArray(arr)) return [];
  const seen = {};
  const out = [];
  arr.forEach(x => {
    const n = Math.floor(Number(x));
    if (isFinite(n) && n >= 0 && n <= 6 && !seen[n]) {
      seen[n] = true;
      out.push(n);
    }
  });
  return out.sort((a, b) => a - b);
};

// Complète une sauvegarde ancienne avec les champs manquants
RPG.migrate = function (data) {
  data = data && typeof data === "object" ? data : {};
  const num = (v, min, def) => { v = Number(v); return isFinite(v) ? Math.max(min, v) : (def === undefined ? min : def); };
  const dayRe = /^\d{4}-\d{2}-\d{2}$/;
  const base = RPG.newState();
  const out = Object.assign({}, base, data);

  // joueur
  out.player = Object.assign({}, base.player, data.player);
  const p = out.player;
  p.name = String(p.name || "Joueur").slice(0, 24);
  p.xp = Math.floor(num(p.xp, 0));
  p.maxHp = Math.floor(num(p.maxHp, 1, 100));
  p.hp = Math.min(p.maxHp, Math.floor(num(p.hp, 0, p.maxHp)));
  p.gold = Math.floor(num(p.gold, 0));
  p.bestStreak = Math.floor(num(p.bestStreak, 0));
  if (!dayRe.test(String(p.lastCheckedDay))) p.lastCheckedDay = base.player.lastCheckedDay;
  p.level = RPG.levelInfo(p.xp).level;

  // cosmétiques & thèmes studio
  const cos = (data.player && data.player.cosmetics) || {};
  const unlockedRaw = Array.isArray(data.player && data.player.unlockedCosmetics) ? data.player.unlockedCosmetics : [];
  const unlockedSet = {};
  p.unlockedCosmetics = [];
  unlockedRaw.forEach(cid => {
    if (typeof cid === "string" && RPG.cosmeticById(cid) && !unlockedSet[cid]) {
      unlockedSet[cid] = true;
      p.unlockedCosmetics.push(cid);
    }
  });
  p.cosmetics = {
    frame: unlockedSet[cos.frame] ? cos.frame : "default",
    acc: unlockedSet[cos.acc] ? cos.acc : "none",
    nameplate: unlockedSet[cos.nameplate] ? cos.nameplate : "none",
    profileFx: unlockedSet[cos.profileFx] ? cos.profileFx : "none",
    themeSkin: unlockedSet[cos.themeSkin] ? cos.themeSkin : "studio"
  };

  // stats
  out.stats = {};
  RPG.STATS.forEach(d => {
    const src = data.stats && data.stats[d.id];
    const xp = Math.floor(num(src && src.xp, 0));
    out.stats[d.id] = { xp: xp, level: RPG.levelInfo(xp, RPG.xpToNextStat).level };
  });
  out.version = RPG.VERSION;
  RPG.syncMaxHp(out);

  // quêtes
  const validRecs = ["daily", "weekdays", "custom", "once"];
  out.quests = (Array.isArray(data.quests) ? data.quests : []).filter(q =>
    q && typeof q.title === "string" && q.title.trim() &&
    RPG.STATS.some(s => s.id === q.stat) && RPG.diffOf(q.difficulty)
  ).map(q => {
    const done = {};
    if (q.done && typeof q.done === "object" && !Array.isArray(q.done)) {
      Object.keys(q.done).forEach(day => {
        const r = q.done[day];
        if (r && RPG.STATS.some(s => s.id === r.stat)) {
          const rec = { xp: Math.floor(num(r.xp, 0)), stat: r.stat, heal: Math.floor(num(r.heal, 0)), bossDmg: Math.floor(num(r.bossDmg, 0)) };
          if (r.gold !== undefined) rec.gold = Math.floor(num(r.gold, 0));
          done[day] = rec;
        }
      });
    }
    const recMode = validRecs.indexOf(q.recurrence) >= 0 ? q.recurrence : "daily";
    return {
      id: String(q.id || RPG.newId()),
      title: RPG.formatQuestTitle(q.title),
      stat: q.stat,
      difficulty: q.difficulty,
      recurrence: recMode,
      daysOfWeek: recMode === "custom" ? RPG.cleanDaysOfWeek(q.daysOfWeek) : [],
      archived: !!q.archived,
      createdAt: q.createdAt || RPG.now().toISOString(),
      done: done
    };
  });

  // récompenses de la boutique personnalisée
  const seenRewards = {};
  out.shopRewards = (Array.isArray(data.shopRewards) ? data.shopRewards : []).filter(r =>
    r && typeof r.title === "string" && r.title.trim()
  ).map(r => {
    const id = String(r.id || RPG.newId("r"));
    if (seenRewards[id]) return null;
    seenRewards[id] = true;
    return {
      id: id,
      title: r.title.trim().slice(0, 60),
      note: String(r.note || "").trim().slice(0, 120),
      cost: Math.min(10000, Math.max(5, Math.floor(num(r.cost, 5, 40)))),
      icon: typeof r.icon === "string" && r.icon.length <= 24 ? r.icon : "star",
      redeemedCount: Math.min(9999, Math.floor(num(r.redeemedCount, 0))),
      lastRedeemedAt: typeof r.lastRedeemedAt === "string" ? r.lastRedeemedAt.slice(0, 40) : null
    };
  }).filter(Boolean);

  // journal des jours
  out.days = {};
  const cleanStats = o => {
    const r = {};
    RPG.STATS.forEach(d => { const v = Math.floor(num(o && o[d.id], 0)); if (v > 0) r[d.id] = v; });
    return r;
  };
  const questStats = day => {
    const r = {};
    out.quests.forEach(q => { const rec = q.done[day]; if (rec) r[rec.stat] = (r[rec.stat] || 0) + rec.xp; });
    return r;
  };
  if (data.days && typeof data.days === "object" && !Array.isArray(data.days)) {
    Object.keys(data.days).forEach(day => {
      const dd = data.days[day];
      const done = Math.floor(num(dd && dd.done, 0));
      if (done > 0) {
        const hasStats = dd.stats && typeof dd.stats === "object";
        const entry = { done: done, xp: Math.floor(num(dd.xp, 0)), perfect: !!dd.perfect, stats: hasStats ? cleanStats(dd.stats) : questStats(day) };
        if (dd.perfectGold) entry.perfectGold = Math.floor(num(dd.perfectGold, 0));
        out.days[day] = entry;
      }
    });
  }
  const rebuilt = {};
  out.quests.forEach(q => {
    Object.keys(q.done).forEach(day => {
      if (out.days[day]) return;
      const dd = rebuilt[day] || (rebuilt[day] = { done: 0, xp: 0, perfect: false });
      dd.done += 1;
      dd.xp += q.done[day].xp;
    });
  });
  Object.keys(rebuilt).forEach(day => { rebuilt[day].stats = questStats(day); out.days[day] = rebuilt[day]; });

  out.talents = Array.isArray(data.talents) ? data.talents : [];
  const seen = {};
  out.achievements = [];
  (Array.isArray(data.achievements) ? data.achievements : []).forEach(a => {
    const id = typeof a === "string" ? a : a && a.id;
    if (!seen[id] && RPG.achById(id)) {
      seen[id] = true;
      out.achievements.push({ id: id, date: a && dayRe.test(String(a.date)) ? a.date : RPG.todayKey() });
    }
  });
  const got = {};
  out.loot = [];
  (Array.isArray(data.loot) ? data.loot : []).forEach(l => {
    if (l && !got[l.id] && RPG.itemDef(l.id)) {
      got[l.id] = true;
      out.loot.push({ id: l.id, count: Math.min(999, Math.max(1, Math.floor(num(l.count, 1)))), date: dayRe.test(String(l.date)) ? l.date : RPG.todayKey() });
    }
  });
  out.player.badge = seen[out.player.badge] ? out.player.badge : null;

  // mini-personnage (structure conservée à l'identique) et arène
  const av = (data.player && data.player.avatar) || {};
  const pick = (v, max, d0) => { v = Math.floor(Number(v)); return isFinite(v) && v >= 0 && v <= max ? v : d0; };
  out.player.avatar = { skin: pick(av.skin, 5, 2), hair: pick(av.hair, 4, 0), color: pick(av.color, 5, 1) };
  const ar = data.arena && typeof data.arena === "object" ? data.arena : {};
  const tiers = ["easy", "even", "hard"];
  out.arena = { day: dayRe.test(String(ar.day)) ? ar.day : null, fought: {}, wins: Math.floor(num(ar.wins, 0)), losses: Math.floor(num(ar.losses, 0)), log: [] };
  if (ar.fought && typeof ar.fought === "object") {
    tiers.forEach(t => { const f = ar.fought[t]; if (f && typeof f === "object") out.arena.fought[t] = { won: !!f.won, xp: Math.floor(num(f.xp, 0)) }; });
  }
  out.arena.log = (Array.isArray(ar.log) ? ar.log : []).filter(l => l && typeof l.name === "string").slice(0, 10).map(l => ({
    day: dayRe.test(String(l.day)) ? l.day : RPG.todayKey(), name: l.name.slice(0, 40), tier: tiers.indexOf(l.tier) >= 0 ? l.tier : "even",
    won: !!l.won, xp: Math.floor(num(l.xp, 0))
  }));

  const hasData = out.quests.length > 0 || out.player.xp > 0 || Object.keys(out.days).length > 0;
  out.flags = { onboarded: data.flags && typeof data.flags.onboarded === "boolean" ? data.flags.onboarded : hasData };
  out.boss = null;
  const bs = data.boss;
  if (bs && typeof bs === "object" && dayRe.test(String(bs.weekKey)) && typeof bs.name === "string") {
    const maxHp = Math.floor(num(bs.maxHp, 1, 100));
    out.boss = {
      weekKey: bs.weekKey, name: bs.name.slice(0, 60), line: String(bs.line || "").slice(0, 120),
      maxHp: maxHp, hp: Math.min(maxHp, Math.floor(num(bs.hp, 0, maxHp))), defeated: !!bs.defeated,
      rewardXP: Math.floor(num(bs.rewardXP, 0)), rewardHeal: Math.floor(num(bs.rewardHeal, 0)),
      trophyId: /^trophy-\d+$/.test(String(bs.trophyId)) ? bs.trophyId : null
    };
    if (bs.rewardGold !== undefined) out.boss.rewardGold = Math.floor(num(bs.rewardGold, 0));
    if (out.boss.defeated) out.boss.hp = 0;
  }
  out.bossLog = (Array.isArray(data.bossLog) ? data.bossLog : []).filter(x =>
    x && typeof x.name === "string" && dayRe.test(String(x.weekKey)) && (x.result === "win" || x.result === "loss")
  ).map(x => ({ weekKey: x.weekKey, name: x.name.slice(0, 60), maxHp: Math.floor(num(x.maxHp, 1, 100)), result: x.result })).slice(-52);
  RPG.updateClass(out);
  return out;
};

RPG.load = function () {
  let raw = null;
  try {
    raw = localStorage.getItem(RPG.SAVE_KEY);
    if (!raw) return RPG.newState();
    const data = JSON.parse(raw);
    if (RPG.isNewerSave(data)) { try { localStorage.setItem(RPG.SAVE_KEY + ".newer", raw); } catch (e2) {} }
    return RPG.migrate(data);
  } catch (e) {
    console.warn("Sauvegarde illisible, nouvelle partie.", e);
    try { if (raw) localStorage.setItem(RPG.SAVE_KEY + ".corrupt", raw); } catch (e2) {}
    return RPG.newState();
  }
};

RPG.saveFailed = false;
RPG.save = function () {
  try {
    localStorage.setItem(RPG.SAVE_KEY, JSON.stringify(RPG.state));
    RPG.saveFailed = false;
    return true;
  } catch (e) {
    console.warn("Sauvegarde impossible.", e);
    RPG.saveFailed = true;
    return false;
  }
};

RPG.onChange = function (fn) { RPG._listeners.push(fn); };
RPG.setCloudHook = function (fn) { RPG._cloudHook = typeof fn === "function" ? fn : null; };

RPG.commit = function (opts) {
  RPG.save();
  RPG._listeners.forEach(fn => fn(RPG.state, opts || {}));
  if ((!opts || !opts.skipCloud) && RPG._cloudHook) {
    try { RPG._cloudHook(RPG.state, opts || {}); } catch (e) { console.warn("Sync cloud différée :", e); }
  }
};

RPG.applyCloudSnapshot = function (cloudData) {
  if (!cloudData || typeof cloudData !== "object") return;
  RPG.state = RPG.migrate(cloudData);
  RPG.lastReport = RPG.processDays();
  RPG.commit({ skipCloud: true });
};

RPG.exportJSON = function () {
  const blob = new Blob([JSON.stringify(RPG.state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "life-rpg-" + RPG.todayKey() + ".json";
  a.click();
  URL.revokeObjectURL(a.href);
};

RPG.isNewerSave = function (data) {
  return !!data && typeof data === "object" && Number(data.version) > RPG.VERSION;
};

RPG.importJSON = function (text) {
  if (typeof text !== "string" || text.length > RPG.MAX_IMPORT_BYTES) {
    throw new Error("fichier trop volumineux (" + Math.round(RPG.MAX_IMPORT_BYTES / 1048576) + " Mo maximum).");
  }
  let data;
  try { data = JSON.parse(text); }
  catch (e) { throw new Error("fichier illisible, ce n'est pas une sauvegarde Life RPG."); }
  if (!data || typeof data !== "object" || !data.player || !data.stats) {
    throw new Error("Fichier invalide");
  }
  if (RPG.isNewerSave(data)) {
    throw new Error("cette sauvegarde vient d'une version plus récente de Life RPG. Mets l'appli à jour, puis réessaie.");
  }
  const previous = RPG.state, previousReport = RPG.lastReport;
  try {
    RPG.state = RPG.migrate(data);
    RPG.lastReport = RPG.processDays();
  } catch (e) {
    RPG.state = previous;
    RPG.lastReport = previousReport;
    throw new Error("Fichier invalide");
  }
  RPG.commit({ fullSync: true });
};

RPG.reset = function () {
  const flags = RPG.state.flags;
  RPG.state = RPG.newState();
  RPG.state.flags = { onboarded: flags ? flags.onboarded : false };
  RPG.commit({ fullSync: true });
};

// ---- Courbe d'XP et niveaux ----
RPG.xpToNext = function (level) {
  return level <= 8 ? Math.round(100 * Math.pow(1.25, level - 1)) : 477 + 40 * (level - 8);
};
RPG.xpToNextStat = function (level) {
  return level <= 5 ? Math.round(50 * Math.pow(1.3, level - 1)) : 143 + 22 * (level - 5);
};
RPG.xpForLevel = function (level) { let n = 0; for (let l = 1; l < level; l++) n += RPG.xpToNext(l); return n; };
RPG.xpForStatLevel = function (level) { let n = 0; for (let l = 1; l < level; l++) n += RPG.xpToNextStat(l); return n; };

RPG.levelInfo = function (totalXp, curve) {
  curve = curve || RPG.xpToNext;
  let level = 1;
  let left = Math.max(0, Math.floor(totalXp || 0));
  let need = curve(level);
  while (left >= need) {
    left -= need;
    level++;
    need = curve(level);
  }
  return { level: level, into: left, need: need, pct: left / need };
};

// ---- Classes ----
RPG.classOf = function (s) {
  return RPG.CLASSES.find(c => c.id === s.player.classId) || null;
};

RPG.updateClass = function (s) {
  let topId = null, topXp = 0;
  RPG.STATS.forEach(d => {
    const x = s.stats[d.id].xp;
    if (x > topXp) { topXp = x; topId = d.id; }
  });
  if (!topId || s.player.xp < RPG.CLASS_MIN_XP) { s.player.classId = null; return; }
  const cur = RPG.classOf(s);
  if (cur && s.stats[cur.stat].xp * RPG.CLASS_SWITCH >= topXp) return;
  s.player.classId = RPG.CLASSES.find(c => c.stat === topId).id;
};

RPG.xpMultiplier = function (statId) {
  let m = 1;
  const c = RPG.classOf(RPG.state);
  if (c && c.stat === statId) m *= 1 + RPG.CLASS_BONUS;
  const fx = RPG.talentFx();
  m *= 1 + (fx.xpStat[statId] || 0) + fx.xpAll;
  m *= 1 + RPG.streakBonus();
  if (RPG.state.player.hp <= 0) m *= RPG.TIRED_MULT;
  return m;
};

RPG.applyXP = function (statId, baseXp, extraMult) {
  const s = RPG.state;
  const st = s.stats[statId];
  if (!st) throw new Error("Stat inconnue : " + statId);

  const amount = Math.max(0, Math.round(baseXp * RPG.xpMultiplier(statId) * (extraMult || 1)));
  const talentsBefore = RPG.talentIds(s);
  const beforeClass = s.player.classId;
  const beforeP = RPG.levelInfo(s.player.xp).level;
  const beforeS = RPG.levelInfo(st.xp, RPG.xpToNextStat).level;

  s.player.xp += amount;
  st.xp += amount;

  const afterP = RPG.levelInfo(s.player.xp).level;
  const afterS = RPG.levelInfo(st.xp, RPG.xpToNextStat).level;
  s.player.level = afterP;
  st.level = afterS;
  RPG.syncMaxHp(s);
  if (afterP > beforeP) s.player.hp = s.player.maxHp;
  RPG.updateClass(s);

  return {
    amount: amount, statId: statId,
    playerLevel: afterP, playerUp: afterP - beforeP,
    statLevel: afterS, statUp: afterS - beforeS,
    classChanged: s.player.classId !== beforeClass ? RPG.classOf(s) : null,
    talents: RPG.TALENTS.filter(t => RPG.isTalentOn(t, s) && talentsBefore.indexOf(t.id) === -1)
  };
};

RPG.gainXP = function (statId, baseXp, noCommit) {
  const r = RPG.applyXP(statId, baseXp);
  if (!noCommit) RPG.commit();
  return r;
};

// ---- Données du radar ----
RPG.radarData = function (s) {
  const labels = [], values = [], levels = [];
  RPG.STATS.forEach(d => {
    const i = RPG.levelInfo(s.stats[d.id].xp, RPG.xpToNextStat);
    labels.push(d.label);
    levels.push(i.level);
    values.push(Math.round((i.level - 1 + i.pct) * 100) / 100);
  });
  const top = Math.max.apply(null, values);
  return { labels: labels, values: values, levels: levels, max: Math.max(3, Math.ceil(top) + 1) };
};

// ---- Quêtes & Récurrences ----
RPG.diffOf = function (id) { return RPG.DIFFICULTIES.find(d => d.id === id); };
RPG.newId = function (prefix) { return (prefix || "q") + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
RPG.findQuest = function (id) { return RPG.state.quests.find(q => q.id === id); };

RPG.isQuestScheduledFor = function (q, dayKey) {
  if (!q || q.archived) return false;
  const rec = q.recurrence || "daily";
  if (rec === "daily") return true;
  if (rec === "weekdays") return RPG.dayOfWeek(dayKey) < 5;
  if (rec === "custom") {
    const days = RPG.cleanDaysOfWeek(q.daysOfWeek);
    return days.indexOf(RPG.dayOfWeek(dayKey)) !== -1;
  }
  if (rec === "once") {
    if (RPG.isDone(q, dayKey)) return true;
    return Object.keys(q.done || {}).length === 0;
  }
  return true;
};

RPG.recurrenceLabel = function (q) {
  const rec = (q && q.recurrence) || "daily";
  if (rec === "weekdays") return "Lun–Ven";
  if (rec === "once") return "Ponctuelle";
  if (rec === "custom") {
    const days = RPG.cleanDaysOfWeek(q.daysOfWeek);
    return days.length ? days.map(i => RPG.WEEK_DAYS[i]).join(", ") : "Jours précis";
  }
  return "Quotidienne";
};

RPG.activeQuestCount = function (s) {
  s = s || RPG.state;
  return (s.quests || []).filter(q => !q.archived).length;
};

const FRENCH_COMPOUNDS = new Set([
  "week-end", "rendez-vous", "après-midi", "avant-midi", "avant-hier", "peut-être",
  "c'est-à-dire", "vis-à-vis", "chef-d'œuvre", "chef-d'oeuvre", "arc-en-ciel",
  "rez-de-chaussée", "pot-au-feu", "ping-pong", "check-up", "e-mail", "t-shirt",
  "cross-fit", "push-up", "pull-up", "sit-up", "warm-up", "cool-down", "burn-out",
  "non-stop", "face-à-face", "tête-à-tête", "mot-à-mot", "petit-déjeuner",
  "aller-retour", "porte-bonheur", "savoir-faire", "bien-être", "mieux-être",
  "mal-être", "laisser-aller", "passe-temps", "haut-parleur", "couvre-feu",
  "réveille-matin", "gratte-ciel", "tire-bouchon", "lave-vaisselle", "sèche-linge",
  "porte-monnaie", "sous-marin", "grand-mère", "grand-père", "beau-père",
  "belle-mère", "lun-ven", "sam-dim", "lundi-vendredi", "est-ce", "qu'est-ce"
]);
const FRENCH_HYPHEN_PREFIXES = /^(auto|anti|co|ex|mi|non|pré|pro|re|semi|sous|super|sur|ultra|mini|micro|macro|multi|néo|socio|psycho|éco|bio|télé|cyber|post|extra|hyper|inter|intra|méga|quasi|sans)-/i;
const FRENCH_HYPHEN_SUFFIXES = /-(moi|toi|soi|nous|vous|le|la|les|lui|leur|en|y|il|elle|on|ils|elles|ce|ci|là|même|mêmes|t-il|t-elle|t-on)$/i;
const TITLE_ACRONYMS = new Set(["IA", "XP", "PV", "RPG", "TV", "PC", "UI", "UX", "SQL", "JS", "CSS", "HTML", "API"]);

function isLegitHyphenToken(tok) {
  const low = tok.toLowerCase();
  if (FRENCH_COMPOUNDS.has(low)) return true;
  if (/^\d+-\d+$/.test(tok)) return true;
  if (FRENCH_HYPHEN_PREFIXES.test(low)) return true;
  if (FRENCH_HYPHEN_SUFFIXES.test(low)) return true;
  return false;
}

RPG.formatQuestTitle = function (raw) {
  let s = String(raw || "").trim().replace(/\s+/g, " ");
  if (!s) return "";
  let hadSlugClean = false;
  if (s.indexOf("_") !== -1) {
    s = s.replace(/_+/g, " ").replace(/\s+/g, " ").trim();
    hadSlugClean = true;
  }
  const words = s.split(" ").map(tok => {
    if (tok.indexOf("-") === -1 || tok.startsWith("-") || tok.endsWith("-")) return tok;
    if (isLegitHyphenToken(tok)) return tok;
    const parts = tok.split("-").filter(Boolean);
    if (parts.length < 2) return tok;
    // Nettoie les slugs (ex. Se-Reposer, Dormir-avant-minuit, Planifier-demain)
    const isSingleSlug = s.indexOf(" ") === -1;
    const looksSlug = parts.length >= 3 || isSingleSlug || parts.every(p => /^[A-ZÀ-ÖØ-Ý]/.test(p) || /^[a-zà-öø-ÿ0-9]+$/.test(p));
    if (!looksSlug) return tok;
    hadSlugClean = true;
    const allCap = parts.every(p => /^[A-ZÀ-ÖØ-Ý]/.test(p) && !TITLE_ACRONYMS.has(p));
    return parts.map((p, idx) => {
      if (idx > 0 && allCap && !TITLE_ACRONYMS.has(p)) return p.toLowerCase();
      return p;
    }).join(" ");
  });

  s = words.join(" ").replace(/\s+/g, " ").trim();
  if (hadSlugClean && s.length > 0 && /^[a-zà-öø-ÿ]/.test(s)) {
    s = s.charAt(0).toUpperCase() + s.slice(1);
  }
  return s.slice(0, 60);
};

RPG.cleanQuest = function (f) {
  const title = RPG.formatQuestTitle(f.title);
  if (!title) throw new Error("Le titre est obligatoire");
  if (!RPG.STATS.some(s => s.id === f.stat)) throw new Error("Stat invalide");
  if (!RPG.diffOf(f.difficulty)) throw new Error("Difficulté invalide");
  const validRecs = ["daily", "weekdays", "custom", "once"];
  const recurrence = validRecs.indexOf(f.recurrence) >= 0 ? f.recurrence : "daily";
  const daysOfWeek = recurrence === "custom" ? RPG.cleanDaysOfWeek(f.daysOfWeek) : [];
  if (recurrence === "custom" && daysOfWeek.length === 0) {
    throw new Error("Choisis au moins un jour pour cette quête.");
  }
  return { title: title, stat: f.stat, difficulty: f.difficulty, recurrence: recurrence, daysOfWeek: daysOfWeek };
};

RPG.addQuest = function (f, opts) {
  if (opts && opts.enforceFreeLimit && !opts.isPro && RPG.activeQuestCount() >= RPG.FREE_QUEST_LIMIT) {
    const err = new Error("Limite gratuite de " + RPG.FREE_QUEST_LIMIT + " quêtes atteinte. Passe à Life RPG Pro pour créer sans limite.");
    err.code = "FREE_LIMIT_QUESTS";
    throw err;
  }
  const clean = RPG.cleanQuest(f);
  const q = Object.assign({ id: RPG.newId("q"), archived: false, createdAt: RPG.now().toISOString(), done: {} }, clean);
  RPG.state.quests.push(q);
  RPG.commit({ changedQuestId: q.id });
  return q;
};

RPG.updateQuest = function (id, f) {
  const q = RPG.findQuest(id);
  if (!q) throw new Error("Quête introuvable");
  const clean = RPG.cleanQuest(f);
  const day = RPG.todayKey();
  const wasDoneToday = RPG.isDone(q, day);
  const mechanicsChanged = wasDoneToday && (q.stat !== clean.stat || q.difficulty !== clean.difficulty);
  if (mechanicsChanged) {
    RPG._undoQuestForDay(q, day);
  }
  Object.assign(q, clean);
  if (mechanicsChanged) {
    RPG._completeQuestForDay(q, day);
  }
  RPG.commit({ changedQuestId: q.id });
  return q;
};

RPG.deleteQuest = function (id) {
  RPG.state.quests = RPG.state.quests.filter(q => q.id !== id);
  RPG.commit({ deletedQuestId: id });
};

RPG.addPresetQuests = function () {
  const have = RPG.state.quests.map(q => q.title);
  RPG.PRESET_QUESTS.forEach(p => {
    if (have.indexOf(p.title) === -1) {
      RPG.state.quests.push(Object.assign({
        id: RPG.newId("q"), daysOfWeek: [], archived: false, createdAt: RPG.now().toISOString(), done: {}
      }, p));
    }
  });
  RPG.commit({ fullSync: true });
};

RPG.addChallengePack = function (packId, isPro) {
  const pack = (RPG.CHALLENGE_PACKS || []).find(p => p.id === packId);
  if (!pack) throw new Error("Pack introuvable.");
  if (pack.proOnly && !isPro) {
    const err = new Error("Ce défi guidé fait partie de Life RPG Pro.");
    err.code = "PRO_REQUIRED";
    throw err;
  }
  const have = RPG.state.quests.map(q => q.title);
  let added = 0;
  pack.quests.forEach(p => {
    if (have.indexOf(p.title) !== -1) return;
    if (!isPro && RPG.activeQuestCount() >= RPG.FREE_QUEST_LIMIT) {
      const err = new Error("Limite gratuite de " + RPG.FREE_QUEST_LIMIT + " quêtes atteinte.");
      err.code = "FREE_LIMIT_QUESTS";
      throw err;
    }
    RPG.state.quests.push(Object.assign({
      id: RPG.newId("q"), daysOfWeek: [], archived: false, createdAt: RPG.now().toISOString(), done: {}
    }, p));
    added++;
  });
  if (added > 0) RPG.commit({ fullSync: true });
  return { pack: pack, added: added };
};

RPG.isDone = function (q, day) {
  return Object.prototype.hasOwnProperty.call(q.done, day || RPG.todayKey());
};

RPG.xpPreview = function (q) {
  return Math.round(RPG.diffOf(q.difficulty).xp * RPG.xpMultiplier(q.stat) * (1 + (RPG.talentFx().diffBonus[q.difficulty] || 0)));
};

RPG.goldPreview = function (q) {
  return (RPG.GOLD_REWARDS && RPG.GOLD_REWARDS[q.difficulty]) || 10;
};

RPG._completeQuestForDay = function (q, day) {
  if (RPG.isDone(q, day)) return null;
  const p = RPG.state.player;
  const hp0 = p.hp;
  const fxq = RPG.talentFx();
  const r = RPG.applyXP(q.stat, RPG.diffOf(q.difficulty).xp, 1 + (fxq.diffBonus[q.difficulty] || 0));
  p.hp = Math.min(p.maxHp, p.hp + RPG.HEAL_PER_QUEST + fxq.heal);
  const healed = p.hp - hp0;
  const goldEarned = RPG.goldPreview(q);
  p.gold = (p.gold || 0) + goldEarned;
  r.gold = goldEarned;
  r.perfectGold = 0;

  q.done[day] = { xp: r.amount, stat: q.stat, heal: healed, gold: goldEarned };
  const dd = RPG.state.days[day] || (RPG.state.days[day] = { done: 0, xp: 0 });
  dd.done += 1;
  dd.xp += r.amount;
  dd.stats = dd.stats || {};
  dd.stats[q.stat] = (dd.stats[q.stat] || 0) + r.amount;
  const prog = RPG.todayProgress();
  dd.perfect = prog.total > 0 && prog.done === prog.total;
  if (dd.perfect && !dd.perfectGold) {
    dd.perfectGold = RPG.PERFECT_DAY_GOLD;
    p.gold += RPG.PERFECT_DAY_GOLD;
    r.perfectGold = RPG.PERFECT_DAY_GOLD;
  }
  p.bestStreak = Math.max(p.bestStreak || 0, RPG.streak());
  r.heal = healed;

  r.boss = null;
  const boss = RPG.state.boss;
  if (boss && !boss.defeated && boss.weekKey === RPG.mondayOf(day)) {
    const dmg = Math.min(boss.hp, Math.round(r.amount * (1 + fxq.bossDmg)));
    boss.hp -= dmg;
    q.done[day].bossDmg = dmg;
    r.boss = { dmg: dmg, defeated: false, reward: 0, gold: 0 };
    if (boss.hp <= 0) {
      const lvlBefore = RPG.levelInfo(p.xp).level;
      boss.defeated = true;
      boss.rewardXP = RPG.bossReward(boss);
      boss.rewardGold = Math.max(10, Math.round(boss.maxHp * RPG.BOSS_GOLD_RATIO));
      p.xp += boss.rewardXP;
      p.gold += boss.rewardGold;
      const lvl = RPG.levelInfo(p.xp).level;
      p.level = lvl;
      const hb = p.hp;
      p.hp = lvl > lvlBefore ? p.maxHp : Math.min(p.maxHp, p.hp + RPG.BOSS_REWARD_HEAL);
      boss.rewardHeal = p.hp - hb;
      r.boss.defeated = true;
      r.boss.reward = boss.rewardXP;
      r.boss.gold = boss.rewardGold;
      const bi = RPG.BOSSES.findIndex(b => b.name === boss.name);
      if (bi >= 0) { boss.trophyId = "trophy-" + bi; RPG.addLoot(boss.trophyId); r.boss.loot = RPG.itemDef(boss.trophyId); }
      if (lvl > lvlBefore) { r.playerUp += lvl - lvlBefore; r.playerLevel = lvl; }
    }
  }
  r.achievements = RPG.checkAchievements();
  return r;
};

// Termine une quête pour aujourd'hui. Retourne le résumé ou null.
RPG.completeQuest = function (id) {
  const q = RPG.findQuest(id);
  if (!q) throw new Error("Quête introuvable");
  const day = RPG.todayKey();
  const r = RPG._completeQuestForDay(q, day);
  if (!r) return null;
  RPG.commit({ changedQuestId: q.id });
  return r;
};

RPG.revokeXP = function (statId, amount) {
  const s = RPG.state, st = s.stats[statId];
  s.player.xp = Math.max(0, s.player.xp - amount);
  st.xp = Math.max(0, st.xp - amount);
  s.player.level = RPG.levelInfo(s.player.xp).level;
  st.level = RPG.levelInfo(st.xp, RPG.xpToNextStat).level;
  RPG.syncMaxHp(s);
  RPG.updateClass(s);
};

RPG._undoQuestForDay = function (q, day) {
  const rec = q.done[day];
  if (!rec) return 0;
  const pl = RPG.state.player;
  RPG.revokeXP(rec.stat, rec.xp);
  pl.hp = Math.max(0, pl.hp - (rec.heal || 0));
  pl.gold = Math.max(0, (pl.gold || 0) - (rec.gold || 0));

  const dd = RPG.state.days[day];
  if (dd) {
    dd.done -= 1;
    dd.perfect = false;
    if (dd.perfectGold) {
      pl.gold = Math.max(0, pl.gold - dd.perfectGold);
      delete dd.perfectGold;
    }
    dd.xp -= rec.xp;
    if (dd.stats && dd.stats[rec.stat]) {
      dd.stats[rec.stat] -= rec.xp;
      if (dd.stats[rec.stat] <= 0) delete dd.stats[rec.stat];
    }
    if (dd.done <= 0) delete RPG.state.days[day];
  }
  if (rec.bossDmg) {
    const boss = RPG.state.boss;
    if (boss && boss.weekKey === RPG.mondayOf(day)) {
      if (boss.defeated) {
        pl.xp = Math.max(0, pl.xp - boss.rewardXP);
        pl.level = RPG.levelInfo(pl.xp).level;
        pl.hp = Math.max(0, pl.hp - boss.rewardHeal);
        if (boss.rewardGold) {
          pl.gold = Math.max(0, pl.gold - boss.rewardGold);
          delete boss.rewardGold;
        }
        boss.defeated = false; boss.rewardXP = 0; boss.rewardHeal = 0;
        if (boss.trophyId) { RPG.removeLoot(boss.trophyId); boss.trophyId = null; }
      }
      boss.hp = Math.min(boss.maxHp, boss.hp + rec.bossDmg);
    }
  }
  delete q.done[day];
  return rec.xp;
};

// Annule la quête d'aujourd'hui
RPG.undoQuest = function (id) {
  const q = RPG.findQuest(id);
  if (!q) throw new Error("Quête introuvable");
  const day = RPG.todayKey();
  const xp = RPG._undoQuestForDay(q, day);
  if (!xp && !q.done[day]) return 0;
  RPG.commit({ changedQuestId: q.id });
  return xp;
};

RPG.todayProgress = function () {
  const day = RPG.todayKey();
  const active = RPG.state.quests.filter(q => RPG.isQuestScheduledFor(q, day));
  const total = active.length;
  const done = active.filter(q => RPG.isDone(q, day)).length;
  return { done: done, total: total };
};

// ---- Boutique : cosmétiques & récompenses réelles ----
RPG.addReward = function (f) {
  const title = String(f.title || "").trim().slice(0, 60);
  if (!title) throw new Error("Le titre de la récompense est obligatoire.");
  const cost = Math.min(10000, Math.max(5, Math.floor(Number(f.cost) || 0)));
  if (!isFinite(cost) || cost < 5) throw new Error("Le prix doit être d'au moins 5 Or.");
  const note = String(f.note || "").trim().slice(0, 120);
  const icon = typeof f.icon === "string" && f.icon.length <= 24 ? f.icon : "star";
  const rw = { id: RPG.newId("rw"), title: title, note: note, cost: cost, icon: icon, redeemedCount: 0, lastRedeemedAt: null };
  RPG.state.shopRewards.unshift(rw);
  RPG.commit({ changedRewardId: rw.id });
  return rw;
};

RPG.deleteReward = function (id) {
  RPG.state.shopRewards = RPG.state.shopRewards.filter(r => r.id !== id);
  RPG.commit({ deletedRewardId: id });
};

RPG.redeemReward = function (id) {
  const rw = RPG.state.shopRewards.find(r => r.id === id);
  if (!rw) throw new Error("Récompense introuvable.");
  if ((RPG.state.player.gold || 0) < rw.cost) {
    throw new Error("Il te manque " + (rw.cost - (RPG.state.player.gold || 0)) + " Or pour cette récompense.");
  }
  RPG.state.player.gold -= rw.cost;
  rw.redeemedCount = (rw.redeemedCount || 0) + 1;
  rw.lastRedeemedAt = new Date().toISOString();
  RPG.commit({ changedRewardId: rw.id });
  return rw;
};

RPG.hasCosmetic = function (id, s) {
  s = s || RPG.state;
  return Array.isArray(s.player.unlockedCosmetics) && s.player.unlockedCosmetics.indexOf(id) !== -1;
};

RPG.buyOrEquipCosmetic = function (id, isPro) {
  const item = RPG.cosmeticById(id);
  if (!item) throw new Error("Cosmétique introuvable.");
  if (item.proOnly && !isPro) {
    const err = new Error("Cet élément exclusif nécessite Life RPG Pro.");
    err.code = "PRO_REQUIRED";
    throw err;
  }
  const p = RPG.state.player;
  p.unlockedCosmetics = p.unlockedCosmetics || [];
  p.cosmetics = p.cosmetics || { frame: "default", acc: "none", nameplate: "none", profileFx: "none", themeSkin: "studio" };

  let bought = false;
  if (!RPG.hasCosmetic(id)) {
    if ((p.gold || 0) < item.cost) {
      throw new Error("Or insuffisant : il faut " + item.cost + " Or.");
    }
    p.gold -= item.cost;
    p.unlockedCosmetics.push(id);
    bought = true;
  }

  // Bascule équipement (clic sur l'équipement déjà actif -> remet par défaut)
  const defVal = item.slot === "frame" ? "default" : item.slot === "themeSkin" ? "studio" : "none";
  p.cosmetics[item.slot] = (!bought && p.cosmetics[item.slot] === id) ? defVal : id;
  RPG.commit();
  return { item: item, bought: bought, equipped: p.cosmetics[item.slot] === id };
};

// ---- Séries et pénalités ----
RPG.isValidDay = function (day) {
  const dd = RPG.state.days[day];
  return !!(dd && dd.done > 0);
};

RPG.streakEndingAt = function (day) {
  let n = 0;
  while (n < 3650 && RPG.isValidDay(day)) { n++; day = RPG.addDays(day, -1); }
  return n;
};

RPG.streak = function () {
  const t = RPG.todayKey();
  return RPG.isValidDay(t) ? RPG.streakEndingAt(t) : RPG.streakEndingAt(RPG.addDays(t, -1));
};

RPG.streakBonus = function () {
  const n = RPG.streakEndingAt(RPG.addDays(RPG.todayKey(), -1));
  const fx = RPG.talentFx();
  return Math.min(RPG.STREAK_BONUS_MAX + fx.streakMax, n * (RPG.STREAK_BONUS_PER_DAY + fx.streakPerDay));
};

RPG._processDays = function () {
  const s = RPG.state, p = s.player;
  const today = RPG.todayKey();
  const yesterday = RPG.addDays(today, -1);
  const report = { missedDays: 0, missed: 0, hpLost: 0, bossHeal: 0, newBoss: false };
  if (!p.lastCheckedDay) { p.lastCheckedDay = yesterday; return report; }
  if (p.lastCheckedDay >= yesterday) return report;

  const fxl = RPG.talentFx();
  let d = RPG.addDays(p.lastCheckedDay, 1);
  const earliest = RPG.addDays(yesterday, -59);
  if (d < earliest) d = earliest;
  while (d <= yesterday) {
    let lostToday = 0;
    s.quests.forEach(q => {
      if (q.archived || q.recurrence === "once") return;
      if (!RPG.isQuestScheduledFor(q, d)) return;
      const created = q.createdAt ? RPG.dayKey(new Date(q.createdAt)) : today;
      if (created < d && !q.done[d]) {
        report.missed++;
        lostToday += Math.max(1, Math.round((RPG.HP_LOSS[q.difficulty] || 5) * (1 - fxl.hpLossCut)));
      }
    });
    if (lostToday > 0) report.missedDays++;
    const bo = s.boss;
    if (bo && !bo.defeated && lostToday > 0 && !RPG.isValidDay(d) && d >= bo.weekKey && d < RPG.addDays(bo.weekKey, 7)) {
      const hb = bo.hp;
      bo.hp = Math.min(bo.maxHp, bo.hp + Math.round(bo.maxHp * RPG.BOSS_REGEN * (1 - fxl.bossRegenCut)));
      report.bossHeal += bo.hp - hb;
    }
    const before = p.hp;
    p.hp = Math.max(0, p.hp - lostToday);
    report.hpLost += before - p.hp;
    d = RPG.addDays(d, 1);
  }
  p.lastCheckedDay = yesterday;
  return report;
};

RPG.refreshDay = function () {
  RPG.lastReport = RPG.processDays();
  RPG.commit();
  return RPG.lastReport;
};

// ---- Boss hebdomadaire ----
RPG.dayOfWeek = function (day) {
  const a = day.split("-").map(Number);
  return (new Date(a[0], a[1] - 1, a[2], 12).getDay() + 6) % 7;
};
RPG.mondayOf = function (day) { return RPG.addDays(day, -RPG.dayOfWeek(day)); };
RPG.daysLeftInWeek = function (day) { return 7 - RPG.dayOfWeek(day); };

RPG.weekIndex = function (day) {
  const a = RPG.mondayOf(day).split("-").map(Number);
  return Math.floor(Date.UTC(a[0], a[1] - 1, a[2]) / 604800000);
};

RPG.dailyBase = function () {
  return RPG.state.quests.filter(q => !q.archived).reduce((n, q) => n + RPG.diffOf(q.difficulty).xp, 0);
};

RPG.bossReward = function (b) { return Math.round(b.maxHp * RPG.BOSS_REWARD_RATIO * (1 + RPG.talentFx().bossReward)); };

RPG.newBoss = function (today) {
  const def = RPG.BOSSES[RPG.weekIndex(today) % RPG.BOSSES.length];
  const base = RPG.dailyBase() || RPG.BOSS_DEFAULT_DAILY;
  const maxHp = Math.max(RPG.BOSS_MIN_HP, Math.round(RPG.BOSS_RATIO * RPG.daysLeftInWeek(today) * base));
  return { weekKey: RPG.mondayOf(today), name: def.name, line: def.line, maxHp: maxHp, hp: maxHp,
           defeated: false, rewardXP: 0, rewardHeal: 0, trophyId: null };
};

RPG.ensureBoss = function () {
  const s = RPG.state, today = RPG.todayKey(), wk = RPG.mondayOf(today);
  if (s.boss && s.boss.weekKey >= wk) return false;
  if (s.boss) {
    s.bossLog.push({ weekKey: s.boss.weekKey, name: s.boss.name, maxHp: s.boss.maxHp, result: s.boss.defeated ? "win" : "loss" });
    s.bossLog = s.bossLog.slice(-52);
  }
  s.boss = RPG.newBoss(today);
  return true;
};

RPG.bossWinsOf = function (s) {
  return s.bossLog.filter(x => x.result === "win").length + (s.boss && s.boss.defeated ? 1 : 0);
};
RPG.bossWins = function () { return RPG.bossWinsOf(RPG.state); };

RPG.processDays = function () {
  const report = RPG._processDays();
  report.newBoss = RPG.ensureBoss();
  report.unlocked = RPG.checkAchievements();
  return report;
};

// ---- Talents ----
RPG.isTalentOn = function (t, s) { s = s || RPG.state; return s.stats[t.stat].level >= t.level; };
RPG.talentIds = function (s) { return RPG.TALENTS.filter(t => RPG.isTalentOn(t, s)).map(t => t.id); };

RPG.talentFx = function (s) {
  s = s || RPG.state;
  const fx = { xpStat: {}, xpAll: 0, diffBonus: {}, bossDmg: 0, bossReward: 0, bossRegenCut: 0,
               streakPerDay: 0, streakMax: 0, maxHp: 0, heal: 0, hpLossCut: 0 };
  RPG.TALENTS.forEach(t => {
    if (!RPG.isTalentOn(t, s)) return;
    Object.keys(t.fx).forEach(k => {
      const v = t.fx[k];
      if (k === "xpStat") fx.xpStat[t.stat] = (fx.xpStat[t.stat] || 0) + v;
      else if (k === "diffBonus") Object.keys(v).forEach(d => { fx.diffBonus[d] = (fx.diffBonus[d] || 0) + v[d]; });
      else fx[k] += v;
    });
  });
  fx.hpLossCut = Math.min(0.8, fx.hpLossCut);
  fx.bossRegenCut = Math.min(1, fx.bossRegenCut);
  return fx;
};

RPG.syncMaxHp = function (s) {
  s = s || RPG.state;
  s.player.maxHp = RPG.BASE_HP + RPG.talentFx(s).maxHp;
  s.player.hp = Math.min(s.player.hp, s.player.maxHp);
};

RPG.fxLines = function (fx) {
  const pc = v => Math.round(v * 100) + " %";
  const out = [];
  RPG.STATS.forEach(d => { if (fx.xpStat[d.id]) out.push("+" + pc(fx.xpStat[d.id]) + " d'XP en " + d.label); });
  if (fx.xpAll) out.push("+" + pc(fx.xpAll) + " d'XP sur toutes les stats");
  Object.keys(fx.diffBonus).forEach(k => out.push("+" + pc(fx.diffBonus[k]) + " d'XP sur les quêtes " + RPG.diffOf(k).label.toLowerCase() + "s"));
  if (fx.streakPerDay) out.push("+" + pc(fx.streakPerDay) + " de bonus de série par jour");
  if (fx.streakMax) out.push("Plafond du bonus de série +" + pc(fx.streakMax));
  if (fx.bossDmg) out.push("+" + pc(fx.bossDmg) + " de dégâts au boss");
  if (fx.bossReward) out.push("+" + pc(fx.bossReward) + " de récompense de boss");
  if (fx.bossRegenCut) out.push("Le boss regagne " + pc(fx.bossRegenCut) + " de PV en moins");
  if (fx.maxHp) out.push("+" + fx.maxHp + " PV max");
  if (fx.heal) out.push("+" + fx.heal + " PV par quête terminée");
  if (fx.hpLossCut) out.push("−" + pc(fx.hpLossCut) + " de PV perdus par quête manquée");
  return out;
};

// ---- Succès et objets ----
RPG.achById = function (id) { return RPG.ACHIEVEMENTS.find(a => a.id === id) || null; };

RPG.itemDef = function (id) {
  const m = /^trophy-(\d+)$/.exec(String(id));
  if (m) {
    const b = RPG.BOSSES[Number(m[1])];
    return b ? { id: id, name: "Trophée : " + b.name, rarity: "rare", icon: "trophy", from: "Boss vaincu" } : null;
  }
  const a = RPG.achById(id);
  return a ? { id: id, name: a.item.name, rarity: a.rarity, icon: a.item.icon, from: "Succès : " + a.name } : null;
};

RPG.addLoot = function (id) {
  const l = RPG.state.loot.find(x => x.id === id);
  if (l) l.count += 1; else RPG.state.loot.push({ id: id, count: 1, date: RPG.todayKey() });
};
RPG.removeLoot = function (id) {
  const l = RPG.state.loot.find(x => x.id === id);
  if (!l) return;
  l.count -= 1;
  if (l.count <= 0) RPG.state.loot = RPG.state.loot.filter(x => x.id !== id);
};

RPG.metric = function (kind, s) {
  s = s || RPG.state;
  const levels = RPG.STATS.map(d => s.stats[d.id].level);
  switch (kind) {
    case "completions": return Object.keys(s.days).reduce((n, k) => n + s.days[k].done, 0);
    case "streak":      return Math.max(s.player.bestStreak || 0, s === RPG.state ? RPG.streak() : 0);
    case "perfect":     return Object.keys(s.days).filter(k => s.days[k].perfect).length;
    case "bosses":      return RPG.bossWinsOf(s);
    case "level":       return RPG.levelInfo(s.player.xp).level;
    case "statlevel":   return Math.max.apply(null, levels);
    case "allstats":    return Math.min.apply(null, levels);
    case "talents":     return RPG.talentIds(s).length;
    case "arena":       return s.arena ? s.arena.wins : 0;
    default:            return 0;
  }
};

RPG.hasAch = function (id) { return RPG.state.achievements.some(a => a.id === id); };

RPG.checkAchievements = function () {
  const s = RPG.state, out = [];
  RPG.ACHIEVEMENTS.forEach(a => {
    if (RPG.hasAch(a.id) || RPG.metric(a.kind, s) < a.n) return;
    s.achievements.push({ id: a.id, date: RPG.todayKey() });
    RPG.addLoot(a.id);
    out.push(a);
  });
  return out;
};

RPG.achProgress = function (a) { return { value: Math.min(a.n, RPG.metric(a.kind)), n: a.n }; };

RPG.setBadge = function (id) {
  const p = RPG.state.player;
  if (id && !RPG.hasAch(id)) return;
  p.badge = p.badge === id ? null : id;
  RPG.commit();
};

// ---- Historique ----
RPG.dayList = function (n, end) {
  end = end || RPG.todayKey();
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const day = RPG.addDays(end, -i), d = RPG.state.days[day];
    out.push({ day: day, done: d ? d.done : 0, xp: d ? d.xp : 0, perfect: !!(d && d.perfect), stats: (d && d.stats) || {} });
  }
  return out;
};

RPG.weekly = function (weeks) {
  const monday = RPG.mondayOf(RPG.todayKey());
  const out = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const start = RPG.addDays(monday, -7 * w);
    const byStat = {};
    RPG.STATS.forEach(d => { byStat[d.id] = 0; });
    let xp = 0, done = 0;
    for (let i = 0; i < 7; i++) {
      const d = RPG.state.days[RPG.addDays(start, i)];
      if (!d) continue;
      xp += d.xp; done += d.done;
      RPG.STATS.forEach(s => { byStat[s.id] += (d.stats && d.stats[s.id]) || 0; });
    }
    const attributed = RPG.STATS.reduce((n, s) => n + byStat[s.id], 0);
    out.push({ weekKey: start, byStat: byStat, other: Math.max(0, xp - attributed), xp: xp, done: done });
  }
  return out;
};

RPG.heatmap = function (weeks) {
  const today = RPG.todayKey();
  const start = RPG.addDays(RPG.mondayOf(today), -7 * (weeks - 1));
  const cells = [];
  for (let i = 0; i < weeks * 7; i++) {
    const day = RPG.addDays(start, i), d = RPG.state.days[day];
    const done = d ? d.done : 0;
    cells.push({ day: day, done: done, xp: d ? d.xp : 0, perfect: !!(d && d.perfect), future: day > today, today: day === today,
                 level: done === 0 ? 0 : Math.min(4, done) });
  }
  return cells;
};

RPG.activitySummary = function (n) {
  const list = RPG.dayList(n);
  const active = list.filter(d => d.done > 0);
  const xp = list.reduce((s, d) => s + d.xp, 0);
  let best = null;
  list.forEach(d => { if (d.xp > 0 && (!best || d.xp > best.xp)) best = { day: d.day, xp: d.xp }; });
  return { xp: xp, activeDays: active.length, days: n, best: best, avg: active.length ? Math.round(xp / active.length) : 0 };
};

// ---- Mini-personnage ----
RPG.setAvatar = function (o) {
  const a = RPG.state.player.avatar, pick = (v, max, d0) => { v = Math.floor(Number(v)); return isFinite(v) && v >= 0 && v <= max ? v : d0; };
  a.skin = pick(o.skin, 5, a.skin); a.hair = pick(o.hair, 4, a.hair); a.color = pick(o.color, 5, a.color);
  RPG.commit({ avatarOnly: true });
};

// ---- Arène ----
RPG.RIVAL_NAMES = ["Kaïto", "Mira", "Zéphyr", "Nala", "Orion", "Soraya", "Tidus", "Élya", "Bastien", "Yuna", "Ragnar", "Lio", "Ayla", "Dorian", "Sakura", "Malik", "Iris", "Théo", "Nyx", "Kenji"];
RPG.RIVAL_TITLES = ["la Rapide", "le Têtu", "l'Ombre", "le Brave", "la Sage", "le Flamboyant", "la Tempête", "le Silencieux"];
RPG.ARENA_TIERS = [
  { id: "easy", label: "Facile",    factor: 0.85, reward: 15, gold: 8 },
  { id: "even", label: "Égal",      factor: 1.03, reward: 25, gold: 15 },
  { id: "hard", label: "Difficile", factor: 1.15, reward: 40, gold: 25 }
];
RPG._hash = function (str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; };
RPG._rng = function (seed) {
  let a = seed >>> 0;
  return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};

RPG.fighter = function (s) {
  s = s || RPG.state;
  const stats = {};
  RPG.STATS.forEach(d => { stats[d.id] = s.stats[d.id].level; });
  const klass = RPG.classOf(s);
  return { name: s.player.name, level: RPG.levelInfo(s.player.xp).level, stats: stats, classId: klass ? klass.id : null, look: s.player.avatar };
};
RPG.fighterStats = function (f) {
  return {
    hp: 60 + 12 * f.stats.vitalite + 3 * f.level,
    atk: 6 + 2.2 * f.stats.force + 0.8 * f.stats.creativite,
    def: Math.min(0.45, 0.03 * f.stats.discipline),
    crit: Math.min(0.4, 0.04 + 0.02 * f.stats.intellect),
    speed: f.stats.discipline + 0.5 * f.stats.creativite
  };
};

RPG.rivalsOfDay = function (day) {
  day = day || RPG.todayKey();
  const me = RPG.fighter(RPG.state);
  const total = RPG.STATS.reduce((n, d) => n + me.stats[d.id], 0);
  return RPG.ARENA_TIERS.map(tier => {
    const rng = RPG._rng(RPG._hash(day + "|" + tier.id + "|" + me.level));
    const name = RPG.RIVAL_NAMES[Math.floor(rng() * RPG.RIVAL_NAMES.length)] + " " + RPG.RIVAL_TITLES[Math.floor(rng() * RPG.RIVAL_TITLES.length)];
    const budget = Math.max(5, Math.round(total * tier.factor));
    const weights = RPG.STATS.map(() => 0.6 + rng());
    const fav = Math.floor(rng() * RPG.STATS.length);
    weights[fav] += 1.6;
    const wsum = weights.reduce((a, b) => a + b, 0);
    const stats = {};
    RPG.STATS.forEach((d, i) => { stats[d.id] = Math.max(1, Math.round(budget * weights[i] / wsum)); });
    return {
      id: tier.id, name: name, tier: tier, level: Math.max(1, Math.round(me.level * tier.factor)), stats: stats,
      classId: RPG.CLASSES.find(c => c.stat === RPG.STATS[fav].id).id,
      look: { skin: Math.floor(rng() * 6), hair: Math.floor(rng() * 5), color: Math.floor(rng() * 6) }
    };
  });
};

RPG.simulateDuel = function (a, b, seed) {
  const rng = RPG._rng(seed), A = RPG.fighterStats(a), B = RPG.fighterStats(b);
  let hpA = A.hp, hpB = B.hp;
  const rounds = [], order = A.speed >= B.speed ? ["a", "b"] : ["b", "a"];
  for (let r = 1; r <= 14 && hpA > 0 && hpB > 0; r++) {
    order.forEach(who => {
      if (hpA <= 0 || hpB <= 0) return;
      const atk = who === "a" ? A : B, def = who === "a" ? B : A;
      const crit = rng() < atk.crit;
      const dmg = Math.max(1, Math.round(atk.atk * (0.85 + rng() * 0.3) * (crit ? 1.6 : 1) * (1 - def.def)));
      if (who === "a") hpB = Math.max(0, hpB - dmg); else hpA = Math.max(0, hpA - dmg);
      rounds.push({ round: r, who: who, dmg: dmg, crit: crit, hpA: hpA, hpB: hpB });
    });
  }
  const won = hpB <= 0 ? true : hpA <= 0 ? false : hpA / A.hp >= hpB / B.hp;
  return { won: won, rounds: rounds, maxA: A.hp, maxB: B.hp, hpA: hpA, hpB: hpB };
};

RPG.arenaSync = function () {
  const a = RPG.state.arena, t = RPG.todayKey();
  if (a.day !== t) { a.day = t; a.fought = {}; }
};
RPG.canDuel = function (id) {
  RPG.arenaSync();
  if (!RPG.ARENA_TIERS.some(t => t.id === id)) return { ok: false, reason: "Rival inconnu." };
  if (RPG.todayProgress().done < 1) return { ok: false, reason: "Termine une quête aujourd'hui pour entrer dans l'arène." };
  if (RPG.state.arena.fought[id]) return { ok: false, reason: "Tu as déjà affronté ce rival aujourd'hui." };
  return { ok: true };
};

RPG.duel = function (id) {
  const chk = RPG.canDuel(id);
  if (!chk.ok) throw new Error(chk.reason);
  const s = RPG.state, rival = RPG.rivalsOfDay().find(r => r.id === id), me = RPG.fighter(s);
  const sim = RPG.simulateDuel(me, rival, RPG._hash(RPG.todayKey() + "|duel|" + id));
  const reward = sim.won ? rival.tier.reward : 0;
  const goldReward = sim.won ? (rival.tier.gold || 10) : 0;
  const p = s.player, before = RPG.levelInfo(p.xp).level;
  p.xp += reward;
  p.gold = (p.gold || 0) + goldReward;
  const after = RPG.levelInfo(p.xp).level;
  p.level = after;
  if (after > before) p.hp = p.maxHp;
  s.arena.fought[id] = { won: sim.won, xp: reward };
  if (sim.won) s.arena.wins++; else s.arena.losses++;
  s.arena.log.unshift({ day: RPG.todayKey(), name: rival.name, tier: id, won: sim.won, xp: reward });
  s.arena.log = s.arena.log.slice(0, 10);
  const achievements = RPG.checkAchievements();
  RPG.commit();
  return { sim: sim, rival: rival, me: me, won: sim.won, reward: reward, goldReward: goldReward, playerUp: after - before, playerLevel: after, achievements: achievements };
};

RPG.setOnboarded = function (v) {
  RPG.state.flags.onboarded = !!v;
  RPG.commit();
};

RPG.setName = function (name) {
  RPG.state.player.name = String(name || "").trim().slice(0, 24) || "Joueur";
  RPG.commit();
};

RPG.init = function () {
  RPG.state = RPG.load();
  RPG.lastReport = RPG.processDays();
  RPG.commit({ skipCloud: true });
};
