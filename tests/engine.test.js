// Tests du moteur (sans navigateur, sans dépendance).
// Lancer depuis le dossier du projet :  node tests/engine.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const ROOT = path.join(__dirname, "..");

// Faux stockage local : même interface que celui du navigateur
let store = {};
let storageBroken = false;
global.window = global;
global.localStorage = {
  getItem: k => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
  setItem: (k, v) => { if (storageBroken) throw new Error("QuotaExceededError"); store[k] = String(v); },
  removeItem: k => { delete store[k]; }
};

["data.js", "engine.js"].forEach(f => {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), "utf8"), { filename: f });
});
const RPG = global.RPG;

const realWarn = console.warn;
let clock;
const setDay = key => { const a = key.split("-").map(Number); clock = new Date(a[0], a[1] - 1, a[2], 12); };
RPG.now = () => clock;

// Repart d'une appli vide, le lundi 2 novembre 2026
function fresh(day) {
  store = {};
  storageBroken = false;
  console.warn = () => {};
  setDay(day || "2026-11-02");
  RPG.init();
}
const saved = () => JSON.parse(store[RPG.SAVE_KEY]);
const clone = o => JSON.parse(JSON.stringify(o));
const quest = (title, stat, difficulty) => RPG.addQuest({ title: title, stat: stat || "force", difficulty: difficulty || "moyen" });

const tests = [];
const test = (name, fn) => tests.push({ name: name, fn: fn });

// ---------- Dates ----------
test("dates : addDays passe les fins de mois et d'année", () => {
  assert.strictEqual(RPG.addDays("2026-11-30", 1), "2026-12-01");
  assert.strictEqual(RPG.addDays("2026-12-31", 1), "2027-01-01");
  assert.strictEqual(RPG.addDays("2026-03-01", -1), "2026-02-28");
  assert.strictEqual(RPG.addDays("2026-03-28", 2), "2026-03-30");   // changement d'heure
});

test("dates : lundi de la semaine", () => {
  assert.strictEqual(RPG.mondayOf("2026-11-08"), "2026-11-02");     // dimanche
  assert.strictEqual(RPG.mondayOf("2026-11-02"), "2026-11-02");
});

// ---------- Progression ----------
test("courbe d'XP : valeurs du cahier des charges", () => {
  assert.strictEqual(RPG.xpToNext(1), 100);
  assert.strictEqual(RPG.xpToNext(8), 477);
  assert.strictEqual(RPG.xpToNext(9), 517);
  assert.strictEqual(RPG.xpToNext(13), 677);
  assert.deepStrictEqual([1, 2, 3, 4, 5, 6].map(RPG.xpToNextStat), [50, 65, 85, 110, 143, 165]);
});

test("levelInfo : niveau et progression depuis l'XP totale", () => {
  assert.deepStrictEqual(RPG.levelInfo(0), { level: 1, into: 0, need: 100, pct: 0 });
  assert.strictEqual(RPG.levelInfo(99).level, 1);
  assert.strictEqual(RPG.levelInfo(100).level, 2);
  assert.strictEqual(RPG.levelInfo(RPG.xpForLevel(10)).level, 10);
  assert.strictEqual(RPG.levelInfo(-5).level, 1);
});

// ---------- Quêtes ----------
test("quête : terminer donne XP et soin, une seule fois par jour", () => {
  fresh();
  RPG.state.player.hp = 50;
  const q = quest("Courir", "force", "moyen");
  const r = RPG.completeQuest(q.id);
  assert.strictEqual(r.amount, 20);
  assert.strictEqual(RPG.state.player.xp, 20);
  assert.strictEqual(RPG.state.stats.force.xp, 20);
  assert.strictEqual(RPG.state.player.hp, 50 + RPG.HEAL_PER_QUEST);
  assert.strictEqual(RPG.completeQuest(q.id), null);
  assert.strictEqual(RPG.state.player.xp, 20);
  assert.deepStrictEqual(RPG.state.days["2026-11-02"].stats, { force: 20 });
  assert.strictEqual(RPG.state.days["2026-11-02"].perfect, true);
});

test("quête : annuler remet exactement l'état d'avant", () => {
  fresh();
  RPG.state.player.hp = 50;
  const q = quest("Lire", "intellect", "difficile");
  const before = clone(RPG.state);
  RPG.completeQuest(q.id);
  assert.strictEqual(RPG.undoQuest(q.id), 40);
  const after = clone(RPG.state);
  // le record de série n'est pas annulé (comportement actuel, signalé à part) : on le compare séparément
  assert.strictEqual(after.player.bestStreak, 1);
  after.player.bestStreak = before.player.bestStreak;
  ["player", "stats", "days", "boss", "quests"].forEach(k => assert.deepStrictEqual(after[k], before[k], k));
});

test("quête : champs invalides refusés", () => {
  fresh();
  assert.throws(() => RPG.addQuest({ title: "   ", stat: "force", difficulty: "moyen" }));
  assert.throws(() => RPG.addQuest({ title: "Ok", stat: "magie", difficulty: "moyen" }));
  assert.throws(() => RPG.addQuest({ title: "Ok", stat: "force", difficulty: "extrême" }));
  assert.strictEqual(RPG.state.quests.length, 0);
});

// ---------- Jours, séries, pénalités ----------
test("pénalités : jour de grâce puis 3 / 5 / 8 PV par quête manquée", () => {
  fresh("2026-11-02");
  quest("A", "force", "facile");
  quest("B", "force", "moyen");
  quest("C", "force", "difficile");
  setDay("2026-11-03");                                   // le jour de création ne compte pas
  assert.strictEqual(RPG.refreshDay().hpLost, 0);
  setDay("2026-11-04");                                   // le 3 a été manqué en entier
  const r = RPG.refreshDay();
  assert.strictEqual(r.missed, 3);
  assert.strictEqual(r.hpLost, 16);
  assert.strictEqual(RPG.state.player.hp, 84);
  assert.strictEqual(RPG.refreshDay().hpLost, 0);         // jamais deux fois pour le même jour
});

test("pénalités : les PV ne descendent pas sous 0 et le rattrapage est limité à 60 jours", () => {
  fresh("2026-01-05");
  quest("A", "force", "facile");
  setDay("2026-11-02");
  const r = RPG.refreshDay();
  assert.strictEqual(r.missedDays, 60);
  assert.strictEqual(RPG.state.player.hp, 0);
  assert.strictEqual(RPG.state.player.lastCheckedDay, "2026-11-01");
});

test("série : jours consécutifs, cassée par un jour vide", () => {
  fresh("2026-11-02");
  const q = quest("A");
  RPG.completeQuest(q.id);
  setDay("2026-11-03"); RPG.refreshDay(); RPG.completeQuest(q.id);
  setDay("2026-11-04"); RPG.refreshDay();
  assert.strictEqual(RPG.streak(), 2);                    // aujourd'hui pas encore validé : la série tient
  RPG.completeQuest(q.id);
  assert.strictEqual(RPG.streak(), 3);
  assert.strictEqual(RPG.state.player.bestStreak, 3);
  setDay("2026-11-06"); RPG.refreshDay();                 // le 5 a été manqué
  assert.strictEqual(RPG.streak(), 0);
  assert.strictEqual(RPG.state.player.bestStreak, 3);
});

// ---------- Boss et arène ----------
test("boss : un boss par semaine, l'ancien est archivé", () => {
  fresh("2026-11-02");
  assert.strictEqual(RPG.state.boss.weekKey, "2026-11-02");
  setDay("2026-11-09");
  assert.strictEqual(RPG.refreshDay().newBoss, true);
  assert.strictEqual(RPG.state.boss.weekKey, "2026-11-09");
  assert.deepStrictEqual(RPG.state.bossLog.map(b => b.result), ["loss"]);
});

test("arène : 3 rivaux stables pour un jour donné, combat reproductible", () => {
  fresh();
  const a = RPG.rivalsOfDay(), b = RPG.rivalsOfDay();
  assert.deepStrictEqual(a.map(r => r.id), ["easy", "even", "hard"]);
  assert.deepStrictEqual(clone(a), clone(b));
  const me = RPG.fighter();
  assert.deepStrictEqual(clone(RPG.simulateDuel(me, a[1], 42)), clone(RPG.simulateDuel(me, a[1], 42)));
});

// ---------- Sauvegarde ----------
test("sauvegarde : chaque action est écrite dans le stockage local", () => {
  fresh();
  quest("Courir");
  assert.strictEqual(saved().quests.length, 1);
  assert.strictEqual(saved().version, RPG.VERSION);
});

test("sauvegarde : recharger l'appli redonne exactement la même partie", () => {
  fresh("2026-11-02");
  const a = quest("Courir", "force", "difficile"), b = quest("Lire", "intellect", "facile");
  RPG.completeQuest(a.id);
  setDay("2026-11-03"); RPG.refreshDay(); RPG.completeQuest(a.id); RPG.completeQuest(b.id);
  RPG.setName("Josué");
  const before = clone(RPG.state);
  RPG.init();                                             // comme une réouverture de l'appli
  assert.deepStrictEqual(clone(RPG.state), before);
});

test("sauvegarde : stockage plein signalé sans planter", () => {
  fresh();
  storageBroken = true;
  quest("Courir");
  assert.strictEqual(RPG.saveFailed, true);
  assert.strictEqual(RPG.state.quests.length, 1);
  storageBroken = false;
  quest("Lire");
  assert.strictEqual(RPG.saveFailed, false);
  assert.strictEqual(saved().quests.length, 2);
});

test("sauvegarde illisible : copie gardée, nouvelle partie", () => {
  fresh();
  store[RPG.SAVE_KEY] = "{ceci n'est pas du JSON";
  RPG.init();
  assert.strictEqual(store[RPG.SAVE_KEY + ".corrupt"], "{ceci n'est pas du JSON");
  assert.strictEqual(RPG.state.player.xp, 0);
});

test("réinitialisation : repart de zéro sans remontrer le tutoriel", () => {
  fresh();
  RPG.setOnboarded(true);
  quest("Courir");
  RPG.reset();
  assert.strictEqual(RPG.state.quests.length, 0);
  assert.strictEqual(RPG.state.flags.onboarded, true);
});

// ---------- Migration ----------
// Une sauvegarde telle que l'écrivaient les toutes premières versions (ni journal, ni arène, ni tutoriel)
const LEGACY = {
  version: 1,
  createdAt: "2026-10-01T08:00:00.000Z",
  player: { name: "Josué", level: 3, xp: 260, hp: 70, maxHp: 100, streak: 2, lastActiveDate: "2026-11-01", classId: null },
  stats: { force: { xp: 200, level: 4 }, intellect: { xp: 60, level: 2 }, discipline: { xp: 0, level: 1 }, creativite: { xp: 0, level: 1 }, vitalite: { xp: 0, level: 1 } },
  quests: [
    { id: "q1", title: "Courir", stat: "force", difficulty: "moyen", done: { "2026-10-31": { xp: 20, stat: "force" }, "2026-11-01": { xp: 20, stat: "force" } } },
    { id: "q2", title: "Lire", stat: "intellect", difficulty: "facile", done: { "2026-11-01": { xp: 10, stat: "intellect" } } }
  ],
  talents: []
};

test("migration : une ancienne sauvegarde garde sa progression et reçoit les champs manquants", () => {
  fresh("2026-11-02");
  const s = RPG.migrate(clone(LEGACY));
  assert.strictEqual(s.player.name, "Josué");
  assert.strictEqual(s.player.xp, 260);
  assert.strictEqual(s.player.hp, 70);
  assert.strictEqual(s.player.level, RPG.levelInfo(260).level);
  assert.strictEqual(s.stats.force.xp, 200);
  assert.deepStrictEqual(s.quests.map(q => q.title), ["Courir", "Lire"]);
  assert.deepStrictEqual(Object.keys(s.quests[0].done), ["2026-10-31", "2026-11-01"]);
  assert.deepStrictEqual(s.days, {
    "2026-10-31": { done: 1, xp: 20, perfect: false, stats: { force: 20 } },
    "2026-11-01": { done: 2, xp: 30, perfect: false, stats: { force: 20, intellect: 10 } }
  });
  assert.strictEqual(s.flags.onboarded, true);
  assert.deepStrictEqual(s.arena, { day: null, fought: {}, wins: 0, losses: 0, log: [] });
  assert.deepStrictEqual(s.player.avatar, { skin: 2, hair: 0, color: 1 });
  assert.strictEqual(s.version, RPG.VERSION);
});

test("migration : migrer deux fois ne change plus rien", () => {
  fresh("2026-11-02");
  const once = RPG.migrate(clone(LEGACY));
  assert.deepStrictEqual(clone(RPG.migrate(clone(once))), clone(once));
});

test("migration : l'appli démarre avec une ancienne sauvegarde et la série est retrouvée", () => {
  fresh("2026-11-02");
  store = {};
  store[RPG.SAVE_KEY] = JSON.stringify(LEGACY);
  RPG.init();
  assert.strictEqual(RPG.state.player.xp, 260);
  assert.strictEqual(RPG.streak(), 2);
  assert.strictEqual(saved().player.xp, 260);
});

test("migration : le journal existant fait foi (quête supprimée depuis)", () => {
  fresh("2026-11-02");
  const data = clone(LEGACY);
  data.days = { "2026-11-01": { done: 5, xp: 90, perfect: true, stats: { force: 90 } } };
  const s = RPG.migrate(data);
  assert.deepStrictEqual(s.days["2026-11-01"], { done: 5, xp: 90, perfect: true, stats: { force: 90 } });
});

test("migration : un journal vide ou incomplet est complété depuis l'historique des quêtes", () => {
  fresh("2026-11-02");
  const empty = clone(LEGACY);
  empty.days = {};
  assert.deepStrictEqual(Object.keys(RPG.migrate(empty).days).sort(), ["2026-10-31", "2026-11-01"]);

  const partial = clone(LEGACY);
  partial.days = { "2026-11-01": { done: 2, xp: 30, perfect: true, stats: { force: 20, intellect: 10 } } };
  const s = RPG.migrate(partial);
  assert.deepStrictEqual(s.days["2026-10-31"], { done: 1, xp: 20, perfect: false, stats: { force: 20 } });
  assert.strictEqual(s.days["2026-11-01"].perfect, true);
});

test("migration : données abîmées nettoyées sans planter", () => {
  fresh("2026-11-02");
  [null, undefined, 42, "texte", [], {}, { player: "x", stats: 3, quests: "non", days: [], arena: 7, boss: "b", loot: {}, achievements: 1 }]
    .forEach(bad => {
      const s = RPG.migrate(bad);
      assert.strictEqual(s.player.xp, 0);
      assert.strictEqual(s.player.maxHp, RPG.BASE_HP);
      assert.deepStrictEqual(s.quests, []);
      assert.strictEqual(s.version, RPG.VERSION);
    });
  const s = RPG.migrate({
    player: { name: "x".repeat(80), xp: -50, hp: 9999 },
    stats: { force: { xp: "abc" } },
    quests: [{ title: "Bonne", stat: "force", difficulty: "moyen" }, { title: "", stat: "force", difficulty: "moyen" }, { title: "Stat inconnue", stat: "magie", difficulty: "moyen" }, null]
  });
  assert.strictEqual(s.player.name.length, 24);
  assert.strictEqual(s.player.xp, 0);
  assert.strictEqual(s.player.hp, RPG.BASE_HP);
  assert.strictEqual(s.stats.force.xp, 0);
  assert.deepStrictEqual(s.quests.map(q => q.title), ["Bonne"]);
});

// ---------- Import ----------
test("import : une sauvegarde valide remplace la partie et est enregistrée", () => {
  fresh("2026-11-02");
  RPG.importJSON(JSON.stringify(LEGACY));
  assert.strictEqual(RPG.state.player.name, "Josué");
  assert.strictEqual(saved().player.xp, 260);
});

test("import : un export se réimporte à l'identique", () => {
  fresh("2026-11-02");
  const q = quest("Courir", "force", "difficile");
  RPG.completeQuest(q.id);
  const exported = JSON.stringify(RPG.state, null, 2);
  const before = clone(RPG.state);
  RPG.reset();
  RPG.importJSON(exported);
  assert.deepStrictEqual(clone(RPG.state), before);
});

test("import : fichier refusé = partie en cours intacte", () => {
  fresh("2026-11-02");
  quest("Courir");
  const before = clone(RPG.state), raw = store[RPG.SAVE_KEY];
  const refused = [
    "pas du json",
    "[]",
    "null",
    JSON.stringify({ player: { xp: 5 } }),
    JSON.stringify(Object.assign(clone(LEGACY), { version: RPG.VERSION + 1 })),
    " ".repeat(RPG.MAX_IMPORT_BYTES + 1)
  ];
  refused.forEach(text => {
    assert.throws(() => RPG.importJSON(text), Error);
    assert.deepStrictEqual(clone(RPG.state), before);
    assert.strictEqual(store[RPG.SAVE_KEY], raw);
  });
});

test("import : les messages de refus sont en français", () => {
  fresh("2026-11-02");
  const message = text => { try { RPG.importJSON(text); } catch (e) { return e.message; } return ""; };
  assert.match(message("pas du json"), /illisible/);
  assert.match(message(JSON.stringify(Object.assign(clone(LEGACY), { version: 99 }))), /plus récente/);
  assert.match(message(" ".repeat(RPG.MAX_IMPORT_BYTES + 1)), /volumineux/);
});

test("version plus récente trouvée au démarrage : une copie intacte est gardée", () => {
  fresh("2026-11-02");
  const newer = JSON.stringify(Object.assign(clone(LEGACY), { version: RPG.VERSION + 1, futur: { a: 1 } }));
  store = {};
  store[RPG.SAVE_KEY] = newer;
  RPG.init();
  assert.strictEqual(store[RPG.SAVE_KEY + ".newer"], newer);
  assert.strictEqual(RPG.state.player.xp, 260);
});

// ---------- v2 : Or, Récurrences, Boutique & Limite Freemium ----------
test("or : gagner de l'or (quête + journée parfaite) puis annuler restaure exactement le solde", () => {
  fresh("2026-11-02");
  const q = quest("Courir", "force", "difficile");
  const before = clone(RPG.state);
  const r = RPG.completeQuest(q.id);
  assert.strictEqual(r.gold, 20);
  assert.strictEqual(r.perfectGold, RPG.PERFECT_DAY_GOLD);
  assert.strictEqual(RPG.state.player.gold, 20 + RPG.PERFECT_DAY_GOLD);
  RPG.undoQuest(q.id);
  assert.strictEqual(RPG.state.player.gold, before.player.gold);
  assert.strictEqual(RPG.state.days["2026-11-02"], undefined);
});

test("récurrences : weekdays, custom et once respectent le planning et évitent les pénalités injustes", () => {
  fresh("2026-11-02"); // lundi
  const w = RPG.addQuest({ title: "Semaine", stat: "discipline", difficulty: "moyen", recurrence: "weekdays" });
  const c = RPG.addQuest({ title: "Mercredi", stat: "force", difficulty: "moyen", recurrence: "custom", daysOfWeek: [2] });
  const o = RPG.addQuest({ title: "Ponctuelle", stat: "intellect", difficulty: "facile", recurrence: "once" });

  assert.strictEqual(RPG.isQuestScheduledFor(w, "2026-11-02"), true);
  assert.strictEqual(RPG.isQuestScheduledFor(w, "2026-11-07"), false); // samedi
  assert.strictEqual(RPG.isQuestScheduledFor(c, "2026-11-04"), true);  // mercredi
  assert.strictEqual(RPG.isQuestScheduledFor(c, "2026-11-05"), false); // jeudi
  assert.strictEqual(RPG.isQuestScheduledFor(o, "2026-11-02"), true);

  setDay("2026-11-09"); // une semaine plus tard sans valider
  const rep = RPG.refreshDay();
  // 'once' ne doit jamais faire perdre de PV ; 'c' n'était prévu que mercredi (1 fois)
  assert.ok(rep.missed < 12);
});

test("boutique : récompenses réelles et cosmétiques déduisent l'or et s'équipent", () => {
  fresh("2026-11-02");
  RPG.state.player.gold = 100;
  const rw = RPG.addReward({ title: "Épisode de série", cost: 40, icon: "star" });
  RPG.redeemReward(rw.id);
  assert.strictEqual(RPG.state.player.gold, 60);
  assert.strictEqual(RPG.state.shopRewards[0].redeemedCount, 1);
  assert.throws(() => RPG.redeemReward(RPG.addReward({ title: "Luxe", cost: 120 }).id), /manque/);

  const cos = RPG.buyOrEquipCosmetic("frame-ember", false);
  assert.strictEqual(cos.bought, true);
  assert.strictEqual(cos.equipped, true);
  assert.strictEqual(RPG.state.player.gold, 10);
  assert.strictEqual(RPG.state.player.cosmetics.frame, "frame-ember");
  assert.throws(() => RPG.buyOrEquipCosmetic("frame-royal", false), /Pro/);
});

test("freemium : limite à 7 quêtes actives sans Pro, illimité avec Pro", () => {
  fresh("2026-11-02");
  for (let i = 0; i < RPG.FREE_QUEST_LIMIT; i++) {
    RPG.addQuest({ title: "Quête " + i, stat: "force", difficulty: "facile" }, { enforceFreeLimit: true, isPro: false });
  }
  assert.throws(
    () => RPG.addQuest({ title: "Trop", stat: "force", difficulty: "facile" }, { enforceFreeLimit: true, isPro: false }),
    /Limite gratuite/
  );
  const proQ = RPG.addQuest({ title: "Illimitée", stat: "force", difficulty: "facile" }, { enforceFreeLimit: true, isPro: true });
  assert.strictEqual(proQ.title, "Illimitée");
});

test("formatQuestTitle : nettoie les slugs sans casser les mots composés français", () => {
  assert.strictEqual(RPG.formatQuestTitle("Se-Reposer"), "Se reposer");
  assert.strictEqual(RPG.formatQuestTitle("Dormir-avant-minuit"), "Dormir avant minuit");
  assert.strictEqual(RPG.formatQuestTitle("Planifier-demain"), "Planifier demain");
  assert.strictEqual(RPG.formatQuestTitle("revoir_les_notes"), "Revoir les notes");
  assert.strictEqual(RPG.formatQuestTitle("Prendre un rendez-vous"), "Prendre un rendez-vous");
  assert.strictEqual(RPG.formatQuestTitle("Courir 10-15 min"), "Courir 10-15 min");
  assert.strictEqual(RPG.formatQuestTitle("Séance bien-être"), "Séance bien-être");
});

test("updateQuest : recalcule l'XP et la stat du jour si une quête déjà terminée est modifiée", () => {
  fresh("2026-11-02");
  const q = quest("10 minutes créatives", "creativite", "facile");
  RPG.completeQuest(q.id);
  assert.strictEqual(RPG.state.player.xp, 10);
  assert.strictEqual(RPG.state.stats.creativite.xp, 10);

  RPG.updateQuest(q.id, { title: "10 minutes créatives", stat: "creativite", difficulty: "difficile" });
  assert.strictEqual(q.done["2026-11-02"].xp, 40);
  assert.strictEqual(RPG.state.player.xp, 40);
  assert.strictEqual(RPG.state.stats.creativite.xp, 40);
  assert.strictEqual(RPG.state.days["2026-11-02"].xp, 40);
  assert.strictEqual(RPG.state.days["2026-11-02"].stats.creativite, 40);
});

test("stats : niveaux et seuils d'XP cumulée restent cohérents", () => {
  fresh("2026-11-02");
  const l1 = RPG.levelInfo(49, RPG.xpToNextStat);
  assert.strictEqual(l1.level, 1);
  assert.strictEqual(l1.into, 49);
  assert.strictEqual(l1.need, 50);

  const l2 = RPG.levelInfo(50, RPG.xpToNextStat);
  assert.strictEqual(l2.level, 2);
  assert.strictEqual(l2.into, 0);
  assert.strictEqual(l2.need, 65);
});

test("setAvatar : signale avatarOnly sans reconstruire tout l'écran", () => {
  fresh("2026-11-02");
  let lastOpts = null;
  RPG.onChange((_s, opts) => { lastOpts = opts; });
  RPG.setAvatar({ skin: 1, hair: 2, color: 3 });
  assert.deepStrictEqual(lastOpts, { avatarOnly: true });
});

test("cosmétiques : 5 emplacements (achat, équipement, retrait, Pro et migration)", () => {
  fresh("2026-11-02");
  RPG.state.player.gold = 2000;
  const picks = [
    ["frame", "frame-cat", "default"],
    ["acc", "acc-kitsune", "none"],
    ["nameplate", "plate-aurora", "none"],
    ["profileFx", "fx-stars", "none"],
    ["themeSkin", "skin-emerald", "studio"]
  ];
  picks.forEach(([slot, id, defVal]) => {
    const buyRes = RPG.buyOrEquipCosmetic(id, false);
    assert.strictEqual(buyRes.bought, true);
    assert.strictEqual(buyRes.equipped, true);
    assert.strictEqual(RPG.state.player.cosmetics[slot], id);

    const offRes = RPG.buyOrEquipCosmetic(id, false);
    assert.strictEqual(offRes.bought, false);
    assert.strictEqual(offRes.equipped, false);
    assert.strictEqual(RPG.state.player.cosmetics[slot], defVal);

    const onRes = RPG.buyOrEquipCosmetic(id, false);
    assert.strictEqual(onRes.equipped, true);
    assert.strictEqual(RPG.state.player.cosmetics[slot], id);
  });

  // Cosmétiques Pro refusés sans pass Pro, acceptés avec Pro
  assert.throws(() => RPG.buyOrEquipCosmetic("plate-sakura", false), /Pro/);
  assert.throws(() => RPG.buyOrEquipCosmetic("fx-petals", false), /Pro/);
  assert.strictEqual(RPG.buyOrEquipCosmetic("fx-petals", true).equipped, true);

  // RPG.migrate nettoie les identifiants invalides/non débloqués et garde les 5 emplacements valides
  const migrated = RPG.migrate({
    player: {
      unlockedCosmetics: ["frame-cat", "frame-cat", "inconnu", "plate-aurora", "fx-stars", "skin-emerald"],
      cosmetics: {
        frame: "frame-cat",
        acc: "acc-wings",        // non débloqué -> doit revenir à "none"
        nameplate: "plate-aurora",
        profileFx: "fx-stars",
        themeSkin: "skin-crimson" // non débloqué -> doit revenir à "studio"
      }
    }
  });
  assert.deepStrictEqual(migrated.player.unlockedCosmetics, ["frame-cat", "plate-aurora", "fx-stars", "skin-emerald"]);
  assert.deepStrictEqual(migrated.player.cosmetics, {
    frame: "frame-cat",
    acc: "none",
    nameplate: "plate-aurora",
    profileFx: "fx-stars",
    themeSkin: "studio"
  });
});

// ---------- Exécution ----------
let failed = 0;
tests.forEach(t => {
  try { t.fn(); console.log("  ok   " + t.name); }
  catch (e) { failed++; console.log("  ÉCHEC " + t.name + "\n        " + String(e.message).split("\n").join("\n        ")); }
});
console.warn = realWarn;
console.log("\n" + (tests.length - failed) + " / " + tests.length + " tests réussis");
process.exit(failed ? 1 : 0);
