// Игровой экран: сцена рисуется на <canvas> кодом, без картинок
// (всё собрано из прямоугольников и многоугольников, поэтому файлов графики нет).
const GameScreen = (() => {
  const canvas = document.getElementById("screen");
  let ctx = canvas.getContext("2d");
  const mainCtx = ctx;
  const W = canvas.width, H = canvas.height;
  const GROUND = 250, FEET = 282, U = 4;          // линия земли, «ноги» персонажей, размер пикселя спрайта
  const HERO_X = 150, ENEMY_X = 480;

  const S = {
    ready: false, t: 0, loc: "village", locName: "", cls: "warrior", level: 1, won: false, winShown: false,
    hero: { hp: 1, max: 1, view: 1, shown: 1, lag: 1, mp: 0, maxmp: 1, shake: 0, lunge: null, down: null, glow: 0 },
    enemy: null, dying: null, floats: [], particles: [], fx: [], timers: [], queue: [], wait: 0,
    busy: false, idle: [], shake: 0, flash: null, banner: null, fade: 0, timeScale: 1, ambAcc: 0, previews: [],
  };

  // ---------- вспомогательные функции рисования ----------
  const r = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x * U, y * U, w * U, h * U); };
  const poly = (pts, c) => {
    ctx.fillStyle = c; ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * U, y * U) : ctx.moveTo(x * U, y * U)));
    ctx.closePath(); ctx.fill();
  };
  const circle = (x, y, rad, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill(); };
  const text = (str, x, y, size, color, align = "center") => {
    ctx.font = `bold ${size}px system-ui, sans-serif`; ctx.textAlign = align;
    ctx.lineWidth = 4; ctx.strokeStyle = "#000"; ctx.strokeText(str, x, y);
    ctx.fillStyle = color; ctx.fillText(str, x, y);
  };
  const bar = (x, y, w, h, val, max, color) => {
    ctx.fillStyle = "#000a"; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = color; ctx.fillRect(x, y, Math.max(0, w * val / Math.max(1, max)), h);
  };

  // ---------- фоны локаций ----------
  const TREES = [30, 110, 290, 370, 520, 610];
  function background(loc) {
    const sky = { village: ["#6ec6ff", "#d6f0ff"], forest: ["#16301f", "#3d6b4a"],
                  cave: ["#120e1d", "#2a2140"], castle: ["#2b0f14", "#8a3326"] }[loc];
    const g = ctx.createLinearGradient(0, 0, 0, GROUND);
    g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, GROUND);

    if (loc === "village") {
      circle(560, 60, 28, "#ffe27a");
      const cx = (S.t * 12) % (W + 160) - 80;
      circle(cx, 55, 18, "#fff"); circle(cx + 22, 60, 22, "#fff"); circle(cx + 46, 55, 16, "#fff");
      [[250, 90, "#c0793a"], [370, 70, "#b0663a"], [500, 80, "#c0793a"]].forEach(([x, w, c]) => {
        ctx.fillStyle = c; ctx.fillRect(x, GROUND - 60, w, 60);
        ctx.fillStyle = "#8b2e2e"; ctx.beginPath();
        ctx.moveTo(x - 8, GROUND - 60); ctx.lineTo(x + w / 2, GROUND - 100); ctx.lineTo(x + w + 8, GROUND - 60); ctx.fill();
        ctx.fillStyle = "#4a2c17"; ctx.fillRect(x + w / 2 - 8, GROUND - 28, 16, 28);
        ctx.fillStyle = "#ffe9a0"; ctx.fillRect(x + 8, GROUND - 48, 12, 12);
      });
    } else if (loc === "forest") {
      TREES.forEach((x, i) => {
        const h = 90 + (i % 3) * 25;
        ctx.fillStyle = "#3b2a1a"; ctx.fillRect(x - 6, GROUND - 40, 12, 40);
        ["#1f4d2b", "#256338", "#2b7541"].forEach((c, k) => {
          ctx.fillStyle = c; ctx.beginPath();
          ctx.moveTo(x - 40 + k * 8, GROUND - 30 - k * 30); ctx.lineTo(x, GROUND - h - k * 18 - 20);
          ctx.lineTo(x + 40 - k * 8, GROUND - 30 - k * 30); ctx.fill();
        });
      });
      for (let i = 0; i < 8; i++) {   // светлячки
        const a = 0.4 + 0.6 * Math.abs(Math.sin(S.t * 2 + i));
        circle(60 + i * 75 + Math.sin(S.t + i) * 10, 120 + (i % 3) * 30 + Math.cos(S.t * 1.3 + i) * 8, 2.5, `rgba(220,255,120,${a})`);
      }
    } else if (loc === "cave") {
      ctx.fillStyle = "#0d0a16";
      for (let x = 0; x < W; x += 46) {
        const h = 30 + ((x * 7) % 50);
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 23, h); ctx.lineTo(x + 46, 0); ctx.fill();
      }
      const glow = 0.6 + 0.4 * Math.sin(S.t * 2);
      [[90, 36], [330, 48], [590, 40]].forEach(([x, h]) => {
        ctx.fillStyle = `rgba(110,231,255,${glow})`; ctx.beginPath();
        ctx.moveTo(x - 12, GROUND); ctx.lineTo(x, GROUND - h); ctx.lineTo(x + 12, GROUND); ctx.fill();
        ctx.fillStyle = `rgba(110,231,255,${glow * 0.2})`; ctx.fillRect(x - 40, GROUND - 60, 80, 60);
      });
    } else {  // castle
      circle(90, 64, 26, "#f4efe0");
      ctx.fillStyle = "#1a0c0f"; ctx.fillRect(300, 120, 320, GROUND - 120);
      [[300, 70], [380, 100], [470, 60], [560, 90]].forEach(([x, top]) => {
        ctx.fillRect(x, top, 60, GROUND - top);
        for (let k = 0; k < 4; k++) ctx.fillRect(x + k * 16, top - 10, 10, 10);
      });
      ctx.fillStyle = "#ffb347";
      [[322, 150], [402, 130], [492, 100], [582, 130], [440, 190]].forEach(([x, y]) => ctx.fillRect(x, y, 10, 16));
    }

    const ground = { village: "#5a8f3c", forest: "#2f5a2f", cave: "#3a3048", castle: "#3b2a2a" }[loc];
    ctx.fillStyle = ground; ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = "#0004"; ctx.fillRect(0, GROUND, W, 5);
    if (loc === "castle") { ctx.fillStyle = `rgba(255,90,30,${0.25 + 0.1 * Math.sin(S.t * 3)})`; ctx.fillRect(0, GROUND, W, 8); }
  }

  // ---------- герой ----------
  function heroSprite(cls) {
    const skin = "#f0c8a0", dark = "#2c2c3a";
    r(-3, -6, 2.5, 6, dark); r(0.5, -6, 2.5, 6, dark);                 // ноги
    const body = { warrior: "#c0392b", mage: "#2e5fd1", rogue: "#2f8f4e" }[cls];
    r(-4, -15, 8, 9, body); r(-5.5, -14, 1.8, 6, body); r(3.7, -14, 1.8, 6, body);   // тело и руки
    r(-3, -22, 6, 7, skin);                                              // голова
    r(-2, -19, 1, 1.2, "#222"); r(1, -19, 1, 1.2, "#222");              // глаза
    if (cls === "warrior") {
      r(-3.5, -24, 7, 3, "#aab"); r(-0.5, -27, 1.2, 3, "#c0392b");      // шлем
      r(5.5, -26, 1.3, 15, "#e4e8ee"); r(4, -11, 4.5, 1.3, "#b8860b");  // меч
      r(-9, -15, 4, 7, "#8a6d3b");                                       // щит
    } else if (cls === "mage") {
      poly([[-5, -22], [0, -36], [5, -22]], "#1f3a8a"); r(-6, -23, 12, 1.6, "#1f3a8a");   // шляпа
      r(6, -32, 1, 32, "#6b4423");                                       // посох
      circle(6.5 * U, -33 * U, 2.6 * U, `rgba(127,220,255,${0.7 + 0.3 * Math.sin(S.t * 5)})`);
    } else {
      r(-4, -24, 8, 3, "#1e6b3a"); r(-4, -22, 1.5, 6, "#1e6b3a"); r(2.5, -22, 1.5, 6, "#1e6b3a");  // капюшон
      r(-3, -15.5, 6, 1.5, "#a33"); r(5.5, -15, 1, 7, "#ccd");                                       // шарф, кинжал
    }
  }

  // ---------- враги (нарисованы лицом вправо, потом отражаются) ----------
  function enemySprite(id) {
    const f = Math.sin(S.t * 12);
    if (id === "goblin") {
      r(-3, -5, 2, 5, "#2d6a2d"); r(1, -5, 2, 5, "#2d6a2d"); r(-4, -13, 8, 8, "#3fa13f");
      r(-4, -21, 8, 8, "#4fb84f"); r(-7, -19, 3, 2, "#4fb84f"); r(4, -19, 3, 2, "#4fb84f");
      r(-2, -18, 1.5, 1.5, "#f00"); r(1, -18, 1.5, 1.5, "#f00"); r(-2, -15, 4, 1, "#111"); r(5, -13, 1, 7, "#ccc");
    } else if (id === "wolf") {
      r(-13, -14, 5, 2, "#7d7d88"); r(-9, -13, 16, 8, "#7d7d88"); r(5, -17, 8, 7, "#8d8d98");
      r(11, -14, 4, 3, "#6a6a74"); r(6, -20, 2, 3, "#6a6a74"); r(10, -20, 2, 3, "#6a6a74");
      r(10, -16, 1.3, 1.3, "#ff0"); r(12, -11, 1, 1.5, "#fff");
      [-8, -3, 2, 5].forEach((x) => r(x, -5, 2, 5, "#5d5d68"));
    } else if (id === "skeleton") {
      r(-3, -8, 1.5, 8, "#e8e8e0"); r(1.5, -8, 1.5, 8, "#e8e8e0"); r(-3, -10, 6, 2, "#d8d8d0");
      [-18, -16, -14, -12].forEach((y) => r(-4, y, 8, 1.1, "#e8e8e0")); r(-0.5, -19, 1, 9, "#e8e8e0");
      r(-4, -28, 8, 8, "#f2f2ea"); r(-2.5, -25, 2, 2.5, "#111"); r(0.5, -25, 2, 2.5, "#111"); r(-2.5, -21, 5, 1.4, "#ddd");
      r(-6, -19, 2, 8, "#e8e8e0"); r(4, -19, 2, 8, "#e8e8e0"); r(6, -27, 1.2, 16, "#9aa");
    } else if (id === "bat") {
      ctx.translate(0, -30 * 1 + Math.sin(S.t * 4) * 6);
      poly([[-3, -6], [-15, -8 + f * 8], [-11, 0]], "#4b2a73"); poly([[3, -6], [15, -8 + f * 8], [11, 0]], "#4b2a73");
      r(-3, -8, 6, 8, "#6a3d9a"); r(-3, -13, 6, 5, "#7d4cb0"); r(-3, -16, 2, 3, "#7d4cb0"); r(1, -16, 2, 3, "#7d4cb0");
      r(-2, -11, 1.3, 1.3, "#f33"); r(1, -11, 1.3, 1.3, "#f33");
    } else if (id === "orc") {
      r(-5, -8, 4, 8, "#4a5a2a"); r(1, -8, 4, 8, "#4a5a2a"); r(-7, -20, 14, 12, "#5e7a32"); r(-7, -11, 14, 2, "#3b2a1a");
      r(-5, -29, 10, 9, "#6d8b3a"); r(-4, -22, 1.2, 2, "#fff"); r(2.8, -22, 1.2, 2, "#fff");
      r(-3, -26, 2, 1.5, "#f00"); r(1, -26, 2, 1.5, "#f00"); r(-10, -19, 3, 10, "#5e7a32"); r(7, -19, 3, 10, "#5e7a32");
      r(10, -31, 1.5, 25, "#6b4423"); poly([[8, -31], [13, -31], [13, -25], [8, -26]], "#aab");
    } else if (id === "dragon") {
      poly([[-4, -18], [-8, -40 + f * 3], [-20, -34 + f * 4], [-12, -18]], "#7a1414");        // крыло
      r(-26, -10, 5, 3, "#8a1a1a"); r(-21, -13, 10, 4, "#a82020");                             // хвост
      r(-12, -19, 24, 14, "#a82020"); r(-8, -11, 16, 6, "#d9a35a");                            // тело, брюхо
      r(-10, -6, 5, 6, "#8a1a1a"); r(5, -6, 5, 6, "#8a1a1a");                                  // лапы
      r(8, -27, 5, 10, "#a82020"); r(8, -33, 12, 8, "#b52a2a"); r(18, -31, 6, 5, "#b52a2a");   // шея, голова
      r(9, -37, 2, 4, "#e8d8a0"); r(15, -37, 2, 4, "#e8d8a0"); r(14, -31, 2, 2, "#ff0");       // рога, глаз
      if (Math.sin(S.t * 6) > 0) { r(24, -29, 7, 3, "#ff8c1a"); r(24, -28, 11, 1.5, "#ffd24a"); }
    }
  }

  // ===================== утилиты =====================
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rrect = (x, y, w, h, rad) => {
    ctx.beginPath(); ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath();
  };
  const after = (sec, fn) => S.timers.push({ t: sec, fn });
  function withCtx(c, fn) { const old = ctx; ctx = c; try { fn(); } finally { ctx = old; } }

  // ===================== звук (синтез WebAudio, по умолчанию выключен) =====================
  let actx = null, soundOn = false;
  function audio() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
    return actx;
  }
  function tone(freq, dur, type = "square", vol = 0.07, slide = 0, delay = 0) {
    if (!soundOn || !audio()) return;
    const t0 = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(actx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol = 0.1, delay = 0) {
    if (!soundOn || !audio()) return;
    const n = Math.floor(actx.sampleRate * dur), buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = actx.createBufferSource(), g = actx.createGain();
    src.buffer = buf; g.gain.value = vol; src.connect(g); g.connect(actx.destination); src.start(actx.currentTime + delay);
  }
  const SFX = {
    hit: () => { noise(0.12, 0.12); tone(180, 0.12, "square", 0.07, -100); },
    crit: () => { noise(0.2, 0.18); tone(520, 0.2, "sawtooth", 0.08, -380); tone(90, 0.25, "square", 0.1); },
    skill: () => { tone(300, 0.35, "sawtooth", 0.07, 700); noise(0.3, 0.1, 0.15); },
    enemyhit: () => { noise(0.15, 0.13); tone(110, 0.2, "square", 0.1, -60); },
    heal: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.15, "triangle", 0.07, 0, i * 0.07)),
    coin: () => { tone(988, 0.07, "square", 0.05); tone(1319, 0.14, "square", 0.05, 0, 0.07); },
    levelup: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, "square", 0.07, 0, i * 0.1)),
    victory: () => [392, 392, 392, 523, 659, 784].forEach((f, i) => tone(f, 0.25, "square", 0.07, 0, i * 0.14)),
    defeat: () => [330, 262, 196, 131].forEach((f, i) => tone(f, 0.3, "sawtooth", 0.07, 0, i * 0.2)),
    spawn: () => tone(150, 0.3, "sawtooth", 0.05, 120),
    fire: () => { noise(0.5, 0.16); tone(120, 0.5, "sawtooth", 0.08, 60); },
  };
  const sfx = (n) => { try { if (SFX[n]) SFX[n](); } catch (e) { /* звук не критичен */ } };

  // ===================== эффекты =====================
  function burst(x, y, n, colors, o = {}) {
    const speed = o.speed || 220, life = o.life || 0.7, size = o.size || 4;
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), s = rand(speed * 0.3, speed);
      S.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.25, life: rand(life * 0.6, life),
                         max: life, size: rand(size * 0.5, size), color: colors[(Math.random() * colors.length) | 0],
                         grav: o.grav === undefined ? 320 : o.grav, glow: !!o.glow });
    }
  }
  const ring = (x, y, color, max = 90, life = 0.5, width = 6) => S.fx.push({ k: "ring", x, y, color, max, life, t: 0, width });
  const slash = (x, y, color, size = 70, flip = false, ang = -0.8) => S.fx.push({ k: "slash", x, y, color, size, life: 0.3, t: 0, ang, flip });
  const projectile = (x, y, tx, ty, dur, color, onHit) => S.fx.push({ k: "proj", x, y, sx: x, sy: y, tx, ty, dur, t: 0, color, onHit });
  const flame = (x, y, tx, ty, dur) => S.fx.push({ k: "flame", x, y, tx, ty, dur, t: 0 });
  const floatText = (x, y, str, color, size = 22) => S.floats.push({ x, y, str, color, size, t: 0, life: 1.2 });
  const banner = (str, color, dur = 1.2) => { S.banner = { str, color, t: 0, dur }; };
  const shake = (n) => { S.shake = Math.max(S.shake, n); };
  const flash = (rgb, a) => { S.flash = { rgb, a }; };

  function ambient(dt) {
    S.ambAcc += dt * ({ village: 5, forest: 4, cave: 6, castle: 16 }[S.loc] || 4);
    while (S.ambAcc >= 1) {
      S.ambAcc -= 1;
      if (S.particles.length > 420) break;
      if (S.loc === "castle") {
        S.particles.push({ x: rand(0, W), y: GROUND + rand(0, 70), vx: rand(-15, 15), vy: rand(-80, -35), life: 3, max: 3,
                           size: rand(1.5, 3.5), color: Math.random() < 0.5 ? "#ff8c1a" : "#ffd24a", grav: -4, glow: true });
      } else if (S.loc === "cave") {
        S.particles.push({ x: rand(0, W), y: rand(0, GROUND), vx: rand(-6, 6), vy: rand(3, 12), life: 5, max: 5,
                           size: 1.8, color: "#9ad0ff", grav: 0, glow: true });
      } else if (S.loc === "forest") {
        S.particles.push({ x: rand(0, W), y: rand(70, GROUND - 20), vx: rand(-14, 14), vy: rand(-10, 8), life: 4, max: 4,
                           size: 2.6, color: "#e5ff7a", grav: 0, glow: true });
      } else {
        S.particles.push({ x: rand(-10, W * 0.5), y: rand(0, 140), vx: rand(14, 34), vy: rand(8, 22), life: 6, max: 6,
                           size: 2, color: "#fff6c0", grav: 0 });
      }
    }
  }

  // ===================== события боя: разбор журнала сервера =====================
  function parseEvents(log, p) {
    const ev = [];
    log.forEach((line) => {
      let m;
      if (line.includes("Появился враг")) ev.push({ type: "spawn" });
      else if (line.includes("наносит вам") && (m = line.match(/(\d+) урона/))) ev.push({ type: "enemyhit", dmg: +m[1] });
      else if (line.startsWith("Критический удар") && (m = line.match(/(\d+) урона/))) ev.push({ type: "hit", dmg: +m[1], crit: true });
      else if (line.startsWith("«") && (m = line.match(/«(.+)»: (\d+) урона/))) ev.push({ type: "skill", name: m[1], dmg: +m[2] });
      else if ((m = line.match(/^Вы наносите (\d+) урона/))) ev.push({ type: "hit", dmg: +m[1] });
      else if ((m = line.match(/\+(\d+) HP/))) ev.push({ type: "heal", amount: +m[1] });
      else if ((m = line.match(/\+(\d+) MP/))) ev.push({ type: "mana", amount: +m[1] });
      else if ((m = line.match(/^Победа над .*\+(\d+) опыта, \+(\d+) золота/))) ev.push({ type: "kill", xp: +m[1], gold: +m[2] });
      else if (line.startsWith("Новый уровень")) ev.push({ type: "levelup", level: p.level });
      else if (line.startsWith("Вы повержены")) ev.push({ type: "defeat" });
      else if (line.includes("Вам удалось сбежать")) ev.push({ type: "flee" });
      else if (line.includes("Побег не удался")) ev.push({ type: "text", text: "Не удалось!", color: "#ddd" });
      else if (line.includes("не даёт вам уйти")) ev.push({ type: "text", text: "Не уйти!", color: "#ff8a7a" });
      else if (line.includes("Недостаточно маны")) ev.push({ type: "text", text: "Нет маны!", color: "#6bb5ff" });
      else if ((m = line.match(/кошелёк: \+(\d+) золота/))) ev.push({ type: "loot", text: "+" + m[1] + " золота", color: "#f1c40f" });
      else if (line.includes("выпало") || line.includes("нашли Зелье")) ev.push({ type: "loot", text: "Зелье здоровья!", color: "#ff7a90" });
      else if (line.includes("Дракон повержен")) ev.push({ type: "win" });
    });
    return ev;
  }

  const enemyCenter = (e) => ({ x: e.x + e.ox, y: FEET - (e.boss ? 125 : 62) });

  function playAttack(ev) {
    const e = S.enemy || S.dying, h = S.hero;
    if (!e) return 0.3;
    const isSkill = ev.type === "skill", c = enemyCenter(e);
    const impact = () => {
      e.shake = 1; e.view = clamp(e.view - ev.dmg, 0, e.max);
      const big = ev.crit || isSkill;
      burst(c.x, c.y, big ? 26 : 14, ["#fff", "#ffe08a", "#ffb347"], { speed: big ? 300 : 210, glow: true });
      floatText(c.x, c.y - 40, "-" + ev.dmg + (ev.crit ? "!" : ""), ev.crit ? "#ffe14a" : "#ffb03a", ev.crit ? 34 : 24);
      shake(ev.crit ? 12 : isSkill ? 9 : 5);
      if (ev.crit) { flash("255,255,255", 0.45); S.timeScale = 0.22; floatText(c.x, c.y - 75, "КРИТ!", "#fff", 18); }
      sfx(ev.crit ? "crit" : isSkill ? "skill" : "hit");
    };
    if (isSkill) banner(ev.name + "!", "#ffd86b", 1.0);
    if (isSkill && S.cls === "mage") {
      sfx("skill");
      projectile(HERO_X + 28, FEET - 133, c.x, c.y, 0.5, "#ff7a1a", () => { ring(c.x, c.y, "#ff9f43", 110, 0.5, 8); impact(); });
      return 1.15;
    }
    const dist = c.x - HERO_X - (e.boss ? 170 : 85);
    h.lunge = { t: 0, dur: isSkill ? 0.6 : 0.44, dist };
    after((isSkill ? 0.6 : 0.44) * 0.45, () => {
      slash(c.x - 10, c.y, isSkill ? "#ffd86b" : "#9fd3ff", isSkill ? 95 : 70, false, -0.9);
      if (isSkill && S.cls === "rogue") after(0.12, () => slash(c.x + 8, c.y + 10, "#8bffb0", 80, false, -0.5));
      if (isSkill && S.cls === "warrior") ring(c.x, FEET, "#ffb347", 120, 0.5, 10);
      impact();
    });
    return isSkill ? 1.0 : 0.82;
  }

  function playEnemyHit(ev) {
    const e = S.enemy || S.dying, h = S.hero;
    const impact = () => {
      h.shake = 1; h.view = clamp(h.view - ev.dmg, 0, h.max);
      burst(HERO_X, FEET - 70, 16, ["#ff5a4a", "#ff8a7a", "#fff"], { speed: 230 });
      slash(HERO_X + 6, FEET - 70, "#ff6a5a", 62, true, -0.7);
      floatText(HERO_X, FEET - 150, "-" + ev.dmg, "#ff5a4a", 26);
      shake(8); flash("200,0,0", 0.3); sfx("enemyhit");
    };
    if (!e) { impact(); return 0.5; }
    if (e.id === "dragon") {
      const c = enemyCenter(e);
      sfx("fire"); shake(3);
      flame(c.x - 130, c.y - 55, HERO_X + 20, FEET - 70, 0.7);
      after(0.5, impact);
      return 1.25;
    }
    e.lunge = { t: 0, dur: 0.46, dist: -(e.x - HERO_X - 95) };
    after(0.46 * 0.45, impact);
    return 0.9;
  }

  function playEvent(ev) {
    const h = S.hero;
    switch (ev.type) {
      case "spawn": sfx("spawn"); shake(3); return 0.75;
      case "hit": case "skill": return playAttack(ev);
      case "enemyhit": return playEnemyHit(ev);
      case "heal":
        h.view = clamp(h.view + ev.amount, 0, h.max); sfx("heal");
        burst(HERO_X, FEET - 40, 22, ["#7dffa0", "#c8ffd8", "#fff"], { speed: 70, grav: -90, glow: true, size: 5, life: 1 });
        ring(HERO_X, FEET - 10, "#4cd964", 60, 0.6, 5);
        floatText(HERO_X, FEET - 150, "+" + ev.amount, "#4cd964", 26);
        return 0.7;
      case "mana":
        sfx("heal"); burst(HERO_X, FEET - 40, 20, ["#7ac0ff", "#cfe6ff"], { speed: 70, grav: -90, glow: true, size: 5, life: 1 });
        floatText(HERO_X, FEET - 150, "+" + ev.amount + " MP", "#4aa3ff", 22);
        return 0.6;
      case "kill": {
        const e = S.dying || S.enemy;
        if (e) {
          const c = enemyCenter(e);
          e.state = "dying"; e.dt = 0; e.view = 0;
          burst(c.x, c.y, 46, ["#fff", "#ffd86b", "#ff9f43", "#ff5a4a"], { speed: 300, glow: true, size: 6 });
          ring(c.x, c.y, "#fff", 130, 0.6, 8); shake(10);
          after(0.25, () => { floatText(c.x, c.y - 30, "+" + ev.gold + " золота", "#f1c40f", 22); sfx("coin");
            burst(c.x, c.y, 18, ["#f1c40f", "#ffe27a"], { speed: 200, size: 5, glow: true }); });
        }
        floatText(HERO_X, FEET - 150, "+" + ev.xp + " опыта", "#7ec8ff", 20);
        return 1.0;
      }
      case "levelup":
        h.glow = 1; sfx("levelup"); banner("УРОВЕНЬ " + ev.level + "!", "#ffe27a", 1.4);
        ring(HERO_X, FEET - 60, "#ffe27a", 150, 0.9, 10); ring(HERO_X, FEET - 60, "#fff", 100, 0.7, 5);
        burst(HERO_X, FEET - 60, 50, ["#ffe27a", "#fff", "#ffb347"], { speed: 260, grav: 120, glow: true, size: 6, life: 1.2 });
        return 1.3;
      case "defeat":
        h.down = { t: 0 }; sfx("defeat"); banner("ПОРАЖЕНИЕ", "#ff5a4a", 1.6); flash("120,0,0", 0.55); shake(10);
        return 1.8;
      case "flee": {
        const e = S.dying || S.enemy;
        if (e) { e.state = "fleeing"; e.dt = 0; }
        floatText(HERO_X, FEET - 150, "Побег!", "#ddd", 22);
        return 0.8;
      }
      case "text": floatText(HERO_X, FEET - 150, ev.text, ev.color, 22); return 0.5;
      case "loot": sfx("coin"); floatText(HERO_X, FEET - 150, ev.text, ev.color, 22);
        burst(HERO_X, FEET - 60, 14, ["#ffe27a", "#fff"], { speed: 160, glow: true, size: 4 }); return 0.7;
      case "win":
        S.winShown = true; sfx("victory"); banner("ПОБЕДА!", "#ffe27a", 2.2); shake(8); flash("255,240,200", 0.5);
        return 1.2;
      case "travel":
        S.fade = { t: 0, to: ev.to, name: ev.name, swapped: false };
        return 0.6;
      default: return 0;
    }
  }

  // ===================== обновление состояния от сервера =====================
  const newEnemy = (e, instant) => ({ id: e.id, name: e.name, boss: e.boss, hp: e.hp, max: e.max_hp, view: e.hp, shown: e.hp,
                                      lag: e.hp, x: instant ? ENEMY_X : W + 120, ox: 0, shake: 0, lunge: null, state: "alive", dt: 0 });

  function update(data, log) {
    const p = data.player, h = S.hero, first = !S.ready;
    S.cls = p.char_class; S.level = p.level; S.won = p.won;
    h.hp = p.hp; h.max = p.max_hp; h.mp = p.mp; h.maxmp = p.max_mp;
    if (first) { h.view = h.shown = h.lag = p.hp; S.loc = data.location.id; S.locName = data.location.name; S.winShown = p.won; }

    const e = p.enemy;
    if (e) {
      if (!S.enemy) S.enemy = newEnemy(e, first);
      S.enemy.hp = e.hp; S.enemy.max = e.max_hp;
    } else if (S.enemy) {
      if (log.some((l) => /Победа|сбежать|повержены/.test(l))) S.dying = { ...S.enemy, hp: 0, state: "alive", dt: 0 };
      S.enemy = null;
    }

    const events = first ? [] : parseEvents(log, p);
    if (!first && data.location.id !== S.loc) events.push({ type: "travel", to: data.location.id, name: data.location.name });
    if (first) S.queue = [];
    S.queue.push(...events);
    if (S.queue.length) S.busy = true;
    S.ready = true;
  }

  function finish() {
    const h = S.hero;
    S.busy = false; h.view = h.hp; h.down = null;
    if (S.enemy) S.enemy.view = S.enemy.hp;
    if (S.dying && S.dying.state === "alive") S.dying = null;
    S.idle.splice(0).forEach((f) => f());
  }

  function tick(dt, real) {
    const h = S.hero;
    // очередь событий
    if (S.wait > 0) S.wait -= dt;
    else if (S.queue.length) S.wait = playEvent(S.queue.shift()) || 0;
    else if (S.busy && !S.fade && S.timers.length === 0) finish();
    // таймеры
    S.timers.forEach((t) => { t.t -= dt; });
    const due = S.timers.filter((t) => t.t <= 0);
    S.timers = S.timers.filter((t) => t.t > 0);
    due.forEach((t) => t.fn());
    // герой
    h.shown += (h.view - h.shown) * Math.min(1, dt * 12);
    h.lag += (h.shown - h.lag) * Math.min(1, dt * 2.5);
    h.shake = Math.max(0, h.shake - dt * 3); h.glow = Math.max(0, h.glow - dt * 0.8);
    if (h.lunge) { h.lunge.t += dt; if (h.lunge.t >= h.lunge.dur) h.lunge = null; }
    if (h.down) h.down.t += dt;
    // враги
    [S.enemy, S.dying].forEach((e) => {
      if (!e) return;
      e.shown += (e.view - e.shown) * Math.min(1, dt * 12); e.lag += (e.shown - e.lag) * Math.min(1, dt * 2.5);
      e.shake = Math.max(0, e.shake - dt * 3); e.x += (ENEMY_X - e.x) * Math.min(1, real * 6) * (e === S.enemy ? 1 : 0);
      if (e.lunge) { e.lunge.t += dt; if (e.lunge.t >= e.lunge.dur) e.lunge = null; }
      e.ox = e.lunge ? e.lunge.dist * Math.sin(Math.PI * e.lunge.t / e.lunge.dur) : 0;
      if (e.state !== "alive") e.dt += dt;
    });
    if (S.dying && S.dying.state !== "alive" && S.dying.dt > 0.9) S.dying = null;
    // переход между локациями
    if (S.fade) {
      S.fade.t += dt;
      if (!S.fade.swapped && S.fade.t > 0.25) { S.fade.swapped = true; S.loc = S.fade.to; S.locName = S.fade.name; h.down = null; h.view = h.hp; }
      if (S.fade.t > 0.6) S.fade = 0;
    }
    // эффекты
    S.fx.forEach((f) => {
      f.t += dt;
      if (f.k === "proj") {
        const p = clamp(f.t / f.dur, 0, 1);
        f.x = f.sx + (f.tx - f.sx) * p; f.y = f.sy + (f.ty - f.sy) * p - Math.sin(Math.PI * p) * 36;
        for (let i = 0; i < 2; i++) S.particles.push({ x: f.x, y: f.y, vx: rand(-40, 40), vy: rand(-40, 40), life: 0.35, max: 0.35, size: rand(3, 8), color: "#ffb347", grav: 0, glow: true });
        if (p >= 1 && !f.done) { f.done = true; if (f.onHit) f.onHit(); }
      } else if (f.k === "flame") {
        const p = clamp(f.t / f.dur, 0, 1);
        for (let i = 0; i < 5; i++) {
          const q = rand(0, p);
          S.particles.push({ x: f.x + (f.tx - f.x) * q + rand(-8, 8), y: f.y + (f.ty - f.y) * q + rand(-8, 8), vx: rand(-25, 25), vy: rand(-45, 10),
                             life: 0.5, max: 0.5, size: rand(7, 15) * (0.5 + q), grav: -20, glow: true,
                             color: ["#ff4d1a", "#ff9f1a", "#ffd24a"][(Math.random() * 3) | 0] });
        }
      }
    });
    S.fx = S.fx.filter((f) => (f.k === "proj" ? !f.done : f.t < (f.life !== undefined ? f.life : f.dur)));
    // частицы, тексты, экранные эффекты
    ambient(dt);
    if (S.winShown) for (let i = 0; i < 3; i++) S.particles.push({ x: rand(0, W), y: -8, vx: rand(-30, 30), vy: rand(60, 140), life: 4, max: 4, size: rand(3, 6), rect: true, rot: rand(0, 6), grav: 20, glow: false, color: ["#ffe27a", "#ff7a90", "#7ec8ff", "#7dffa0", "#fff"][(Math.random() * 5) | 0] });
    S.particles.forEach((q) => { q.life -= dt; q.vy += q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.rect) q.rot += dt * 6; });
    S.particles = S.particles.filter((q) => q.life > 0 && q.y < H + 20);
    S.floats.forEach((f) => { f.t += dt; });
    S.floats = S.floats.filter((f) => f.t < f.life);
    if (S.banner) { S.banner.t += dt; if (S.banner.t > S.banner.dur) S.banner = null; }
    S.shake = Math.max(0, S.shake - dt * 28);
    if (S.flash) { S.flash.a -= dt * 1.6; if (S.flash.a <= 0) S.flash = null; }
  }

  // ===================== рисование =====================
  function bar2(x, y, w, hgt, val, lag, max, c1, c2) {
    ctx.fillStyle = "rgba(0,0,0,.7)"; rrect(x - 2, y - 2, w + 4, hgt + 4, (hgt + 4) / 2); ctx.fill();
    const lw = w * clamp(lag / max, 0, 1), vw = w * clamp(val / max, 0, 1);
    if (lw > 2) { ctx.fillStyle = "rgba(255,255,255,.5)"; rrect(x, y, lw, hgt, hgt / 2); ctx.fill(); }
    if (vw > 2) {
      const g = ctx.createLinearGradient(0, y, 0, y + hgt); g.addColorStop(0, c1); g.addColorStop(1, c2);
      ctx.fillStyle = g; rrect(x, y, vw, hgt, hgt / 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.28)"; ctx.fillRect(x + 3, y + 1, Math.max(0, vw - 6), hgt / 3);
    }
  }

  function drawHero() {
    const h = S.hero;
    let ox = 0, lean = 0;
    if (h.lunge) { const s = Math.sin(Math.PI * h.lunge.t / h.lunge.dur); ox = h.lunge.dist * s; lean = s * 0.22; }
    const sh = (Math.random() - 0.5) * h.shake * 12;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,.33)"; ctx.beginPath(); ctx.ellipse(HERO_X + ox, FEET + 2, 28, 6, 0, 0, 7); ctx.fill();
    if (h.glow > 0.02) {
      const g = ctx.createRadialGradient(HERO_X, FEET - 60, 5, HERO_X, FEET - 60, 110);
      g.addColorStop(0, `rgba(255,226,122,${h.glow * 0.7})`); g.addColorStop(1, "rgba(255,226,122,0)");
      ctx.fillStyle = g; ctx.fillRect(HERO_X - 120, FEET - 180, 240, 240);
    }
    ctx.translate(HERO_X + ox + sh, FEET + Math.sin(S.t * 3) * 2);
    if (h.down) { const p = clamp(h.down.t / 0.5, 0, 1); ctx.rotate(p * Math.PI / 2 * 0.9); ctx.translate(p * 10, 0); ctx.globalAlpha = 1 - p * 0.5; }
    else { ctx.rotate(lean); if (h.shake > 0.3 && Math.floor(S.t * 22) % 2) ctx.globalAlpha = 0.5; }
    heroSprite(S.cls);
    ctx.restore();
    if (!h.down) {
      bar2(HERO_X - 42, FEET - 134, 84, 9, h.shown, h.lag, h.max, "#ff6b5a", "#b3261e");
      bar2(HERO_X - 42, FEET - 122, 84, 5, h.mp, h.mp, h.maxmp, "#6bb5ff", "#2a6fc4");
    }
  }

  function drawEnemy(e) {
    const sc = e.boss ? 1.25 : 1.1;
    let alpha = 1, sy = 1, sx = 1, ox = e.ox, dy = Math.sin(S.t * 2.5 + 1) * 1.5;
    if (e.state === "dying") { const p = clamp(e.dt / 0.8, 0, 1); alpha = 1 - p; sy = 1 - 0.5 * p; sx = 1 + 0.25 * p; }
    if (e.state === "fleeing") { const p = clamp(e.dt / 0.7, 0, 1); alpha = 1 - p; ox += 260 * p; }
    if (e.id === "bat") dy = 0;
    const jitter = (Math.random() - 0.5) * e.shake * 12;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(0,0,0,.33)"; ctx.beginPath(); ctx.ellipse(e.x + ox, FEET + 2, e.boss ? 76 : 28, 6, 0, 0, 7); ctx.fill();
    ctx.translate(e.x + ox + jitter, FEET + dy);
    ctx.scale(-sc * sx, sc * sy);
    if (e.shake > 0.3 && Math.floor(S.t * 22) % 2) ctx.globalAlpha = alpha * 0.5;
    enemySprite(e.id);
    ctx.restore();
  }

  function drawEnemyBar(e) {
    if (e.state !== "alive") return;
    const top = FEET - (e.boss ? 222 : 112), cx = e.x;
    ctx.font = "bold 13px system-ui, sans-serif";
    text(e.name, cx, top - 8, 14, e.boss ? "#ffb347" : "#fff");
    bar2(cx - 52, top, 104, 9, e.shown, e.lag, e.max, "#ff6b5a", "#b3261e");
  }

  function drawHud() {
    ctx.font = "bold 15px Georgia, serif";
    const tw = ctx.measureText(S.locName).width + 28;
    ctx.fillStyle = "rgba(10,10,25,.72)"; rrect(10, 10, tw, 30, 9); ctx.fill();
    ctx.strokeStyle = "#c9a24a"; ctx.lineWidth = 1.5; rrect(10, 10, tw, 30, 9); ctx.stroke();
    text(S.locName, 24, 31, 15, "#f3e6b8", "left");
    const g = ctx.createLinearGradient(0, 8, 0, 52); g.addColorStop(0, "#ffe27a"); g.addColorStop(1, "#b8862b");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(W - 34, 30, 21, 0, 7); ctx.fill();
    ctx.strokeStyle = "#fff6"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#3a2706"; ctx.font = "bold 11px system-ui"; ctx.textAlign = "center"; ctx.fillText("УР.", W - 34, 24);
    ctx.font = "bold 18px system-ui"; ctx.fillText(String(S.level), W - 34, 42);
  }

  function drawParticles() {
    S.particles.forEach((q) => {
      const a = clamp(q.life / q.max, 0, 1);
      ctx.globalAlpha = a; ctx.globalCompositeOperation = q.glow ? "lighter" : "source-over"; ctx.fillStyle = q.color;
      if (q.rect) { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.fillRect(-q.size, -q.size / 2, q.size * 2, q.size); ctx.restore(); }
      else { ctx.beginPath(); ctx.arc(q.x, q.y, q.size * (q.glow ? 1 : 0.4 + 0.6 * a), 0, 7); ctx.fill(); }
    });
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }

  function drawFx() {
    S.fx.forEach((f) => {
      if (f.k === "ring") {
        const p = f.t / f.life; ctx.globalAlpha = 1 - p; ctx.strokeStyle = f.color; ctx.lineWidth = f.width * (1 - p) + 1;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.max * p, 0, 7); ctx.stroke();
      } else if (f.k === "slash") {
        const p = f.t / f.life, sweep = Math.min(1, p * 2.4) * 2.0;
        ctx.save(); ctx.translate(f.x, f.y); if (f.flip) ctx.scale(-1, 1); ctx.rotate(f.ang);
        ctx.globalAlpha = (1 - p) * 0.95; ctx.lineCap = "round";
        ctx.strokeStyle = f.color; ctx.lineWidth = 14 * (1 - p) + 3; ctx.beginPath(); ctx.arc(0, 0, f.size, -1.2, -1.2 + sweep); ctx.stroke();
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 5 * (1 - p) + 1; ctx.beginPath(); ctx.arc(0, 0, f.size, -1.2, -1.2 + sweep); ctx.stroke();
        ctx.restore();
      } else if (f.k === "proj") {
        const g = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, 26);
        g.addColorStop(0, "#fff"); g.addColorStop(0.35, f.color); g.addColorStop(1, "rgba(255,120,20,0)");
        ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, 26, 0, 7); ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
  }

  function drawFloats() {
    S.floats.forEach((f) => {
      const p = f.t / f.life, pop = 1 + 0.6 * Math.max(0, 1 - f.t * 7);
      ctx.globalAlpha = p < 0.7 ? 1 : (1 - p) / 0.3;
      text(f.str, f.x + Math.sin(f.t * 6) * 3, f.y - f.t * 38, Math.round(f.size * pop), f.color);
    });
    ctx.globalAlpha = 1;
  }

  let vignette = null;
  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (S.shake > 0.4) {
      ctx.translate(W / 2 + rand(-S.shake, S.shake), H / 2 + rand(-S.shake, S.shake));
      ctx.scale(1.03, 1.03); ctx.translate(-W / 2, -H / 2);
    }
    background(S.loc);
    if (S.loc === "castle") {                               // мерцающие звёзды ночного неба
      for (let i = 0; i < 28; i++) {
        ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(S.t * 1.5 + i)); ctx.fillStyle = "#fff";
        ctx.fillRect((i * 97) % W, (i * 53) % 110, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
    if (S.dying) drawEnemy(S.dying);
    if (S.enemy) drawEnemy(S.enemy);
    drawHero();
    if (S.enemy) drawEnemyBar(S.enemy);
    if (S.dying) drawEnemyBar(S.dying);
    drawParticles(); drawFx(); drawFloats();
    ctx.restore();
    if (!vignette) {
      vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
      vignette.addColorStop(0, "rgba(0,0,0,0)"); vignette.addColorStop(1, "rgba(0,0,0,.5)");
    }
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
    drawHud();
    if (S.flash) { ctx.fillStyle = `rgba(${S.flash.rgb},${clamp(S.flash.a, 0, 1)})`; ctx.fillRect(0, 0, W, H); }
    if (S.banner) {
      const b = S.banner, p = b.t / b.dur, pop = 1 + 0.4 * Math.max(0, 1 - b.t * 5);
      ctx.globalAlpha = p < 0.75 ? 1 : (1 - p) / 0.25;
      text(b.str, W / 2, 112, Math.round(46 * pop), b.color);
      ctx.globalAlpha = 1;
    }
    if (S.won && S.winShown && !S.banner) {
      ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(0, H / 2 - 56, W, 112);
      text("ПОБЕДА!", W / 2, H / 2 + 6, 52, "#ffe27a");
      text("Дракон повержен, королевство спасено", W / 2, H / 2 + 38, 17, "#fff");
    }
    if (S.fade) {                                           // затемнение при смене локации
      const a = S.fade.t < 0.25 ? S.fade.t / 0.25 : 1 - (S.fade.t - 0.25) / 0.35;
      ctx.fillStyle = `rgba(0,0,0,${clamp(a, 0, 1)})`; ctx.fillRect(0, 0, W, H);
    }
  }

  function drawPreviews() {
    S.previews.forEach(({ c, cls }) => {
      if (c.offsetParent === null) return;
      withCtx(c.getContext("2d"), () => {
        const w = c.width, hh = c.height, g = ctx.createLinearGradient(0, 0, 0, hh);
        g.addColorStop(0, "#2d3266"); g.addColorStop(1, "#12142a"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, hh);
        ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(w / 2, hh - 14, 34, 7, 0, 0, 7); ctx.fill();
        ctx.save(); ctx.translate(w / 2, hh - 16 + Math.sin(S.t * 3) * 2); ctx.scale(0.92, 0.92); heroSprite(cls); ctx.restore();
      });
    });
  }

  let last = 0;
  function frame(ts) {
    const real = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts;
    S.t = ts / 1000;
    S.timeScale += (1 - S.timeScale) * Math.min(1, real * 5);
    if (canvas.offsetParent !== null) { tick(real * S.timeScale, real); draw(); }
    drawPreviews();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    update,
    isBusy: () => S.busy,
    whenIdle: (cb) => { if (S.busy) S.idle.push(cb); else cb(); },
    reset: () => { S.ready = false; S.won = false; S.winShown = false; S.queue = []; S.busy = false; S.wait = 0;
                   S.enemy = null; S.dying = null; S.fx = []; S.floats = []; S.timers = []; S.idle = []; S.hero.down = null; },
    preview: (c, cls) => { S.previews.push({ c, cls }); },
    clearPreviews: () => { S.previews = []; },
    setSound: (on) => { soundOn = !!on; if (soundOn) { const a = audio(); if (a && a.state === "suspended") a.resume(); sfx("coin"); } },
    isSound: () => soundOn,
  };
})();
