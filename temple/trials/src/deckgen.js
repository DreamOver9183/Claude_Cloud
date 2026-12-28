// 古廟逃脫簡報產生器（trials 與 quick 共用）：把三關的地圖、開場狀態與解法填進簡報版型。
// 每一關都用 depths/src/engine.js 重新窮舉：最少步數、最短路線數量不符、超過步數上限 cap、
// 畫出來的路線不合法，或有守衛沒有作用，就停止。
// 用法：require("…/trials/src/deckgen.js").build({ dir, levels, deck, exportName, cell })
//   dir         部分的資料夾（輸出 index.html 與 export/<exportName>）
//   levels      三關資料（格式見 trials/src/levels.js；cap 可省略）
//   deck        簡報版型 HTML 的路徑（含 <!--@MATRIX@--> 等欄位）
//   exportName  export/ 內的檔名
//   cell        { normal, adv, epic } 地圖格子大小（px）
//   tabs        頁首的章節標籤（可省略，預設 說明／玩法／普通／進階／史詩）
// 關卡資料的選用欄位：split（解法拆成上下兩頁，下半頁畫翻轉後的石柱）、solG（單頁解法地圖的石柱狀態）、
//   caption（解法地圖下的說明）、skills（解法頁的技巧標籤）、
//   hints（題目後多一頁提示，一次出一個：[{ k: 標題, t: 內文 }]，講稿用 notes.h、notes.hs）、
//   stages（解法頁逐步顯示：[{ points: 顯示到第幾點, to: 路線畫到第幾步 }]，全部出完後才顯示答案；
//   需要版型的翻頁程式支援 data-stages，不能和 split 併用）
const fs = require("fs");
const path = require("path");
const E = require("../../depths/src/engine.js");
const c = (k) => "<span class='coord'>" + k + "</span>";
const DIRNAME = { N: "北", E: "東", S: "南", W: "西" };
const ARROW = { N: "▲", E: "▶", S: "▼", W: "◀" };
const GLYPH = { guard: "衛", lion: "獅", archer: "弓", eye: "眼", monk: "僧" };
const KIND_ORDER = ["guard", "lion", "archer", "monk", "eye"];
const PLAY = "古廟地宮迴廊.html";
let CELL = {};

/* ---------- 驗證 ---------- */
function verify(lv) {
  const spec = E.decode(lv.code);
  const L = E.compile(spec);
  const errs = E.validate(spec);
  if (errs.length) throw new Error(lv.name + "：" + errs.join(" "));
  const r = E.solve(L, { maxPaths: 50 });
  if (r.best !== lv.best || r.count !== lv.count) {
    throw new Error(lv.name + " 窮舉結果是 " + r.best + " 步、" + r.count + " 條，levels.js 寫 " + lv.best + " 步、" + lv.count + " 條");
  }
  if (lv.cap && r.best > lv.cap) throw new Error(lv.name + " 要 " + r.best + " 步，超過上限 " + lv.cap + " 步");
  const route = lv.route.split(" ");
  if (!r.paths.some((p) => p.join(" ") === lv.route)) throw new Error(lv.name + " 的 route 不是最短路線之一");
  const frames = E.simulate(L, route.map((k) => (k === "出口" ? E.EXIT : L.idx(k))));
  if (frames.length !== route.length + 1 || frames.some((f) => f.hit || f.illegal)) throw new Error(lv.name + " 的 route 走不通");
  if (lv.stages) {
    if (lv.split) throw new Error(lv.name + " 的 stages 不能和 split 併用");
    const last = lv.stages[lv.stages.length - 1];
    const back = lv.stages.some((s, i) => i > 0 && (s.to < lv.stages[i - 1].to || s.points < lv.stages[i - 1].points));
    if (back || last.points !== lv.points.length || last.to !== route.length - 1) throw new Error(lv.name + " 的 stages 沒有依序走完全部重點與路線");
  }
  // 每座石像的作用：換成不會動的石塊（石僧拿掉）後的最少步數
  const roles = spec.statues.map((s, i) => ({ name: s.name, kind: s.kind, best: E.solve(E.compile(E.without(spec, i)), { maxPaths: 1 }).best }));
  if (L.shadow) roles.push({ name: "影子", kind: "shade", best: E.solve(E.compile(Object.assign({}, spec, { shadow: false })), { maxPaths: 1 }).best });
  if (L.hasGates) roles.push({ name: "機關", kind: "plate", best: E.solve(E.compile(Object.assign({}, spec, { plates: [] })), { maxPaths: 1 }).best });
  for (const x of roles) if (x.best !== null && x.best >= lv.best) throw new Error(lv.name + " 的 " + x.name + " 沒有作用");
  return { spec, L, best: r.best, count: r.count, bare: E.bareDistance(L), roles, frames };
}

/* ---------- 地圖 ---------- */
// opts: { route: [格子...], from: 第幾步起標（1 起算）, to: 標到第幾步, g: 石柱狀態, cell: 格子大小, staged: 供逐步顯示 }
function mapHTML(lv, F, opts) {
  const L = F.L, g = opts.g || 0;
  const steps = {};
  if (opts.route) opts.route.forEach((k, i) => {
    const n = i + 1;
    if (k === "出口" || n < (opts.from || 1) || n > (opts.to || 999)) return;
    (steps[k] = steps[k] || []).push(n);
  });
  const monkStart = new Map(), rail = new Map();
  for (const m of L.monks) { monkStart.set(m.cell, m); for (const x of m.cells) rail.set(x, m.fwd === "N" || m.fwd === "S" ? "v" : "h"); }
  const sight = new Set();
  for (const e of L.eyes) for (const x of E.line(L, e.cell, e.dir, g)) sight.add(x);
  let cells = "";
  for (let r = L.H - 1; r >= 0; r--) for (let x = 0; x < L.W; x++) {
    const i = r * L.W + x, key = L.key(i);
    const cls = ["c", (x + r) % 2 === 0 ? "d" : "l"];
    let inner = "";
    const st = L.fixed[i] >= 0 ? L.statues[L.fixed[i]] : null;
    if (L.hole[i]) cls.push("hole");
    if (rail.has(i)) inner += "<span class='rail " + rail.get(i) + "'></span>";
    if (sight.has(i) && !L.hole[i]) cls.push("sight");
    if (L.plate[i]) inner += "<span class='plate'>機</span>";
    if (L.pillar[i] >= 0) { const up = (L.pillar[i] ^ g) === 1; inner += "<span class='pillar" + (up ? " up" : "") + (opts.staged ? " post" : "") + "'>" + (up ? "柱" : "") + "</span>";
      if (opts.staged) inner += "<span class='pillar pre" + (up ? "" : " up") + "'>" + (up ? "" : "柱") + "</span>"; }
    const tok = st || monkStart.get(i);
    if (tok) inner += "<span class='tok " + tok.kind + "'><b>" + GLYPH[tok.kind] + "</b><em>" + ARROW[tok.dir] + "</em>" + (tok.tag ? "<i>" + tok.tag + "</i>" : "") + "</span>";
    if (i === L.start && (!steps[key] || opts.staged)) inner += "<span class='mark'>起</span>";
    if (steps[key]) { cls.push("on"); inner += "<span class='n'>" + steps[key].join("·") + "</span>"; }
    cells += "<div class='" + cls.join(" ") + "'" + (opts.staged && steps[key] ? " data-n='" + steps[key][0] + "'" : "") + " title='" + key + "'>" + inner + "</div>";
  }
  const [sx] = L.xy(L.start), [ex] = L.xy(L.exit);
  const cols = "repeat(" + L.W + ", var(--cell))";
  const colLabels = E.COLS.slice(0, L.W).split("").map((k) => "<span>" + k + "</span>").join("");
  let rowLabels = "";
  for (let r = L.H; r >= 1; r--) rowLabels += "<span>" + r + "</span>";
  return "<figure class='map' style='--cell:" + opts.cell + "px' aria-label='" + lv.tier + "關地圖'>" +
    "<div class='doors' style='grid-template-columns:" + cols + "'><span style='grid-column:" + (ex + 1) + "'>出口</span></div>" +
    "<div class='board-wrap'><div class='rows'>" + rowLabels + "</div>" +
    "<div class='board' style='grid-template-columns:" + cols + "'>" + cells + "</div></div>" +
    "<div class='doors' style='grid-template-columns:" + cols + "'><span style='grid-column:" + (sx + 1) + "'>入口</span></div>" +
    "<div class='cols' style='grid-template-columns:" + cols + "'>" + colLabels + "</div></figure>";
}

/* ---------- 開場狀態 ---------- */
// 每一列：{ kind, name, at（石僧、影子沒有）, state（可能含座標標記） }，HTML 版與 PPTX 版（quick/build_pptx.js）共用
function rosterRows(F) {
  const L = F.L, spec = F.spec;
  const rows = L.statues.map((s) => {
    let state = "";
    if (s.kind === "guard") state = "面" + DIRNAME[s.dir] + "，下一動" + (s.phase ? "右轉" : "攻擊");
    else if (s.kind === "lion") state = "面" + DIRNAME[s.dir] + "，第 " + (3 - s.phase) + " 步橫掃";
    else if (s.kind === "archer") state = "面" + DIRNAME[s.dir] + "，第 " + (4 - s.phase) + " 步放箭";
    else if (s.kind === "eye") { const ln = E.line(L, s.cell, s.dir, 0); state = "面" + DIRNAME[s.dir] + "，盯著 " + c(L.key(ln[0]) + "–" + L.key(ln[ln.length - 1])); }
    else if (s.kind === "monk") state = "軌道 " + c(L.key(s.cells[0]) + "–" + L.key(s.cells[s.cells.length - 1])) + "，從 " + c(s.at) + " 往" + DIRNAME[s.dir];
    return { kind: s.kind, name: s.name, at: s.kind === "monk" ? "" : s.at, state };
  });
  if (L.shadow) rows.push({ kind: "shade", name: "影子", at: "", state: "跟著你，站在你上一步的格子" });
  if (L.hasGates) rows.push({ kind: "plate", name: "機關", at: spec.plates.join("、"), state: "石柱 " + spec.pillars.map((p) => c(p.at) + (p.up ? "升" : "降")).join("、") });
  return rows;
}
function rosterHTML(F) {
  const glyph = Object.assign({ shade: "影", plate: "機" }, GLYPH);
  const rows = rosterRows(F).map((r) => "<li><span class='glyph " + r.kind + "'>" + glyph[r.kind] + "</span><b>" + r.name + "</b>" + (r.at ? " " + c(r.at) : "") + "：" + r.state + "</li>");
  return "<ul class='roster" + (rows.length > 6 ? " two" : "") + "'>" + rows.join("") + "</ul>";
}

function chips(lv, F) {
  const kinds = KIND_ORDER.filter((k) => F.L.statues.some((s) => s.kind === k));
  const out = ["<span>" + F.L.W + "×" + F.L.H + "</span>", "<span>" + F.L.statues.length + " 座石像 · " + kinds.length + " 種</span>"];
  if (F.L.shadow) out.push("<span>影子</span>");
  if (F.L.hasGates) out.push("<span>機關</span>");
  return "<p class='chips'>" + out.join("") + "</p>";
}

function legendHTML(F) {
  const L = F.L, out = ["<span><i class='hole-i'></i>深淵</span>", "<span>右上角箭頭＝面向</span>"];
  if (L.monks.length) out.push("<span><i class='rail-i'></i>石僧軌道</span>");
  if (L.eyes.length) out.push("<span><i class='sight-i'></i>千里眼視線</span>");
  if (L.hasGates) out.push("<span>虛線框＝降下的石柱</span>");
  return "<p class='legend'>" + out.join("") + "</p>";
}

const playLink = (lv, prefix) => "<a class='play' href='" + prefix + PLAY + "#map-" + lv.code + "' target='_blank' rel='noopener'>在進階篇試玩頁打開這張地圖 ↗</a>";

/* ---------- 投影片 ---------- */
function notesHTML(keys, script, extra) {
  return "<aside class='notes'><p class='keys'>📌 " + keys.join(" ➔ ") + "</p><p>🎙️ " + script + "</p>" + (extra || "") + "</aside>";
}

// 只給講者視窗看的答案，方便判斷同學答得對不對
const secretHTML = (lv) => "<p class='secret'>🔒 答案：最少 " + lv.best + " 步，最短路線 " + lv.count + " 條<br>" + routeText(lv.route.split(" ")) + "<br>" + lv.alt + "</p>";

function puzzleSlide(lv, F, prefix) {
  return "<section class='slide level-slide' data-sec='" + lv.tier + "'>" +
    "<header class='s-head'><p class='kicker'>" + lv.tier + "・題目</p><h2>" + lv.name + "：最少幾步逃出？</h2></header>" +
    "<div class='lv-grid'>" + mapHTML(lv, F, { cell: CELL[lv.id] }) +
    "<div class='lv-side'>" + chips(lv, F) +
    "<p class='question'>" + lv.question + "</p>" +
    "<div><h3>開場狀態</h3>" + rosterHTML(F) + "</div>" + legendHTML(F) +
    "<div class='play-row'>" + playLink(lv, prefix) + "<p class='code'>地圖代碼 <span>" + lv.code + "</span></p></div>" +
    "</div></div>" + notesHTML(lv.notes.q, lv.notes.qs, lv.hints ? secretHTML(lv) : "") + "</section>";
}

function hintSlide(lv, F) {
  return "<section class='slide level-slide hint-slide' data-sec='" + lv.tier + "' data-hints='" + lv.hints.length + "'>" +
    "<header class='s-head'><p class='kicker'>" + lv.tier + "・提示</p><h2>" + lv.name + "：卡住了？一次看一個提示</h2></header>" +
    "<div class='lv-grid'>" + mapHTML(lv, F, { cell: CELL[lv.id] }) +
    "<div class='lv-side'><ol class='hints'>" + lv.hints.map((h, i) => "<li data-h='" + i + "'><span class='hk'>提示 " + (i + 1) + "</span><div><b>" + h.k + "</b><p>" + h.t + "</p></div></li>").join("") + "</ol>" +
    "<div><h3>開場狀態</h3>" + rosterHTML(F) + "</div>" +
    "</div></div>" + notesHTML(lv.notes.h, lv.notes.hs, secretHTML(lv)) + "</section>";
}

function routeText(route) {
  return route.map((k) => (k === "出口" ? "出口" : k)).join(" ");
}

function solutionSlide(lv, F, part) {
  const route = lv.route.split(" ");
  const epic = !!lv.split;
  const from = epic && part === 2 ? lv.split + 1 : 1;
  const to = epic && part === 1 ? lv.split : route.length;
  const g = epic && part === 2 ? 1 : lv.solG || 0;
  const title = part === 2 ? lv.title2 : lv.title;
  const points = part === 2 ? lv.points2 : lv.points;
  const seg = route.slice(from - 1, to);
  const answer = epic && part === 1
    ? "<div class='answer'><span class='k'>前半段 · 第 1–" + lv.split + " 步</span><strong>第 " + lv.split + " 步踩下機關</strong><p class='route'>" + routeText(seg) + "</p></div>"
    : "<div class='answer'><span class='k'>答案" + (epic ? " · 後半段第 " + from + "–" + lv.best + " 步" : "") + "</span><strong>最少 " + lv.best + " 步 · 最短路線 " + lv.count + " 條</strong><p class='route'>" + routeText(seg) + "</p><p class='alt'>" + lv.alt + "</p></div>";
  const caption = epic ? (part === 1 ? "格子數字＝第幾步踩到（只標第 1–" + lv.split + " 步）。" : "石柱已翻轉；只標第 " + from + "–" + lv.best + " 步。石像畫的是開場位置。") : lv.caption || "格子數字＝第幾步踩到。";
  if (lv.stages) {
    const flip = route.findIndex((k) => F.spec.plates && F.spec.plates.includes(k)) + 1;
    return "<section class='slide level-slide sol-slide' data-sec='" + lv.tier + "' data-stages='" + JSON.stringify(lv.stages) + "' data-flip='" + flip + "'>" +
      "<header class='s-head'><p class='kicker'>" + lv.tier + "・解法</p><h2 class='h-pre'>" + lv.name + "：怎麼想到的？</h2><h2 class='h-fin'>" + title + "</h2></header>" +
      "<div class='lv-grid'><div class='map-col'>" + mapHTML(lv, F, { route, g, cell: CELL[lv.id], staged: true }) + "<p class='cap fin'>" + caption + "</p></div>" +
      "<div class='lv-side'><ol class='points'>" + points.map((p, i) => "<li data-p='" + (i + 1) + "'>" + p + "</li>").join("") + "</ol><div class='fin'>" + answer + "</div>" +
      "</div></div>" + notesHTML(lv.notes.a, lv.notes.as, secretHTML(lv)) + "</section>";
  }
  const notes = part === 2 ? notesHTML(lv.notes.b, lv.notes.bs) : notesHTML(lv.notes.a, lv.notes.as);
  return "<section class='slide level-slide' data-sec='" + lv.tier + "'>" +
    "<header class='s-head'><p class='kicker'>" + lv.tier + "・解法" + (epic ? (part === 1 ? "（上）" : "（下）") : "") + "</p><h2>" + title + "</h2></header>" +
    "<div class='lv-grid'><div class='map-col'>" + mapHTML(lv, F, { route, from, to, g, cell: CELL[lv.id] }) + "<p class='cap'>" + caption + "</p></div>" +
    "<div class='lv-side'>" + answer + "<ol class='points'>" + points.map((p) => "<li>" + p + "</li>").join("") + "</ol>" +
    (lv.skills && (part !== 1 || !epic) ? "<p class='skills'>" + lv.skills.map((s) => "<span>" + s + "</span>").join("") + "</p>" : "") +
    "</div></div>" + notes + "</section>";
}

/* 守衛 × 難度矩陣 */
function matrixHTML(all) {
  const INFO = {
    guard: ["迴旋刀衛", "攻擊 → 右轉 → 攻擊 …（8 步一輪）", "面前 1 格"],
    lion: ["蓄力石獅", "蓄力 → 蓄力 → 橫掃（3 步一輪）", "左前、正前、右前 3 格"],
    archer: ["弓手像", "拉弓 ×3 → 放箭（4 步一輪）", "面向的整條直線"],
    monk: ["巡邏石僧", "沿直線軌道來回，一步一格", "走進的那一格；站著的格子不能踩"],
    eye: ["千里眼", "看到你站在視線上，下一步射穿", "面向的整條直線"],
  };
  const cnt = (F, k) => F.L.statues.filter((s) => s.kind === k).length;
  const dots = (n) => (n ? "<span class='dots'>" + "●".repeat(n) + "</span><span class='num'>" + n + "</span>" : "<span class='none'>—</span>");
  const rows = KIND_ORDER.map((k) => "<tr><td><span class='glyph " + k + "'>" + GLYPH[k] + "</span><b>" + INFO[k][0] + "</b></td><td>" + INFO[k][1] + "</td><td>" + INFO[k][2] + "</td>" +
    all.map(({ F }) => "<td class='cnt'>" + dots(cnt(F, k)) + "</td>").join("") + "</tr>");
  const total = "<tr class='total'><td colspan='3'>種類／座數</td>" + all.map(({ F }) => {
    const kinds = KIND_ORDER.filter((k) => cnt(F, k)).length;
    return "<td class='cnt'><b>" + kinds + " 種</b> · " + F.L.statues.length + " 座</td>";
  }).join("") + "</tr>";
  return "<table class='matrix'><thead><tr><th>守衛</th><th>動作循環</th><th>攻擊範圍</th>" + all.map(({ lv }) => "<th class='cnt'>" + lv.tier + "</th>").join("") + "</tr></thead><tbody>" + rows.join("") + total + "</tbody></table>";
}

/* 總結：難度長條＋每座守衛的作用 */
function summaryHTML(all) {
  const max = Math.max(...all.map(({ F }) => F.best));
  const bars = all.map(({ lv, F }) => {
    const forced = F.best - F.bare, w = (n) => (n / max * 100).toFixed(1) + "%";
    return "<div class='bar-row'><span class='lbl'><b>" + lv.tier + "</b>" + lv.name + "</span>" +
      "<div class='bar' role='img' aria-label='直走 " + F.bare + " 步，最少 " + F.best + " 步'><span class='bare' style='width:" + w(F.bare) + "'></span><span class='forced' style='width:" + w(forced) + "'></span></div>" +
      "<span class='val'><b>" + F.best + "</b> 步 <em>+" + forced + "</em></span></div>";
  }).join("");
  const roles = all.map(({ lv, F }) => "<div class='role-row'><span class='lbl'><b>" + lv.tier + "</b> " + lv.best + " 步</span><p>" +
    F.roles.map((x) => "<span class='chip'>" + x.name + " <b>" + (x.best === null ? "無解" : x.best) + "</b></span>").join("") + "</p></div>").join("");
  return "<div class='sum-grid'><div><h3>守衛逼你多走的步數</h3><div class='bars'>" + bars + "</div><p class='cap'>灰＝沒有任何石像時的最短距離；紅＝被迫多走。" + (all.every(({ lv }) => lv.cap) ? "三關的步數上限是 " + all.map(({ lv }) => lv.cap).join("、") + " 步，讓玩家能在腦中推完。" : "") + "</p></div>" +
    "<div><h3>拿掉一座，最少步數就變少</h3>" + roles + "<p class='cap'>把守衛換成不會動的石塊（石僧、影子直接拿掉）後重新窮舉。史詩關拿掉機關則無解。</p></div></div>";
}

/* ---------- 組合 ---------- */

function render(all, deck, prefix, TABS) {
  const levelSlides = (id) => {
    const { lv, F } = all.find((x) => x.lv.id === id);
    return [puzzleSlide(lv, F, prefix)].concat(lv.hints ? [hintSlide(lv, F)] : [], solutionSlide(lv, F, 1)).concat(lv.split ? [solutionSlide(lv, F, 2)] : []).join("\n");
  };
  let page = fs.readFileSync(deck, "utf8")
    .replace("<!--@MATRIX@-->", () => matrixHTML(all))
    .replace("<!--@NORMAL@-->", () => levelSlides("normal"))
    .replace("<!--@ADV@-->", () => levelSlides("adv"))
    .replace("<!--@EPIC@-->", () => levelSlides("epic"))
    .replace("<!--@SUMMARY@-->", () => summaryHTML(all))
    .replace(/<!--@BEST:(\w+)@-->/g, (_, id) => String(all.find((x) => x.lv.id === id).F.best));
  if (/<!--@/.test(page)) throw new Error("還有沒填的欄位");
  // 每頁加上章節標籤與頁碼
  let n = 0;
  const total = (page.match(/<section class='slide|<section class="slide/g) || []).length;
  page = page.replace(/(<section class=["']slide[^>]*data-sec=["']([^"']+)["'][^>]*>)/g, (m, open, sec) => {
    n += 1;
    const tabs = TABS.map((t) => "<span" + (t === sec ? " class='on'" : "") + ">" + t + "</span>").join("");
    return open + "<nav class='tabs' aria-hidden='true'>" + tabs + "</nav><span class='pno'>" + n + " / " + total + "</span>";
  });
  return page;
}

function build(opts) {
  CELL = opts.cell;
  const here = (...p) => path.join(opts.dir, ...p);
  const all = opts.levels.map((lv) => ({ lv, F: verify(lv) }));
  const TABS = opts.tabs || ["說明", "玩法", "普通", "進階", "史詩"];
  fs.writeFileSync(here("index.html"), render(all, opts.deck, "../depths/export/", TABS));
  const page = render(all, opts.deck, "../../depths/export/", TABS);
  const cut = page.indexOf("</style>") + "</style>".length;
  const standalone = ["<!doctype html>", '<html lang="zh-Hant">', "<head>", '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">', page.slice(0, cut), "</head>", "<body>", page.slice(cut).trim(), "</body>", "</html>", ""].join("\n");
  fs.mkdirSync(here("export"), { recursive: true });
  fs.writeFileSync(here("export", opts.exportName), standalone);
  for (const { lv, F } of all) {
    console.log(lv.tier, lv.name, F.best + " 步（直走 " + F.bare + "，最短路線 " + F.count + " 條）✓");
    console.log("   拿掉後：" + F.roles.map((x) => x.name + " " + (x.best === null ? "無解" : x.best)).join("、"));
  }
  return all;
}

module.exports = { build, verify, rosterRows, GLYPH };
