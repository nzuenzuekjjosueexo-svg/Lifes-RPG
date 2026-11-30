// data.js — constantes et modèle de données (Life RPG)
window.RPG = window.RPG || {};

RPG.SAVE_KEY = "liferpg.save";
RPG.VERSION = 1;
RPG.MAX_IMPORT_BYTES = 20 * 1024 * 1024;   // taille maximale d'un fichier importé (une vraie sauvegarde pèse bien moins)

// Les 5 attributs du personnage
RPG.STATS = [
  { id: "force",       label: "Force" },
  { id: "intellect",   label: "Intellect" },
  { id: "discipline",  label: "Discipline" },
  { id: "creativite",  label: "Créativité" },
  { id: "vitalite",    label: "Vitalité" }
];

// Modèle de données : tout l'état du jeu tient dans cet objet
RPG.newState = function () {
  const stats = {};
  RPG.STATS.forEach(s => { stats[s.id] = { xp: 0, level: 1 }; });
  return {
    version: RPG.VERSION,
    createdAt: new Date().toISOString(),
    player: {
      name: "Joueur",
      level: 1,
      xp: 0,
      hp: 100,
      maxHp: 100,
      streak: 0,
      lastActiveDate: null,  // "AAAA-MM-JJ"
      classId: null,         // classe actuelle (jour 3)
      lastCheckedDay: RPG.addDays(RPG.todayKey(), -1),   // dernier jour déjà évalué (jour 6)
      bestStreak: 0,
      badge: null,           // succès affiché sur le profil
      avatar: { skin: 2, hair: 0, color: 1 }   // mini-personnage (teint, coiffure, couleur des cheveux)
    },
    stats: stats,
    quests: [],         // { id, title, stat, difficulty, done:{date:{xp,stat}}, archived }  (jour 5)
    boss: null,         // boss de la semaine : { weekKey, name, line, maxHp, hp, defeated, rewardXP, rewardHeal }
    bossLog: [],        // boss terminés : { weekKey, name, maxHp, result: "win" | "loss" }
    talents: [],        // ids de talents débloqués                       (jour 9)
    achievements: [],   // succès débloqués : { id, date }
    loot: [],           // objets obtenus : { id, count, date }
    flags: { onboarded: false },   // tutoriel de démarrage déjà vu
    arena: { day: null, fought: {}, wins: 0, losses: 0, log: [] },   // duels du jour : { easy|even|hard: { won, xp } }
    days: {}            // journal : { "AAAA-MM-JJ": { done, xp } }
  };
};

// ---- Jour 2 : progression ----
// XP gagnée selon la difficulté d'une quête
RPG.DIFFICULTIES = [
  { id: "facile",    label: "Facile",    xp: 10 },
  { id: "moyen",     label: "Moyen",     xp: 20 },
  { id: "difficile", label: "Difficile", xp: 40 }
];

// Titres du personnage selon son niveau global
RPG.TITLES = [
  { min: 1,  label: "Novice" },
  { min: 5,  label: "Apprenti" },
  { min: 10, label: "Aventurier" },
  { min: 20, label: "Vétéran" },
  { min: 30, label: "Maître" }
];

RPG.titleFor = function (level) {
  let t = RPG.TITLES[0].label;
  RPG.TITLES.forEach(x => { if (level >= x.min) t = x.label; });
  return t;
};

// ---- Jour 3 : classes ----
// La classe dépend de ta stat dominante. Elle donne un bonus d'XP sur cette stat.
RPG.CLASSES = [
  { id: "guerrier",  label: "Guerrier",  stat: "force",      desc: "Le corps d'abord : sport, effort, endurance." },
  { id: "erudit",    label: "Érudit",    stat: "intellect",  desc: "Apprendre, étudier, comprendre." },
  { id: "samourai",  label: "Samouraï",  stat: "discipline", desc: "Routine, constance, maîtrise de soi." },
  { id: "artisan",   label: "Artisan",   stat: "creativite", desc: "Construire, dessiner, composer." },
  { id: "gardien",   label: "Gardien",   stat: "vitalite",   desc: "Sommeil, nutrition, récupération." }
];
RPG.CLASS_MIN_XP = 100;   // XP totale pour débloquer une classe
RPG.CLASS_BONUS = 0.10;   // +10 % d'XP sur la stat de la classe
RPG.CLASS_SWITCH = 1.10;  // pour changer de classe, une autre stat doit dépasser l'actuelle de 10 %

// ---- Jour 5 : quêtes d'exemple (bouton « Ajouter des exemples ») ----
RPG.PRESET_QUESTS = [
  { title: "Étudier 30 minutes",     stat: "intellect",  difficulty: "moyen" },
  { title: "10 minutes créatives",   stat: "creativite", difficulty: "facile" },
  { title: "Sport 20 minutes",       stat: "force",      difficulty: "moyen" },
  { title: "Dormir avant minuit",    stat: "vitalite",   difficulty: "facile" },
  { title: "Planifier demain",       stat: "discipline", difficulty: "facile" }
];

// ---- Jour 6 : séries et vie ----
RPG.STREAK_BONUS_PER_DAY = 0.02;   // +2 % d'XP par jour de série
RPG.STREAK_BONUS_MAX = 0.20;       // plafonné à +20 %
RPG.HP_LOSS = { facile: 3, moyen: 5, difficile: 8 };   // PV perdus par quête manquée
RPG.HEAL_PER_QUEST = 5;            // PV rendus par quête terminée
RPG.TIRED_MULT = 0.5;              // à 0 PV (épuisé) : XP divisée par 2

// ---- Jour 8 : boss hebdomadaire ----
RPG.BOSSES = [
  { name: "Le Procrastinateur",      line: "« Encore cinq minutes… »" },
  { name: "Dame Fatigue",            line: "« Reste au lit, personne ne te verra. »" },
  { name: "Le Scroll Infini",        line: "« Juste une dernière vidéo. »" },
  { name: "L'Ombre du Lundi",        line: "« Tu commenceras demain. »" },
  { name: "Gobelin de la Flemme",    line: "« Pourquoi faire aujourd'hui ? »" },
  { name: "Le Gardien du Canapé",    line: "« Il fait si bon ici… »" },
  { name: "Hydre des Notifications", line: "« Une tête coupée, trois messages. »" },
  { name: "Le Roi du « Plus tard »", line: "« Tout vient à point à qui ne fait rien. »" }
];
RPG.BOSS_RATIO = 0.7;            // PV du boss = 70 % de l'XP de base que tes quêtes rapportent sur la semaine
RPG.BOSS_MIN_HP = 60;            // PV minimum
RPG.BOSS_DEFAULT_DAILY = 40;     // XP quotidienne supposée si tu n'as encore aucune quête
RPG.BOSS_REGEN = 0.08;           // le boss regagne 8 % de ses PV par jour où tu rates tes quêtes
RPG.BOSS_REWARD_RATIO = 0.25;    // récompense de victoire : 25 % de ses PV en XP
RPG.BOSS_REWARD_HEAL = 20;       // et 20 PV pour toi

// ---- Jour 9 : arbre de talents ----
// 6 paliers par stat (niveaux 2, 4, 6, 8, 10, 12). Un talent se débloque tout seul quand sa stat atteint le niveau requis
// (et se reverrouille si l'XP est annulée).
RPG.BASE_HP = 100;
RPG.TALENTS = [
  { id: "force-1", stat: "force", level: 2, name: "Échauffement", desc: "+8 % d'XP en Force.", fx: { xpStat: 0.08 } },
  { id: "force-2", stat: "force", level: 4, name: "Poigne de fer", desc: "+10 % de dégâts au boss.", fx: { bossDmg: 0.10 } },
  { id: "force-3", stat: "force", level: 6, name: "Souffle de guerrier", desc: "+2 PV par quête terminée.", fx: { heal: 2 } },
  { id: "force-4", stat: "force", level: 8, name: "Brise-boss", desc: "+25 % de récompense quand tu vaincs un boss.", fx: { bossReward: 0.25 } },
  { id: "force-5", stat: "force", level: 10, name: "Frénésie", desc: "+10 % de dégâts au boss.", fx: { bossDmg: 0.10 } },
  { id: "force-6", stat: "force", level: 12, name: "Maître d'armes", desc: "+8 % d'XP en Force.", fx: { xpStat: 0.08 } },
  { id: "intellect-1", stat: "intellect", level: 2, name: "Curiosité", desc: "+8 % d'XP en Intellect.", fx: { xpStat: 0.08 } },
  { id: "intellect-2", stat: "intellect", level: 4, name: "Mémoire d'éléphant", desc: "+3 % d'XP sur toutes les stats.", fx: { xpAll: 0.03 } },
  { id: "intellect-3", stat: "intellect", level: 6, name: "Lecteur vorace", desc: "+8 % d'XP sur les quêtes moyennes.", fx: { diffBonus: { moyen: 0.08 } } },
  { id: "intellect-4", stat: "intellect", level: 8, name: "Stratège", desc: "Le boss regagne 30 % de PV en moins quand tu rates une journée.", fx: { bossRegenCut: 0.3 } },
  { id: "intellect-5", stat: "intellect", level: 10, name: "Esprit affûté", desc: "+3 % d'XP sur toutes les stats.", fx: { xpAll: 0.03 } },
  { id: "intellect-6", stat: "intellect", level: 12, name: "Érudit", desc: "+8 % d'XP en Intellect.", fx: { xpStat: 0.08 } },
  { id: "discipline-1", stat: "discipline", level: 2, name: "Routine", desc: "+8 % d'XP en Discipline.", fx: { xpStat: 0.08 } },
  { id: "discipline-2", stat: "discipline", level: 4, name: "Constance", desc: "+1 % de bonus de série par jour.", fx: { streakPerDay: 0.01 } },
  { id: "discipline-3", stat: "discipline", level: 6, name: "Rituel", desc: "Plafond du bonus de série relevé de 5 %.", fx: { streakMax: 0.05 } },
  { id: "discipline-4", stat: "discipline", level: 8, name: "Volonté d'acier", desc: "Plafond du bonus de série relevé de 10 %.", fx: { streakMax: 0.10 } },
  { id: "discipline-5", stat: "discipline", level: 10, name: "Autodiscipline", desc: "+1 % de bonus de série par jour.", fx: { streakPerDay: 0.01 } },
  { id: "discipline-6", stat: "discipline", level: 12, name: "Maître de soi", desc: "+8 % d'XP en Discipline.", fx: { xpStat: 0.08 } },
  { id: "creativite-1", stat: "creativite", level: 2, name: "Inspiration", desc: "+8 % d'XP en Créativité.", fx: { xpStat: 0.08 } },
  { id: "creativite-2", stat: "creativite", level: 4, name: "Muse", desc: "+10 % d'XP sur les quêtes difficiles.", fx: { diffBonus: { difficile: 0.10 } } },
  { id: "creativite-3", stat: "creativite", level: 6, name: "Étincelle", desc: "+3 % d'XP sur toutes les stats.", fx: { xpAll: 0.03 } },
  { id: "creativite-4", stat: "creativite", level: 8, name: "Chef-d'œuvre", desc: "+5 % d'XP sur toutes les stats.", fx: { xpAll: 0.05 } },
  { id: "creativite-5", stat: "creativite", level: 10, name: "Flow", desc: "+10 % d'XP sur les quêtes difficiles.", fx: { diffBonus: { difficile: 0.10 } } },
  { id: "creativite-6", stat: "creativite", level: 12, name: "Visionnaire", desc: "+8 % d'XP en Créativité.", fx: { xpStat: 0.08 } },
  { id: "vitalite-1", stat: "vitalite", level: 2, name: "Second souffle", desc: "+20 PV max.", fx: { maxHp: 20 } },
  { id: "vitalite-2", stat: "vitalite", level: 4, name: "Récupération", desc: "+3 PV par quête terminée.", fx: { heal: 3 } },
  { id: "vitalite-3", stat: "vitalite", level: 6, name: "Peau dure", desc: "−20 % de PV perdus quand tu rates une quête.", fx: { hpLossCut: 0.2 } },
  { id: "vitalite-4", stat: "vitalite", level: 8, name: "Cœur robuste", desc: "+30 PV max.", fx: { maxHp: 30 } },
  { id: "vitalite-5", stat: "vitalite", level: 10, name: "Peau de fer", desc: "−20 % de PV perdus quand tu rates une quête.", fx: { hpLossCut: 0.2 } },
  { id: "vitalite-6", stat: "vitalite", level: 12, name: "Régénération", desc: "+3 PV par quête terminée.", fx: { heal: 3 } }
];

// ---- Jour 10 : succès et objets ----
RPG.RARITIES = [
  { id: "common",    label: "Commun" },
  { id: "rare",      label: "Rare" },
  { id: "epic",      label: "Épique" },
  { id: "legendary", label: "Légendaire" }
];
// kind : ce qu'on mesure (completions, streak, perfect, bosses, level, statlevel, allstats, talents) ; n : seuil
// item : l'objet de loot remis au déblocage (cosmétique : aucun bonus, donc rien à exploiter)
RPG.ACHIEVEMENTS = [
  { id: "first-quest",   cat: "Débuts",      name: "Premier pas",            desc: "Termine ta première quête.",                 kind: "completions", n: 1,   rarity: "common",    item: { name: "Plume du débutant",       icon: "feather" } },
  { id: "ten-quests",    cat: "Débuts",      name: "Échauffé",               desc: "Termine 10 quêtes.",                         kind: "completions", n: 10,  rarity: "common",    item: { name: "Sablier d'ardeur",        icon: "clock" } },
  { id: "fifty-quests",  cat: "Débuts",      name: "Habitué",                desc: "Termine 50 quêtes.",                         kind: "completions", n: 50,  rarity: "rare",      item: { name: "Médaille de constance",   icon: "medal" } },
  { id: "hundred-quests",cat: "Débuts",      name: "Centurion",              desc: "Termine 100 quêtes.",                        kind: "completions", n: 100, rarity: "epic",      item: { name: "Épée du Centurion",       icon: "sword" } },
  { id: "five-hundred",  cat: "Débuts",      name: "Légende du quotidien",   desc: "Termine 500 quêtes.",                        kind: "completions", n: 500, rarity: "legendary", item: { name: "Couronne des 500",        icon: "crown" } },
  { id: "streak-3",      cat: "Régularité",  name: "Trois d'affilée",        desc: "Atteins une série de 3 jours.",              kind: "streak",      n: 3,   rarity: "common",    item: { name: "Braise vive",             icon: "flame" } },
  { id: "streak-7",      cat: "Régularité",  name: "Une semaine de feu",     desc: "Atteins une série de 7 jours.",              kind: "streak",      n: 7,   rarity: "rare",      item: { name: "Torche éternelle",        icon: "flame" } },
  { id: "streak-14",     cat: "Régularité",  name: "Quinzaine d'acier",      desc: "Atteins une série de 14 jours.",             kind: "streak",      n: 14,  rarity: "epic",      item: { name: "Bouclier d'acier",        icon: "shield" } },
  { id: "streak-30",     cat: "Régularité",  name: "Mois de fer",            desc: "Atteins une série de 30 jours.",             kind: "streak",      n: 30,  rarity: "legendary", item: { name: "Couronne de flammes",     icon: "crown" } },
  { id: "perfect-1",     cat: "Régularité",  name: "Journée parfaite",       desc: "Termine toutes tes quêtes en une journée.",  kind: "perfect",     n: 1,   rarity: "common",    item: { name: "Étoile du jour",          icon: "star" } },
  { id: "perfect-7",     cat: "Régularité",  name: "Sept journées parfaites",desc: "Cumule 7 journées parfaites.",               kind: "perfect",     n: 7,   rarity: "epic",      item: { name: "Constellation",           icon: "star" } },
  { id: "boss-1",        cat: "Combat",      name: "Chasseur de boss",       desc: "Vaincs ton premier boss.",                   kind: "bosses",      n: 1,   rarity: "rare",      item: { name: "Griffe de chasseur",      icon: "sword" } },
  { id: "boss-3",        cat: "Combat",      name: "Fléau de la flemme",     desc: "Vaincs 3 boss.",                             kind: "bosses",      n: 3,   rarity: "epic",      item: { name: "Masse du Fléau",          icon: "shield" } },
  { id: "boss-8",        cat: "Combat",      name: "Panthéon des boss",      desc: "Vaincs 8 boss.",                             kind: "bosses",      n: 8,   rarity: "legendary", item: { name: "Trône des vaincus",       icon: "crown" } },
  { id: "arena-1",       cat: "Combat",      name: "Premier sang",           desc: "Remporte ton premier duel dans l'arène.",   kind: "arena",       n: 1,   rarity: "common",    item: { name: "Gant d'arène",           icon: "shield" } },
  { id: "arena-10",      cat: "Combat",      name: "Gladiateur",             desc: "Remporte 10 duels dans l'arène.",           kind: "arena",       n: 10,  rarity: "rare",      item: { name: "Écu du gladiateur",       icon: "shield" } },
  { id: "arena-50",      cat: "Combat",      name: "Champion de l'arène",    desc: "Remporte 50 duels dans l'arène.",           kind: "arena",       n: 50,  rarity: "epic",      item: { name: "Couronne de l'arène",    icon: "crown" } },
  { id: "level-5",       cat: "Progression", name: "Niveau 5",               desc: "Atteins le niveau 5.",                       kind: "level",       n: 5,   rarity: "common",    item: { name: "Insigne d'apprenti",      icon: "medal" } },
  { id: "level-10",      cat: "Progression", name: "Niveau 10",              desc: "Atteins le niveau 10.",                      kind: "level",       n: 10,  rarity: "rare",      item: { name: "Insigne d'aventurier",    icon: "medal" } },
  { id: "level-20",      cat: "Progression", name: "Niveau 20",              desc: "Atteins le niveau 20.",                      kind: "level",       n: 20,  rarity: "epic",      item: { name: "Insigne de vétéran",      icon: "medal" } },
  { id: "stat-5",        cat: "Progression", name: "Spécialiste",            desc: "Monte une stat au niveau 5.",                kind: "statlevel",   n: 5,   rarity: "rare",      item: { name: "Gemme de maîtrise",       icon: "gem" } },
  { id: "all-stats-3",   cat: "Progression", name: "Polyvalent",             desc: "Monte les 5 stats au niveau 3.",             kind: "allstats",    n: 3,   rarity: "epic",      item: { name: "Prisme à cinq faces",     icon: "gem" } },
  { id: "stat-12",       cat: "Progression", name: "Maître d'une stat",      desc: "Monte une stat au niveau 12.",               kind: "statlevel",   n: 12,  rarity: "epic",      item: { name: "Cristal de maîtrise",     icon: "gem" } },
  { id: "talent-1",      cat: "Talents",     name: "Premier talent",         desc: "Débloque ton premier talent.",               kind: "talents",     n: 1,   rarity: "common",    item: { name: "Graine d'arbre",          icon: "tree" } },
  { id: "talent-8",      cat: "Talents",     name: "Arbre en fleurs",        desc: "Débloque 8 talents.",                        kind: "talents",     n: 8,   rarity: "rare",      item: { name: "Branche dorée",           icon: "tree" } },
  { id: "talent-15",     cat: "Talents",     name: "Forêt de talents",       desc: "Débloque 15 talents.",                       kind: "talents",     n: 15,  rarity: "epic",      item: { name: "Fruit du savoir",         icon: "book" } },
  { id: "talent-30",     cat: "Talents",     name: "Maître des talents",     desc: "Débloque les 30 talents.",                   kind: "talents",     n: 30,  rarity: "legendary", item: { name: "Sève du monde",           icon: "tree" } }
];
RPG.ACH_CATEGORIES = ["Débuts", "Régularité", "Combat", "Progression", "Talents"];
