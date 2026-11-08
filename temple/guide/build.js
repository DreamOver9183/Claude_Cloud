// 產生《古廟逃脫說明書》：把關卡地圖、名冊與難度表填進 src/guide.html。
// 每一關的答案都會用 ../depths/src/engine.js 重新窮舉，不一致就停止。
//   index.html          發佈成 Artifact 用（沒有 <html>/<head>）
//   export/古廟逃脫說明書.html   可直接用瀏覽器打開或列印的單一檔案
// 用法：node build.js
const fs = require("fs");
const path = require("path");
const E = require("../depths/src/engine.js");
const DEPTHS = require("../depths/src/levels.js");

const c = (k) => "<span class='coord'>" + k + "</span>";
const DIRNAME = { N: "北", E: "東", S: "南", W: "西" };
const ARROW = { N: "▲", E: "▶", S: "▼", W: "◀" };
const GLYPH = { guard: "衛", lion: "獅", archer: "弓", eye: "眼", monk: "僧" };

/* ---------- 關卡資料：基礎篇兩關的地圖、兩部共五關的簡潔解法 ---------- */
const BASIC = [
  {
    id: "b1", series: "基礎篇", label: "基礎 1", name: "石獅閘門",
    spec: {
      w: 5, h: 7, start: "C1", exit: "C7",
      holes: ["A1", "A3", "A4", "A7", "D5", "E3", "E5", "E7"],
      statues: [
        { kind: "guard", name: "刀衛甲", tag: "甲", at: "B1", dir: "N", phase: 0 },
        { kind: "guard", name: "刀衛乙", tag: "乙", at: "B4", dir: "W", phase: 0 },
        { kind: "lion", name: "石獅甲", tag: "甲", at: "A2", dir: "E", phase: 0 },
        { kind: "lion", name: "石獅乙", tag: "乙", at: "D2", dir: "N", phase: 0 },
      ],
    },
    answer: "C1 D1 E1 D1 C1 C2 C3 C4 C5 C6 C7 出口",
    skills: ["棋盤奇偶", "危險時刻表", "拖延的價格"],
    points: [
      "棋盤奇偶：刀衛只在奇數步攻擊，而你奇數步一定站在深色磚。刀衛乙（" + c("B4") + "）四周都是淺色磚，永遠打不到你；真正的威脅是刀衛甲（" + c("B1") + "）。",
      "第 3 排是閘門：兩隻石獅同時在第 3、6、9、12 步掃過 " + c("B3、C3、D3") + "。經過 " + c("C3") + " 的那一步不能是 3 的倍數。",
      "只拖 2 步不夠：那樣第 3 步要站在 " + c("C2") + " 旁邊，但 " + c("C1、B2、C3") + " 第 3 步全會被打。要拖 4 步，第 3 步躲到唯一安全的 " + c("E1") + "，第 7 步過 " + c("C3") + "。",
      "過了閘門直走，第 12 步走出出口。",
    ],
  },
  {
    id: "b2", series: "基礎篇", label: "基礎 2", name: "交叉火力",
    spec: {
      w: 5, h: 7, start: "C1", exit: "C7",
      holes: ["B1", "D5", "E7"],
      statues: [
        { kind: "guard", name: "刀衛甲", tag: "甲", at: "D3", dir: "S", phase: 0 },
        { kind: "guard", name: "刀衛乙", tag: "乙", at: "D4", dir: "N", phase: 0 },
        { kind: "lion", name: "石獅甲", tag: "甲", at: "C3", dir: "W", phase: 1 },
        { kind: "lion", name: "石獅乙", tag: "乙", at: "D7", dir: "E", phase: 1 },
        { kind: "archer", name: "弓手甲", tag: "甲", at: "E1", dir: "W", phase: 2 },
        { kind: "archer", name: "弓手乙", tag: "乙", at: "B6", dir: "S", phase: 1 },
      ],
    },
    answer: "C1 C2 D2 E2 E3 E4 E5 E4 E5 E6 D6 C6 C7 出口",
    skills: ["瓶頸格", "棋盤奇偶", "拖延的價格"],
    points: [
      "左邊是死路：左半邊唯一的入口 " + c("B2") + " 在第 3、5、7 步都會被打（弓手乙射 B 欄、石獅甲掃 B2–B4），最早第 9 步才進得去，走左邊至少要 16 步。",
      "刀衛乙（" + c("D4") + "）又是紙老虎：它四周能踩的格子都是淺色磚，所以緊貼著它的 " + c("E4、E5") + " 是安全的踱步點。",
      c("E3") + " 只能在第 5 步踩：刀衛甲第 7 步會砍 " + c("E3") + "，所以在 " + c("E3") + " 之前不能拖延。",
      c("E6") + " 在第 8 步會被石獅乙掃到，所以在 " + c("E4、E5") + " 來回一次，第 10 步到 " + c("E6") + "，第 14 步走出出口。",
    ],
  },
];

const ADVANCED_POINTS = {
  f1: {
    skills: ["石僧顏色", "千里眼", "危險時刻表"],
    points: [
      "石僧和你同色，會撞人但不擋路。" + c("C2") + " 在第 2、6、10 步被石僧走進來，你只能第 4 步踩，所以入口先走 " + c("C1 → B1 → C1") + " 拖 2 步。",
      "第 5 排是死亡橫線：弓手第 3、7、11 步射整排，石獅第 3、6、9 步掃 " + c("C5–E5") + "。直上 " + c("C5") + " 最早第 13 步，太慢。",
      c("B5") + " 看起來最安全，但 " + c("B4 → B5") + " 是在千里眼的視線上連走兩步，一定中箭。",
      "改走 A 欄：" + c("B4") + "（7）→ " + c("A4 → A5") + "（9）→ " + c("A6 → B6") + "（11）→ " + c("C6") + "，B 欄每次只停一步。第 16 步走出出口。",
    ],
  },
  f2: {
    skills: ["影子與繞圈", "石僧顏色", "瓶頸格"],
    points: [
      "影子讓踱步失效。唯一能拖延的是入口右邊 " + c("D1、E1、E2、D2") + " 這個 2×2 小圈，繞一圈多 4 步。",
      "第 3、4 排是靶場：兩位弓手同時在第 1、5、9、13 步放箭。石僧和你異色，只會擋路。",
      c("D3") + " 最早第 10 步：第 4 步上去會卡死（四周中箭，身後是影子），第 6、8 步石僧正站在 " + c("D3") + "。所以先繞小圈一整圈。",
      "過了靶場還要繞兩次：" + c("D5") + " 第 12 步會被刀衛砍，改走 " + c("C4、C5") + "；" + c("D7") + " 第 16 步會被石獅掃，改走 " + c("E6、E7") + "。第 20 步走出出口。",
    ],
  },
  f3: {
    skills: ["從出口倒推", "機關", "影子與繞圈"],
    points: [
      "從出口倒推：千里眼盯著第 8 排，到 " + c("D8") + " 一定要沿第 8 排連走，所以必須先踩 " + c("D6") + " 的機關，讓 " + c("E8") + " 的石柱升起擋住視線。",
      "石僧（異色）在 " + c("D3–D5") + " 來回，你一站上 " + c("D3") + "，牠就擋在 " + c("D4") + "。D 欄走不通，要從左邊繞去 " + c("D6") + "。",
      c("D3") + " 只能奇數步踩，又要避開石僧（第 1、5、9 步）和石獅（第 3、6、9 步），最早第 7 步，所以入口先繞小圈一次。",
      "繞左邊：" + c("C3 → C4 → B4 → A4 → A5 → A6 → B6 → C6") + " → " + c("D6") + "（16）踩機關，" + c("E8") + " 升起、" + c("C5") + " 降下。",
      "影子擋住回頭路，剛降下的 " + c("C5") + " 讓你掉頭。" + c("C6 → B6") + " 第 20 步會被刀衛砍，所以往下再繞一次 A 欄，從 " + c("A7、A8") + " 進第 8 排，第 30 步走出出口。",
    ],
  },
};

const ADVANCED = DEPTHS.map((lv, i) => Object.assign({
  id: lv.id, series: "進階篇", label: "進階 " + (i + 1), name: lv.title, floor: lv.name,
  spec: lv.spec, answer: lv.solution,
}, ADVANCED_POINTS[lv.id]));

/* ---------- 產生 HTML 片段 ---------- */
function verify(lv) {
  const L = E.compile(lv.spec);
  const r = E.solve(L, { maxPaths: 2 });
  if (!r.best || r.count !== 1 || r.paths[0].join(" ") !== lv.answer) {
    throw new Error(lv.label + " 的答案和窮舉結果不一致：" + (r.paths[0] || []).join(" ") + "（" + r.count + " 條）");
  }
  return { L, best: r.best, bare: E.bareDistance(L) };
}

function mapHTML(lv, L) {
  const route = lv.answer.split(" ").filter((k) => k !== "出口");
  const steps = {};
  route.forEach((k, i) => (steps[k] = steps[k] || []).push(i + 1));
  const monkStart = new Map(), rail = new Map();
  for (const m of L.monks) { monkStart.set(m.cell, m); for (const x of m.cells) rail.set(x, m.fwd === "N" || m.fwd === "S" ? "v" : "h"); }
  const sight = new Set();
  for (const e of L.eyes) for (const x of E.line(L, e.cell, e.dir, 0)) sight.add(x);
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
    if (L.pillar[i] >= 0) inner += "<span class='pillar" + (L.pillar[i] ? " up" : "") + "'>" + (L.pillar[i] ? "柱" : "") + "</span>";
    const tok = st || monkStart.get(i);
    if (tok) inner += "<span class='tok " + tok.kind + "'><b>" + GLYPH[tok.kind] + "</b><em>" + ARROW[tok.dir] + "</em>" + (tok.tag ? "<i>" + tok.tag + "</i>" : "") + "</span>";
    if (steps[key]) { cls.push("on"); inner += "<span class='n'>" + steps[key].join("·") + "</span>"; }
    cells += "<div class='" + cls.join(" ") + "' title='" + key + "'>" + inner + "</div>";
  }
  const [sx] = L.xy(L.start), [ex] = L.xy(L.exit);
  const cols = "repeat(" + L.W + ", var(--cell))";
  return "<figure class='map' aria-label='" + lv.label + " 地圖與最短路線'>" +
    "<div class='doors' style='grid-template-columns:" + cols + "'><span style='grid-column:" + (ex + 1) + "'>出口</span></div>" +
    "<div class='board' style='grid-template-columns:" + cols + "'>" + cells + "</div>" +
    "<div class='doors' style='grid-template-columns:" + cols + "'><span style='grid-column:" + (sx + 1) + "'>入口</span></div>" +
    "<figcaption>格子裡的數字是第幾步踩到。欄 " + E.COLS[0] + "–" + E.COLS[L.W - 1] + "（左到右），排 1–" + L.H + "（下到上）。</figcaption></figure>";
}

function rosterHTML(lv, L) {
  const rows = L.statues.map((s) => {
    let state = "";
    if (s.kind === "guard") state = "面" + DIRNAME[s.dir] + "，下一動" + (s.phase ? "右轉" : "攻擊");
    else if (s.kind === "lion") state = "面" + DIRNAME[s.dir] + "，第 " + (3 - s.phase) + " 步橫掃";
    else if (s.kind === "archer") state = "面" + DIRNAME[s.dir] + "，第 " + (4 - s.phase) + " 步放箭";
    else if (s.kind === "eye") state = "面" + DIRNAME[s.dir] + "，盯著 " + c(L.key(E.line(L, s.cell, s.dir, 0)[0]) + "–" + L.key(E.line(L, s.cell, s.dir, 0).slice(-1)[0]));
    else if (s.kind === "monk") state = "軌道 " + c(L.key(s.cells[0]) + "–" + L.key(s.cells[s.cells.length - 1])) + "，從 " + c(s.at) + " 往" + DIRNAME[s.dir];
    return "<li><b>" + s.name + "</b>" + (s.kind === "monk" ? "" : " " + c(s.at)) + "：" + state + "</li>";
  });
  if (L.shadow) rows.push("<li><b>影子</b>：這一層有影子跟著你</li>");
  if (L.hasGates) rows.push("<li><b>機關</b>：石板 " + c(lv.spec.plates.join("、")) + "；石柱 " + lv.spec.pillars.map((p) => c(p.at) + (p.up ? " 升起" : " 降下")).join("、") + "</li>");
  return "<ul class='roster'>" + rows.join("") + "</ul>";
}

function levelHTML(lv, facts) {
  const L = facts.L;
  const route = lv.answer.split(" ").map((k) => (k === "出口" ? "出口" : c(k))).join(" → ");
  const kinds = [...new Set(L.statues.map((s) => E.KIND_NAME[s.kind]))].join("、");
  return "<article class='level' id='" + lv.id + "'>" +
    "<header class='lv-head'><span class='lv-label'>" + lv.label + (lv.floor ? " · " + lv.floor : "") + "</span><h3>" + lv.name + "</h3>" +
    "<p class='meta'>" + L.W + "×" + L.H + " · " + L.statues.length + " 座石像（" + kinds + "）" + (L.shadow ? " · 影子" : "") + (L.hasGates ? " · 機關" : "") + "</p></header>" +
    "<div class='lv-body'>" + mapHTML(lv, L) +
    "<div class='lv-text'>" +
    "<div class='answer'><span class='k'>答案</span><strong>最少 " + facts.best + " 步</strong><p>" + route + "</p></div>" +
    "<div><h4>開場狀態</h4>" + rosterHTML(lv, L) + "</div>" +
    "<div><h4>簡潔解法</h4><ol class='points'>" + lv.points.map((p) => "<li>" + p + "</li>").join("") + "</ol></div>" +
    "<p class='skills'>用到的技巧：" + lv.skills.map((s) => "<span>" + s + "</span>").join("") + "</p>" +
    "</div></div></article>";
}

function summaryHTML(all) {
  const max = Math.max(...all.map((x) => x.facts.best));
  const rows = all.map(({ lv, facts }) => {
    const forced = facts.best - facts.bare;
    const w = (n) => (n / max * 100).toFixed(1) + "%";
    return "<tr><td><b>" + lv.label + "</b> " + lv.name + "</td><td class='num'>" + facts.L.W + "×" + facts.L.H + "</td><td class='num'>" + facts.L.statues.length + "</td>" +
      "<td class='num'>" + facts.bare + "</td><td class='num'><b>" + facts.best + "</b></td><td class='num'>+" + forced + "</td>" +
      "<td class='bar-cell'><div class='bar' role='img' aria-label='直走 " + facts.bare + " 步，被迫多走 " + forced + " 步'><span class='bare' style='width:" + w(facts.bare) + "'></span><span class='forced' style='width:" + w(forced) + "'></span></div></td>" +
      "<td>" + lv.skills[0] + "</td></tr>";
  });
  return "<table class='summary'><thead><tr><th>關卡</th><th class='num'>地圖</th><th class='num'>石像</th><th class='num'>直走</th><th class='num'>最少</th><th class='num'>被迫多走</th><th>步數（灰＝直走，紅＝被迫多走）</th><th>關鍵技巧</th></tr></thead><tbody>" + rows.join("") + "</tbody></table>";
}

/* ---------- 組合 ---------- */
const all = BASIC.concat(ADVANCED).map((lv) => ({ lv, facts: verify(lv) }));
const here = (...p) => path.join(__dirname, ...p);
let page = fs.readFileSync(here("src", "guide.html"), "utf8")
  .replace("<!--@BASIC@-->", () => all.filter((x) => x.lv.series === "基礎篇").map((x) => levelHTML(x.lv, x.facts)).join("\n"))
  .replace("<!--@ADVANCED@-->", () => all.filter((x) => x.lv.series === "進階篇").map((x) => levelHTML(x.lv, x.facts)).join("\n"))
  .replace("<!--@SUMMARY@-->", () => summaryHTML(all));
if (/<!--@/.test(page)) throw new Error("還有沒填的欄位");
fs.writeFileSync(here("index.html"), page);

const cut = page.indexOf("</style>") + "</style>".length;
const standalone = ["<!doctype html>", '<html lang="zh-Hant">', "<head>", '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">', "<style>body { margin: 0; }</style>",
  page.slice(0, cut), "</head>", "<body>", page.slice(cut).trim(), "</body>", "</html>", ""].join("\n");
fs.mkdirSync(here("export"), { recursive: true });
fs.writeFileSync(here("export", "古廟逃脫說明書.html"), standalone);
for (const { lv, facts } of all) console.log(lv.label.padEnd(5), lv.name, facts.best + " 步（直走 " + facts.bare + "）✓");
