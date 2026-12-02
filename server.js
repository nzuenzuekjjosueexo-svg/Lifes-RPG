const express = require("express");
const fs = require("fs");
const path = require("path");
const { GoogleGenAI, Type } = require("@google/genai");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";
const ROOT = __dirname;

let firebaseWebConfig = null;
try {
  const cfgPath = path.join(ROOT, "firebase-applet-config.json");
  if (fs.existsSync(cfgPath)) {
    firebaseWebConfig = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
  }
} catch (err) {
  console.warn("Impossible de lire firebase-applet-config.json :", err.message);
}

app.use(express.json({ limit: "64kb" }));

// Bloque l'accès HTTP aux fichiers sensibles, tests, scripts et fichiers cachés
const BLOCKED_EXACT = new Set([
  "/server.js",
  "/.env",
  "/.env.example",
  "/package.json",
  "/package-lock.json",
  "/bun.lock",
  "/firestore.rules",
  "/firebase-blueprint.json",
  "/security_spec.md",
  "/eslint.config.mjs",
  "/render.yaml",
  "/walkthrough.md",
  "/LISEZ-MOI.md",
  "/SUIVI-CAHIER-DES-CHARGES.md"
]);
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  const p = req.path || "/";
  if (
    BLOCKED_EXACT.has(p) ||
    p.startsWith("/.") ||
    p.startsWith("/scripts") ||
    p.startsWith("/tests")
  ) {
    return res.status(404).end();
  }
  next();
});

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}

const VALID_STATS = new Set(["force", "intellect", "discipline", "creativite", "vitalite"]);
const VALID_DIFFS = new Set(["facile", "moyen", "difficile"]);
const VALID_RECS = new Set(["daily", "weekdays", "once"]);
const AI_BURST_LIMIT = 6;
const AI_BURST_WINDOW_MS = 60 * 1000;
const AI_DAILY_LIMIT = 20;
const aiQuotaMap = new Map();

function utcDayKey() {
  return new Date().toISOString().slice(0, 10);
}

function checkAndConsumeAiQuota(uid) {
  const now = Date.now();
  const day = utcDayKey();
  if (aiQuotaMap.size > 2000) {
    for (const [k, entry] of aiQuotaMap.entries()) {
      if (entry.day !== day && now - entry.lastAt > AI_BURST_WINDOW_MS) {
        aiQuotaMap.delete(k);
      }
    }
  }
  let rec = aiQuotaMap.get(uid);
  if (!rec || rec.day !== day) {
    rec = { day: day, count: 0, burst: [], lastAt: now };
  }
  rec.burst = rec.burst.filter(ts => now - ts < AI_BURST_WINDOW_MS);
  if (rec.burst.length >= AI_BURST_LIMIT) {
    return {
      ok: false,
      status: 429,
      error: "Trop de requêtes envoyées au Coach IA. Patiente une minute."
    };
  }
  if (rec.count >= AI_DAILY_LIMIT) {
    return {
      ok: false,
      status: 429,
      error: "Limite quotidienne du Coach IA atteinte (20 appels/jour)."
    };
  }
  rec.burst.push(now);
  rec.count += 1;
  rec.lastAt = now;
  aiQuotaMap.set(uid, rec);
  return { ok: true };
}

function sanitizeWeeklyReview(raw) {
  const r = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const focusStat = VALID_STATS.has(r.focusStat) ? r.focusStat : "discipline";
  return {
    headline: sanitizeShortLabel(r.headline, 80) || "Cap sur ta progression",
    summary: sanitizeShortLabel(r.summary, 420) || "Continue tes quêtes quotidiennes pour renforcer ton équilibre.",
    focusStat: focusStat,
    tip: sanitizeShortLabel(r.tip, 240) || "Valide ta quête prioritaire dès le matin."
  };
}

async function verifyFirebaseToken(authHeader) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { ok: false, status: 401, error: "Connexion requise pour appeler le Coach IA." };
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) {
    return { ok: false, status: 401, error: "Jeton d'authentification invalide." };
  }
  if (!firebaseWebConfig || !firebaseWebConfig.apiKey) {
    return { ok: false, status: 503, error: "Configuration Firebase absente côté serveur." };
  }
  try {
    const resp = await fetch(
      "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(firebaseWebConfig.apiKey),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: idToken })
      }
    );
    const data = await resp.json();
    const user = data && Array.isArray(data.users) && data.users[0];
    if (!resp.ok || !user || !user.localId) {
      return { ok: false, status: 401, error: "Session expirée, reconnecte-toi." };
    }
    return { ok: true, uid: user.localId, emailVerified: !!user.emailVerified };
  } catch (err) {
    return { ok: false, status: 502, error: "Impossible de vérifier la session Firebase." };
  }
}

function sanitizeStats(rawStats) {
  const allowed = ["force", "intellect", "discipline", "creativite", "vitalite"];
  const out = {};
  allowed.forEach(k => {
    const v = rawStats && rawStats[k];
    out[k] = {
      level: Math.max(1, Math.min(999, Math.floor(Number(v && v.level) || 1))),
      xp: Math.max(0, Math.floor(Number(v && v.xp) || 0))
    };
  });
  return out;
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

function sanitizeHttpsUrl(raw) {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (!/^https:\/\//i.test(s) || s.length > 300) return "";
  try {
    const u = new URL(s);
    return u.protocol === "https:" ? u.toString() : "";
  } catch (e) {
    return "";
  }
}

function sanitizeShortLabel(raw, maxLen) {
  return typeof raw === "string" ? raw.trim().replace(/[\r\n\t]+/g, " ").slice(0, maxLen) : "";
}

const Payments = require("./payments.js");

app.get("/api/config/public", (req, res) => {
  res.json(
    Payments.getPublicConfig(process.env, {
      sanitizeHttpsUrl: sanitizeHttpsUrl,
      sanitizeShortLabel: sanitizeShortLabel
    })
  );
});

app.post("/api/ai/coach", async (req, res) => {
  const authRes = await verifyFirebaseToken(req.headers.authorization);
  if (!authRes.ok) {
    return res.status(authRes.status).json({ error: authRes.error });
  }
  if (!authRes.emailVerified) {
    return res.status(403).json({ error: "Ton adresse e-mail Google doit être vérifiée." });
  }

  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({
      error: "Le Coach IA n'est pas encore configuré côté serveur."
    });
  }

  const quota = checkAndConsumeAiQuota(authRes.uid);
  if (!quota.ok) {
    return res.status(quota.status).json({ error: quota.error });
  }

  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const mode = body.mode === "weekly_review" ? "weekly_review" : "suggest_quests";
  const goalText = sanitizeShortLabel(body.goalText, 180);
  const playerName = sanitizeShortLabel(body.playerName, 24) || "Joueur";
  const level = Math.max(1, Math.min(999, Math.floor(Number(body.level) || 1)));
  const streak = Math.max(0, Math.min(9999, Math.floor(Number(body.streak) || 0)));
  const stats = sanitizeStats(body.stats);
  const existingTitles = Array.isArray(body.existingTitles)
    ? body.existingTitles.slice(0, 20).map(t => sanitizeShortLabel(t, 60)).filter(Boolean)
    : [];
  const bossName = sanitizeShortLabel(body.bossName, 60);
  const bossHpPct = Math.max(0, Math.min(100, Math.round(Number(body.bossHpPct) || 0)));
  const weekXp = Math.max(0, Math.floor(Number(body.weekXp) || 0));

  try {
    if (mode === "weekly_review") {
      const prompt = [
        "Tu es le Coach RPG personnel de l'application Life RPG. Réponds uniquement en français, de manière concrète, bienveillante et motivante.",
        `Héros : ${playerName}, niveau ${level}, série actuelle : ${streak} jours, XP cette semaine : ${weekXp}.`,
        `Boss de la semaine : ${bossName || "Aucun"} (${bossHpPct}% PV restants).`,
        `Niveaux des 5 stats : ${JSON.stringify(stats)}.`,
        "Analyse l'équilibre du héros, nomme la stat à renforcer en priorité et donne un conseil d'action réaliste pour demain."
      ].join("\n");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING, description: "Titre court du bilan (max 60 caractères)." },
              summary: { type: Type.STRING, description: "Analyse concise de la semaine en 2 phrases." },
              focusStat: {
                type: Type.STRING,
                description: "Une des 5 stats : force, intellect, discipline, creativite, vitalite."
              },
              tip: { type: Type.STRING, description: "Un conseil concret et actionnable pour demain." }
            },
            required: ["headline", "summary", "focusStat", "tip"]
          }
        }
      });

      const parsed = JSON.parse((response.text || "{}").trim());
      return res.json({ mode: "weekly_review", review: sanitizeWeeklyReview(parsed) });
    }

    const prompt = [
      "Tu es le Coach IA de Life RPG. Propose exactement 3 nouvelles quêtes réalistes, concrètes et courtes (max 45 caractères par titre) en français.",
      `Héros : ${playerName}, niveau ${level}, série : ${streak} jours.`,
      `Niveaux des 5 stats : ${JSON.stringify(stats)}.`,
      `Quêtes déjà existantes (à ne pas dupliquer) : ${existingTitles.length ? existingTitles.join(" | ") : "Aucune"}.`,
      goalText
        ? `Objectif exprimé par le joueur : "${goalText}". Découpe cet objectif en 3 habitudes ou tâches concrètes.`
        : "Identifie les stats les plus faibles ou complémentaires et propose 3 habitudes quotidiennes ou hebdomadaires équilibrées.",
      "Utilise uniquement stat dans [force, intellect, discipline, creativite, vitalite], difficulty dans [facile, moyen, difficile], et recurrence dans [daily, weekdays, once]."
    ].join("\n");

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            advice: { type: Type.STRING, description: "Explication brève en 1-2 phrases." },
            quests: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: "Titre actionnable de la quête (max 45 caractères)." },
                  stat: { type: Type.STRING, description: "force, intellect, discipline, creativite ou vitalite" },
                  difficulty: { type: Type.STRING, description: "facile, moyen ou difficile" },
                  recurrence: { type: Type.STRING, description: "daily, weekdays ou once" }
                },
                required: ["title", "stat", "difficulty", "recurrence"]
              }
            }
          },
          required: ["advice", "quests"]
        }
      }
    });

    const parsed = JSON.parse((response.text || "{}").trim());
    const quests = (Array.isArray(parsed.quests) ? parsed.quests : []).slice(0, 3).map(q => ({
      title: sanitizeShortLabel(q && q.title, 60),
      stat: VALID_STATS.has(q && q.stat) ? q.stat : "discipline",
      difficulty: VALID_DIFFS.has(q && q.difficulty) ? q.difficulty : "moyen",
      recurrence: VALID_RECS.has(q && q.recurrence) ? q.recurrence : "daily"
    })).filter(q => q.title.length > 0);

    return res.json({
      mode: "suggest_quests",
      advice: sanitizeShortLabel(parsed.advice, 260) || "Voici 3 quêtes taillées pour ta progression.",
      quests: quests
    });
  } catch (err) {
    const status = Number(err && err.status) || 500;
    console.error("Coach IA error:", status, err && err.message ? err.message : err);
    if (status === 429) {
      return res.status(429).json({ error: "Quota IA temporairement atteint. Réessaie dans quelques instants." });
    }
    if (status === 403 || status === 400) {
      return res.status(502).json({ error: "Impossible de traiter la demande du Coach IA pour le moment." });
    }
    return res.status(502).json({ error: "Service Coach IA temporairement indisponible." });
  }
});

app.use(express.static(ROOT, {
  setHeaders: (res, filePath) => {
    const base = path.basename(filePath);
    if (base === "sw.js" || base === "index.html" || base === "manifest.webmanifest") {
      res.setHeader("Cache-Control", "no-cache");
    }
  }
}));

app.use((req, res) => {
  res.setHeader("Cache-Control", "no-cache");
  res.sendFile(path.join(ROOT, "index.html"));
});

if (require.main === module) {
  app.listen(PORT, HOST, () => {
    console.log(`Life RPG listening on http://${HOST}:${PORT}`);
  });
}

module.exports = {
  app,
  checkAndConsumeAiQuota,
  sanitizeWeeklyReview,
  sanitizeHttpsUrl,
  sanitizeShortLabel,
  sanitizeStats
};
