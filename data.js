// data.js — constantes et modèle de données (Life RPG v2)
window.RPG = window.RPG || {};

RPG.SAVE_KEY = "liferpg.save";
RPG.VERSION = 1;
RPG.MAX_IMPORT_BYTES = 20 * 1024 * 1024;
RPG.FREE_QUEST_LIMIT = 7;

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
      gold: 0,
      streak: 0,
      lastActiveDate: null,
      classId: null,
      lastCheckedDay: RPG.addDays(RPG.todayKey(), -1),
      bestStreak: 0,
      badge: null,
      avatar: { skin: 2, hair: 0, color: 1 },
      cosmetics: { frame: "default", acc: "none", nameplate: "none", profileFx: "none", themeSkin: "studio" },
      unlockedCosmetics: []
    },
    stats: stats,
    quests: [],
    shopRewards: [],
    boss: null,
    bossLog: [],
    talents: [],
    achievements: [],
    loot: [],
    flags: { onboarded: false },
    arena: { day: null, fought: {}, wins: 0, losses: 0, log: [] },
    days: {}
  };
};

// Progression & Économie d'Or
RPG.DIFFICULTIES = [
  { id: "facile",    label: "Facile",    xp: 10, gold: 5 },
  { id: "moyen",     label: "Moyen",     xp: 20, gold: 10 },
  { id: "difficile", label: "Difficile", xp: 40, gold: 20 }
];

RPG.GOLD_REWARDS = { facile: 5, moyen: 10, difficile: 20 };
RPG.PERFECT_DAY_GOLD = 15;
RPG.BOSS_GOLD_RATIO = 0.15;
RPG.ARENA_GOLD = { easy: 8, even: 15, hard: 25 };

RPG.RECURRENCES = [
  { id: "daily",    label: "Tous les jours" },
  { id: "weekdays", label: "Lun–Ven" },
  { id: "custom",   label: "Jours précis" },
  { id: "once",     label: "Ponctuelle" }
];
RPG.WEEK_DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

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

// Classes
RPG.CLASSES = [
  { id: "guerrier",  label: "Guerrier",  stat: "force",      desc: "Le corps d'abord : sport, effort, endurance." },
  { id: "erudit",    label: "Érudit",    stat: "intellect",  desc: "Apprendre, étudier, comprendre." },
  { id: "samourai",  label: "Samouraï",  stat: "discipline", desc: "Routine, constance, maîtrise de soi." },
  { id: "artisan",   label: "Artisan",   stat: "creativite", desc: "Construire, dessiner, composer." },
  { id: "gardien",   label: "Gardien",   stat: "vitalite",   desc: "Sommeil, nutrition, récupération." }
];
RPG.CLASS_MIN_XP = 100;
RPG.CLASS_BONUS = 0.10;
RPG.CLASS_SWITCH = 1.10;

// Quêtes d'exemple
RPG.PRESET_QUESTS = [
  { title: "Étudier 30 minutes",     stat: "intellect",  difficulty: "moyen",  recurrence: "daily" },
  { title: "10 minutes créatives",   stat: "creativite", difficulty: "facile", recurrence: "daily" },
  { title: "Sport 20 minutes",       stat: "force",      difficulty: "moyen",  recurrence: "weekdays" },
  { title: "Dormir avant minuit",    stat: "vitalite",   difficulty: "facile", recurrence: "daily" },
  { title: "Planifier demain",       stat: "discipline", difficulty: "facile", recurrence: "daily" }
];

// Boutique : Décorations, Accessoires, Plaques, Effets de profil & Thèmes Studio
RPG.COSMETICS = [
  // Décorations d'avatar (cadres animés & illustrés)
  { id: "frame-ember",    slot: "frame",     name: "Halo Braise",         desc: "Double anneau incandescent avec braises dérivantes.",   cost: 50,  proOnly: false, preview: "#F59E0B" },
  { id: "frame-aurora",   slot: "frame",     name: "Anneau Aurore",       desc: "Dégradé cyan-émeraude en rotation douce.",            cost: 90,  proOnly: false, preview: "#00D4FF" },
  { id: "frame-cat",      slot: "frame",     name: "Oreilles Chat Néon",  desc: "Oreilles stylisées et reflets félins autour du portrait.", cost: 110, proOnly: false, preview: "#F472B6" },
  { id: "frame-sakura",   slot: "frame",     name: "Fleurs de Lune",      desc: "Couronne de pétales lumineux posée sur le cadre.",     cost: 130, proOnly: false, preview: "#FDA4AF" },
  { id: "frame-obsidian", slot: "frame",     name: "Obsidienne Runique",  desc: "Contour violet sombre et runes scintillantes.",        cost: 140, proOnly: false, preview: "#A78BFA" },
  { id: "frame-fox",      slot: "frame",     name: "Renard de l'Aurore",  desc: "Oreilles argentées et queue enveloppante.",            cost: 150, proOnly: false, preview: "#E2E8F0" },
  { id: "frame-eclipse",  slot: "frame",     name: "Éclipse Totale",      desc: "Croissant lunaire et poussière d'étoiles.",            cost: 165, proOnly: false, preview: "#38BDF8" },
  { id: "frame-royal",    slot: "frame",     name: "Couronne Solaire",    desc: "Cadre Prestige doré avec gemme supérieure.",           cost: 200, proOnly: true,  preview: "#FBBF24" },

  // Accessoires du personnage
  { id: "acc-headphones", slot: "acc",       name: "Casque Focus",        desc: "Casque audio stylisé sur ton avatar.",                 cost: 65,  proOnly: false, preview: "#38BDF8" },
  { id: "acc-glasses",    slot: "acc",       name: "Lunettes Étoile",     desc: "Monture dorée lumineuse avec reflet d'éclat.",         cost: 85,  proOnly: false, preview: "#FBBF24" },
  { id: "acc-visor",      slot: "acc",       name: "Visière Cyber",       desc: "Lunettes néon futuristes translucides.",               cost: 110, proOnly: false, preview: "#00D4FF" },
  { id: "acc-kitsune",    slot: "acc",       name: "Masque Kitsune",      desc: "Demi-masque traditionnel posé sur le front.",          cost: 145, proOnly: false, preview: "#FB7185" },
  { id: "acc-crown",      slot: "acc",       name: "Diadème Doré",        desc: "Couronne miniature au sommet du portrait.",            cost: 170, proOnly: false, preview: "#FBBF24" },
  { id: "acc-wings",      slot: "acc",       name: "Ailes Astrales",      desc: "Ailes lumineuses déployées derrière ton héros.",       cost: 190, proOnly: false, preview: "#60A5FA" },
  { id: "acc-halo",       slot: "acc",       name: "Aura Stellaire",      desc: "Orbe lumineux flottant au-dessus du héros.",           cost: 240, proOnly: true,  preview: "#A78BFA" },

  // Plaques nominatives (bannière derrière ton nom & avatar)
  { id: "plate-wolf",     slot: "nameplate", name: "Esprit-Loup Nocturne",desc: "Sillage argenté et lueur nocturne sous ton nom.",      cost: 95,  proOnly: false, preview: "#94A3B8" },
  { id: "plate-ember",    slot: "nameplate", name: "Sillage de Braise",   desc: "Flux ambre et étincelles ardentes sur ta carte.",      cost: 120, proOnly: false, preview: "#F59E0B" },
  { id: "plate-aurora",   slot: "nameplate", name: "Ondée Aurore",        desc: "Vague cyan et émeraude fluide sur ta fiche.",          cost: 140, proOnly: false, preview: "#00D4FF" },
  { id: "plate-sakura",   slot: "nameplate", name: "Brise Florale",       desc: "Ruban rose étoilé animé par de légers pétales.",       cost: 160, proOnly: true,  preview: "#F472B6" },

  // Effets de profil (animations sur ta fiche Héros)
  { id: "fx-stars",       slot: "profileFx", name: "Pluie d'Étoiles",     desc: "Constellations scintillantes sur ta fiche Héros.",     cost: 130, proOnly: false, preview: "#38BDF8" },
  { id: "fx-butterflies", slot: "profileFx", name: "Valse des Papillons", desc: "Papillons lumineux traversant ta carte de profil.",    cost: 165, proOnly: false, preview: "#C084FC" },
  { id: "fx-flame",       slot: "profileFx", name: "Vengeance Écarlate",  desc: "Flammes graphiques encadrant le haut du profil.",      cost: 185, proOnly: false, preview: "#FB7185" },
  { id: "fx-petals",      slot: "profileFx", name: "Éclosion Florale",    desc: "Pétales tombant doucement sur ta carte de héros.",     cost: 210, proOnly: true,  preview: "#FDA4AF" },

  // Thèmes Studio (palette de toute l'application)
  { id: "skin-emerald",   slot: "themeSkin", name: "Studio Émeraude",     desc: "Reflets d'ambiance vert émeraude.",                    cost: 80,  proOnly: false, preview: "#10B981" },
  { id: "skin-crimson",   slot: "themeSkin", name: "Forge Rubis",         desc: "Reflets chaleureux ambre et rubis.",                   cost: 120, proOnly: false, preview: "#FB7185" },
  { id: "skin-midnight",  slot: "themeSkin", name: "Minuit Abyssal",      desc: "Contraste bleu nuit et indigo profond.",               cost: 150, proOnly: false, preview: "#3B82F6" },
  { id: "skin-amethyst",  slot: "themeSkin", name: "Nébuleuse Pro",       desc: "Ambiance studio améthyste & or.",                      cost: 180, proOnly: true,  preview: "#8B5CF6" }
];

RPG.PRESET_REWARDS = [
  { title: "1 épisode de série sans culpabilité", note: "Pause détente méritée",     cost: 40,  icon: "star" },
  { title: "Session jeu vidéo 45 min",           note: "Récompense après effort",   cost: 60,  icon: "sword" },
  { title: "Café ou douceur préférée",           note: "Petit plaisir du jour",     cost: 30,  icon: "flame" },
  { title: "Soirée cinéma ou restaurant",        note: "Grande récompense hebdo",   cost: 160, icon: "crown" }
];

RPG.CHALLENGE_PACKS = [
  {
    id: "pack-focus",
    name: "Sprint Focus 7 jours",
    desc: "3 habitudes pour couper les distractions et finir tes tâches clés.",
    proOnly: false,
    quests: [
      { title: "Bloc Deep Work 45 min sans téléphone", stat: "discipline", difficulty: "difficile", recurrence: "weekdays" },
      { title: "Zéro réseau social avant midi",        stat: "discipline", difficulty: "moyen",     recurrence: "daily" },
      { title: "Bilan écrit de 3 lignes le soir",     stat: "intellect",  difficulty: "facile",    recurrence: "daily" }
    ]
  },
  {
    id: "pack-vitalite",
    name: "Énergie & Sommeil",
    desc: "Routine physique et récupération pour recharger tes PV.",
    proOnly: true,
    quests: [
      { title: "Boire 1,5 L d'eau dans la journée",   stat: "vitalite",   difficulty: "facile",    recurrence: "daily" },
      { title: "Marche rapide ou gainage 25 min",     stat: "force",      difficulty: "moyen",     recurrence: "weekdays" },
      { title: "Couper les écrans 30 min avant lit",  stat: "vitalite",   difficulty: "moyen",     recurrence: "daily" }
    ]
  },
  {
    id: "pack-creator",
    name: "Créateur Régulier",
    desc: "Construis, apprends et publie chaque semaine.",
    proOnly: true,
    quests: [
      { title: "Produire 30 min sur un projet perso", stat: "creativite", difficulty: "difficile", recurrence: "weekdays" },
      { title: "Lire 15 pages d'un livre utile",      stat: "intellect",  difficulty: "moyen",     recurrence: "daily" },
      { title: "Noter 3 idées nouvelles",             stat: "creativite", difficulty: "facile",    recurrence: "daily" }
    ]
  }
];

// Séries et vie
RPG.STREAK_BONUS_PER_DAY = 0.02;
RPG.STREAK_BONUS_MAX = 0.20;
RPG.HP_LOSS = { facile: 3, moyen: 5, difficile: 8 };
RPG.HEAL_PER_QUEST = 5;
RPG.TIRED_MULT = 0.5;

// Boss hebdomadaire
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
RPG.BOSS_RATIO = 0.7;
RPG.BOSS_MIN_HP = 60;
RPG.BOSS_DEFAULT_DAILY = 40;
RPG.BOSS_REGEN = 0.08;
RPG.BOSS_REWARD_RATIO = 0.25;
RPG.BOSS_REWARD_HEAL = 20;

// Arbre de talents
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

// Succès et objets
RPG.RARITIES = [
  { id: "common",    label: "Commun" },
  { id: "rare",      label: "Rare" },
  { id: "epic",      label: "Épique" },
  { id: "legendary", label: "Légendaire" }
];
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
