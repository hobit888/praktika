// Клиент: рисует панели по данным от /api и отправляет действия игрока.
// Сам игровой экран (canvas, анимации) находится в screen.js.
const $ = (id) => document.getElementById(id);
const ICON = { potion: "🧪", weapon: "⚔️", armor: "🛡️" };
let logLines = [];
let lastData = null;
let statsEls = null;
let waiting = false;

async function api(path, body) {
  const opts = body === undefined
    ? {}
    : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  const res = await fetch(path, opts);
  return res.json();
}

function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

function button(label, onClick, disabled = false, cls = "") {
  const b = el("button", label, cls);
  b.disabled = disabled;
  b.onclick = onClick;
  return b;
}

async function act(action, target) {
  if (waiting || GameScreen.isBusy()) return;      // пока идёт анимация, действия блокируются
  waiting = true;
  try { render(await api("/api/action", { action, target })); } finally { waiting = false; }
}

async function createHero(classId) {
  const data = await api("/api/new", { name: $("name").value, char_class: classId });
  if (data.error) { alert(data.error); return; }
  logLines = [];
  GameScreen.reset();
  GameScreen.clearPreviews();
  render(data);
}

function renderCreate(classes) {
  $("create").hidden = false;
  $("game").hidden = true;
  GameScreen.clearPreviews();
  const box = $("classes");
  box.replaceChildren();
  classes.forEach((c) => {
    const card = el("div", undefined, "hero-card");
    const cv = el("canvas", undefined, "preview");
    cv.width = 120; cv.height = 150;
    GameScreen.preview(cv, c.id);
    const info = el("div", undefined, "hero-info");
    info.append(el("h3", c.name));
    info.append(el("div", `❤ ${c.hp}   ✦ ${c.mp}   ⚔ ${c.attack}   🛡 ${c.defense}`, "chips"));
    info.append(el("div", `Навык: ${c.skill.name} (${c.skill.cost} MP)`, "muted"));
    info.append(button(`Играть: ${c.name}`, () => createHero(c.id), false, "btn-gold"));
    card.append(cv, info);
    box.append(card);
  });
}

// ---------- панели ----------
function barBlock(cls) {
  const wrap = el("div", undefined, "bar2");
  const fill = el("div", undefined, "fill " + cls);
  const lab = el("span", "", "lab");
  wrap.append(fill, lab);
  return { wrap, fill, lab };
}

function renderStats(d) {
  const p = d.player, s = d.derived, box = $("stats");
  if (!statsEls) {
    statsEls = { title: el("div", "", "hero-title"), hp: barBlock("hp"), mp: barBlock("mp"), xp: barBlock("xp"), chips: el("div", "", "chips") };
    box.replaceChildren(statsEls.title, statsEls.hp.wrap, statsEls.mp.wrap, statsEls.xp.wrap, statsEls.chips);
  }
  const set = (b, label, val, max) => { b.fill.style.width = `${Math.max(0, Math.min(100, (val / max) * 100))}%`; b.lab.textContent = `${label} ${val}/${max}`; };
  statsEls.title.textContent = `${p.name} · ${s.class_name} · ур. ${p.level}`;
  set(statsEls.hp, "HP", p.hp, p.max_hp);
  set(statsEls.mp, "MP", p.mp, p.max_mp);
  set(statsEls.xp, "Опыт", p.xp, s.xp_needed);
  statsEls.chips.textContent = `⚔ ${s.attack}   🛡 ${s.defense}   💰 ${p.gold}   ☠ ${p.kills}   |   ${s.weapon_name} · ${s.armor_name}`;
}

function renderActions(d) {
  const p = d.player, box = $("actions");
  box.replaceChildren();
  box.classList.remove("locked");
  $("place").replaceChildren();
  if (p.won) {
    box.append(el("h2", "🏆 Вы победили дракона!"), button("Играть снова", resetGame, false, "btn-gold"));
    return;
  }
  if (p.enemy) {
    const sk = d.derived.skill;
    box.append(button("⚔ Атаковать [1]", () => act("attack"), false, "btn-attack"));
    box.append(button(`✨ ${sk.name} · ${sk.cost} MP [2]`, () => act("skill"), p.mp < sk.cost, "btn-skill"));
    box.append(button("🏃 Бежать [3]", () => act("flee"), false, "btn-flee"));
    return;
  }
  const loc = d.location;
  $("place").append(el("div", loc.desc, "muted"));
  box.append(button("🔍 Исследовать [1]", () => act("explore"), false, "btn-explore"));
  if (loc.has_boss) box.append(button("🐉 Вызвать дракона", () => act("boss"), false, "btn-attack"));
  if (loc.shop.length) box.append(button("🛏 Переночевать · 10", () => act("rest"), false, "btn-heal"));
  d.links.forEach((l) => {
    const locked = p.level < l.min_level;
    box.append(button(`➜ ${l.name}${locked ? ` (ур. ${l.min_level})` : ""}`, () => act("travel", l.id), locked, "btn-travel"));
  });
}

function renderInventory(d) {
  const box = $("inventory");
  box.replaceChildren();
  if (!d.inventory.length) box.append(el("div", "Пусто", "muted"));
  d.inventory.forEach((it) => {
    const row = el("div", undefined, "item");
    row.append(el("span", ICON[it.type] || "📦", "ico"));
    const info = el("div", undefined, "grow");
    info.append(el("b", `${it.name} ×${it.count}`), el("div", it.desc, "muted small"));
    row.append(info);
    if (it.type === "potion") row.append(button("Выпить", () => act("use", it.id), false, "btn-heal"));
    else if (!d.player.enemy) row.append(button("Надеть", () => act("equip", it.id), false, "btn-gold"));
    if (d.location.shop.length && !d.player.enemy) row.append(button(`+${it.sell_price}`, () => act("sell", it.id), false, "btn-flee"));
    box.append(row);
  });

  renderShop(d);
}

// ---------- магазин: вкладки по типам, требование уровня, пометка «надето» ----------
let shopTab = "weapon";
const SHOP_TABS = [["weapon", "⚔ Оружие"], ["armor", "🛡 Броня"], ["potion", "🧪 Зелья"]];

function renderShop(d) {
  const shop = $("shop");
  shop.replaceChildren();
  if (!d.location.shop.length || d.player.enemy) return;
  const p = d.player;
  shop.append(el("h3", "🏪 Магазин"));
  const tabs = el("div", undefined, "tabs");
  SHOP_TABS.forEach(([key, label]) => {
    tabs.append(button(label, () => { shopTab = key; renderShop(d); }, false, key === shopTab ? "btn-gold" : "btn-flee"));
  });
  shop.append(tabs);
  d.location.shop.filter((it) => it.type === shopTab).forEach((it) => {
    const row = el("div", undefined, "item");
    row.append(el("span", ICON[it.type] || "📦", "ico"));
    const info = el("div", undefined, "grow");
    const worn = p.weapon === it.id || p.armor === it.id;
    const owned = (d.inventory.find((i) => i.id === it.id) || { count: 0 }).count;
    info.append(el("b", it.name + (worn ? " (надето)" : owned ? ` (есть: ${owned})` : "")));
    const need = it.req_level > 1 ? ` · нужен ур. ${it.req_level}` : "";
    info.append(el("div", it.desc + need, "muted small"));
    row.append(info);
    const lowLevel = p.level < it.req_level;
    row.append(button(lowLevel ? `🔒 ур. ${it.req_level}` : `${it.price} 💰`, () => act("buy", it.id),
                      lowLevel || p.gold < it.price, "btn-gold"));
    shop.append(row);
  });
}

function logClass(t) {
  if (/наносит вам/.test(t)) return "hurt";
  if (/Критическ/.test(t)) return "crit";
  if (/Победа|Новый уровень|ПОБЕДИЛИ/.test(t)) return "win";
  if (/\+\d+ (HP|MP)|выпили|переночевали/.test(t)) return "heal";
  if (/золота|нашли|выпало/.test(t)) return "loot";
  if (/наносите|урона/.test(t)) return "hit";
  return "";
}

function renderLog(newCount) {
  const box = $("log");
  const shown = logLines.slice(-60), start = shown.length - newCount;
  box.replaceChildren(...shown.map((t, i) => el("div", t, `ln ${logClass(t)}${i >= start ? " fresh" : ""}`)));
  box.scrollTop = box.scrollHeight;
}

function renderPanels(d) {
  renderStats(d);
  renderActions(d);
  renderInventory(d);
}

function render(data) {
  if (!data.has_player) { renderCreate(data.classes); return; }
  $("create").hidden = true;
  $("game").hidden = false;
  const fresh = data.log || [];
  logLines.push(...fresh);
  lastData = data;
  GameScreen.update(data, fresh);                  // запускает анимацию боя
  renderLog(fresh.length);
  if (GameScreen.isBusy()) $("actions").classList.add("locked");
  GameScreen.whenIdle(() => { if (lastData === data) { renderPanels(data); refreshPlayers(); } });   // панели обновляются после анимации
}

async function resetGame() {
  logLines = [];
  GameScreen.reset();
  render(await api("/api/reset", {}));
}

$("reset").onclick = () => { if (confirm("Начать заново? Прогресс будет удалён.")) resetGame(); };
$("sound").onclick = () => {
  const on = !GameScreen.isSound();
  GameScreen.setSound(on);
  $("sound").textContent = on ? "🔊" : "🔇";
};

// горячие клавиши: 1 — атака / исследовать, 2 — навык, 3 — бежать
document.addEventListener("keydown", (ev) => {
  if (ev.target.tagName === "INPUT" || !lastData || lastData.player.won) return;
  const keys = lastData.player.enemy ? { 1: "attack", 2: "skill", 3: "flee" } : { 1: "explore" };
  if (keys[ev.key]) act(keys[ev.key]);
});

// ---------- онлайн и лидеры ----------
let socialTab = "online";
let lastSocial = null;
let lastFetch = 0;

async function refreshPlayers(force = false) {
  if (document.visibilityState !== "visible") return;          // скрытая вкладка не считается «онлайн»
  if (!force && Date.now() - lastFetch < 3000) return;
  lastFetch = Date.now();
  try { lastSocial = await api("/api/players"); renderSocial(); } catch (e) { /* нет сети: пропускаем */ }
}

function socialRow(e, online) {
  const row = el("div", undefined, "srow" + (e.is_me ? " me" : ""));
  row.append(el("span", online ? "🟢" : (e.rank <= 3 ? ["🥇", "🥈", "🥉"][e.rank - 1] : `${e.rank}.`), "rank"));
  const info = el("div", undefined, "grow");
  info.append(el("b", `${e.name}${e.won ? " 👑" : ""}${e.is_me ? " (вы)" : ""}`));
  const sub = online
    ? `${e.class_name} · ур. ${e.level} · ${e.location}${e.in_battle ? " · ⚔ в бою" : ""}`
    : `${e.class_name} · ур. ${e.level} · ☠ ${e.kills}`;
  info.append(el("div", sub, "muted small"));
  row.append(info);
  return row;
}

function renderSocial() {
  ["social-create", "social-game"].forEach((id) => {
    const box = $(id);
    if (!box || !lastSocial) return;
    const tabs = el("div", undefined, "tabs");
    [["online", `🟢 Онлайн (${lastSocial.online.length})`], ["leaders", "🏆 Лидеры"]].forEach(([key, label]) => {
      tabs.append(button(label, () => { socialTab = key; renderSocial(); }, false, key === socialTab ? "btn-gold" : "btn-flee"));
    });
    const list = el("div", undefined, "slist");
    const rows = socialTab === "online" ? lastSocial.online : lastSocial.leaders;
    if (!rows.length) list.append(el("div", socialTab === "online" ? "Сейчас никого нет" : "Пока нет героев", "muted"));
    rows.forEach((e) => list.append(socialRow(e, socialTab === "online")));
    const foot = el("div", lastSocial.me_rank ? `Ваше место: ${lastSocial.me_rank} из ${lastSocial.total}` : `Героев в игре: ${lastSocial.total}`, "muted small");
    box.replaceChildren(tabs, list, foot);
  });
}

setInterval(refreshPlayers, 10000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refreshPlayers(true); });

api("/api/state").then((d) => { render(d); refreshPlayers(true); });
