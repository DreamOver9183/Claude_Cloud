// 產生《古廟逃脫・三階速解》的 PowerPoint 版：export/古廟三階速解-簡報.pptx
// 圖解版：投影片只留圖和短句（src/levels.js 的 visual），完整說明都在備忘稿。
// 關卡與答案和 HTML 版同源：關卡讀 src/levels.js（用 ../trials/src/deckgen.js 的 verify 重新窮舉），
// 題目頁的標題與講稿讀 src/deck.html。地圖和圖解都是可編輯的原生物件。
// pptxgenjs 不支援群組與動畫，所以寫檔後再用 JSZip 補上：群組（地圖、提示卡、每段路線）、按一下出現的淡入動畫、主題色。
// 用法：npm install（第一次），然後
//   node build_pptx.js           完整版：三關，12 頁
//   node build_pptx.js --talk    上台版：新手教學、正式關卡、感謝頁、隱藏關卡，每關一頁題目、一頁解答，共 9 頁（關卡讀 src/talk.js）
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");
const JSZip = require("jszip");
const E = require("../depths/src/engine.js");
const { verify, rosterRows, GLYPH } = require("../trials/src/deckgen.js");
const TALK = process.argv.includes("--talk");
const R = require("../depths/src/rules.js"); // 上台版的說明文字和網頁遊戲共用
const QRCode = require("qrcode");
let thanks = null;
const LEVELS = require(TALK ? "./src/talk.js" : "./src/levels.js");
const OUT = path.join(__dirname, "export", TALK ? "古廟逃脫-上台簡報.pptx" : "古廟三階速解-簡報.pptx");
const FONT = "Microsoft JhengHei"; // Windows 內建，教室電腦也有

/* ---------- 主題 ---------- */
const COLORS = {
  dk1: "1B2321", lt1: "EFF1EC", dk2: "33504A", lt2: "E2E6DE",
  accent1: "23725F", accent2: "B83A22", accent3: "8A5A22", accent4: "6B47A8", accent5: "9A6608", accent6: "6D6658",
  hlink: "23725F", folHlink: "23725F",
};
const MUTED = "56625E", LINE = "C3C9C2", TILE_D = "B4BCB3", TILE_L = "D6DAD2", SIGHT_D = "B9B0CB", SIGHT_L = "D3CAE4", ARROW = "F0B43C";

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 × 7.5 吋
pres.title = TALK ? "古廟逃脫・現場解題" : "古廟逃脫・三階速解";
pres.theme = { headFontFace: FONT, bodyFontFace: FONT };
const C = pres.SchemeColor, SH = pres.ShapeType;
const KIND_FILL = { guard: C.text2, lion: C.text2, archer: C.text2, monk: C.accent3, eye: C.accent4, shade: MUTED, plate: C.accent5 };
const KIND_GLYPH = Object.assign({ shade: "影", plate: "機" }, GLYPH);
const CELL = { tutorial: 0.95, formal: 0.75, hidden: 0.65, normal: 0.95, adv: 0.65, epic: 0.65 };
const TOP = 1.5, RIGHT = 12.83;

const ph = (name, type, o) => ({ placeholder: { options: Object.assign({ name, type, margin: 0, align: "left", valign: "top" }, o), text: "" } });
const pageNo = { x: 12.23, y: 7.0, w: 0.6, h: 0.28, fontSize: 11, color: MUTED, align: "right" };
const kicker = ph("kicker", "body", { x: 0.5, y: 0.36, w: 9, h: 0.3, fontSize: 13, bold: true, color: C.accent1 });
const title = ph("title", "title", { x: 0.5, y: 0.66, w: 12.33, h: 0.6, fontSize: 28, bold: true, color: C.text1, valign: "middle" });
pres.defineSlideMaster({ title: "封面", background: { color: C.background1 }, objects: [
  ph("kicker", "body", { x: 0.5, y: 0.7, w: 6.6, h: 0.35, fontSize: 16, color: MUTED }),
  ph("title", "title", { x: 0.5, y: 1.15, w: 6.8, h: 2.0, fontSize: 50, bold: true, color: C.text1 }),
  ph("lede", "body", { x: 0.5, y: 3.5, w: 6.5, h: 0.6, fontSize: 22, color: C.text1 }),
] });
pres.defineSlideMaster({ title: "標題與內容", background: { color: C.background1 }, slideNumber: Object.assign({}, pageNo), objects: [kicker, title] });

/* ---------- 文字處理 ---------- */
const plain = (h) => h.replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").replace(/[ \t]*\n[ \t]*/g, "\n").trim();
const deck = fs.readFileSync(path.join(__dirname, "src", "deck.html"), "utf8").replace(/\r\n/g, "\n");
function section(sec) {
  const m = new RegExp('<section class="slide[^>]*data-sec="' + sec + '">([\\s\\S]*?)</section>').exec(deck);
  if (!m) throw new Error("deck.html 找不到「" + sec + "」頁");
  return m[1];
}
const pick = (html, re, what) => { const m = re.exec(html); if (!m) throw new Error("deck.html 找不到：" + what); return plain(m[1]); };
const htmlNotes = (html) => pick(html, /<aside class="notes">([\s\S]*?)<\/aside>/, "講稿").replace("🎙️", "\n🎙️");
function levelNotes(lv, keys, script, more) {
  let s = "📌 " + keys.join(" ➔ ") + "\n\n🎙️ " + script + "\n\n📝 " + more;
  s += "\n\n🔒 答案：最少 " + lv.best + " 步，最短路線 " + lv.count + " 條\n" + lv.route + "\n" + plain(lv.alt);
  return s + "\n\n地圖代碼（可貼進試玩頁工坊）：" + lv.code;
}

/* ---------- 地圖 ---------- */
// 物件名稱寫成「群組|名稱」，寫檔後會依群組名包成一個群組
function boardBox(lv, L) { return { x: 0.76, y: TOP + 0.3, s: CELL[lv.id], w: L.W * CELL[lv.id], h: L.H * CELL[lv.id] }; }
function sideX(lv) { return 0.76 + E.decode(lv.code).w * CELL[lv.id] + 0.5; }
// 刀衛、石獅、弓手第一次出手是第幾步
function firstHit(L, st) {
  if (!["guard", "lion", "archer"].includes(st.kind)) return 0;
  for (let t = 1; t <= 4; t++) if (["attack", "sweep", "shoot"].includes(E.action(L, st, t, { g: 0, locked: null }).kind)) return t;
  throw new Error(st.name + " 前 4 步都沒有出手");
}
function drawMap(s, lv, F, box, opts) {
  opts = opts || {};
  const L = F.L, z = box.s, g = (opts.group || "地圖") + "|";
  const at = (i) => { const [x, r] = L.xy(i); return [box.x + x * z, box.y + (L.H - 1 - r) * z]; };
  const label = (t, x, y, w, h, o) => s.addText(t, Object.assign({ x, y, w, h, margin: 0, align: "center", valign: "middle", fontSize: 10, color: MUTED, isTextBox: true, lang: "zh-TW", objectName: g + "標示 " + t }, o));
  s.addShape(SH.rect, { x: box.x - 0.05, y: box.y - 0.05, w: box.w + 0.1, h: box.h + 0.1, fill: { color: C.text1 }, objectName: g + "底板" });
  const sight = new Set(), rail = new Map(), monk = new Map();
  for (const e of L.eyes) for (const x of E.line(L, e.cell, e.dir, 0)) sight.add(x);
  for (const m of L.monks) { monk.set(m.cell, m); for (const x of m.cells) rail.set(x, m.fwd === "N" || m.fwd === "S"); }
  for (let i = 0; i < L.W * L.H; i++) {
    const [cx, r] = L.xy(i), [x, y] = at(i), key = L.key(i), dark = (cx + r) % 2 === 0;
    if (L.hole[i]) continue; // 深淵＝露出底板
    const struck = opts.hits && opts.hits.has(i) && L.fixed[i] < 0;
    s.addShape(SH.rect, { x: x + 0.012, y: y + 0.012, w: z - 0.024, h: z - 0.024, fill: { color: struck ? HIT : sight.has(i) ? (dark ? SIGHT_D : SIGHT_L) : dark ? TILE_D : TILE_L }, objectName: g + "格 " + key });
    if (struck) cross(s, x, y, z, g + "出手 " + key);
    if (rail.has(i)) s.addShape(SH.rect, rail.get(i) ? { x: x + z / 2 - 0.02, y, w: 0.04, h: z, fill: { color: C.accent3, transparency: 40 }, objectName: g + "軌道 " + key }
      : { x, y: y + z / 2 - 0.02, w: z, h: 0.04, fill: { color: C.accent3, transparency: 40 }, objectName: g + "軌道 " + key });
    if (L.plate[i]) s.addText("機", { shape: SH.ellipse, x: x + z * 0.15, y: y + z * 0.15, w: z * 0.7, h: z * 0.7, margin: 0, align: "center", valign: "middle", fontSize: 16, bold: true, color: C.accent5, line: { color: C.accent5, width: 2 }, lang: "zh-TW", objectName: g + "機關 " + key });
    if (L.pillar[i] >= 0) {
      const box2 = () => ({ x: x + z * 0.13, y: y + z * 0.13, w: z * 0.74, h: z * 0.74 });
      s.addShape(SH.rect, Object.assign(box2(), { line: { color: C.accent6, width: 1.5, dashType: "dash" }, objectName: g + "降下的石柱 " + key }));
      if (L.pillar[i] === 1) s.addText("柱", Object.assign(box2(), { shape: SH.rect, margin: 0, align: "center", valign: "middle", fontSize: 16, bold: true, color: C.background1, fill: { color: C.accent6 }, lang: "zh-TW", objectName: (opts.splitPillars ? "升起的石柱|" : g) + "石柱 " + key }));
    }
    const st = L.fixed[i] >= 0 ? L.statues[L.fixed[i]] : monk.get(i);
    if (st) {
      const q = z * 0.07;
      s.addText(GLYPH[st.kind], { shape: st.kind === "monk" ? SH.ellipse : SH.rect, x: x + q, y: y + q, w: z - 2 * q, h: z - 2 * q, margin: 0, align: "center", valign: "middle", fontSize: Math.round(z * 29), bold: true, color: C.background1, fill: { color: KIND_FILL[st.kind] }, lang: "zh-TW", objectName: g + st.name });
      const t = z * 0.17;
      s.addShape(SH.triangle, { x: x + z - q - t - 0.03, y: y + q + 0.03, w: t, h: t, rotate: { N: 0, E: 90, S: 180, W: 270 }[opts.t ? E.facing(st, opts.t) : st.dir], fill: { color: ARROW }, objectName: g + st.name + " 面向" });
      const first = opts.badges === false ? 0 : firstHit(L, st);
      if (first) s.addText(String(first), { shape: SH.ellipse, x: x + 0.01, y: y + 0.01, w: 0.27, h: 0.27, margin: 0, align: "center", valign: "middle", fontSize: 12, bold: true, color: "FFFFFF", fill: { color: C.accent2 }, line: { color: C.background1, width: 1 }, objectName: g + st.name + " 第一次出手" });
      if (st.tag && !opts.bare) s.addText(st.tag, { x: x + z - q - 0.2, y: y + z - q - 0.18, w: 0.18, h: 0.16, margin: 0, align: "center", valign: "middle", fontSize: 9, color: C.background1, isTextBox: true, lang: "zh-TW", objectName: g + st.name + " 代號" });
    } else if (i === L.start && !opts.bare) label("起", x, y, z, z, { fontSize: 18, bold: true, color: C.accent1, objectName: g + "起點" });
  }
  if (opts.bare) return; // 小地圖不標座標和出入口
  const [sx] = at(L.start), [ex] = at(L.exit);
  const door = (t, x, y) => label(t, x, y, z, 0.22, { shape: SH.rect, isTextBox: false, fontSize: 10.5, bold: true, color: C.accent1, line: { color: C.accent1, width: 1, dashType: "dash" }, objectName: g + t });
  if (!opts.noExit) door("出口", ex, box.y - 0.3);
  door("入口", sx, box.y + box.h + 0.08);
  for (let c = 0; c < L.W; c++) label(E.COLS[c], box.x + c * z, box.y + box.h + 0.32, z, 0.2);
  for (let r = 0; r < L.H; r++) label(String(r + 1), box.x - 0.28, box.y + (L.H - 1 - r) * z, 0.2, z);
  // 路線：每個階段一個群組，供動畫逐段出現
  if (opts.stages) {
    const route = lv.route.split(" ");
    let from = 1;
    opts.stages.forEach((st, k) => {
      for (let n = from; n <= st.to; n++) {
        const [x, y] = at(L.idx(route[n - 1])), name = "路線 " + from + "–" + st.to + "|第 " + n + " 步";
        s.addShape(SH.rect, { x: x + 0.025, y: y + 0.025, w: z - 0.05, h: z - 0.05, line: { color: C.accent1, width: 2.5 }, objectName: name + " 外框" });
        s.addText(String(n), { shape: SH.rect, x: x + 0.025, y: y + z - 0.275, w: 0.31, h: 0.25, margin: 0, align: "center", valign: "middle", fontSize: 12, bold: true, color: C.background1, fill: { color: C.accent1 }, objectName: name });
      }
      st.group = st.to >= from ? "路線 " + from + "–" + st.to : null;
      from = Math.max(from, st.to + 1);
    });
  }
}

/* ---------- 圖解零件 ---------- */
const HIT = C.accent2, YOU = C.accent1, GOLD = "E3A008";
const txt = (s, t, x, y, w, h, o) => s.addText(t, Object.assign({ x, y, w, h, margin: 0, valign: "middle", color: C.text1, isTextBox: true, lang: "zh-TW" }, o));
const cross = (s, x, y, z, name) => s.addShape(SH.mathMultiply, { x: x + z * 0.1, y: y + z * 0.1, w: z * 0.8, h: z * 0.8, fill: { color: "FFFFFF" }, objectName: name });
const you = (s, x, y, z, name) => s.addText(z >= 0.26 ? "你" : "", { shape: SH.ellipse, x: x + z * 0.08, y: y + z * 0.08, w: z * 0.84, h: z * 0.84, margin: 0, align: "center", valign: "middle", fontSize: Math.max(9, Math.round(z * 31)), bold: true, color: "FFFFFF", fill: { color: YOU }, line: { color: C.background1, width: 1 }, lang: "zh-TW", objectName: name });

// 小棋盤：rows 由上到下，每格用 + 疊：hit 被打、sight 視線、void 深淵、rail 軌道、you 你、arrow 往下的箭頭、shade 影子、plate 機關、pillar／down 石柱、石像寫成 lion:N
function mini(s, g, x, y, z, rows) {
  rows.forEach((row, r) => row.forEach((spec, c) => {
    const parts = spec.split("+"), px = x + c * z, py = y + r * z, name = g + "小圖 " + (r + 1) + "-" + (c + 1), has = (k) => parts.includes(k);
    const fill = has("hit") ? HIT : has("void") ? C.text1 : has("sight") ? SIGHT_L : (r + c) % 2 ? TILE_D : TILE_L;
    s.addShape(SH.rect, { x: px + 0.012, y: py + 0.012, w: z - 0.024, h: z - 0.024, fill: { color: fill }, objectName: name });
    if (has("hit") && !has("you")) cross(s, px, py, z, name + " 出手");
    if (has("rail")) s.addShape(SH.rect, { x: px, y: py + z / 2 - 0.02, w: z, h: 0.04, fill: { color: C.accent3, transparency: 30 }, objectName: name + " 軌道" });
    const round = (t, col, o) => s.addText(t, Object.assign({ shape: SH.ellipse, x: px + z * 0.1, y: py + z * 0.1, w: z * 0.8, h: z * 0.8, margin: 0, align: "center", valign: "middle", fontSize: Math.round(z * 27), bold: true, color: col, line: { color: col, width: 1.5 }, lang: "zh-TW", objectName: name + " " + t }, o));
    if (has("arrow")) s.addShape(SH.downArrow, { x: px + z * 0.28, y: py + z * 0.12, w: z * 0.44, h: z * 0.76, fill: { color: GOLD }, objectName: name + " 箭頭" });
    if (has("plate")) round("機", C.accent5);
    if (has("shade")) round("影", MUTED, { line: { color: MUTED, width: 1.5, dashType: "dash" } });
    if (has("pillar")) s.addText("柱", { shape: SH.rect, x: px + z * 0.1, y: py + z * 0.1, w: z * 0.8, h: z * 0.8, margin: 0, align: "center", valign: "middle", fontSize: Math.round(z * 29), bold: true, color: C.background1, fill: { color: C.accent6 }, lang: "zh-TW", objectName: name + " 石柱" });
    if (has("down")) s.addShape(SH.rect, { x: px + z * 0.13, y: py + z * 0.13, w: z * 0.74, h: z * 0.74, line: { color: C.accent6, width: 1.5, dashType: "dash" }, objectName: name + " 降下的石柱" });
    if (has("you")) you(s, px, py, z, name + " 你");
    const st = parts.map((k) => /^(guard|lion|archer|monk|eye)(?::([NESW]))?$/.exec(k)).find(Boolean);
    if (st) {
      s.addText(GLYPH[st[1]], { shape: st[1] === "monk" ? SH.ellipse : SH.rect, x: px + z * 0.07, y: py + z * 0.07, w: z * 0.86, h: z * 0.86, margin: 0, align: "center", valign: "middle", fontSize: Math.round(z * 29), bold: true, color: C.background1, fill: { color: KIND_FILL[st[1]] }, lang: "zh-TW", objectName: name + " 石像" });
      if (st[2]) s.addShape(SH.triangle, { x: px + z * 0.7, y: py + z * 0.1, w: z * 0.2, h: z * 0.2, rotate: { N: 0, E: 90, S: 180, W: 270 }[st[2]], fill: { color: ARROW }, objectName: name + " 面向" });
    }
  }));
}
// 出手節奏：o 準備、x 出手、r 右轉、s 看見
function cycle(s, g, x, y, z, seq) {
  [...seq].forEach((k, i) => {
    const px = x + i * (z + 0.05), name = g + "節奏 " + (i + 1);
    s.addText(k === "r" ? "↻" : "", { shape: SH.rect, x: px, y, w: z, h: z, margin: 0, align: "center", valign: "middle", fontSize: Math.round(z * 46), bold: true, color: C.text1, fill: { color: { o: TILE_L, x: HIT, r: ARROW, s: SIGHT_D }[k] }, objectName: name });
    if (k === "x") cross(s, px, y, z, name + " 出手");
  });
}
const CARDS = {
  guard: { name: "刀衛", say: "砍一下，右轉一次", seq: "xrxr", pic: [["", "hit", ""], ["", "guard:N", ""], ["", "", ""]] },
  lion: { name: "石獅", say: "第 3 下掃前方 3 格", seq: "oox", pic: [["", "", ""], ["hit", "hit", "hit"], ["", "lion:N", ""]] },
  archer: { name: "弓手", say: "第 4 下射穿整排", seq: "ooox", pic: [["", "", ""], ["archer:E", "hit", "hit"], ["", "", ""]] },
  monk: { name: "石僧", say: "來回走，別撞上", seq: "", pic: [["", "", ""], ["rail", "rail+monk:E", "rail"], ["", "", ""]] },
  eye: { name: "千里眼", say: "看到你，下一步就射", seq: "sx", pic: [["", "", ""], ["eye:E", "sight", "sight+you"], ["", "", ""]] },
  shade: { name: "影子", say: "佔住你的上一格", seq: "", pic: [["", "", ""], ["", "shade", "you"], ["", "", ""]] },
  plate: { name: "機關", say: "踩下去，石柱升降", seq: "", pic: [["you", "", "pillar"], ["arrow", "", "arrow"], ["plate", "", "down"]] },
};
const kindsOf = (L) => ["guard", "lion", "archer", "monk", "eye"].filter((k) => L.statues.some((t) => t.kind === k)).concat(L.shadow ? ["shade"] : [], L.hasGates ? ["plate"] : []);
const panel = (s, g, x, y, w, h) => s.addShape(SH.roundRect, { x, y, w, h, rectRadius: 0.05, fill: { color: C.background2 }, objectName: g + "底" });

/* ---------- 時間軸 ---------- */
// 每列算出某座石像在哪幾步打到指定格子，以及路線哪幾步踩在那些格子；兩者重疊就停止
function timelineRows(lv, F) {
  const L = F.L, [a, b] = lv.visual.range;
  return lv.visual.rows.map((row) => {
    const st = L.statues.find((x) => x.name === row.who);
    if (!st) throw new Error(lv.name + " 沒有石像：" + row.who);
    const cells = row.cells.map((k) => L.idx(k)), hits = [], on = [];
    for (let t = a; t <= b; t++) {
      if (E.action(L, st, t, F.frames[t].ctx).cells.some((c) => cells.includes(c))) hits.push(t);
      if (cells.includes(F.frames[t].state.pos)) on.push(t);
    }
    if (!hits.length || !on.length) throw new Error(lv.name + " 時間軸「" + row.who + "」沒有內容");
    // 同一步可以一個人在 D5、石獅打 D6，所以逐格比對
    for (const t of on) if (E.action(L, st, t, F.frames[t].ctx).cells.includes(F.frames[t].state.pos)) throw new Error(lv.name + " 第 " + t + " 步被" + row.who + "打到");
    return { st, label: row.label, hits, on };
  });
}
function timeline(s, g, x, y, w, rh, lv, rows, stages) {
  const [a, b] = lv.visual.range, lw = 1.6, cw = (w - lw) / (b - a + 1), z = Math.min(cw, rh) - 0.05;
  txt(s, "第幾步", x, y, lw - 0.15, 0.26, { fontSize: 12, color: MUTED, objectName: g + "步數標題" });
  for (let t = a; t <= b; t++) txt(s, String(t), x + lw + (t - a) * cw, y, cw, 0.26, { align: "center", fontSize: 12, bold: true, color: MUTED, objectName: g + "步數 " + t });
  rows.forEach((row, i) => {
    const ry = y + 0.28 + i * rh, q = Math.min(0.34, rh - 0.05), name = g + row.st.name + " ";
    s.addText(GLYPH[row.st.kind], { shape: row.st.kind === "monk" ? SH.ellipse : SH.rect, x, y: ry + (rh - q) / 2, w: q, h: q, margin: 0, align: "center", valign: "middle", fontSize: 14, bold: true, color: C.background1, fill: { color: KIND_FILL[row.st.kind] }, lang: "zh-TW", objectName: name + "圖示" });
    txt(s, (row.st.tag ? row.st.tag + "　" : "") + row.label, x + q + 0.08, ry, lw - q - 0.1, rh, { fontSize: 14, bold: true, objectName: name + "範圍" });
    for (let t = a; t <= b; t++) {
      const cx = x + lw + (t - a) * cw + (cw - z) / 2, cy = ry + (rh - z) / 2, hit = row.hits.includes(t);
      s.addShape(SH.rect, { x: cx, y: cy, w: z, h: z, fill: { color: hit ? HIT : TILE_L }, objectName: name + "第 " + t + " 步" });
      if (hit) cross(s, cx, cy, z, name + "第 " + t + " 步出手");
      if (stages && row.on.includes(t)) {
        const k = stages.findIndex((st) => t <= st.to);
        you(s, cx, cy, z, "通過 " + (k + 1) + "|" + row.st.name + " 第 " + t + " 步");
      }
    }
  });
  return 0.28 + rows.length * rh;
}
// 太早踩機關的最少步數：限定第一次踩機關是第 at 步，重新窮舉
function bestWithPlateAt(L, at) {
  let layer = [E.initial()];
  const seen = new Set();
  for (let t = 1; t < 200 && layer.length; t++) {
    const next = [];
    for (const st of layer) for (const to of E.moves(L, st)) {
      const r = E.step(L, st, to);
      if (r.hit) continue;
      if (to === E.EXIT) return t;
      const press = !!L.plate[to];
      if ((t < at && press) || (t === at && !press)) continue;
      const key = [to, st.pos, t <= at ? "t" + t : t % L.P, r.state.g].join();
      if (!seen.has(key)) { seen.add(key); next.push(r.state); }
    }
    layer = next;
  }
  return null;
}

const jump = (s, page) => s.addText([{ text: "有人答對：跳到解法 »", options: { hyperlink: { slide: String(page), tooltip: "跳到這一題的解法" }, color: C.accent1, lang: "zh-TW" } }], { x: 9.4, y: 6.98, w: 2.7, h: 0.3, margin: 0, align: "right", valign: "middle", fontSize: 12, isTextBox: true, objectName: "跳到解法" });

// 路線：連線＋每格的步數；走過兩次的格子寫成「1·3」，走出出口也畫一步。until：只標前幾步的數字
function drawRoute(s, g, L, box, path, color, opts) {
  const out = path[path.length - 1] === "出口", cells = out ? path.slice(0, -1) : path, z = box.s, seen = {}, d = 0.09, until = (opts && opts.until) || cells.length, ph = Math.min(0.3, z * 0.72);
  const mid = (k) => { const [cx, row] = L.xy(L.idx(k)); return [box.x + (cx + 0.5) * z, box.y + (L.H - 0.5 - row) * z]; };
  const bar = ([x0, y0], [x1, y1], name) => s.addShape(SH.rect, { x: Math.min(x0, x1) - d / 2, y: Math.min(y0, y1) - d / 2, w: Math.abs(x1 - x0) + d, h: Math.abs(y1 - y0) + d, fill: { color }, objectName: g + name });
  cells.forEach((k, n) => {
    if (n < until) (seen[k] = seen[k] || []).push(n + 1);
    if (n) bar(mid(cells[n - 1]), mid(k), "線 " + (n + 1));
  });
  const pill = (t, cx, cy, bw, name) => s.addText(t, { shape: SH.roundRect, rectRadius: ph / 2, x: cx - bw / 2, y: cy - ph / 2, w: bw, h: ph, margin: 0, align: "center", valign: "middle", fontSize: 12, bold: true, color: "FFFFFF", fill: { color }, lang: "zh-TW", objectName: g + name });
  if (out) { const [ex, ey] = mid(cells[cells.length - 1]), oy = box.y - 0.22; bar([ex, ey], [ex, oy], "線 出口"); pill(path.length + " 出口", ex, oy, 0.78, "出口"); }
  const last = cells[cells.length - 1];
  for (const [k, ns] of Object.entries(seen)) if (until === cells.length || k !== last) { const [cx, cy] = mid(k); pill(ns.join("·"), cx, cy, Math.min(z - 0.04, 0.34) + (ns.length - 1) * 0.12, "步數 " + ns.join("、")); }
}
// 沒有預設路徑的關卡：從全部最短走法挑最好看懂的一條（重複踩的格子最少，再來轉彎最少）
function samplePath(lv, L) {
  const paths = E.solve(L, { maxPaths: lv.count }).paths;
  if (paths.length !== lv.count) throw new Error(lv.name + " 沒有列出全部最短走法");
  const turns = (p) => { let n = 0; for (let i = 2; i < p.length - 1; i++) if (L.idx(p[i]) - L.idx(p[i - 1]) !== L.idx(p[i - 1]) - L.idx(p[i - 2])) n++; return n; };
  const cost = (p) => (p.length - new Set(p).size) * 100 + turns(p);
  const best = paths.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  const frames = E.simulate(L, best.map((k) => (k === "出口" ? E.EXIT : L.idx(k))));
  if (frames.length !== best.length + 1 || frames.some((f) => f.hit || f.illegal)) throw new Error(lv.name + " 的示範走法走不通");
  return best.join(" ");
}
// 上台版題目頁：只給守衛怎麼打、動作怎麼循環、從哪一格開始；第幾步出手留給同學推
// pic：這個動作做完的樣子，一律畫成開場面朝上。用語和網頁遊戲的守衛圖鑑（../depths/src/page.html）一致
const still = (k) => [["", "", ""], ["", "", ""], ["", k + ":N", ""]];
const act = (k, a) => R.GUARDS[k].acts[a];
const MOVES = {
  guard: { loop: ["attack", "turn"], frames: [
    { t: act("guard", "attack"), hit: true, pic: [["", "hit", ""], ["", "guard:N", ""], ["", "", ""]] },
    { t: act("guard", "turn"), pic: [["", "", ""], ["", "guard:E", ""], ["", "", ""]] },
    { t: act("guard", "attack"), hit: true, pic: [["", "", ""], ["", "guard:E", "hit"], ["", "", ""]] },
    { t: act("guard", "turn"), pic: [["", "", ""], ["", "guard:S", ""], ["", "", ""]] },
  ] },
  lion: { loop: ["charge", "charge", "sweep"], frames: [
    { t: act("lion", "charge") + " 1/2", pic: still("lion") }, { t: act("lion", "charge") + " 2/2", pic: still("lion") },
    { t: act("lion", "sweep"), hit: true, pic: [["", "", ""], ["hit", "hit", "hit"], ["", "lion:N", ""]] },
  ] },
  archer: { loop: ["charge", "charge", "charge", "shoot"], frames: [
    { t: act("archer", "charge") + " 1/3", pic: still("archer") }, { t: act("archer", "charge") + " 2/3", pic: still("archer") }, { t: act("archer", "charge") + " 3/3", pic: still("archer") },
    { t: act("archer", "shoot"), hit: true, pic: [["", "hit", ""], ["", "hit", ""], ["", "archer:N", ""]] },
  ] },
};
for (const k in MOVES) { // 名稱、一句話說明和動作循環都跟網頁遊戲共用 rules.js
  MOVES[k].say = R.GUARDS[k].say;
  MOVES[k].loop = MOVES[k].loop.map((a) => [act(k, a), a]);
}
// 第 1 步做的是循環裡的第幾個動作（從 0 起算），並和引擎比對整個週期
function loopStart(L, st) {
  const loop = MOVES[st.kind].loop, kind = (t) => E.action(L, st, t, { g: 0, locked: null }).kind;
  const k = loop.findIndex((_, i) => { for (let t = 1; t <= 24; t++) if (kind(t) !== loop[(i + t - 1) % loop.length][1]) return false; return true; });
  if (k < 0) throw new Error(st.name + " 的動作循環和引擎不同");
  return k;
}
// 一種守衛的連環圖；▼ 指著你走第 1 步時牠做的動作，同種守衛有兩座時分別標甲、乙
function strip(s, g, x, y, z, gap, L, list) {
  const fs = MOVES[list[0].kind].frames, bw = 3 * z, starts = list.map((st) => loopStart(L, st));
  fs.forEach((f, i) => {
    const px = x + i * (bw + gap), here = list.filter((_, k) => starts[k] === i);
    if (here.length) {
      const t = here.map((st) => st.tag || "第 1 步").join("、"), tw = here[0].tag ? 0.24 * (2 * here.length - 1) : 0.7, left = px + (bw - tw - 0.28) / 2;
      txt(s, t, left, y, tw, 0.27, { align: "center", fontSize: 14, bold: true, color: C.accent1, objectName: g + "起始 " + t });
      s.addShape(SH.triangle, { x: left + tw + 0.04, y: y + 0.05, w: 0.24, h: 0.19, rotate: 180, fill: { color: C.accent1 }, objectName: g + "起始箭頭 " + (i + 1) });
    }
    mini(s, g + "動作 " + (i + 1) + " ", px, y + 0.29, z, f.pic);
    txt(s, f.t, px, y + 0.31 + bw, bw, 0.28, { align: "center", fontSize: 15, bold: true, color: f.hit ? HIT : C.text1, objectName: g + "動作 " + (i + 1) + " 名稱" });
    if (i) s.addShape(SH.rightArrow, { x: px - gap / 2 - 0.08, y: y + 0.29 + bw / 2 - 0.09, w: 0.16, h: 0.18, fill: { color: MUTED }, objectName: g + "接著 " + i });
  });
  return fs.length * bw + (fs.length - 1) * gap;
}
function legend(s, x, y, w, rh, size) { // 其餘符號在玩法頁說明過了
  const g = "圖例|", q = 0.24;
  ["第 1 步從這裡開始，之後輪流", "面向（動作圖從朝上畫起）"].forEach((t, i) => {
    const iy = y + i * rh, cy = iy + (rh - q) / 2, name = g + "圖示 " + (i + 1);
    if (i) { s.addShape(SH.rect, { x, y: cy, w: q, h: q, fill: { color: C.text2 }, objectName: name + " 底" }); s.addShape(SH.triangle, { x: x + 0.05, y: cy + 0.05, w: 0.14, h: 0.14, fill: { color: ARROW }, objectName: name }); }
    else s.addShape(SH.triangle, { x, y: cy + 0.03, w: q, h: 0.19, rotate: 180, fill: { color: C.accent1 }, objectName: name });
    txt(s, t, x + q + 0.12, iy, w - q - 0.12, rh, { fontSize: size, objectName: g + "說明 " + (i + 1) });
  });
}
// 題目頁：左邊地圖，右邊每種守衛一列連環圖
function puzzlePage(s, lv, L, F) {
  const kinds = kindsOf(L), one = kinds.length === 1, z = one ? 1.0 : lv.id === "hidden" ? 0.58 : 0.62;
  const box = { x: 0.76, y: TOP + 0.3, s: z, w: L.W * z, h: L.H * z }, x = box.x + Math.max(box.w, 3.72) + 0.45, w = RIGHT - x;
  drawMap(s, lv, F, box, { badges: false });
  const rows = kinds.map((k) => L.statues.filter((st) => st.kind === k));
  if (one) {
    const k = kinds[0], g = CARDS[k].name + "|", mz = 0.45, gap = 0.26, sw = 4 * 3 * mz + 3 * gap;
    panel(s, g, x, TOP, w, 3.3);
    txt(s, CARDS[k].name, x + 0.25, TOP + 0.12, 1.0, 0.5, { fontSize: 24, bold: true, objectName: g + "名稱" });
    txt(s, MOVES[k].say, x + 1.3, TOP + 0.12, w - 1.5, 0.5, { fontSize: 20, objectName: g + "說明" });
    strip(s, g, x + (w - sw) / 2, TOP + 0.85, mz, gap, L, rows[0]);
    legend(s, x + 0.1, TOP + 3.55, w - 0.1, 0.42, 18);
  } else {
    const top = 1.4, h = 1.76, mz = 0.37, gap = 0.24;
    kinds.forEach((k, i) => {
      const g = CARDS[k].name + "|", y = top + i * (h + 0.08);
      panel(s, g, x, y, w, h);
      txt(s, CARDS[k].name, x + 0.2, y + 0.16, 2.0, 0.4, { fontSize: 20, bold: true, objectName: g + "名稱" });
      txt(s, MOVES[k].say.replace("，", "\n"), x + 0.2, y + 0.62, 2.2, 1.0, { fontSize: 18, valign: "top", objectName: g + "說明" });
      strip(s, g, x + 2.45, y + 0.04, mz, gap, L, rows[i]);
    });
    legend(s, 0.5, box.y + box.h + 0.62, x - 0.65, 0.34, 16);
  }
}
// 解答頁的連環圖：畫出走到 path 最後一格那一步，全場哪些格子被打、你在哪裡
function moment(s, g, lv, L, F, f, x, y, z, w) {
  const keys = f.path.split(" "), frames = E.simulate(L, keys.map((k) => L.idx(k))), last = frames[frames.length - 1], t = keys.length;
  if (frames.length !== t + 1 || last.illegal || last.hit === f.ok) throw new Error(lv.name + " 解答圖「" + f.say + "」和規則不符");
  const box = { x: x + (w - L.W * z) / 2, y, s: z, w: L.W * z, h: L.H * z };
  drawMap(s, lv, F, box, { badges: false, bare: true, group: g, t, hits: new Set(last.hits.keys()) });
  drawRoute(s, g + "|", L, box, keys, MUTED, { until: t - 1 }); // 走過的路用灰色，凸顯現在這一步
  const [cx, r] = L.xy(last.state.pos), px = box.x + cx * z, py = box.y + (L.H - 1 - r) * z;
  you(s, px, py, z, g + "|你");
  const ly = y + box.h + 0.1, col = f.ok ? YOU : HIT;
  s.addText(f.ok ? "○" : "✕", { shape: SH.ellipse, x: x + w / 2 - 0.62, y: ly + 0.02, w: 0.28, h: 0.28, margin: 0, align: "center", valign: "middle", fontSize: 12, bold: true, color: "FFFFFF", fill: { color: col }, objectName: g + "|對錯" });
  txt(s, "第 " + t + " 步", x + w / 2 - 0.27, ly, 1.0, 0.32, { fontSize: 17, bold: true, color: col, objectName: g + "|第幾步" });
  txt(s, f.say, x, ly + 0.32, w, 0.3, { align: "center", fontSize: 14, objectName: g + "|說明" });
}
const answerBar = (s, x, y, w, h, big, small) => s.addText([{ text: big, options: { fontSize: 32, bold: true, breakLine: true, lang: "zh-TW" } }, { text: small, options: { fontSize: 17, lang: "zh-TW" } }],
  { shape: SH.roundRect, rectRadius: 0.05, x, y, w, h, margin: 10, align: "center", valign: "middle", color: C.background1, fill: { color: C.accent1 }, objectName: "答案|內容" });
function solutionPage(s, lv, L, F) {
  const V = lv.visual, count = V.panels.reduce((a, p) => a + p.frames.length, 0), gap = 0.2, slot = (RIGHT - 0.5 - gap * (V.panels.length - 1)) / count, z = V.routes ? 0.4 : 0.42;
  const clicks = [];
  let x = 0.5, n = 0;
  V.panels.forEach((p) => {
    const w = slot * p.frames.length, name = "底 " + p.title + "|";
    panel(s, name, x, 1.4, w, L.H * z + 1.2);
    txt(s, p.title, x, 1.42, w, 0.4, { align: "center", fontSize: 18, bold: true, objectName: name + "標題" });
    const at = Math.min(...p.frames.map((f) => f.click));
    if (at) (clicks[at - 1] = clicks[at - 1] || []).push({ group: name.slice(0, -1) });
    p.frames.forEach((f, i) => {
      const g = "圖 " + (++n);
      moment(s, g, lv, L, F, f, x + i * slot, 1.86, z, slot);
      if (f.click) (clicks[f.click - 1] = clicks[f.click - 1] || []).push({ group: g });
    });
    x += w + gap;
  });
  const y = 1.4 + L.H * z + 1.2 + 0.48, routes = V.routes || [{ name: "", path: lv.route }], rz = V.routes ? 0.38 : 0.5, col = [C.accent1, C.accent4, C.accent3], end = [];
  routes.forEach((r, i) => {
    const g = "路線 " + (i + 1), b = { x: 0.6 + i * (L.W * rz + 0.5), y, s: rz, w: L.W * rz, h: L.H * rz };
    drawMap(s, lv, F, b, { badges: false, bare: true, group: g });
    drawRoute(s, g + "|", L, b, r.path.split(" "), col[i]);
    if (r.name) txt(s, r.name, b.x - 0.2, y + b.h + 0.06, b.w + 0.4, 0.3, { align: "center", fontSize: 15, bold: true, color: col[i], objectName: g + "|名稱" });
    end.push({ group: g });
  });
  const ax = 0.6 + routes.length * (L.W * rz + 0.5), aw = RIGHT - ax;
  answerBar(s, ax, y, aw, L.H * rz - 0.45, "最少 " + lv.best + " 步", V.done || "三條都算對");
  txt(s, "圓圈裡的數字＝第幾步" + (routes.some((r) => new Set(r.path.split(" ")).size < lv.best) ? "\n1·3＝第 1、3 步都在這格" : "，最後一步走出出口"), ax, y + L.H * rz - 0.38, aw, V.routes ? 0.56 : 0.36, { align: "center", fontSize: 14, objectName: "答案|讀圖" });
  clicks.push(end.concat({ group: "答案" }));
  return clicks;
}
// 備忘稿的開場狀態，同樣不寫第幾步出手
const FACE = { N: "北（上）", E: "東（右）", S: "南（下）", W: "西（左）" };
const openings = (L) => L.statues.map((st) => { const loop = MOVES[st.kind].loop.map((m) => m[0]); return "・" + st.name + " " + st.at + "：面" + FACE[st.dir] + "，循環「" + loop.join("→") + "」，第 1 步從第 " + (loopStart(L, st) + 1) + " 個動作開始"; }).join("\n");

/* ---------- 投影片 ---------- */
// 隱藏關卡沒有預設路徑：只驗證走得出去、步數與路線數正確、每種守衛至少兩座且每座都有作用
function verifyOpen(lv) {
  const spec = E.decode(lv.code), L = E.compile(spec), errs = E.validate(spec);
  if (errs.length) throw new Error(lv.name + "：" + errs.join(" "));
  const r = E.solve(L, { maxPaths: 1 });
  if (r.best !== lv.best || r.count !== lv.count) throw new Error(lv.name + " 窮舉結果是 " + r.best + " 步、" + r.count + " 條，talk.js 寫 " + lv.best + " 步、" + lv.count + " 條");
  for (const k of ["guard", "lion", "archer"]) if (L.statues.filter((s) => s.kind === k).length < 2) throw new Error(lv.name + " 的 " + k + " 少於兩座");
  spec.statues.forEach((s, i) => { const b = E.solve(E.compile(E.without(spec, i)), { maxPaths: 1 }).best; if (b !== null && b >= lv.best) throw new Error(lv.name + " 的 " + s.at + " 沒有作用"); });
  return { spec, L, best: r.best, count: r.count };
}
const all = LEVELS.map((lv) => ({ lv, F: lv.route ? verify(lv) : verifyOpen(lv) }));
const anim = {}; // 頁碼 → 每次按一下要出現（或消失）的物件
let page = 0;
function slide(masterName, sec, kick, ttl) {
  page += 1;
  const s = pres.addSlide({ masterName, sectionTitle: sec });
  s.addText(kick, { placeholder: "kicker", lang: "zh-TW" });
  s.addText(ttl, { placeholder: "title", lang: "zh-TW" });
  return s;
}

pres.addSection({ title: "題目與玩法" });
if (TALK) { // 1 封面：放正式關卡的地圖
  const s = slide("封面", "題目與玩法", "古廟逃脫 · 現場解題", "最少幾步\n逃出古廟？");
  s.addText("你走一步，守衛就動一次。", { placeholder: "lede", lang: "zh-TW" });
  const z = 0.9, { lv, F } = all[1];
  drawMap(s, lv, F, { x: RIGHT - F.L.W * z - 0.05, y: 1.3, s: z, w: F.L.W * z, h: F.L.H * z }, { badges: false });
  s.addNotes("📌 先暖身 ➔ 再正式解題 ➔ 沒人解開再說明\n\n🎙️ 今天請大家幫我逃出古廟：從入口走到出口，最少要幾步？我先用一題簡單的帶大家暖身，再換正式關卡讓大家解。真的沒人解開，就由我來說明怎麼想。\n\n📝 感謝頁之後還有一個隱藏關卡，時間夠再往下按。");
} else { // 1 題目
  const h = section("題目"), epic = all[2];
  const s = slide("封面", "題目與玩法", pick(h, /<p class="eyebrow">(.*?)<\/p>/, "eyebrow"), pick(h, /<h1[^>]*>(.*?)<\/h1>/, "h1"));
  s.addText("你走一步，石像就動一次。", { placeholder: "lede", lang: "zh-TW" });
  const z = 0.6;
  drawMap(s, epic.lv, epic.F, { x: RIGHT - 7 * z - 0.05, y: 0.75, s: z, w: 7 * z, h: 7 * z }, { badges: false });
  all.forEach(({ lv, F }, i) => { // 難度卡：登場的守衛直接用圖示表示
    const w = 3.91, x = 0.5 + i * (w + 0.3), g = "難度 " + lv.tier + "|", hot = i === 2;
    panel(s, g, x, 5.75, w, 1.15);
    txt(s, lv.tier, x + 0.2, 5.75, 1.0, 1.15, { fontSize: 26, bold: true, color: hot ? HIT : C.text1, objectName: g + "名稱" });
    kindsOf(F.L).forEach((k, n) => s.addText(KIND_GLYPH[k], { shape: ["monk", "shade", "plate"].includes(k) ? SH.ellipse : SH.rect, x: x + 1.2 + n * 0.375, y: 6.16, w: 0.34, h: 0.34, margin: 0, align: "center", valign: "middle", fontSize: 13, bold: true, color: C.background1, fill: { color: KIND_FILL[k] }, lang: "zh-TW", objectName: g + k }));
  });
  s.addNotes(htmlNotes(h) + "\n\n📝 " + pick(h, /<p class="lede">(.*?)<\/p>/, "lede"));
}
const ruleHtml = section("玩法");
if (TALK) { // 2 玩法：四張圖，文字和網頁遊戲共用 rules.js
  const s = slide("標題與內容", "題目與玩法", "玩法", "每一步都一樣：你先走，守衛再動");
  const gap = 0.24, w = (RIGHT - 0.5 - 3 * gap) / 4, h = 5.2, z = 0.8, by = TOP + 0.62;
  const P = {
    move: { n: "1", col: YOU, pic: [["", "", ""], ["", "you", ""], ["", "", ""]] },
    act: { n: "2", col: HIT, pic: [["", "", ""], ["hit+you", "void", "archer:W"], ["", "", ""]] },
    block: { n: "✕", col: C.text1, pic: [["void", "", ""], ["", "you", ""], ["", "", "archer:W"]] },
    count: { n: "＋", col: C.accent1, pic: [["", "", ""], ["", "", ""], ["", "", ""]] },
  };
  R.PLAY.forEach((r, i) => {
    const p = P[r.id], x = 0.5 + i * (w + gap), g = "規則 " + (i + 1) + "|", bx = x + (w - 3 * z) / 2;
    panel(s, g, x, TOP, w, h);
    mini(s, g, bx, by, z, p.pic);
    if (r.id === "move") [["N", 1, 0], ["E", 2, 1], ["S", 1, 2], ["W", 0, 1]].forEach(([d, c, k]) => s.addShape(SH.upArrow, { x: bx + c * z + z * 0.27, y: by + k * z + z * 0.2, w: z * 0.46, h: z * 0.6, rotate: { N: 0, E: 90, S: 180, W: 270 }[d], fill: { color: YOU }, objectName: g + "箭頭 " + d }));
    if (r.id === "act") s.addShape(SH.leftArrow, { x: bx + z * 0.92, y: by + z * 1.38, w: z * 1.1, h: z * 0.24, fill: { color: ARROW }, objectName: g + "箭" });
    if (r.id === "block") [[0, 0], [2, 2]].forEach(([c, k]) => s.addText("✕", { shape: SH.ellipse, x: bx + c * z + z * 0.06, y: by + k * z + z * 0.02, w: 0.3, h: 0.3, margin: 0, align: "center", valign: "middle", fontSize: 13, bold: true, color: "FFFFFF", fill: { color: HIT }, objectName: g + "不能踩 " + (c + 1) }));
    if (r.id === "count") {
      ["3", "2", "1"].forEach((n, k) => txt(s, n, bx + z, by + k * z, z, z, { align: "center", fontSize: 28, bold: true, color: C.accent1, objectName: g + "步數 " + n }));
      s.addText("出口 +1", { shape: SH.upArrowCallout, x: bx + z * 0.75, y: TOP + 0.06, w: z * 1.5, h: 0.52, margin: 0, align: "center", valign: "bottom", fontSize: 14, bold: true, color: "FFFFFF", fill: { color: YOU }, lang: "zh-TW", objectName: g + "出口" });
      txt(s, "入口", bx + z, by + 3 * z + 0.02, z, 0.28, { align: "center", fontSize: 14, bold: true, color: MUTED, objectName: g + "入口" });
    }
    s.addText(p.n, { shape: SH.ellipse, x: x + w / 2 - 0.24, y: TOP + 3.34, w: 0.48, h: 0.48, margin: 0, align: "center", valign: "middle", fontSize: 18, bold: true, color: "FFFFFF", fill: { color: p.col }, objectName: g + "順序" });
    txt(s, r.say.replace("，", "\n").replace("各算", "\n各算"), x + 0.1, TOP + 3.88, w - 0.2, 0.76, { align: "center", valign: "top", fontSize: 21, bold: true, objectName: g + "說明" });
    if (r.more) txt(s, r.more, x + 0.05, TOP + 4.72, w - 0.1, 0.34, { align: "center", fontSize: 14, color: MUTED, objectName: g + "補充" });
  });
  s.addNotes("📌 你先走 ➔ 守衛再動 ➔ 紅格就失敗 ➔ 步數怎麼算\n\n🎙️ 每一步的順序都一樣。第一，你先走一格，上下左右都可以，但不能停在原地，已經走過的格子還能再回去。第二，守衛跟著做一個動作。做完之後，如果你站的格子被打到，就失敗。黑色的深淵和守衛站的格子不能踩。最後是步數：踏進起點算第 1 步，走出出口也算 1 步。\n\n📝 圖上畫的是弓手射箭那一刻。箭會飛過深淵，碰到別的守衛才會停。走出出口那一步不會被打。");
} else { // 2 怎麼走
  const s = slide("標題與內容", "題目與玩法", "玩法", pick(ruleHtml, /<h2>(.*?)<\/h2>/, "h2"));
  const w = 3.91, h = 5.2, z = 0.95;
  const P = [
    { n: "1", say: "你走一格，不能停", col: YOU, pic: [["", "", ""], ["", "you", ""], ["", "", ""]] },
    { n: "2", say: "石像出手，別站紅格", col: HIT, pic: [["", "", ""], ["hit", "hit+you", "hit"], ["", "lion:N", ""]] },
    { n: "✕", say: "這些格子不能踩", col: C.text1, pic: [["void", "", "guard:E"], ["", "pillar", ""], ["monk:W", "", "shade"]] },
  ];
  P.forEach((p, i) => {
    const x = 0.5 + i * (w + 0.3), g = "規則 " + (i + 1) + "|", bx = x + (w - 3 * z) / 2, by = TOP + 0.35;
    panel(s, g, x, TOP, w, h);
    mini(s, g, bx, by, z, p.pic);
    if (i === 0) [["N", 1, 0], ["E", 2, 1], ["S", 1, 2], ["W", 0, 1]].forEach(([d, c, r]) => s.addShape(SH.upArrow, { x: bx + c * z + z * 0.27, y: by + r * z + z * 0.2, w: z * 0.46, h: z * 0.6, rotate: { N: 0, E: 90, S: 180, W: 270 }[d], fill: { color: YOU }, objectName: g + "箭頭 " + d }));
    s.addText(p.n, { shape: SH.ellipse, x: x + 0.3, y: TOP + 3.72, w: 0.6, h: 0.6, margin: 0, align: "center", valign: "middle", fontSize: 20, bold: true, color: "FFFFFF", fill: { color: p.col }, objectName: g + "順序" });
    txt(s, p.say, x + 1.05, TOP + 3.42, w - 1.2, 1.2, { fontSize: 20, bold: true, objectName: g + "說明" });
  });
  const rules = [...ruleHtml.matchAll(/<li><b>(.*?)<\/b><span>(.*?)<\/span><\/li>/g)].map((m) => plain(m[1]) + "：" + plain(m[2]));
  if (rules.length !== 3) throw new Error("deck.html 的規則解析不完整");
  s.addNotes(htmlNotes(ruleHtml) + "\n\n📝 " + rules.join("\n"));
}
if (!TALK) { // 3 守衛圖鑑（上台版在正式關卡的題目頁說明守衛）
  const s = slide("標題與內容", "題目與玩法", "玩法", "五種守衛、兩種機關：紅格會被打到");
  const w = 2.9, h = 2.5, z = 0.45;
  Object.values(CARDS).forEach((c, i) => {
    const x = 0.5 + (i % 4) * (w + 0.243), y = TOP + Math.floor(i / 4) * (h + 0.25), g = c.name + "|";
    panel(s, g, x, y, w, h);
    mini(s, g, x + 0.2, y + 0.2, z, c.pic);
    txt(s, c.name, x + 1.7, y + 0.25, 1.15, 0.45, { fontSize: 20, bold: true, objectName: g + "名稱" });
    if (c.seq) cycle(s, g, x + 1.7, y + 0.95, 0.23, c.seq);
    txt(s, c.say, x + 0.2, y + 1.72, w - 0.3, 0.6, { fontSize: 16, objectName: g + "說明" });
  });
  { // 圖例
    const x = 0.5 + 3 * (w + 0.243) + 0.1, y = TOP + h + 0.25, g = "圖例|";
    [["x", "會被打到"], ["o", "準備中"], ["r", "右轉"], ["s", "視線"]].forEach(([k, t], i) => {
      cycle(s, g + t + " ", x + 0.1, y + 0.25 + i * 0.55, 0.36, k);
      txt(s, t, x + 0.65, y + 0.2 + i * 0.55, 1.9, 0.46, { fontSize: 16, objectName: g + t });
    });
  }
  const rows = [...ruleHtml.matchAll(/<tr[^>]*><td><span class="glyph \w+">.<\/span>(.*?)<\/td>(.*?)<\/tr>/g)].map((m) => m[1] + "：" + [...m[2].matchAll(/<td[^>]*>(.*?)<\/td>/g)].map((x) => plain(x[1])).join("；打 "));
  if (rows.length !== 7) throw new Error("deck.html 的守衛表解析不完整");
  s.addNotes("📌 看紅格 ➔ 看節奏 ➔ 影子、機關\n\n🎙️ 紅色的格子就是會被打到的地方。旁邊的小方塊是節奏：灰色是準備，紅色是出手。刀衛每砍一下就右轉一次，石獅第 3 下出手，弓手第 4 下出手。\n\n📝 " + rows.join("\n") + "\n" + pick(ruleHtml, /<p class="cap">(.*?)<\/p>/, "cap"));
}

for (const { lv, F } of all.filter((x) => x.lv.route)) {
  const L = F.L, V = lv.visual, x = sideX(lv), w = RIGHT - x, sec = lv.tier + "・" + lv.name, solPage = page + (TALK ? 2 : 3), box = boardBox(lv, L);
  const rows = V.rows ? timelineRows(lv, F) : [];
  for (const [who, t, k] of V.facts || []) if (!E.action(L, L.statues.find((st) => st.name === who), t, { g: 0, locked: null }).cells.includes(L.idx(k))) throw new Error(lv.name + "：" + who + "第 " + t + " 步沒有打 " + k);
  if (V.blocked) { // 直上的兩格：不論第幾步踩第一格，都要在其中一格中箭
    const [a, b] = V.blocked.map((k) => L.idx(k)), hit = (t, i) => L.statues.some((st) => E.action(L, st, t, { g: 0, locked: null }).cells.includes(i));
    const first = 1 + L.xy(a)[1] - L.xy(L.start)[1];
    for (let t = first; t <= first + 2 * L.P; t += 2) if (!hit(t, a) && !hit(t + 1, b)) throw new Error(lv.name + " 第 " + t + " 步可以從 " + V.blocked[0] + " 直上");
  }
  const cellAt = (k) => { const [cx, r] = L.xy(L.idx(k)); return [box.x + cx * box.s, box.y + (L.H - 1 - r) * box.s]; };
  pres.addSection({ title: sec });
  const kick = (t) => lv.tier + "・" + t;

  { // 題目：開場狀態直接標在地圖上，右邊只放登場守衛的小圖
    const s = slide("標題與內容", sec, kick("題目"), lv.name + "：最少幾步逃出？");
    if (TALK) puzzlePage(s, lv, L, F);
    else {
      drawMap(s, lv, F, box);
      txt(s, V.q, x, TOP, w, 0.5, { fontSize: 24, bold: true, color: C.accent1, objectName: "題目短句" });
      const kinds = kindsOf(L), big = kinds.length <= 3, cols = big ? 3 : 4, gap = 0.13, cw = (w - gap * (cols - 1)) / cols, z = Math.min(big ? 0.62 : 0.36, (cw - 0.3) / 3), cz = big ? 0.32 : 0.2, ch = big ? 3.1 : 1.95;
      kinds.forEach((k, i) => {
        const c = CARDS[k], cx = x + (i % cols) * (cw + gap), cy = TOP + 0.7 + Math.floor(i / cols) * (ch + gap), g = c.name + "|";
        panel(s, g, cx, cy, cw, ch);
        txt(s, c.name, cx, cy + 0.06, cw, 0.34, { align: "center", fontSize: big ? 18 : 15, bold: true, objectName: g + "名稱" });
        mini(s, g, cx + (cw - 3 * z) / 2, cy + 0.42, z, c.pic);
        if (c.seq) cycle(s, g, cx + (cw - c.seq.length * (cz + 0.05) + 0.05) / 2, cy + 0.42 + 3 * z + (big ? 0.24 : 0.12), cz, c.seq);
      });
      const ly = 6.36, g = "圖例|"; // 圖例
      s.addText("2", { shape: SH.ellipse, x, y: ly, w: 0.32, h: 0.32, margin: 0, align: "center", valign: "middle", fontSize: 13, bold: true, color: "FFFFFF", fill: { color: HIT }, objectName: g + "數字" });
      txt(s, "第 2 步第一次出手", x + 0.42, ly, 2.0, 0.32, { fontSize: 14, objectName: g + "數字說明" });
      s.addShape(SH.triangle, { x: x + 2.6, y: ly + 0.06, w: 0.2, h: 0.2, fill: { color: ARROW }, objectName: g + "面向" });
      txt(s, "面向", x + 2.9, ly, 0.6, 0.32, { fontSize: 14, objectName: g + "面向說明" });
      s.addShape(SH.rect, { x: x + 3.7, y: ly + 0.03, w: 0.26, h: 0.26, fill: { color: C.text1 }, objectName: g + "深淵" });
      txt(s, "深淵", x + 4.06, ly, 0.6, 0.32, { fontSize: 14, objectName: g + "深淵說明" });
    }
    if (!TALK) jump(s, solPage);
    s.addNotes(levelNotes(lv, lv.notes.q, lv.notes.qs, lv.question + "\n開場狀態：\n" + (TALK ? openings(L) : rosterRows(F).map((r) => "・" + r.name + (r.at ? " " + r.at : "") + "：" + plain(r.state)).join("\n"))));
  }
  if (!TALK) { // 提示：地圖標亮＋圖卡，第一個直接顯示，其餘按一下出現一個
    const s = slide("標題與內容", sec, kick("提示"), lv.name + "：卡住了？看圖找線索");
    drawMap(s, lv, F, box, { badges: !TALK });
    const trh = 0.42, heights = V.hints.map((h) => (h.pic === "timeline" ? 1.08 + (h.rows || rows.length) * trh : h.pic === "mini" ? 0.4 + h.mini.length * 0.45 : 0.95));
    const gap = Math.min(0.3, (5.3 - heights.reduce((a, b) => a + b, 0)) / 2);
    let y = TOP;
    V.hints.forEach((h, i) => {
      const g = "提示 " + (i + 1) + "|", ch = heights[i], head = h.pic === "timeline" ? 0.72 : ch;
      panel(s, g, x, y, w, ch);
      s.addText(String(i + 1), { shape: SH.ellipse, x: x + 0.18, y: y + (head - 0.5) / 2, w: 0.5, h: 0.5, margin: 0, align: "center", valign: "middle", fontSize: 18, bold: true, color: "FFFFFF", fill: { color: C.accent1 }, objectName: g + "編號" });
      txt(s, h.k, x + 0.88, y, h.pic === "mini" ? w - 2.7 : w - 1.6, head, { fontSize: 22, bold: true, objectName: g + "短句" });
      if (h.pic === "timeline") timeline(s, g, x + 0.2, y + 0.72, w - 0.4, trh, lv, rows.slice(0, h.rows || rows.length));
      if (h.pic === "mini") {
        mini(s, g, x + w - 1.6, y + 0.2, 0.45, h.mini);
      }
      if (h.pic === "cells") {
        s.addShape(SH.rect, { x: x + w - 0.6, y: y + ch / 2 - 0.17, w: 0.34, h: 0.34, fill: { color: h.hit ? HIT : GOLD, transparency: h.hit ? 0 : 45 }, line: { color: h.hit ? HIT : GOLD, width: 2.5 }, objectName: g + "色塊" });
        const mg = "標亮 " + (i + 1) + "|";
        h.cells.forEach((k) => {
          const [cx, cy] = cellAt(k), z = box.s;
          s.addText(L.idx(k) === L.start ? "" : h.text || "", { shape: SH.rect, x: cx + 0.03, y: cy + 0.03, w: z - 0.06, h: z - 0.06, margin: 0, align: "center", valign: "middle", fontSize: 24, bold: true, color: C.text1, fill: { color: h.hit ? HIT : GOLD, transparency: h.hit ? 15 : 60 }, line: { color: h.hit ? HIT : GOLD, width: 3 }, lang: "zh-TW", objectName: mg + k });
          if (h.hit) cross(s, cx, cy, z, mg + k + " 出手");
        });
      }
      y += ch + gap;
    });
    anim[page] = V.hints.slice(1).map((h, i) => [{ group: "提示 " + (i + 2) }].concat(h.pic === "cells" ? [{ group: "標亮 " + (i + 2) }] : []));
    jump(s, solPage);
    s.addNotes(levelNotes(lv, lv.notes.h, lv.notes.hs, lv.hints.map((h, i) => (i + 1) + ". " + h.k + "：" + plain(h.t)).join("\n")));
  }
  if (TALK) { // 解答：錯的走法和對的走法並排，最後才出現完整路線與步數
    const s = slide("標題與內容", sec, kick("解答"), lv.name + "：" + lv.title);
    if (V.routes) {
      const paths = E.solve(L, { maxPaths: 50 }).paths.map((p) => p.join(" ")).sort().join("|");
      if (V.routes.length !== lv.count || V.routes.map((r) => r.path).sort().join("|") !== paths) throw new Error(lv.name + " 的 visual.routes 和窮舉出的最短路線不同");
    }
    anim[page] = solutionPage(s, lv, L, F);
    s.addNotes(levelNotes(lv, lv.notes.a, lv.notes.as, lv.points.map((p, i) => (i + 1) + ". " + plain(p)).join("\n") + (V.routes ? "\n" + V.routes.map((r) => "・" + r.name + "：" + r.path).join("\n") : "")));
  } else { // 解法：短句、路線、時間軸上的「你」一起逐步出現，最後才出現答案
    const s = slide("標題與內容", sec, kick("解法"), lv.name + "：怎麼想到的？");
    const stages = lv.stages.map((t) => Object.assign({}, t));
    if (V.steps.length !== stages.length) throw new Error(lv.name + " 的 visual.steps 和 stages 數量不同");
    drawMap(s, lv, F, box, { stages, splitPillars: true, badges: !TALK });
    const early = V.early, sh = early ? 0.44 : 0.56;
    V.steps.forEach((t, i) => {
      const g = "重點 " + (i + 1) + "|", y = TOP + i * sh;
      s.addText(String(i + 1), { shape: SH.ellipse, x, y: y + (sh - 0.38) / 2, w: 0.38, h: 0.38, margin: 0, align: "center", valign: "middle", fontSize: 15, bold: true, color: "FFFFFF", fill: { color: C.accent1 }, objectName: g + "編號" });
      txt(s, t, x + 0.52, y, w - 0.52, sh, { fontSize: 20, bold: true, objectName: g + "短句" });
    });
    const ah = 0.85, ay = 6.86 - ah, top = TOP + V.steps.length * sh, rh = early ? 0.36 : rows.length > 2 ? 0.42 : 0.6;
    const th = 0.28 + rows.length * rh, bh = early ? 0.72 : 0, slack = (ay - top - th - bh) / (early ? 3 : 2);
    if (early) { // 太早踩 vs 正解：長條比較
      const real = bestWithPlateAt(L, early.step);
      if (real !== early.best) throw new Error(lv.name + " 第 " + early.step + " 步踩機關的最少步數是 " + real + "，levels.js 寫 " + early.best);
      const flipAt = lv.route.split(" ").findIndex((k) => F.spec.plates.includes(k)) + 1, full = w - 1.6 - 0.85;
      [[early.step, early.best, HIT, "太早踩|"], [flipAt, lv.best, YOU, "晚點踩|"]].forEach(([at, n, col, g], i) => {
        const y = top + slack + i * 0.37;
        txt(s, "第 " + at + " 步踩", x, y, 1.5, 0.32, { fontSize: 14, bold: true, objectName: g + "標示" });
        s.addShape(SH.rect, { x: x + 1.6, y: y + 0.03, w: full * n / early.best, h: 0.26, fill: { color: col }, objectName: g + "長條" });
        txt(s, n + " 步", x + 1.7 + full * n / early.best, y, 0.75, 0.32, { fontSize: 15, bold: true, color: col, objectName: g + "步數" });
      });
    }
    timeline(s, "時間軸|", x, ay - slack - th, w, rh, lv, rows, stages);
    panel(s, "答案|", x, ay, w, ah);
    s.addText([{ text: "最少 " + lv.best + " 步", options: { fontSize: 30, bold: true, lang: "zh-TW" } }, { text: "　　最短路線 " + lv.count + " 條", options: { fontSize: 16, lang: "zh-TW" } }],
      { shape: SH.roundRect, rectRadius: 0.05, x, y: ay, w, h: ah, margin: 13, valign: "middle", color: C.background1, fill: { color: C.accent1 }, objectName: "答案|內容" });
    const flip = F.spec.plates && F.spec.plates.length ? lv.route.split(" ").findIndex((k) => F.spec.plates.includes(k)) + 1 : 0;
    const passed = (k) => rows.some((r) => r.on.some((t) => t <= stages[k].to && (k === 0 || t > stages[k - 1].to)));
    const clicks = [];
    for (let k = 1; k < stages.length; k++) {
      const eff = [{ group: "重點 " + (k + 1) }];
      if (stages[k].group) eff.push({ group: stages[k].group });
      if (passed(k)) eff.push({ group: "通過 " + (k + 1) });
      if (early && k === 1) eff.push({ group: "太早踩" });
      if (flip && stages[k - 1].to < flip && stages[k].to >= flip) eff.push({ group: "升起的石柱", exit: true });
      clicks.push(eff);
    }
    clicks.push([{ group: "答案" }].concat(early ? [{ group: "晚點踩" }] : []));
    anim[page] = clicks;
    s.addNotes(levelNotes(lv, lv.notes.a, lv.notes.as, lv.points.map((p, i) => (i + 1) + ". " + plain(p)).join("\n")));
    if (page !== solPage) throw new Error("解法頁碼對不上");
  }
}

if (TALK) {
  pres.addSection({ title: "感謝" });
  { // 感謝頁
    const s = slide("封面", "感謝", "古廟逃脫 · 現場解題", "謝謝大家");
    s.addText("歡迎提問", { placeholder: "lede", lang: "zh-TW" });
    if (R.PLAY_URL) { // QR code 在 finish() 補上（產生圖片要等）
      thanks = s;
      s.addShape(SH.roundRect, { rectRadius: 0.05, x: 8.0, y: 1.1, w: 4.6, h: 5.3, fill: { color: "FFFFFF" }, objectName: "QR code 底" });
      txt(s, "掃描玩遊戲", 8.0, 1.25, 4.6, 0.5, { align: "center", fontSize: 24, bold: true, color: "1E2421", objectName: "QR code 標題" });
      txt(s, R.PLAY_URL.replace("https://", "").replace(/\/$/, ""), 8.0, 5.75, 4.6, 0.45, { align: "center", fontSize: 16, color: "1E2421", objectName: "遊戲網址" });
    } else mini(s, "插圖|", 8.0, 1.35, 1.2, [["", "you", "", ""], ["guard:S", "", "", "lion:W"], ["", "", "", ""], ["", "archer:N", "", ""]]);
    s.addNotes("📌 感謝 ➔ 提問 ➔ 有時間再玩隱藏關卡\n\n🎙️ 我的報告到這裡，謝謝大家。有問題都可以問我。" + (R.PLAY_URL ? "想自己玩的話，可以掃這個 QR code，手機就能玩。" : "") + "\n\n📝 下一頁是隱藏關卡。時間不夠就停在這一頁；時間夠，再按一下。");
  }
  for (const { lv, F } of all.filter((x) => !x.lv.route)) { // 隱藏關卡：沒有預設路徑，解答頁只示範其中一種走法
    const L = F.L, sec = lv.tier + "・" + lv.name;
    pres.addSection({ title: sec });
    const s = slide("標題與內容", sec, lv.tier + "・題目", lv.name + "：你能走出去嗎？");
    puzzlePage(s, lv, L, F);
    // 對答案用：每一步哪些格子會被打
    const hit = [];
    for (let t = 1; t <= 24; t++) hit.push("第 " + t + " 步：" + [...new Set(L.statues.flatMap((st) => E.action(L, st, t, { g: 0, locked: null }).cells.map((c) => L.key(c))))].sort().join("、"));
    if (L.P !== 24) throw new Error(lv.name + " 的週期不是 24 步，備忘稿的對照表要改");
    s.addNotes("📌 " + lv.notes.q.join(" ➔ ") + "\n\n🎙️ " + lv.notes.qs + "\n\n📝 開場狀態：\n" + openings(L) + "\n\n🔒 對答案用（不要投影或唸出來）：沒有預設走法，已用程式確認走得出去：最少 " + lv.best + " 步，光是最短的走法就有 " + lv.count + " 條。\n\n檢查同學的走法：逐步對照下表，那一步站的格子沒有被打到，就算安全（守衛站的格子不能踩；第 25 步起從頭循環）。\n" + hit.join("\n") + "\n\n地圖代碼（可貼進試玩頁工坊）：" + lv.code);
    { // 解答
      const s = slide("標題與內容", sec, lv.tier + "・解答", lv.name + "：走得出去就過關");
      const z = 0.75, box = { x: 0.76, y: TOP + 0.45, s: z, w: L.W * z, h: L.H * z }, path = samplePath(lv, L);
      if (path !== lv.sample) throw new Error(lv.name + " 的 sample 和示範走法不同，應為：" + path);
      drawMap(s, lv, F, box, { badges: false, noExit: true });
      drawRoute(s, "示範走法|", L, box, path.split(" "), C.accent1);
      const x = box.x + box.w + 0.6, w = RIGHT - x, cw = (w - 0.3) / 2;
      [["最少", String(lv.best), "步"], ["一樣快的走法", String(lv.count), "種"]].forEach(([a, n, b], i) => {
        const g = a + "|", cx = x + i * (cw + 0.3);
        panel(s, g, cx, TOP + 0.3, cw, 2.5);
        txt(s, a, cx, TOP + 0.45, cw, 0.45, { align: "center", fontSize: 18, objectName: g + "標示" });
        s.addText([{ text: n, options: { fontSize: 66, bold: true, color: C.accent1, lang: "zh-TW" } }, { text: " " + b, options: { fontSize: 22, bold: true, lang: "zh-TW" } }], { x: cx, y: TOP + 0.95, w: cw, h: 1.6, margin: 0, align: "center", valign: "middle", color: C.text1, isTextBox: true, objectName: g + "數字" });
      });
      s.addText([{ text: "沒有標準答案", options: { fontSize: 26, bold: true, breakLine: true, lang: "zh-TW" } }, { text: "圖上只是其中一種最快的走法", options: { fontSize: 18, lang: "zh-TW" } }],
        { shape: SH.roundRect, rectRadius: 0.05, x, y: TOP + 3.1, w, h: 1.7, margin: 13, align: "center", valign: "middle", color: C.background1, fill: { color: C.accent1 }, objectName: "過關條件" });
      txt(s, "圓圈裡的數字＝第幾步；9·11＝第 9、11 步都在這格", x, TOP + 4.9, w, 0.36, { align: "center", fontSize: 16, objectName: "讀圖" });
      anim[page] = [[{ group: "示範走法" }]];
      s.addNotes("📌 " + lv.notes.a.join(" ➔ ") + "\n\n🎙️ " + lv.notes.as + "\n\n📝 畫面上的示範走法：" + path);
    }
  }
}

/* ---------- 寫檔後補上：主題、群組、動畫 ---------- */
function groupShapes(xml) {
  const ids = {}, members = {};
  const sps = [...xml.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].map((m) => m[0]);
  for (const sp of sps) {
    const m = /<p:cNvPr id="(\d+)" name="([^"|]+)\|([^"]*)"/.exec(sp);
    if (m) (members[m[2]] = members[m[2]] || []).push(sp);
  }
  let next = 1000;
  for (const [name, list] of Object.entries(members)) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const sp of list) {
      const m = /<a:off x="(-?\d+)" y="(-?\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>/.exec(sp);
      const [x, y, w, h] = m.slice(1).map(Number);
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h);
    }
    ids[name] = next++;
    const box = '<a:off x="' + x0 + '" y="' + y0 + '"/><a:ext cx="' + (x1 - x0) + '" cy="' + (y1 - y0) + '"/><a:chOff x="' + x0 + '" y="' + y0 + '"/><a:chExt cx="' + (x1 - x0) + '" cy="' + (y1 - y0) + '"/>';
    const g = '<p:grpSp><p:nvGrpSpPr><p:cNvPr id="' + ids[name] + '" name="' + name + '"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm>' + box + "</a:xfrm></p:grpSpPr>" +
      list.map((sp) => sp.replace('name="' + name + "|", 'name="')).join("") + "</p:grpSp>";
    xml = xml.replace(list[0], () => "@@GROUP@@");
    for (const sp of list.slice(1)) xml = xml.replace(sp, () => "");
    xml = xml.replace("@@GROUP@@", () => g);
  }
  return { xml, ids };
}

function timing(clicks, ids) {
  let n = 2;
  const id = () => ++n;
  const effect = (e, first) => {
    const spid = ids[e.group];
    if (!spid) throw new Error("動畫找不到物件：" + JSON.stringify(e));
    const tgt = "<p:tgtEl>" + '<p:spTgt spid="' + spid + '"/>' + "</p:tgtEl>";
    const set = (v, delay) => '<p:set><p:cBhvr><p:cTn id="' + id() + '" dur="1" fill="hold"><p:stCondLst><p:cond delay="' + delay + '"/></p:stCondLst></p:cTn>' + tgt + "<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val=\"" + v + '"/></p:to></p:set>';
    const fade = (io) => '<p:animEffect transition="' + io + '" filter="fade"><p:cBhvr><p:cTn id="' + id() + '" dur="300"/>' + tgt + "</p:cBhvr></p:animEffect>";
    return '<p:par><p:cTn id="' + id() + '" presetID="10" presetClass="' + (e.exit ? "exit" : "entr") + '" presetSubtype="0" fill="hold" nodeType="' + (first ? "clickEffect" : "withEffect") + '"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>' +
      (e.exit ? fade("out") + set("hidden", 299) : set("visible", 0) + fade("in")) + "</p:childTnLst></p:cTn></p:par>";
  };
  const body = clicks.map((c) => '<p:par><p:cTn id="' + id() + '" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="' + id() + '" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>' +
    c.map((e, i) => effect(e, i === 0)).join("") + "</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>").join("");
  const cond = (evt, tag) => "<p:" + tag + '><p:cond evt="' + evt + '" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:' + tag + ">";
  return '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>' + body +
    "</p:childTnLst></p:cTn>" + cond("onPrev", "prevCondLst") + cond("onNext", "nextCondLst") + "</p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>";
}

async function finish() {
  if (thanks) thanks.addImage({ data: await QRCode.toDataURL(R.PLAY_URL, { width: 900, margin: 2, errorCorrectionLevel: "M" }), x: 8.4, y: 1.85, w: 3.8, h: 3.8, altText: "QR code：" + R.PLAY_URL, objectName: "QR code" });
  const zip = await JSZip.loadAsync(await pres.write({ outputType: "nodebuffer" }));
  for (const name of Object.keys(zip.files).filter((f) => /^ppt\/theme\/theme\d+\.xml$/.test(f))) {
    let t = await zip.file(name).async("string");
    const clr = '<a:clrScheme name="古廟">' + Object.entries(COLORS).map(([k, v]) => "<a:" + k + '><a:srgbClr val="' + v + '"/></a:' + k + ">").join("") + "</a:clrScheme>";
    t = t.replace(/<a:clrScheme[\s\S]*?<\/a:clrScheme>/, clr).replace(/<a:ea typeface="[^"]*"/g, '<a:ea typeface="' + FONT + '"').replace(/(<a:font script="Hant" typeface=")[^"]*"/g, '$1' + FONT + '"');
    zip.file(name, t);
  }
  for (let i = 1; i <= page; i++) {
    const name = "ppt/slides/slide" + i + ".xml";
    // pptxgenjs 在同一段的每個 run 前都重寫一次 <a:pPr>，只有段首那個合法
    const src = (await zip.file(name).async("string")).replace(/<\/a:r>\s*<a:pPr(?:[^>]*\/>|[^>]*>[\s\S]*?<\/a:pPr>)(?=\s*<a:r>)/g, "</a:r>");
    let { xml, ids } = groupShapes(src);
    // 版面配置區都被寫成 Text 0，換成看得懂的名稱（選取窗格與螢幕閱讀器會用到）
    xml = xml.replace(/<p:sp>(?:(?!<\/p:sp>)[\s\S])*?<p:ph\s+idx="(\d+)"[\s\S]*?<\/p:sp>/g, (sp, idx) => {
      const label = { 100: "章節", 101: "標題", 102: "說明" }[idx];
      return label ? sp.replace(/(<p:cNvPr id="\d+" name=")[^"]*"/, "$1" + label + '"') : sp;
    });
    if (anim[i]) xml = xml.replace("</p:clrMapOvr>", "</p:clrMapOvr>" + timing(anim[i], ids));
    zip.file(name, xml);
  }
  for (const n of Object.keys(zip.files)) if (zip.files[n].dir) delete zip.files[n]; // 資料夾項目會讓部分雲端服務打不開檔案
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  console.log("✓ " + page + " 頁 → " + path.relative(__dirname, OUT));
}
finish().catch((e) => { console.error(e); process.exit(1); });
