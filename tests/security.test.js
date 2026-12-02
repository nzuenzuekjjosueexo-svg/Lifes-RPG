// Tests de sécurité serveur : quotas IA, validation de sortie et assainissement d'URL/labels
const assert = require("assert");
const srv = require("../server.js");

// 1. URL HTTPS strictement autorisée (blocage javascript:, data:, http:)
assert.strictEqual(srv.sanitizeHttpsUrl("https://lh3.googleusercontent.com/a/photo"), "https://lh3.googleusercontent.com/a/photo");
assert.strictEqual(srv.sanitizeHttpsUrl("http://example.com/photo.png"), "");
assert.strictEqual(srv.sanitizeHttpsUrl("javascript:alert(1)"), "");
assert.strictEqual(srv.sanitizeHttpsUrl("data:text/html,<script>alert(1)</script>"), "");

// 2. Assainissement du bilan hebdo IA (stat valide & longueurs bornées)
const rev = srv.sanitizeWeeklyReview({
  headline: "Bilan\n\tTrès long " + "x".repeat(120),
  summary: "Résumé",
  focusStat: "<script>alert(1)</script>",
  tip: "Action\r\ndemain"
});
assert.strictEqual(rev.focusStat, "discipline", "Une stat invalide doit retomber sur discipline");
assert.ok(rev.headline.length <= 80 && rev.headline.indexOf("\n") === -1);
assert.strictEqual(rev.tip, "Action demain");

// 3. Limitation de débit (rafale max 6 appels/min) + plafond quotidien côté serveur
const uid = "test-user-" + Date.now();
for (let i = 0; i < 6; i++) {
  assert.strictEqual(srv.checkAndConsumeAiQuota(uid).ok, true, "Appel #" + (i + 1) + " autorisé");
}
const burstBlocked = srv.checkAndConsumeAiQuota(uid);
assert.strictEqual(burstBlocked.ok, false);
assert.strictEqual(burstBlocked.status, 429);

console.log("  ok   security : HTTPS strict, validation bilan IA et quota serveur");
