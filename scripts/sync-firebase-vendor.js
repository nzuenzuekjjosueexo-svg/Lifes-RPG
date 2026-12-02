const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SRC_DIR = path.join(ROOT, "node_modules", "firebase");
const OUT_DIR = path.join(ROOT, "vendor", "firebase");
const FILES = ["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"];

if (!fs.existsSync(SRC_DIR)) {
  console.warn("[sync-firebase-vendor] node_modules/firebase introuvable, étape ignorée.");
  process.exit(0);
}

fs.mkdirSync(OUT_DIR, { recursive: true });

FILES.forEach(file => {
  const src = path.join(SRC_DIR, file);
  const dst = path.join(OUT_DIR, file);
  if (!fs.existsSync(src)) {
    throw new Error("Fichier Firebase manquant : " + src);
  }
  let code = fs.readFileSync(src, "utf8");
  // Réécrit uniquement l'import ESM inter-modules vers le chemin local relatif
  code = code.replace(
    /https:\/\/www\.gstatic\.com\/firebasejs\/[0-9.]+\/firebase-app\.js/g,
    "./firebase-app.js"
  );
  fs.writeFileSync(dst, code, "utf8");
});

console.log("[sync-firebase-vendor] Bundles Firebase synchronisés dans vendor/firebase/");
