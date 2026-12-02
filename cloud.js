// cloud.js — Authentification Google, synchronisation temps réel Firestore & Coach IA
import { initializeApp } from "./vendor/firebase/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "./vendor/firebase/firebase-auth.js";
import {
  getFirestore,
  doc,
  collection,
  query,
  where,
  getDoc,
  getDocs,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  writeBatch,
  serverTimestamp
} from "./vendor/firebase/firebase-firestore.js";

const OperationType = {
  CREATE: "create",
  UPDATE: "update",
  DELETE: "delete",
  LIST: "list",
  GET: "get",
  WRITE: "write"
};

const LAST_UID_KEY = "liferpg.cloudUid";
const ADMIN_EMAIL = "nzuenzuekjjosueexo@gmail.com";

let app = null;
let auth = null;
let db = null;
let config = null;

let currentUser = null;
let accountMeta = {
  plan: "free",
  trialUsed: false,
  trialStartedAt: null,
  proExpiresAt: null,
  redeemedCodeHash: null,
  aiCallsToday: 0,
  aiLastDay: null
};
let publicConfig = {
  aiConfigured: true,
  checkoutUrl: "",
  priceLabel: "",
  momoAirtel: "",
  momoMoov: "",
  contactUrl: ""
};
let syncStatus = "local"; // "local" | "syncing" | "synced" | "offline" | "error" | "conflict"
let lastSyncAt = null;
let lastErrorMsg = "";
let unsubscribes = [];
let mergePending = null;
let suppressLocalPush = false;
let pushTimer = null;
let knownQuestIds = new Set();
let knownRewardIds = new Set();
let remoteCache = { profile: null, quests: [], shopRewards: [] };
let readyPromise = null;

const listeners = [];

function emit() {
  const snap = getStatus();
  listeners.forEach(fn => {
    try { fn(snap); } catch (e) { console.warn(e); }
  });
}

function handleFirestoreError(error, operationType, path) {
  const user = auth && auth.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user ? user.uid : null,
      email: user ? user.email : null,
      emailVerified: user ? user.emailVerified : null,
      isAnonymous: user ? user.isAnonymous : null,
      tenantId: user ? user.tenantId : null,
      providerInfo: (user && user.providerData ? user.providerData : []).map(p => ({
        providerId: p.providerId,
        email: p.email
      }))
    },
    operationType: operationType,
    path: path
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function setSyncState(status, msg) {
  syncStatus = status;
  if (status === "synced") lastSyncAt = new Date().toISOString();
  if (msg !== undefined) lastErrorMsg = msg;
  emit();
}

function isAdmin() {
  return Boolean(currentUser && currentUser.emailVerified && currentUser.email === ADMIN_EMAIL);
}

function isProActive(meta) {
  const m = meta || accountMeta;
  if (!m) return false;
  if (m.plan === "pro") {
    if (!m.proExpiresAt) return true;
    const expMs = Date.parse(m.proExpiresAt);
    return isFinite(expMs) && expMs > Date.now();
  }
  if (m.plan === "pro_trial" && m.trialStartedAt) {
    const startMs = Date.parse(m.trialStartedAt);
    if (isFinite(startMs) && (Date.now() - startMs) < 14 * 86400000) return true;
  }
  return false;
}

function trialDaysLeft(meta) {
  const m = meta || accountMeta;
  if (!m || m.plan !== "pro_trial" || !m.trialStartedAt) return 0;
  const startMs = Date.parse(m.trialStartedAt);
  if (!isFinite(startMs)) return 0;
  return Math.max(0, Math.ceil((14 * 86400000 - (Date.now() - startMs)) / 86400000));
}

function proDaysLeft(meta) {
  const m = meta || accountMeta;
  if (!m || m.plan !== "pro" || !m.proExpiresAt) return null;
  const expMs = Date.parse(m.proExpiresAt);
  if (!isFinite(expMs)) return 0;
  return Math.max(0, Math.ceil((expMs - Date.now()) / 86400000));
}

function getStatus() {
  return {
    configured: Boolean(db && auth),
    user: currentUser
      ? {
          uid: currentUser.uid,
          email: currentUser.email || "",
          displayName: currentUser.displayName || "",
          photoURL: currentUser.photoURL || "",
          emailVerified: Boolean(currentUser.emailVerified)
        }
      : null,
    isAdmin: isAdmin(),
    account: Object.assign({}, accountMeta),
    isPro: isProActive(accountMeta),
    trialDaysLeft: trialDaysLeft(accountMeta),
    proDaysLeft: proDaysLeft(accountMeta),
    syncStatus: syncStatus,
    lastSyncAt: lastSyncAt,
    lastErrorMsg: lastErrorMsg,
    publicConfig: Object.assign({}, publicConfig),
    mergePending: mergePending
  };
}

function sliceRecentMap(obj, maxKeys) {
  const out = {};
  if (!obj || typeof obj !== "object") return out;
  const keys = Object.keys(obj).sort();
  const kept = keys.slice(-maxKeys);
  kept.forEach(k => { out[k] = obj[k]; });
  return out;
}

function buildProfilePayload(state, uid, isCreate) {
  const p = state.player || {};
  const av = p.avatar || {};
  const cos = p.cosmetics || {};
  const days = sliceRecentMap(state.days, 365);
  const stats = {};
  (window.RPG ? RPG.STATS : []).forEach(d => {
    const src = (state.stats && state.stats[d.id]) || {};
    stats[d.id] = { xp: Math.max(0, Math.floor(Number(src.xp) || 0)), level: Math.max(1, Math.floor(Number(src.level) || 1)) };
  });
  const payload = {
    name: String(p.name || "Joueur").slice(0, 24),
    xp: Math.max(0, Math.floor(Number(p.xp) || 0)),
    level: Math.max(1, Math.floor(Number(p.level) || 1)),
    hp: Math.max(0, Math.min(10000, Math.floor(Number(p.hp) || 0))),
    maxHp: Math.max(1, Math.min(10000, Math.floor(Number(p.maxHp) || 100))),
    gold: Math.max(0, Math.floor(Number(p.gold) || 0)),
    bestStreak: Math.max(0, Math.floor(Number(p.bestStreak) || 0)),
    classId: p.classId ? String(p.classId).slice(0, 24) : null,
    lastCheckedDay: /^\d{4}-\d{2}-\d{2}$/.test(String(p.lastCheckedDay)) ? p.lastCheckedDay : RPG.todayKey(),
    badge: p.badge ? String(p.badge).slice(0, 40) : null,
    avatar: {
      skin: Math.max(0, Math.floor(Number(av.skin) || 0)),
      hair: Math.max(0, Math.floor(Number(av.hair) || 0)),
      color: Math.max(0, Math.floor(Number(av.color) || 0)),
      frame: String(cos.frame || "default").slice(0, 24),
      acc: String(cos.acc || "none").slice(0, 24),
      nameplate: String(cos.nameplate || "none").slice(0, 24),
      profileFx: String(cos.profileFx || "none").slice(0, 24),
      themeSkin: String(cos.themeSkin || "studio").slice(0, 24)
    },
    stats: stats,
    unlockedCosmetics: Array.isArray(p.unlockedCosmetics) ? p.unlockedCosmetics.slice(0, 60).map(x => String(x)) : [],
    talents: Array.isArray(state.talents) ? state.talents.slice(0, 40).map(x => String(x)) : [],
    achievements: Array.isArray(state.achievements) ? state.achievements.slice(0, 60) : [],
    loot: Array.isArray(state.loot) ? state.loot.slice(0, 100) : [],
    boss: state.boss || null,
    bossLog: Array.isArray(state.bossLog) ? state.bossLog.slice(-52) : [],
    arena: state.arena || { day: null, fought: {}, wins: 0, losses: 0, log: [] },
    days: days,
    flags: { onboarded: Boolean(state.flags && state.flags.onboarded) },
    updatedAt: serverTimestamp()
  };
  if (isCreate) {
    payload.ownerId = uid;
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

function buildQuestPayload(q, uid, isCreate) {
  const validRecs = ["daily", "weekdays", "custom", "once"];
  const rec = validRecs.indexOf(q.recurrence) >= 0 ? q.recurrence : "daily";
  const payload = {
    title: String(q.title || "").trim().slice(0, 60),
    stat: String(q.stat || "force"),
    difficulty: String(q.difficulty || "moyen"),
    recurrence: rec,
    daysOfWeek: rec === "custom" && Array.isArray(q.daysOfWeek) ? q.daysOfWeek.slice(0, 7).map(n => Math.floor(Number(n) || 0)) : [],
    done: sliceRecentMap(q.done, 365),
    archived: Boolean(q.archived),
    clientCreatedAt: String(q.createdAt || new Date().toISOString()).slice(0, 40),
    updatedAt: serverTimestamp()
  };
  if (isCreate) {
    payload.ownerId = uid;
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

function buildRewardPayload(rw, uid, isCreate) {
  const payload = {
    title: String(rw.title || "").trim().slice(0, 60),
    note: String(rw.note || "").trim().slice(0, 120),
    cost: Math.min(10000, Math.max(5, Math.floor(Number(rw.cost) || 40))),
    icon: String(rw.icon || "star").slice(0, 24),
    redeemedCount: Math.min(9999, Math.max(0, Math.floor(Number(rw.redeemedCount) || 0))),
    lastRedeemedAt: rw.lastRedeemedAt ? String(rw.lastRedeemedAt).slice(0, 40) : null,
    updatedAt: serverTimestamp()
  };
  if (isCreate) {
    payload.ownerId = uid;
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

function reconstructStateFromRemote(profileDoc, questDocs, rewardDocs) {
  const p = profileDoc || {};
  const av = p.avatar || {};
  return {
    version: RPG.VERSION,
    player: {
      name: p.name || "Joueur",
      level: p.level || 1,
      xp: p.xp || 0,
      hp: p.hp !== undefined ? p.hp : 100,
      maxHp: p.maxHp || 100,
      gold: p.gold || 0,
      bestStreak: p.bestStreak || 0,
      classId: p.classId || null,
      lastCheckedDay: p.lastCheckedDay || RPG.todayKey(),
      badge: p.badge || null,
      avatar: { skin: av.skin, hair: av.hair, color: av.color },
      cosmetics: {
        frame: av.frame || "default",
        acc: av.acc || "none",
        nameplate: av.nameplate || "none",
        profileFx: av.profileFx || "none",
        themeSkin: av.themeSkin || "studio"
      },
      unlockedCosmetics: Array.isArray(p.unlockedCosmetics) ? p.unlockedCosmetics : []
    },
    stats: p.stats || {},
    quests: (questDocs || []).map(q => ({
      id: q.id,
      title: q.title,
      stat: q.stat,
      difficulty: q.difficulty,
      recurrence: q.recurrence || "daily",
      daysOfWeek: Array.isArray(q.daysOfWeek) ? q.daysOfWeek : [],
      done: q.done || {},
      archived: Boolean(q.archived),
      createdAt: q.clientCreatedAt || new Date().toISOString()
    })),
    shopRewards: (rewardDocs || []).map(rw => ({
      id: rw.id,
      title: rw.title,
      note: rw.note || "",
      cost: rw.cost,
      icon: rw.icon || "star",
      redeemedCount: rw.redeemedCount || 0,
      lastRedeemedAt: rw.lastRedeemedAt || null
    })),
    boss: p.boss || null,
    bossLog: Array.isArray(p.bossLog) ? p.bossLog : [],
    talents: Array.isArray(p.talents) ? p.talents : [],
    achievements: Array.isArray(p.achievements) ? p.achievements : [],
    loot: Array.isArray(p.loot) ? p.loot : [],
    arena: p.arena || { day: null, fought: {}, wins: 0, losses: 0, log: [] },
    days: p.days || {},
    flags: p.flags || { onboarded: true }
  };
}

function applyRemoteSnapshot() {
  if (!remoteCache.profile || !window.RPG) return;
  const reconstructed = reconstructStateFromRemote(remoteCache.profile, remoteCache.quests, remoteCache.shopRewards);
  suppressLocalPush = true;
  try {
    RPG.applyCloudSnapshot(reconstructed);
  } finally {
    suppressLocalPush = false;
  }
}

function clearListeners() {
  unsubscribes.forEach(fn => { try { fn(); } catch (e) {} });
  unsubscribes = [];
}

function attachRealtimeListeners(uid) {
  clearListeners();
  const profilePath = `users/${uid}/profile/main`;
  const questsPath = `users/${uid}/quests`;
  const rewardsPath = `users/${uid}/shopRewards`;
  const accountPath = `users/${uid}/private/account`;

  const uProfile = onSnapshot(
    doc(db, "users", uid, "profile", "main"),
    snap => {
      if (snap.exists()) {
        remoteCache.profile = snap.data();
        if (!snap.metadata.hasPendingWrites && !mergePending) {
          applyRemoteSnapshot();
        }
        setSyncState(snap.metadata.hasPendingWrites ? "syncing" : "synced", "");
      }
    },
    err => {
      setSyncState("error", "Erreur de lecture du profil cloud.");
      handleFirestoreError(err, OperationType.GET, profilePath);
    }
  );

  const qQuests = query(collection(db, "users", uid, "quests"), where("ownerId", "==", uid));
  const uQuests = onSnapshot(
    qQuests,
    snap => {
      const rows = [];
      knownQuestIds = new Set();
      snap.forEach(d => {
        knownQuestIds.add(d.id);
        rows.push(Object.assign({ id: d.id }, d.data()));
      });
      remoteCache.quests = rows;
      if (!snap.metadata.hasPendingWrites && !mergePending && remoteCache.profile) {
        applyRemoteSnapshot();
      }
      setSyncState(snap.metadata.hasPendingWrites ? "syncing" : "synced", "");
    },
    err => {
      setSyncState("error", "Erreur de synchronisation des quêtes.");
      handleFirestoreError(err, OperationType.LIST, questsPath);
    }
  );

  const qRewards = query(collection(db, "users", uid, "shopRewards"), where("ownerId", "==", uid));
  const uRewards = onSnapshot(
    qRewards,
    snap => {
      const rows = [];
      knownRewardIds = new Set();
      snap.forEach(d => {
        knownRewardIds.add(d.id);
        rows.push(Object.assign({ id: d.id }, d.data()));
      });
      remoteCache.shopRewards = rows;
      if (!snap.metadata.hasPendingWrites && !mergePending && remoteCache.profile) {
        applyRemoteSnapshot();
      }
      setSyncState(snap.metadata.hasPendingWrites ? "syncing" : "synced", "");
    },
    err => {
      setSyncState("error", "Erreur de synchronisation de la boutique.");
      handleFirestoreError(err, OperationType.LIST, rewardsPath);
    }
  );

  const uAccount = onSnapshot(
    doc(db, "users", uid, "private", "account"),
    snap => {
      if (snap.exists()) {
        accountMeta = Object.assign(
          {
            plan: "free",
            trialUsed: false,
            trialStartedAt: null,
            proExpiresAt: null,
            redeemedCodeHash: null,
            aiCallsToday: 0,
            aiLastDay: null
          },
          snap.data()
        );
        emit();
      }
    },
    err => {
      handleFirestoreError(err, OperationType.GET, accountPath);
    }
  );

  unsubscribes.push(uProfile, uQuests, uRewards, uAccount);
}

async function ensureAccountDoc(uid) {
  const path = `users/${uid}/private/account`;
  const ref = doc(db, "users", uid, "private", "account");
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        plan: "free",
        trialUsed: false,
        trialStartedAt: null,
        proExpiresAt: null,
        redeemedCodeHash: null,
        aiCallsToday: 0,
        aiLastDay: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      accountMeta = {
        plan: "free",
        trialUsed: false,
        trialStartedAt: null,
        proExpiresAt: null,
        redeemedCodeHash: null,
        aiCallsToday: 0,
        aiLastDay: null
      };
    } else {
      accountMeta = Object.assign({}, accountMeta, snap.data());
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

async function uploadFullState(state, uid) {
  setSyncState("syncing", "");
  const profileRef = doc(db, "users", uid, "profile", "main");
  const profilePath = `users/${uid}/profile/main`;
  try {
    const existingProfile = await getDoc(profileRef);
    if (existingProfile.exists()) {
      await updateDoc(profileRef, buildProfilePayload(state, uid, false));
    } else {
      await setDoc(profileRef, buildProfilePayload(state, uid, true));
    }
  } catch (err) {
    setSyncState("error", "Impossible d'envoyer le profil vers le cloud.");
    handleFirestoreError(err, OperationType.WRITE, profilePath);
  }

  // Synchronise les quêtes par lots
  const questsColPath = `users/${uid}/quests`;
  try {
    const snap = await getDocs(query(collection(db, "users", uid, "quests"), where("ownerId", "==", uid)));
    const existingIds = new Set();
    snap.forEach(d => existingIds.add(d.id));
    const localIds = new Set((state.quests || []).map(q => q.id));

    const batch = writeBatch(db);
    (state.quests || []).forEach(q => {
      const ref = doc(db, "users", uid, "quests", q.id);
      if (existingIds.has(q.id)) batch.update(ref, buildQuestPayload(q, uid, false));
      else batch.set(ref, buildQuestPayload(q, uid, true));
    });
    existingIds.forEach(id => {
      if (!localIds.has(id)) batch.delete(doc(db, "users", uid, "quests", id));
    });
    await batch.commit();
    knownQuestIds = localIds;
  } catch (err) {
    setSyncState("error", "Impossible d'envoyer les quêtes vers le cloud.");
    handleFirestoreError(err, OperationType.WRITE, questsColPath);
  }

  // Synchronise les récompenses boutique
  const rewardsColPath = `users/${uid}/shopRewards`;
  try {
    const snap = await getDocs(query(collection(db, "users", uid, "shopRewards"), where("ownerId", "==", uid)));
    const existingIds = new Set();
    snap.forEach(d => existingIds.add(d.id));
    const localIds = new Set((state.shopRewards || []).map(r => r.id));

    const batch = writeBatch(db);
    (state.shopRewards || []).forEach(r => {
      const ref = doc(db, "users", uid, "shopRewards", r.id);
      if (existingIds.has(r.id)) batch.update(ref, buildRewardPayload(r, uid, false));
      else batch.set(ref, buildRewardPayload(r, uid, true));
    });
    existingIds.forEach(id => {
      if (!localIds.has(id)) batch.delete(doc(db, "users", uid, "shopRewards", id));
    });
    await batch.commit();
    knownRewardIds = localIds;
  } catch (err) {
    setSyncState("error", "Impossible d'envoyer la boutique vers le cloud.");
    handleFirestoreError(err, OperationType.WRITE, rewardsColPath);
  }

  try { localStorage.setItem(LAST_UID_KEY, uid); } catch (e) {}
  setSyncState("synced", "");
}

function hasMeaningfulProgress(s) {
  if (!s) return false;
  return (s.quests && s.quests.length > 0) ||
    (s.player && (s.player.xp > 0 || s.player.gold > 0)) ||
    (s.shopRewards && s.shopRewards.length > 0) ||
    (s.days && Object.keys(s.days).length > 0);
}

async function handleSignedInUser(user) {
  currentUser = user;
  const uid = user.uid;
  setSyncState("syncing", "");

  await ensureAccountDoc(uid);

  let profSnap = null;
  let questDocs = [];
  let rewardDocs = [];

  try {
    profSnap = await getDoc(doc(db, "users", uid, "profile", "main"));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}/profile/main`);
  }

  try {
    const qs = await getDocs(query(collection(db, "users", uid, "quests"), where("ownerId", "==", uid)));
    qs.forEach(d => questDocs.push(Object.assign({ id: d.id }, d.data())));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/quests`);
  }

  try {
    const rs = await getDocs(query(collection(db, "users", uid, "shopRewards"), where("ownerId", "==", uid)));
    rs.forEach(d => rewardDocs.push(Object.assign({ id: d.id }, d.data())));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/shopRewards`);
  }

  remoteCache = {
    profile: profSnap.exists() ? profSnap.data() : null,
    quests: questDocs,
    shopRewards: rewardDocs
  };
  knownQuestIds = new Set(questDocs.map(q => q.id));
  knownRewardIds = new Set(rewardDocs.map(r => r.id));

  const localState = window.RPG ? RPG.state : null;
  const localHas = hasMeaningfulProgress(localState);
  let lastUid = "";
  try { lastUid = localStorage.getItem(LAST_UID_KEY) || ""; } catch (e) {}

  if (!remoteCache.profile) {
    // Nouveau compte cloud : on envoie la partie locale automatiquement
    await uploadFullState(localState || RPG.newState(), uid);
    attachRealtimeListeners(uid);
  } else if (!localHas || lastUid === uid) {
    // Même appareil ou session locale vierge : le cloud hydrate directement
    applyRemoteSnapshot();
    try { localStorage.setItem(LAST_UID_KEY, uid); } catch (e) {}
    attachRealtimeListeners(uid);
    setSyncState("synced", "");
  } else {
    // Conflit : partie locale ET compte cloud déjà existants -> demande de choix explicite à l'utilisateur
    const cloudPreview = reconstructStateFromRemote(remoteCache.profile, questDocs, rewardDocs);
    mergePending = {
      local: {
        name: localState.player.name,
        level: RPG.levelInfo(localState.player.xp).level,
        xp: localState.player.xp,
        gold: localState.player.gold || 0,
        questsCount: (localState.quests || []).length
      },
      cloud: {
        name: cloudPreview.player.name,
        level: RPG.levelInfo(cloudPreview.player.xp).level,
        xp: cloudPreview.player.xp,
        gold: cloudPreview.player.gold || 0,
        questsCount: cloudPreview.quests.length
      }
    };
    setSyncState("conflict", "");
  }
}

async function resolveMerge(choice) {
  if (!currentUser || !mergePending) return;
  const uid = currentUser.uid;
  const localState = RPG.state;
  const cloudState = RPG.migrate(reconstructStateFromRemote(remoteCache.profile, remoteCache.quests, remoteCache.shopRewards));

  mergePending = null;
  if (choice === "cloud") {
    applyRemoteSnapshot();
    try { localStorage.setItem(LAST_UID_KEY, uid); } catch (e) {}
    attachRealtimeListeners(uid);
    setSyncState("synced", "");
    return;
  }

  if (choice === "merge") {
    // Fusion prudente : garde les meilleures stats/XP/Or et réunit les quêtes + récompenses uniques
    const merged = JSON.parse(JSON.stringify(cloudState.player.xp >= localState.player.xp ? cloudState : localState));
    merged.player.gold = Math.max(cloudState.player.gold || 0, localState.player.gold || 0);
    merged.player.bestStreak = Math.max(cloudState.player.bestStreak || 0, localState.player.bestStreak || 0);
    const cosSet = new Set([...(cloudState.player.unlockedCosmetics || []), ...(localState.player.unlockedCosmetics || [])]);
    merged.player.unlockedCosmetics = Array.from(cosSet);

    const qTitles = new Set((merged.quests || []).map(q => q.title.toLowerCase()));
    const otherQuests = (cloudState.player.xp >= localState.player.xp ? localState.quests : cloudState.quests) || [];
    otherQuests.forEach(q => {
      if (!qTitles.has(q.title.toLowerCase())) {
        merged.quests.push(q);
        qTitles.add(q.title.toLowerCase());
      }
    });

    const rwTitles = new Set((merged.shopRewards || []).map(r => r.title.toLowerCase()));
    const otherRewards = (cloudState.player.xp >= localState.player.xp ? localState.shopRewards : cloudState.shopRewards) || [];
    otherRewards.forEach(r => {
      if (!rwTitles.has(r.title.toLowerCase())) {
        merged.shopRewards.push(r);
        rwTitles.add(r.title.toLowerCase());
      }
    });

    suppressLocalPush = true;
    try { RPG.applyCloudSnapshot(merged); } finally { suppressLocalPush = false; }
  }

  // "local" ou "merge" : pousse la partie active vers Firestore
  await uploadFullState(RPG.state, uid);
  attachRealtimeListeners(uid);
}

async function pushIncremental(state, opts) {
  if (!currentUser || !db || suppressLocalPush || mergePending) return;
  const uid = currentUser.uid;
  setSyncState("syncing", "");

  if (opts && opts.fullSync) {
    await uploadFullState(state, uid);
    return;
  }

  try {
    const profileRef = doc(db, "users", uid, "profile", "main");
    await updateDoc(profileRef, buildProfilePayload(state, uid, false));
  } catch (err) {
    setSyncState("error", "Échec de sauvegarde du profil cloud.");
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/profile/main`);
  }

  if (opts && opts.changedQuestId) {
    const q = (state.quests || []).find(x => x.id === opts.changedQuestId);
    if (q) {
      const qPath = `users/${uid}/quests/${q.id}`;
      try {
        const ref = doc(db, "users", uid, "quests", q.id);
        if (knownQuestIds.has(q.id)) {
          await updateDoc(ref, buildQuestPayload(q, uid, false));
        } else {
          await setDoc(ref, buildQuestPayload(q, uid, true));
          knownQuestIds.add(q.id);
        }
      } catch (err) {
        setSyncState("error", "Échec de sauvegarde d'une quête.");
        handleFirestoreError(err, OperationType.WRITE, qPath);
      }
    }
  }

  if (opts && opts.deletedQuestId) {
    const qId = opts.deletedQuestId;
    try {
      await deleteDoc(doc(db, "users", uid, "quests", qId));
      knownQuestIds.delete(qId);
    } catch (err) {
      setSyncState("error", "Échec de suppression d'une quête.");
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/quests/${qId}`);
    }
  }

  if (opts && opts.changedRewardId) {
    const rw = (state.shopRewards || []).find(x => x.id === opts.changedRewardId);
    if (rw) {
      const rPath = `users/${uid}/shopRewards/${rw.id}`;
      try {
        const ref = doc(db, "users", uid, "shopRewards", rw.id);
        if (knownRewardIds.has(rw.id)) {
          await updateDoc(ref, buildRewardPayload(rw, uid, false));
        } else {
          await setDoc(ref, buildRewardPayload(rw, uid, true));
          knownRewardIds.add(rw.id);
        }
      } catch (err) {
        setSyncState("error", "Échec de sauvegarde d'une récompense.");
        handleFirestoreError(err, OperationType.WRITE, rPath);
      }
    }
  }

  if (opts && opts.deletedRewardId) {
    const rId = opts.deletedRewardId;
    try {
      await deleteDoc(doc(db, "users", uid, "shopRewards", rId));
      knownRewardIds.delete(rId);
    } catch (err) {
      setSyncState("error", "Échec de suppression d'une récompense.");
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/shopRewards/${rId}`);
    }
  }

  setSyncState("synced", "");
}

function schedulePush(state, opts) {
  if (!currentUser || suppressLocalPush || mergePending) return;
  if (opts && (opts.changedQuestId || opts.deletedQuestId || opts.changedRewardId || opts.deletedRewardId || opts.fullSync)) {
    pushIncremental(state, opts).catch(err => console.warn(err));
    return;
  }
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushIncremental(state, {}).catch(err => console.warn(err));
  }, 350);
}

async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Veuillez vérifier votre configuration Firebase : client hors-ligne.");
      setSyncState("offline", "Hors-ligne · modifications enregistrées localement.");
    }
  }
}

async function init() {
  if (readyPromise) return readyPromise;
  readyPromise = (async () => {
    try {
      const pubRes = await fetch("./api/config/public").catch(() => null);
      if (pubRes && pubRes.ok) {
        publicConfig = await pubRes.json();
      }
    } catch (e) {}

    try {
      const cfgRes = await fetch("./firebase-applet-config.json");
      if (!cfgRes.ok) {
        setSyncState("local", "");
        return;
      }
      config = await cfgRes.json();
      app = initializeApp(config);
      auth = getAuth(app);
      db = config.firestoreDatabaseId
        ? getFirestore(app, config.firestoreDatabaseId)
        : getFirestore(app);

      await testConnection();

      if (window.RPG && RPG.setCloudHook) {
        RPG.setCloudHook(schedulePush);
      }

      onAuthStateChanged(auth, user => {
        clearListeners();
        mergePending = null;
        if (!user) {
          currentUser = null;
          accountMeta = {
            plan: "free",
            trialUsed: false,
            trialStartedAt: null,
            proExpiresAt: null,
            redeemedCodeHash: null,
            aiCallsToday: 0,
            aiLastDay: null
          };
          setSyncState("local", "");
          return;
        }
        handleSignedInUser(user).catch(err => {
          console.error(err);
          setSyncState("error", "Erreur de connexion cloud.");
        });
      });

      emit();
    } catch (err) {
      console.warn("Initialisation cloud impossible :", err);
      setSyncState("local", "");
    }
  })();
  return readyPromise;
}

async function signInWithGoogle() {
  await init();
  if (!auth) throw new Error("Service d'authentification indisponible.");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const cred = await signInWithPopup(auth, provider);
  if (cred && cred.user && !cred.user.emailVerified) {
    await signOut(auth);
    throw new Error("Ton adresse e-mail Google doit être vérifiée.");
  }
  return cred.user;
}

async function signOutUser() {
  if (!auth) return;
  clearListeners();
  mergePending = null;
  await signOut(auth);
}

async function activateTrial() {
  if (!currentUser || !db) throw new Error("Connecte-toi d'abord avec Google pour activer l'essai Pro.");
  if (accountMeta.trialUsed || isProActive(accountMeta) || accountMeta.plan === "pro_trial") {
    throw new Error("L'essai gratuit de 14 jours a déjà été utilisé sur ce compte.");
  }
  const path = `users/${currentUser.uid}/private/account`;
  try {
    await updateDoc(doc(db, "users", currentUser.uid, "private", "account"), {
      plan: "pro_trial",
      trialUsed: true,
      trialStartedAt: new Date().toISOString(),
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

function normalizeProCode(rawCode) {
  return String(rawCode || "").trim().toUpperCase().replace(/\s+/g, "");
}

async function sha256Hex(input) {
  if (!window.crypto || !window.crypto.subtle) {
    throw new Error("Navigateur incompatible avec le chiffrement sécurisé (HTTPS requis).");
  }
  const bytes = new TextEncoder().encode(input);
  const digest = await window.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

function generateVoucherCode() {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const rnd = new Uint8Array(10);
  window.crypto.getRandomValues(rnd);
  let p1 = "";
  let p2 = "";
  for (let i = 0; i < 5; i++) p1 += alphabet[rnd[i] % alphabet.length];
  for (let i = 5; i < 10; i++) p2 += alphabet[rnd[i] % alphabet.length];
  return "LRPG-" + p1 + "-" + p2;
}

async function redeemProCode(rawCode) {
  if (!currentUser || !db || !currentUser.emailVerified) {
    throw new Error("Connecte-toi d'abord avec un compte Google vérifié pour activer un Pass Pro.");
  }
  const normalized = normalizeProCode(rawCode);
  if (normalized.length < 8 || normalized.length > 40) {
    throw new Error("Entre un code Pass Pro valide (ex. LRPG-XXXXX-XXXXX).");
  }
  const codeHash = await sha256Hex(normalized);
  const codePath = `proCodes/${codeHash}`;
  const codeRef = doc(db, "proCodes", codeHash);

  let snap;
  try {
    snap = await getDoc(codeRef);
  } catch (err) {
    if (err && err.code === "permission-denied") {
      throw new Error("Ce code Pass Pro est invalide ou a déjà été utilisé.");
    }
    handleFirestoreError(err, OperationType.GET, codePath);
  }

  if (!snap || !snap.exists()) {
    throw new Error("Code Pass Pro introuvable. Vérifie la saisie.");
  }
  const voucher = snap.data();
  if (voucher.status !== "unused") {
    throw new Error("Ce code Pass Pro a déjà été utilisé.");
  }

  const days = Math.max(0, Math.min(36500, Math.floor(Number(voucher.durationDays) || 0)));
  let nextExpiresAt = null;
  if (days > 0) {
    const existingExp = accountMeta && accountMeta.plan === "pro" && accountMeta.proExpiresAt
      ? Date.parse(accountMeta.proExpiresAt)
      : 0;
    const baseMs = isFinite(existingExp) && existingExp > Date.now() ? existingExp : Date.now();
    nextExpiresAt = new Date(baseMs + days * 86400000).toISOString();
  }

  const batch = writeBatch(db);
  batch.update(codeRef, {
    status: "used",
    redeemedBy: currentUser.uid,
    redeemedAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  batch.update(doc(db, "users", currentUser.uid, "private", "account"), {
    plan: "pro",
    proExpiresAt: nextExpiresAt,
    redeemedCodeHash: codeHash,
    updatedAt: serverTimestamp()
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, codePath);
  }
  return { durationDays: days, proExpiresAt: nextExpiresAt, label: voucher.label };
}

async function createProCode({ durationDays, label }) {
  if (!isAdmin() || !db) {
    throw new Error("Action réservée à l'administrateur.");
  }
  const days = Math.max(0, Math.min(36500, Math.floor(Number(durationDays) || 0)));
  const cleanLabel = String(label || (days === 0 ? "Pass Pro à vie" : `Pass Pro ${days} jours`)).trim().slice(0, 60);
  if (!cleanLabel) throw new Error("Ajoute un libellé pour ce Pass Pro.");

  const code = generateVoucherCode();
  const codeHash = await sha256Hex(code);
  const path = `proCodes/${codeHash}`;
  try {
    await setDoc(doc(db, "proCodes", codeHash), {
      codeHash: codeHash,
      label: cleanLabel,
      durationDays: days,
      status: "unused",
      createdByEmail: currentUser.email,
      redeemedBy: null,
      redeemedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
  return { code: code, codeHash: codeHash, durationDays: days, label: cleanLabel };
}

async function listProCodes() {
  if (!isAdmin() || !db) return [];
  const path = "proCodes";
  try {
    const q = query(collection(db, "proCodes"), where("createdByEmail", "==", ADMIN_EMAIL));
    const snap = await getDocs(q);
    const items = [];
    snap.forEach(d => items.push(Object.assign({ id: d.id }, d.data())));
    items.sort((a, b) => {
      const am = a.createdAt && typeof a.createdAt.toMillis === "function" ? a.createdAt.toMillis() : 0;
      const bm = b.createdAt && typeof b.createdAt.toMillis === "function" ? b.createdAt.toMillis() : 0;
      return bm - am;
    });
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

async function revokeProCode(codeHash) {
  if (!isAdmin() || !db) throw new Error("Action réservée à l'administrateur.");
  const path = `proCodes/${codeHash}`;
  try {
    await deleteDoc(doc(db, "proCodes", codeHash));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

async function setAdminSelfPro(active) {
  if (!isAdmin() || !db) throw new Error("Action réservée à l'administrateur.");
  const path = `users/${currentUser.uid}/private/account`;
  try {
    await updateDoc(doc(db, "users", currentUser.uid, "private", "account"), {
      plan: active ? "pro" : "free",
      proExpiresAt: null,
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

async function forceSyncNow() {
  if (!currentUser || !window.RPG) throw new Error("Connecte-toi avec Google pour synchroniser.");
  await uploadFullState(RPG.state, currentUser.uid);
}

async function askAiCoach({ mode, goalText }) {
  if (!currentUser || !auth || !auth.currentUser) {
    throw new Error("Connecte-toi avec Google pour utiliser le Coach IA.");
  }
  const paymentsOn = !(window.Payments && !window.Payments.isEnabled());
  if (paymentsOn && !isProActive(accountMeta)) {
    const err = new Error("Le Coach IA fait partie de Life RPG Pro.");
    err.code = "PRO_REQUIRED";
    throw err;
  }

  const today = RPG.todayKey();
  const usedToday = accountMeta.aiLastDay === today ? (accountMeta.aiCallsToday || 0) : 0;
  if (usedToday >= 20) {
    throw new Error("Limite quotidienne du Coach IA atteinte (20 appels/jour).");
  }

  const token = await auth.currentUser.getIdToken();
  const s = RPG.state;
  const info = RPG.levelInfo(s.player.xp);
  const stats = {};
  RPG.STATS.forEach(d => { stats[d.id] = { level: s.stats[d.id].level, xp: s.stats[d.id].xp }; });
  const week = RPG.weekly(1)[0] || { xp: 0 };
  const boss = s.boss;

  const resp = await fetch("./api/ai/coach", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + token
    },
    body: JSON.stringify({
      mode: mode,
      goalText: goalText || "",
      playerName: s.player.name,
      level: info.level,
      streak: RPG.streak(),
      stats: stats,
      existingTitles: (s.quests || []).filter(q => !q.archived).map(q => q.title),
      bossName: boss ? boss.name : "",
      bossHpPct: boss && boss.maxHp > 0 ? Math.round((boss.hp / boss.maxHp) * 100) : 0,
      weekXp: week.xp || 0
    })
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || "Le Coach IA n'a pas pu répondre.");
  }

  // Enregistre le compteur journalier dans Firestore
  const accPath = `users/${currentUser.uid}/private/account`;
  try {
    await updateDoc(doc(db, "users", currentUser.uid, "private", "account"), {
      aiCallsToday: Math.min(100, usedToday + 1),
      aiLastDay: today,
      updatedAt: serverTimestamp()
    });
  } catch (err) {
    console.warn("Compteur IA non mis à jour :", err.message);
  }

  return data;
}

window.Cloud = {
  init,
  getStatus,
  onChange: fn => { if (typeof fn === "function") { listeners.push(fn); fn(getStatus()); } },
  signInWithGoogle,
  signOut: signOutUser,
  resolveMerge,
  activateTrial,
  redeemProCode,
  createProCode,
  listProCodes,
  revokeProCode,
  setAdminSelfPro,
  isAdmin,
  forceSyncNow,
  askAiCoach,
  isPro: () => isProActive(accountMeta)
};

init();
