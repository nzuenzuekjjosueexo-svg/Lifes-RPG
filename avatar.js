// avatar.js — mini-personnage dessiné en SVG : teint, coiffure, couleur, classe et cosmétiques débloqués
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
    if (level >= 20) return "url(#g-ring)";
    if (level >= 10) return "#F59E0B";
    if (level >= 5) return "#94A3B8";
    return null;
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

    // Cosmétiques boutique équipés
    let shopAcc = "";
    if (cos.acc === "acc-headphones") {
      shopAcc = '<path d="M28 45 C28 22 72 22 72 45" fill="none" stroke="#00D4FF" stroke-width="4" stroke-linecap="round"/><rect x="24" y="40" width="7" height="14" rx="3.5" fill="#1E293B" stroke="#00D4FF" stroke-width="1.6"/><rect x="69" y="40" width="7" height="14" rx="3.5" fill="#1E293B" stroke="#00D4FF" stroke-width="1.6"/>';
    } else if (cos.acc === "acc-visor") {
      shopAcc = '<rect x="35" y="40" width="30" height="10" rx="4" fill="rgba(0,212,255,0.28)" stroke="#00D4FF" stroke-width="2"/><line x1="40" y1="45" x2="60" y2="45" stroke="#E0F2FE" stroke-width="1.2" opacity="0.7"/>';
    } else if (cos.acc === "acc-crown") {
      shopAcc = '<path d="M36 24 L40 13 L50 20 L60 13 L64 24 Z" fill="#FBBF24" stroke="#92400E" stroke-width="1.4" stroke-linejoin="round"/>';
    } else if (cos.acc === "acc-halo") {
      shopAcc = '<ellipse cx="50" cy="14" rx="18" ry="4.5" fill="none" stroke="#A78BFA" stroke-width="2.6"/><circle cx="72" cy="18" r="3" fill="#00D4FF"/>';
    }

    const ringStrokeWidth = cos.frame && cos.frame !== "default" ? "4" : "3";
    return '<svg viewBox="0 0 100 100" role="img" aria-label="Mini-personnage" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><clipPath id="' + id + '"><circle cx="50" cy="50" r="48"/></clipPath></defs>' +
      '<circle cx="50" cy="50" r="50" style="fill:color-mix(in srgb, ' + outfit + ' 24%, var(--card-2))"/>' +
      '<g clip-path="url(#' + id + ')"><g transform="translate(50 54) scale(0.9) translate(-50 -50)">' + back +
        '<path d="M12 104 Q14 72 50 70 Q86 72 88 104Z" style="fill:' + outfit + '"/>' +
        '<path d="M40 71 Q50 81 60 71Z" fill="rgba(255,255,255,.35)"/>' +
        '<rect x="43" y="56" width="14" height="18" rx="6" fill="' + skin + '"/><rect x="43" y="56" width="14" height="18" rx="6" fill="rgba(0,0,0,.12)"/>' +
        '<circle cx="31" cy="46" r="4" fill="' + skin + '"/><circle cx="69" cy="46" r="4" fill="' + skin + '"/>' +
        '<ellipse cx="50" cy="44" rx="19" ry="21" fill="' + skin + '"/>' + front +
        '<circle cx="43" cy="46" r="2.4" fill="#1F2937"/><circle cx="57" cy="46" r="2.4" fill="#1F2937"/>' +
        '<circle cx="38" cy="52" r="3.2" fill="rgba(255,100,100,.22)"/><circle cx="62" cy="52" r="3.2" fill="rgba(255,100,100,.22)"/>' +
        '<path d="M44 54 Q50 59 56 54" fill="none" stroke="#1F2937" stroke-width="2" stroke-linecap="round"/>' + acc + shopAcc +
      '</g></g>' +
      '<circle cx="50" cy="50" r="48" fill="none" ' + (ring ? 'stroke="' + ring + '" stroke-width="' + ringStrokeWidth + '"' : 'style="stroke:var(--sep)" stroke-width="1.5"') + '/></svg>';
  }

  return { svg: svg, SKINS: SKINS, HAIRS: HAIRS, HAIR_STYLES: HAIR_STYLES };
})();
