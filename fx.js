// fx.js — effets de fête (confettis, XP qui s'envole, cartes de célébration) et sons synthétisés
// Aucun fichier externe : les sons sont générés par Web Audio, les confettis dessinés sur un canvas.
window.FX = (function () {
  const FX_KEY = "liferpg.fx", SND_KEY = "liferpg.sound";
  function load(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  const state = { fx: load(FX_KEY, "on") !== "off", sound: load(SND_KEY, "off") === "on" };
  const reduce = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const motion = () => state.fx && !reduce();      // mouvement : coupé si l'appareil demande moins d'animations

  // ---------------- sons ----------------
  let ac = null;
  function audio() {
    if (!ac) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ac = new C();
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }
  function tone(freq, at, dur, type, vol, slideTo) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  const SOUNDS = {
    check:   () => tone(660, 0, 0.09, "sine", 0.10, 880),
    undo:    () => tone(520, 0, 0.09, "sine", 0.08, 380),
    hit:     () => tone(180, 0, 0.13, "triangle", 0.14, 90),
    unlock:  () => { tone(784, 0, 0.12, "sine", 0.10); tone(1175, 0.09, 0.2, "sine", 0.09); },
    levelup: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.16, "triangle", 0.10)),
    boss:    () => { tone(130, 0, 0.28, "sawtooth", 0.08, 70); [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18 + i * 0.08, 0.2, "triangle", 0.10)); }
  };
  function sound(name) {
    if (!state.sound || !SOUNDS[name]) return;
    try { SOUNDS[name](); } catch (e) {}
  }

  // ---------------- confettis ----------------
  const COLORS = ["#3B82F6", "#7C3AED", "#F59E0B", "#EC4899", "#10B981", "#60A5FA"];
  let cv = null, cx = null, parts = [], raf = null;

  function viewSize() {
    return {
      w: document.documentElement.clientWidth || window.innerWidth || 390,
      h: document.documentElement.clientHeight || window.innerHeight || 844
    };
  }
  function fit() {
    if (!cv) return;
    const vs = viewSize();
    const d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(vs.w * d);
    cv.height = Math.round(vs.h * d);
    cx = cv.getContext("2d");
    cx.setTransform(d, 0, 0, d, 0, 0);
  }
  function ensureCanvas() {
    if (cv) return;
    cv = document.createElement("canvas");
    cv.id = "fx-canvas";
    cv.setAttribute("aria-hidden", "true");
    cv.style.position = "fixed";
    cv.style.inset = "0";
    cv.style.width = "100%";
    cv.style.height = "100%";
    cv.style.pointerEvents = "none";
    document.body.appendChild(cv);
    fit();
    window.addEventListener("resize", fit);
  }
  // gerbe de confettis depuis (x, y) ; angle = direction centrale, spread = ouverture (radians)
  function burst(x, y, o) {
    if (!motion()) return;
    o = o || {};
    ensureCanvas();
    const coarse = window.matchMedia && matchMedia("(pointer: coarse)").matches;
    const n = Math.min(o.count || 40, coarse ? 70 : 130);
    const angle = o.angle === undefined ? -Math.PI / 2 : o.angle, spread = o.spread === undefined ? Math.PI * 2 : o.spread, power = o.power || 8;
    for (let i = 0; i < n; i++) {
      const a = angle + (Math.random() - 0.5) * spread, s = power * (0.45 + Math.random() * 0.75);
      parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 3 + Math.random() * 4, rot: Math.random() * 6.28,
                   vr: (Math.random() - 0.5) * 0.4, color: COLORS[(Math.random() * COLORS.length) | 0], life: 0, max: 60 + Math.random() * 40 });
    }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function loop() {
    const vs = viewSize();
    cx.clearRect(0, 0, vs.w, vs.h);
    parts = parts.filter(p => p.life < p.max && p.y < vs.h + 40);
    parts.forEach(p => {
      p.life++; p.vy += 0.26; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      cx.save();
      cx.translate(p.x, p.y); cx.rotate(p.rot);
      cx.globalAlpha = Math.max(0, Math.min(1, (p.max - p.life) / 22));
      cx.fillStyle = p.color;
      cx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      cx.restore();
    });
    if (parts.length) raf = requestAnimationFrame(loop);
    else { raf = null; cx.clearRect(0, 0, vs.w, vs.h); }
  }

  // ---------------- texte qui s'envole (« +20 XP ») ----------------
  function floatText(text, x, y, color) {
    if (!motion()) return;
    const vs = viewSize();
    const padX = Math.min(82, Math.floor(vs.w / 2) - 8);
    const safeX = Math.max(padX, Math.min(vs.w - padX, x));
    const safeY = Math.max(24, Math.min(vs.h - 40, y));
    const e = document.createElement("span");
    e.className = "fx-float";
    e.textContent = text;
    e.style.left = safeX + "px";
    e.style.top = safeY + "px";
    if (color) e.style.setProperty("--c", color);
    document.body.appendChild(e);
    setTimeout(() => e.remove(), 1000);
  }

  // ---------------- cartes de célébration (une à la fois, en file) ----------------
  const queue = [];
  let busy = false, hostEl = null;
  function host() {
    if (hostEl) return hostEl;
    hostEl = document.createElement("div");
    hostEl.id = "celebrate";
    hostEl.setAttribute("role", "status");
    hostEl.setAttribute("aria-live", "polite");
    document.body.appendChild(hostEl);
    return hostEl;
  }
  function p(cls, text) { const n = document.createElement("p"); n.className = cls; n.textContent = text; return n; }
  function next() {
    const c = queue.shift();
    if (!c) { busy = false; return; }
    busy = true;
    const h = host();
    h.textContent = "";
    const card = document.createElement("div");
    card.className = "cel-card k-" + c.kind + (c.rarity ? " r-" + c.rarity : "");
    const ico = document.createElement("span");
    ico.className = "cel-ico";
    ico.innerHTML = c.icon || "";
    const body = document.createElement("div");
    body.append(p("cel-k", c.k), p("cel-big" + (c.kind === "level" ? " num" : ""), c.big), p("cel-sub", c.sub || ""));
    card.append(ico, body);
    h.appendChild(card);
    requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add("in")));
    setTimeout(() => {
      card.classList.remove("in");
      card.classList.add("out");
      setTimeout(next, 260);
    }, c.ms || 2400);
  }
  function celebrate(c) {
    if (!state.fx) return;
    queue.push(c);
    if (!busy) next();
  }

  return {
    burst: burst, floatText: floatText, celebrate: celebrate, sound: sound,
    isFx: () => state.fx, isSound: () => state.sound, reduced: reduce,
    setFx: v => { state.fx = !!v; save(FX_KEY, v ? "on" : "off"); },
    setSound: v => { state.sound = !!v; save(SND_KEY, v ? "on" : "off"); if (v) { audio(); sound("unlock"); } },
    particleCount: () => parts.length,
    queueLength: () => queue.length + (busy ? 1 : 0)
  };
})();
