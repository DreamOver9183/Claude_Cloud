/* 建置時用的小圖：把棋盤畫成 SVG，放進玩法面板和「不能執行程式時」的靜態頁。
 * 顏色用 page.html 的 CSS 變數，所以會跟著明暗配色；規則一律問 engine.js，不自己判斷。 */
const E = require("./engine.js");
const R = require("./rules.js");

const GLYPH = { guard: "衛", lion: "獅", archer: "弓", eye: "眼", monk: "僧" };
const ROT = { N: 0, E: 90, S: 180, W: 270 };
const Z = 40;

// o: { t, you, prev, g, hits: 顯示被打的格子, text: {格: 字}, cross: [格], arrows: {格: 方向}, fly: [起, 迄], doors, exitText, labels }
function board(spec, title, o) {
  const L = E.compile(spec), t = o.t || 0, g = o.g || 0, top = o.doors ? 26 : 0, W = L.W * Z, H = L.H * Z + top * 2;
  const hits = o.hits ? E.hitsAt(L, t, { g, locked: L.eyes.map(() => !!o.locked) }) : new Map();
  const at = (i) => { const [x, y] = L.xy(i); return [x * Z, top + (L.H - 1 - y) * Z]; };
  const rect = (x, y, w, h, fill, extra) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" style="fill:${fill}${extra || ""}"/>`;
  const text = (x, y, size, fill, s) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" text-anchor="middle" dominant-baseline="central" style="fill:${fill}">${s}</text>`;
  let s = rect(0, top, W, L.H * Z, "var(--void)");
  for (let i = 0; i < L.N; i++) {
    const [x, y] = at(i), [cx, cy] = L.xy(i), hot = hits.has(i) && !L.hole[i] && L.fixed[i] < 0 && !E.raised(L, i, g);
    if (!L.hole[i]) s += rect(x + 1.5, y + 1.5, Z - 3, Z - 3, hot ? "var(--danger)" : (cx + cy) % 2 ? "var(--tile-light)" : "var(--tile-dark)");
    if (o.labels && L.fixed[i] < 0) s += text(x + 10, y + 9, 9, "var(--muted)", L.key(i));
    if (L.plate[i]) s += `<circle cx="${x + Z / 2}" cy="${y + Z / 2}" r="13" style="fill:none;stroke:var(--charge);stroke-width:2"/>` + (o.you === L.key(i) ? "" : text(x + Z / 2, y + Z / 2, 13, "var(--charge)", "機"));
    if (L.pillar[i] >= 0) s += E.raised(L, i, g) ? rect(x + 6, y + 6, Z - 12, Z - 12, "var(--pillar)") + text(x + Z / 2, y + Z / 2, 15, "var(--pillar-ink)", "柱") : rect(x + 6, y + 6, Z - 12, Z - 12, "none", ";stroke:var(--pillar);stroke-width:2;stroke-dasharray:4 3");
  }
  for (const m of L.monks) { const [x1, y1] = at(m.cells[0]), [x2, y2] = at(m.cells[m.cells.length - 1]); s += `<path d="M${x1 + Z / 2} ${y1 + Z / 2}L${x2 + Z / 2} ${y2 + Z / 2}" style="stroke:var(--monk);stroke-width:4;opacity:.5"/>`; }
  for (const e of L.eyes) for (const i of E.line(L, e.cell, e.dir, g)) { const [x, y] = at(i); s += `<circle cx="${x + Z / 2}" cy="${y + Z - 8}" r="3" style="fill:var(--eye)"/>`; }
  for (const u of L.statues) {
    const [x, y] = at(u.kind === "monk" ? E.monkCell(u, t) : u.cell), dir = u.kind === "monk" ? E.monkNextDir(u, t) : E.facing(u, t), mid = `${x + Z / 2} ${y + Z / 2}`;
    const fill = u.kind === "monk" ? "var(--monk)" : u.kind === "eye" ? "var(--eye)" : "var(--statue)", ink = u.kind === "monk" ? "var(--monk-ink)" : u.kind === "eye" ? "var(--eye-ink)" : "var(--statue-ink)";
    s += u.kind === "monk" ? `<circle cx="${x + Z / 2}" cy="${y + Z / 2}" r="${Z / 2 - 4}" style="fill:${fill}"/>` : rect(x + 4, y + 4, Z - 8, Z - 8, fill);
    s += text(x + Z / 2, y + Z / 2 + 1, 18, ink, GLYPH[u.kind]);
    s += `<path d="M${x + Z / 2 - 6} ${y + 9}l6 -7l6 7z" transform="rotate(${ROT[dir]} ${mid})" style="fill:var(--charge)"/>`;
    if (u.tag) s += text(x + Z - 10, y + Z - 10, 9, ink, u.tag);
  }
  for (const k in o.arrows || {}) { const [x, y] = at(L.idx(k)); s += `<path d="M${x + 20} ${y + 7}l9 11h-5v14h-8v-14h-5z" transform="rotate(${ROT[o.arrows[k]]} ${x + Z / 2} ${y + Z / 2})" style="fill:var(--jade)"/>`; }
  for (const k of o.cross || []) { const [x, y] = at(L.idx(k)); s += `<circle cx="${x + Z - 9}" cy="${y + 9}" r="9" style="fill:var(--danger)"/><path d="M${x + Z - 13} ${y + 5}l8 8m0 -8l-8 8" style="stroke:#fff;stroke-width:2.5;stroke-linecap:round"/>`; }
  for (const k in o.text || {}) { const [x, y] = at(L.idx(k)); s += text(x + Z / 2, y + Z / 2 + 1, 20, "var(--jade)", o.text[k]); }
  if (o.shade) { const [x, y] = at(L.idx(o.shade)); s += `<circle cx="${x + Z / 2}" cy="${y + Z / 2}" r="13" style="fill:none;stroke:var(--ink);stroke-width:2;stroke-dasharray:4 3"/>` + text(x + Z / 2, y + Z / 2 + 1, 13, "var(--ink)", "影"); }
  if (o.you) { const [x, y] = at(L.idx(o.you)); s += `<circle cx="${x + Z / 2}" cy="${y + Z / 2}" r="13" style="fill:var(--jade);stroke:var(--surface);stroke-width:2"/>` + text(x + Z / 2, y + Z / 2 + 1, 14, "#fff", "你"); }
  if (o.fly) { const [x1, y1] = at(L.idx(o.fly[0])), [x2] = at(L.idx(o.fly[1])); s += `<path d="M${x1} ${y1 + 32}H${x2 + 12}m7 -5l-8 5l8 5" style="fill:none;stroke:var(--charge);stroke-width:3"/>`; }
  if (o.doors) {
    const [ex] = at(L.exit), [sx] = at(L.start);
    s += rect(ex + 1, 1, Z - 2, top - 5, "var(--jade)") + text(ex + Z / 2, top / 2 - 1, 12, "#fff", o.exitText || "出口");
    s += rect(sx + 1, H - top + 4, Z - 2, top - 5, "none", ";stroke:var(--line);stroke-width:1.5") + text(sx + Z / 2, H - top / 2 + 1, 12, "var(--muted)", "入口");
  }
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${title}">${s}</svg>`;
}

const arch = (at, phase) => ({ kind: "archer", name: "弓手", at, dir: "W", phase });
const PIC = {
  move: [{ w: 3, h: 3, start: "B1", exit: "B3" }, { you: "B2", arrows: { B3: "N", C2: "E", B1: "S", A2: "W" } }],
  act: [{ w: 4, h: 3, start: "B1", exit: "B3", holes: ["C2"], statues: [arch("D2", 3)] }, { t: 1, hits: true, you: "B2", fly: ["D2", "A2"] }],
  block: [{ w: 3, h: 3, start: "A1", exit: "A3", holes: ["A3"], statues: [{ kind: "guard", name: "刀衛", at: "C2", dir: "S", phase: 0 }] }, { you: "B2", cross: ["A3", "C2"] }],
  count: [{ w: 3, h: 2, start: "B1", exit: "B2" }, { doors: true, text: { B1: "1", B2: "2" }, exitText: "+1" }],
  monk: [{ w: 4, h: 3, start: "B1", exit: "B3", statues: [{ kind: "monk", name: "石僧", at: "D2", dir: "W", track: ["A2", "D2"] }] }, { you: "B2" }],
  eye: [{ w: 4, h: 3, start: "B1", exit: "B3", statues: [{ kind: "eye", name: "千里眼", at: "A2", dir: "E" }] }, { you: "C2" }],
  shadow: [{ w: 3, h: 3, start: "B1", exit: "B3", shadow: true }, { you: "B2", shade: "B1", cross: [] }],
  gates: [{ w: 3, h: 3, start: "B1", exit: "B3", plates: ["B1"], pillars: [{ at: "A3", up: true }, { at: "C3", up: false }] }, { you: "B1", g: 1 }],
};
const pic = (r, need) => `<figure class="pic"${need ? ` data-need="${r.id}"` : ""}>${board(Object.assign({ statues: [] }, PIC[r.id][0]), r.say, PIC[r.id][1])}<figcaption>${r.say}${r.more ? `<small>${r.more}</small>` : ""}</figcaption></figure>`;

exports.playPics = () => R.PLAY.map((r) => pic(r)).join("");
exports.extraPics = () => R.EXTRA.map((r) => pic(r, true)).join("");
exports.levelMap = (lv) => `<figure class="pic">${board(lv.spec, lv.name + "的地圖", { doors: true, labels: true })}<figcaption>${lv.name}：${lv.title}</figcaption></figure>`;
