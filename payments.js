// payments.js — Interrupteur central et registre modulaire des fournisseurs de paiement
// Pour réactiver la monétisation plus tard :
// 1. Passer PAYMENTS_ENABLED à true ci-dessous
// 2. Renseigner les clés / liens du ou des fournisseurs souhaités dans les variables d'environnement
(function (root) {
  "use strict";

  const PAYMENTS_ENABLED = false;

  const PROVIDERS = {
    stripe: {
      id: "stripe",
      label: "Stripe",
      region: "International (cartes bancaires)",
      envKeys: ["STRIPE_PRO_CHECKOUT_URL", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"],
      isConfigured: function (env) {
        return Boolean(env && String(env.STRIPE_PRO_CHECKOUT_URL || "").trim());
      }
    },
    mobileMoney: {
      id: "mobileMoney",
      label: "Mobile Money Gabon (Airtel / Moov + Pass Pro)",
      region: "Gabon / CEMAC",
      networks: ["airtel", "moov"],
      supportsPassPro: true,
      envKeys: ["MOMO_AIRTEL", "MOMO_MOOV", "PRO_CONTACT_URL"],
      isConfigured: function (env) {
        if (!env) return false;
        return Boolean(
          String(env.MOMO_AIRTEL || "").trim() ||
          String(env.MOMO_MOOV || "").trim() ||
          String(env.PRO_CONTACT_URL || "").trim()
        );
      }
    },
    other: {
      id: "other",
      label: "Autres passerelles (SingPay, eBilling, CinetPay, Chariow, Lemon Squeezy)",
      region: "Gabon / Afrique / Alternatifs",
      envKeys: ["PRO_CHECKOUT_URL", "PRO_PRICE_LABEL"],
      isConfigured: function (env) {
        return Boolean(env && String(env.PRO_CHECKOUT_URL || "").trim());
      }
    }
  };

  function isEnabled() {
    return PAYMENTS_ENABLED === true;
  }

  function resolveCheckoutUrl(env, sanitizeHttpsUrl) {
    if (!env) return "";
    const sanitize = typeof sanitizeHttpsUrl === "function" ? sanitizeHttpsUrl : function (v) { return String(v || "").trim(); };
    // Priorité au lien régional/universel, puis repli sur Stripe
    return sanitize(env.PRO_CHECKOUT_URL) || sanitize(env.STRIPE_PRO_CHECKOUT_URL) || "";
  }

  function getPublicConfig(env, helpers) {
    const h = helpers || {};
    const sanitizeUrl = typeof h.sanitizeHttpsUrl === "function" ? h.sanitizeHttpsUrl : function (v) { return String(v || "").trim(); };
    const sanitizeLabel = typeof h.sanitizeShortLabel === "function" ? h.sanitizeShortLabel : function (v, n) { return String(v || "").trim().slice(0, n || 60); };
    const source = env || {};

    if (!isEnabled()) {
      return {
        aiConfigured: Boolean(source.GEMINI_API_KEY),
        paymentsEnabled: false,
        checkoutUrl: "",
        priceLabel: "",
        momoAirtel: "",
        momoMoov: "",
        contactUrl: "",
        providers: {
          stripe: false,
          mobileMoney: false,
          other: false
        }
      };
    }

    return {
      aiConfigured: Boolean(source.GEMINI_API_KEY),
      paymentsEnabled: true,
      checkoutUrl: resolveCheckoutUrl(source, sanitizeUrl),
      priceLabel: sanitizeLabel(source.PRO_PRICE_LABEL, 60),
      momoAirtel: sanitizeLabel(source.MOMO_AIRTEL, 40),
      momoMoov: sanitizeLabel(source.MOMO_MOOV, 40),
      contactUrl: sanitizeUrl(source.PRO_CONTACT_URL),
      providers: {
        stripe: PROVIDERS.stripe.isConfigured(source),
        mobileMoney: PROVIDERS.mobileMoney.isConfigured(source),
        other: PROVIDERS.other.isConfigured(source)
      }
    };
  }

  const api = {
    PAYMENTS_ENABLED: PAYMENTS_ENABLED,
    PROVIDERS: PROVIDERS,
    isEnabled: isEnabled,
    resolveCheckoutUrl: resolveCheckoutUrl,
    getPublicConfig: getPublicConfig
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Payments = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
