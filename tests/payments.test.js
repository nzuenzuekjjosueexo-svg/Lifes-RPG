// Tests de l'interrupteur central des paiements et du registre des fournisseurs
const assert = require("assert");
const Payments = require("../payments.js");

assert.strictEqual(Payments.PAYMENTS_ENABLED, false, "PAYMENTS_ENABLED doit être false par défaut");
assert.strictEqual(Payments.isEnabled(), false, "isEnabled() doit retourner false");

// Vérifie que les 3 familles de fournisseurs sont organisées et prêtes
assert.ok(Payments.PROVIDERS.stripe, "Fournisseur stripe présent");
assert.ok(Payments.PROVIDERS.mobileMoney, "Fournisseur mobileMoney présent");
assert.ok(Payments.PROVIDERS.other, "Fournisseur other présent");
assert.deepStrictEqual(Payments.PROVIDERS.mobileMoney.networks, ["airtel", "moov"]);

// Vérifie que getPublicConfig masque toutes les infos de paiement quand PAYMENTS_ENABLED = false
const pub = Payments.getPublicConfig({
  GEMINI_API_KEY: "test-key",
  PRO_CHECKOUT_URL: "https://example.com/pay",
  STRIPE_PRO_CHECKOUT_URL: "https://checkout.stripe.com/pay",
  PRO_PRICE_LABEL: "2 500 FCFA / mois",
  MOMO_AIRTEL: "077 00 00 00",
  MOMO_MOOV: "066 00 00 00",
  PRO_CONTACT_URL: "https://wa.me/24100000000"
});

assert.strictEqual(pub.aiConfigured, true);
assert.strictEqual(pub.paymentsEnabled, false);
assert.strictEqual(pub.checkoutUrl, "");
assert.strictEqual(pub.priceLabel, "");
assert.strictEqual(pub.momoAirtel, "");
assert.strictEqual(pub.momoMoov, "");
assert.strictEqual(pub.contactUrl, "");
assert.deepStrictEqual(pub.providers, { stripe: false, mobileMoney: false, other: false });

// Vérifie que resolveCheckoutUrl sélectionne d'abord PRO_CHECKOUT_URL puis Stripe
assert.strictEqual(
  Payments.resolveCheckoutUrl({
    PRO_CHECKOUT_URL: "https://singpay.ga/link",
    STRIPE_PRO_CHECKOUT_URL: "https://stripe.com/link"
  }),
  "https://singpay.ga/link"
);
assert.strictEqual(
  Payments.resolveCheckoutUrl({
    STRIPE_PRO_CHECKOUT_URL: "https://stripe.com/link"
  }),
  "https://stripe.com/link"
);

console.log("  ok   payments : interrupteur PAYMENTS_ENABLED=false et registre multi-fournisseurs");
