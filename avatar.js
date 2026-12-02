// avatar.js — mini-personnage SVG + décorations d'avatar, plaques nominatives et effets de profil
window.Avatar = (function () {
  const SKINS = ["#FFDDB8", "#F2C08F", "#D9A066", "#B87A4B", "#8D5524", "#5C3A1E"];
  const HAIRS = ["#1F2937", "#6B3F1D", "#C27A2C", "#E9C46A", "#C2410C", "#7C3AED"];
  const HAIR_STYLES = ["Courts", "Longs", "Chignon", "Bouclés", "Rasés"];
  const OUTFIT = { guerrier: "var(--c-force)", erudit: "var(--c-intellect)", samourai: "var(--c-discipline)", artisan: "var(--c-creativite)", gardien: "var(--c-vitalite)" };
  let uid = 0;
  const idx = (v, max, d) => { v = Math.floor(Number(v)); return isFinite(v) && v >= 0 && v <= max ? v : d; };

  function frame(level, customFrame) {
    if (customFrame === "frame-ember") return "#F59E0B";
    if (customFrame === "frame-aurora") return "url(#g-ring)";
    if (customFrame === "frame-obsidian") return "#A78BFA";
    if (customFrame === "frame-royal") return "#FBBF24";
    if (customFrame === "frame-cat") return "#F472B6";
    if (customFrame === "frame-fox") return "#CBD5E1";
    if (customFrame === "frame-eclipse") return "#38BDF8";
    if (customFrame === "frame-sakura") return "#FDA4AF";
    if (level >= 20) return "url(#g-ring)";
    if (level >= 10) return "#F59E0B";
    if (level >= 5) return "#94A3B8";
    return null;
  }

  // Couche de décoration vectorielle rendue autour de l'avatar SVG OU de la photo Google
  function frameDecorationMarkup(customFrame, gid) {
    if (!customFrame || customFrame === "default") return "";
    if (customFrame === "frame-ember") {
      return '<g class="av-fx-spin-slow">' +
        '<circle cx="50" cy="50" r="50.5" fill="none" stroke="#F59E0B" stroke-width="2.6" stroke-dasharray="18 10" opacity="0.88"/>' +
        '<circle cx="14" cy="20" r="2.6" fill="#FBBF24"/><circle cx="86" cy="24" r="2.1" fill="#FB7185"/>' +
        '<circle cx="82" cy="82" r="2.4" fill="#F59E0B"/><circle cx="18" cy="79" r="1.9" fill="#FDE68A"/>' +
        '</g><circle cx="50" cy="50" r="47.5" fill="none" stroke="#F59E0B" stroke-width="3.2"/>';
    }
    if (customFrame === "frame-aurora") {
      return '<defs><linearGradient id="' + gid + '_au" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0%" stop-color="#00D4FF"/><stop offset="50%" stop-color="#10B981"/><stop offset="100%" stop-color="#6366F1"/>' +
        '</linearGradient></defs>' +
        '<circle cx="50" cy="50" r="48" fill="none" stroke="url(#' + gid + '_au)" stroke-width="4.2"/>' +
        '<g class="av-fx-spin-slow">' +
        '<circle cx="50" cy="50" r="52" fill="none" stroke="url(#' + gid + '_au)" stroke-width="1.8" stroke-dasharray="28 18" opacity="0.82"/>' +
        '<circle cx="50" cy="-2" r="2.6" fill="#5EEAD4"/><circle cx="96" cy="68" r="2.2" fill="#38BDF8"/>' +
        '</g>';
    }
    if (customFrame === "frame-obsidian") {
      return '<circle cx="50" cy="50" r="48" fill="none" stroke="#4C1D95" stroke-width="5"/>' +
        '<circle cx="50" cy="50" r="48" fill="none" stroke="#A78BFA" stroke-width="2.2" stroke-dasharray="6 6"/>' +
        '<g class="av-fx-pulse" fill="#C4B5FD">' +
        '<polygon points="50,-5 53,2 50,6 47,2"/>' +
        '<polygon points="50,105 53,98 50,94 47,98"/>' +
        '<polygon points="-5,50 2,47 6,50 2,53"/>' +
        '<polygon points="105,50 98,47 94,50 98,53"/>' +
        '</g>';
    }
    if (customFrame === "frame-cat") {
      return '<circle cx="50" cy="50" r="47.5" fill="none" stroke="#F472B6" stroke-width="3.6"/>' +
        '<path d="M12 24 L8 -4 L34 10 Z" fill="#1F2937" stroke="#F472B6" stroke-width="2.6" stroke-linejoin="round"/>' +
        '<path d="M15 20 L13 4 L29 12 Z" fill="#F472B6" opacity="0.72"/>' +
        '<path d="M88 24 L92 -4 L66 10 Z" fill="#1F2937" stroke="#F472B6" stroke-width="2.6" stroke-linejoin="round"/>' +
        '<path d="M85 20 L87 4 L71 12 Z" fill="#F472B6" opacity="0.72"/>' +
        '<path d="M2 53 L14 55 M2 60 L15 60 M98 53 L86 55 M98 60 L85 60" stroke="#FBCFE8" stroke-width="2" stroke-linecap="round"/>';
    }
    if (customFrame === "frame-fox") {
      return '<circle cx="50" cy="50" r="47.5" fill="none" stroke="#94A3B8" stroke-width="3.8"/>' +
        '<path d="M10 28 L6 -6 L35 9 Z" fill="#334155" stroke="#E2E8F0" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<path d="M14 23 L12 3 L29 12 Z" fill="#E2E8F0" opacity="0.85"/>' +
        '<path d="M90 28 L94 -6 L65 9 Z" fill="#334155" stroke="#E2E8F0" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<path d="M86 23 L88 3 L71 12 Z" fill="#E2E8F0" opacity="0.85"/>' +
        '<path d="M18 82 Q50 105 84 80 Q93 74 96 63 Q84 74 72 78 Q50 93 22 77 Z" fill="#475569" stroke="#E2E8F0" stroke-width="2"/>' +
        '<path d="M84 80 Q93 74 96 63 Q87 70 81 74 Z" fill="#F8FAFC"/>';
    }
    if (customFrame === "frame-sakura") {
      return '<circle cx="50" cy="50" r="47.5" fill="none" stroke="#FDA4AF" stroke-width="3.4"/>' +
        '<g class="av-fx-float">' +
        '<g transform="translate(22 10)"><circle cx="0" cy="-5" r="4.5" fill="#FBCFE8"/><circle cx="5" cy="-1" r="4.5" fill="#FDA4AF"/><circle cx="3" cy="5" r="4.5" fill="#FBCFE8"/><circle cx="-3" cy="5" r="4.5" fill="#FDA4AF"/><circle cx="-5" cy="-1" r="4.5" fill="#FBCFE8"/><circle cx="0" cy="1" r="2.6" fill="#FBBF24"/></g>' +
        '<g transform="translate(79 16) scale(0.85)"><circle cx="0" cy="-5" r="4.5" fill="#FBCFE8"/><circle cx="5" cy="-1" r="4.5" fill="#FDA4AF"/><circle cx="3" cy="5" r="4.5" fill="#FBCFE8"/><circle cx="-3" cy="5" r="4.5" fill="#FDA4AF"/><circle cx="-5" cy="-1" r="4.5" fill="#FBCFE8"/><circle cx="0" cy="1" r="2.6" fill="#FBBF24"/></g>' +
        '<g transform="translate(80 84) scale(0.75)"><circle cx="0" cy="-5" r="4.5" fill="#FBCFE8"/><circle cx="5" cy="-1" r="4.5" fill="#FDA4AF"/><circle cx="3" cy="5" r="4.5" fill="#FBCFE8"/><circle cx="-3" cy="5" r="4.5" fill="#FDA4AF"/><circle cx="-5" cy="-1" r="4.5" fill="#FBCFE8"/><circle cx="0" cy="1" r="2.6" fill="#FBBF24"/></g>' +
        '</g>';
    }
    if (customFrame === "frame-eclipse") {
      return '<circle cx="50" cy="50" r="48" fill="none" stroke="#0F172A" stroke-width="5"/>' +
        '<circle cx="50" cy="50" r="48" fill="none" stroke="#38BDF8" stroke-width="2.5"/>' +
        '<path d="M77 -1 A14 14 0 1 0 94 18 A10.5 10.5 0 1 1 77 -1 Z" fill="#E0F2FE" stroke="#38BDF8" stroke-width="1.2"/>' +
        '<g class="av-fx-pulse" fill="#BAE6FD">' +
        '<path d="M16 14 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2z"/>' +
        '<circle cx="14" cy="83" r="2.2"/><circle cx="88" cy="79" r="2.5"/>' +
        '</g>';
    }
    if (customFrame === "frame-royal") {
      return '<circle cx="50" cy="50" r="48" fill="none" stroke="#FBBF24" stroke-width="4.2"/>' +
        '<circle cx="50" cy="50" r="52" fill="none" stroke="#FDE68A" stroke-width="1.4" stroke-dasharray="10 8" opacity="0.85"/>' +
        '<path d="M31 6 L37 -8 L50 0 L63 -8 L69 6 Z" fill="#FBBF24" stroke="#92400E" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<circle cx="50" cy="-1" r="2.8" fill="#38BDF8"/>';
    }
    return "";
  }

  function frameOverlaySvg(level, customFrame) {
    const id = "avf" + (++uid);
    const deco = frameDecorationMarkup(customFrame, id);
    if (!deco) {
      const col = frame(level || 1, null);
      if (!col) return "";
      return '<svg class="av-frame-overlay" viewBox="-12 -12 124 124" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">' +
        '<circle cx="50" cy="50" r="48" fill="none" stroke="' + col + '" stroke-width="3"/></svg>';
    }
    return '<svg class="av-frame-overlay" viewBox="0 0 100 100" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">' + deco + '</svg>';
  }

  function svg(o) {
    o = o || {};
    const id = "av" + (++uid);
    const skin = SKINS[idx(o.skin, 5, 2)], hair = HAIRS[idx(o.color, 5, 1)], style = idx(o.hair, 4, 0);
    const outfit = OUTFIT[o.classId] || "var(--tint)";
    const cos = o.cosmetics || {};
    const ring = frame(o.level || 1, cos.frame);
    const cap = '<path d="M30 42 Q29 22 50 22 Q71 22 70 42 Q62 32 50 32 Q38 32 30 42Z" fill="' + hair + '"/>';
    let back = "", front = "";
    if (style === 1) back = '<path d="M26 44 Q26 20 50 20 Q74 20 74 44 L77 80 Q50 90 23 80 Z" fill="' + hair + '"/>';
    if (style === 0 || style === 1) front = cap;
    if (style === 2) front = cap + '<circle cx="50" cy="15" r="8" fill="' + hair + '"/>';
    if (style === 3) front = '<g fill="' + hair + '"><circle cx="34" cy="33" r="9"/><circle cx="44" cy="25" r="10"/><circle cx="56" cy="25" r="10"/><circle cx="66" cy="33" r="9"/><circle cx="50" cy="31" r="10"/></g>';

    let acc = "";
    if (o.classId === "guerrier") acc = '<path d="M31 37 Q50 31 69 37 L69 41 Q50 35 31 41Z" style="fill:var(--c-force)"/><path d="M69 38 l7 3 -7 3z" style="fill:var(--c-force)"/>';
    else if (o.classId === "erudit") acc = '<g fill="none" stroke="#1F2937" stroke-width="1.8"><circle cx="43" cy="46" r="6.5"/><circle cx="57" cy="46" r="6.5"/><path d="M49.5 46h1"/></g>';
    else if (o.classId === "samourai") acc = '<circle cx="50" cy="13" r="5" fill="' + hair + '"/><path d="M38 70 Q50 79 62 70 L62 75 Q50 84 38 75Z" style="fill:var(--c-discipline)"/>';
    else if (o.classId === "artisan") acc = '<ellipse cx="54" cy="24" rx="20" ry="7" style="fill:var(--c-creativite)"/><circle cx="63" cy="17" r="3" style="fill:var(--c-creativite)"/>';
    else if (o.classId === "gardien") acc = '<path d="M50 79 l8 3 v6 q0 5 -8 8 q-8 -3 -8 -8 v-6z" fill="rgba(255,255,255,.6)"/>';

    // Cosmétiques boutique équipés (arrière + avant)
    let backShopAcc = "";
    let shopAcc = "";
    if (cos.acc === "acc-wings") {
      backShopAcc = '<g opacity="0.92">' +
        '<path d="M32 68 Q10 42 7 58 Q14 70 28 74 Q14 78 13 88 Q26 86 35 80Z" fill="#93C5FD" stroke="#3B82F6" stroke-width="1.5"/>' +
        '<path d="M68 68 Q90 42 93 58 Q86 70 72 74 Q86 78 87 88 Q74 86 65 80Z" fill="#93C5FD" stroke="#3B82F6" stroke-width="1.5"/>' +
        '</g>';
    }
    if (cos.acc === "acc-headphones") {
      shopAcc = '<path d="M28 45 C28 22 72 22 72 45" fill="none" stroke="#00D4FF" stroke-width="4" stroke-linecap="round"/><rect x="24" y="40" width="7" height="14" rx="3.5" fill="#1E293B" stroke="#00D4FF" stroke-width="1.6"/><rect x="69" y="40" width="7" height="14" rx="3.5" fill="#1E293B" stroke="#00D4FF" stroke-width="1.6"/>';
    } else if (cos.acc === "acc-visor") {
      shopAcc = '<rect x="35" y="40" width="30" height="10" rx="4" fill="rgba(0,212,255,0.28)" stroke="#00D4FF" stroke-width="2"/><line x1="40" y1="45" x2="60" y2="45" stroke="#E0F2FE" stroke-width="1.2" opacity="0.7"/>';
    } else if (cos.acc === "acc-glasses") {
      shopAcc = '<g fill="rgba(251,191,36,0.16)" stroke="#FBBF24" stroke-width="2"><circle cx="42" cy="46" r="6.8"/><circle cx="58" cy="46" r="6.8"/><line x1="48.8" y1="46" x2="51.2" y2="46"/></g>' +
        '<path d="M63 40 l1.3 2.5 2.5 1.3 -2.5 1.3 -1.3 2.5 -1.3 -2.5 -2.5 -1.3 2.5 -1.3z" fill="#FEF08A"/>';
    } else if (cos.acc === "acc-kitsune") {
      shopAcc = '<g transform="translate(0 -12)">' +
        '<path d="M35 30 L37 18 L46 25 L54 25 L63 18 L65 30 Q50 38 35 30Z" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.4" stroke-linejoin="round"/>' +
        '<path d="M39 27 Q43 29 46 27 M54 27 Q57 29 61 27" stroke="#FB7185" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M48 25 L50 22 L52 25 L50 30Z" fill="#E11D48"/>' +
        '</g>';
    } else if (cos.acc === "acc-crown") {
      shopAcc = '<path d="M36 24 L40 13 L50 20 L60 13 L64 24 Z" fill="#FBBF24" stroke="#92400E" stroke-width="1.4" stroke-linejoin="round"/>';
    } else if (cos.acc === "acc-halo") {
      shopAcc = '<ellipse cx="50" cy="14" rx="18" ry="4.5" fill="none" stroke="#A78BFA" stroke-width="2.6"/><circle cx="72" cy="18" r="3" fill="#00D4FF"/>';
    }

    const customRingMarkup = frameDecorationMarkup(cos.frame, id);
    const defaultRingMarkup = '<circle cx="50" cy="50" r="48" fill="none" ' +
      (ring ? 'stroke="' + ring + '" stroke-width="3"' : 'style="stroke:var(--sep)" stroke-width="1.5"') + '/>';

    return '<svg viewBox="0 0 100 100" role="img" aria-label="Mini-personnage" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><clipPath id="' + id + '"><circle cx="50" cy="50" r="48"/></clipPath></defs>' +
      '<circle cx="50" cy="50" r="49" style="fill:color-mix(in srgb, ' + outfit + ' 24%, var(--card-2))"/>' +
      '<g clip-path="url(#' + id + ')"><g transform="translate(50 54) scale(0.9) translate(-50 -50)">' + backShopAcc + back +
        '<path d="M12 104 Q14 72 50 70 Q86 72 88 104Z" style="fill:' + outfit + '"/>' +
        '<path d="M40 71 Q50 81 60 71Z" fill="rgba(255,255,255,.35)"/>' +
        '<rect x="43" y="56" width="14" height="18" rx="6" fill="' + skin + '"/><rect x="43" y="56" width="14" height="18" rx="6" fill="rgba(0,0,0,.12)"/>' +
        '<circle cx="31" cy="46" r="4" fill="' + skin + '"/><circle cx="69" cy="46" r="4" fill="' + skin + '"/>' +
        '<ellipse cx="50" cy="44" rx="19" ry="21" fill="' + skin + '"/>' + front +
        '<circle cx="43" cy="46" r="2.4" fill="#1F2937"/><circle cx="57" cy="46" r="2.4" fill="#1F2937"/>' +
        '<circle cx="38" cy="52" r="3.2" fill="rgba(255,100,100,.22)"/><circle cx="62" cy="52" r="3.2" fill="rgba(255,100,100,.22)"/>' +
        '<path d="M44 54 Q50 59 56 54" fill="none" stroke="#1F2937" stroke-width="2" stroke-linecap="round"/>' + acc + shopAcc +
      '</g></g>' +
      (customRingMarkup || defaultRingMarkup) + '</svg>';
  }

  // Effet visuel de profil (carte Héros & aperçu boutique)
  function profileFxSvg(fxId) {
    if (!fxId || fxId === "none") return "";
    if (fxId === "fx-stars") {
      return '<svg class="pfx-svg pfx-stars" viewBox="0 0 320 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
        '<g class="pfx-layer">' +
        '<path d="M40 24 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#BAE6FD" opacity="0.9"/>' +
        '<path d="M268 30 l4 9 9 4 -9 4 -4 9 -4 -9 -9 -4 9 -4z" fill="#38BDF8" opacity="0.85"/>' +
        '<path d="M180 18 l2.5 5 5 2.5 -5 2.5 -2.5 5 -2.5 -5 -5 -2.5 5 -2.5z" fill="#E0F2FE"/>' +
        '<circle cx="95" cy="96" r="2.4" fill="#7DD3FC"/><circle cx="222" cy="108" r="2.8" fill="#38BDF8"/><circle cx="298" cy="84" r="2" fill="#BAE6FD"/>' +
        '<line x1="210" y1="16" x2="246" y2="36" stroke="#7DD3FC" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>' +
        '</g></svg>';
    }
    if (fxId === "fx-butterflies") {
      return '<svg class="pfx-svg pfx-butterflies" viewBox="0 0 320 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
        '<g class="pfx-float-a" transform="translate(230 34)">' +
        '<path d="M0 0 C-10 -12 -18 -2 -12 8 C-7 12 -2 8 0 4 C2 8 7 12 12 8 C18 -2 10 -12 0 0Z" fill="#C084FC" opacity="0.85"/>' +
        '<path d="M0 4 C-8 6 -12 15 -5 16 C-1 16 0 10 0 4 C0 10 1 16 5 16 C12 15 8 6 0 4Z" fill="#E879F9" opacity="0.78"/>' +
        '</g>' +
        '<g class="pfx-float-b" transform="translate(82 94) scale(0.75) rotate(-14)">' +
        '<path d="M0 0 C-10 -12 -18 -2 -12 8 C-7 12 -2 8 0 4 C2 8 7 12 12 8 C18 -2 10 -12 0 0Z" fill="#A78BFA" opacity="0.82"/>' +
        '<path d="M0 4 C-8 6 -12 15 -5 16 C-1 16 0 10 0 4 C0 10 1 16 5 16 C12 15 8 6 0 4Z" fill="#38BDF8" opacity="0.75"/>' +
        '</g>' +
        '<g class="pfx-float-a" transform="translate(278 96) scale(0.65) rotate(12)">' +
        '<path d="M0 0 C-10 -12 -18 -2 -12 8 C-7 12 -2 8 0 4 C2 8 7 12 12 8 C18 -2 10 -12 0 0Z" fill="#F472B6" opacity="0.85"/>' +
        '</g></svg>';
    }
    if (fxId === "fx-flame") {
      return '<svg class="pfx-svg pfx-flame" viewBox="0 0 320 140" preserveAspectRatio="none" aria-hidden="true">' +
        '<path class="pfx-layer" d="M0 0 H320 V22 Q295 38 278 16 Q256 44 234 14 Q208 38 184 12 Q158 34 134 14 Q106 42 78 16 Q50 36 26 14 Q12 28 0 18Z" fill="#FB7185" opacity="0.34"/>' +
        '<path class="pfx-float-a" d="M0 0 H320 V14 Q288 26 268 10 Q242 28 214 8 Q186 26 160 10 Q130 28 100 10 Q70 26 36 10 Q16 22 0 12Z" fill="#F43F5E" opacity="0.52"/>' +
        '</svg>';
    }
    if (fxId === "fx-petals") {
      return '<svg class="pfx-svg pfx-petals" viewBox="0 0 320 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
        '<g class="pfx-float-a" fill="#FDA4AF" opacity="0.86">' +
        '<ellipse cx="52" cy="24" rx="7" ry="4" transform="rotate(28 52 24)"/>' +
        '<ellipse cx="144" cy="34" rx="6" ry="3.5" transform="rotate(-22 144 34)"/>' +
        '<ellipse cx="252" cy="28" rx="8" ry="4.5" transform="rotate(35 252 28)"/>' +
        '</g><g class="pfx-float-b" fill="#FBCFE8" opacity="0.82">' +
        '<ellipse cx="96" cy="96" rx="6.5" ry="3.5" transform="rotate(-35 96 96)"/>' +
        '<ellipse cx="212" cy="98" rx="7" ry="4" transform="rotate(20 212 98)"/>' +
        '<ellipse cx="288" cy="78" rx="5.5" ry="3.2" transform="rotate(-15 288 78)"/>' +
        '</g></svg>';
    }
    return "";
  }

  return {
    svg: svg,
    frameOverlaySvg: frameOverlaySvg,
    profileFxSvg: profileFxSvg,
    SKINS: SKINS,
    HAIRS: HAIRS,
    HAIR_STYLES: HAIR_STYLES
  };
})();
