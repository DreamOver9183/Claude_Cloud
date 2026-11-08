/* 古廟地宮迴廊：窮舉驗證每一層的最少步數、解的唯一性，以及每座石像的作用。
 *
 * 用法：
 *   node solver.js                 驗證 levels.js 裡的每一層（有任何一層不符就以錯誤碼結束）
 *   node solver.js <地圖代碼>       解一張自訂地圖（代碼可以從試玩頁的工坊複製）
 *   node solver.js -v               另外印出每一步的完整時間表
 */
const E = require("./engine.js");
const LEVELS = require("./levels.js");

const args = process.argv.slice(2);
const verbose = args.includes("-v");
const codes = args.filter((a) => !a.startsWith("-"));

function describe(L, s, t, ctx) {
  const a = E.action(L, s, t, ctx);
  const ks = (cells) => cells.map((i) => L.key(i)).join("·");
  switch (a.kind) {
    case "attack": return "攻擊" + (a.target >= 0 ? L.key(a.target) : "石牆");
    case "turn": return "右轉";
    case "charge": return (s.kind === "lion" ? "蓄力" : "拉弓") + a.pips + "/" + a.max;
    case "sweep": return "橫掃" + ks(a.cells);
    case "shoot": return "放箭" + ks(a.cells);
    case "gaze": return "射穿" + ks(a.cells);
    case "walk": return "到" + L.key(a.to);
    case "watch": return "注視";
    default: return "—";
  }
}

function report(title, spec, expected) {
  const L = E.compile(spec);
  const r = E.solve(L, { maxPaths: 5 });
  const bare = E.bareDistance(L);
  const lines = ["== " + title];
  let ok = true;
  if (!r.best) {
    lines.push("無解（窮舉了 " + r.states + " 種狀態）");
    return { ok: !expected, text: lines.join("\n") };
  }
  lines.push("最少步數：" + r.best + "（含走出出口那一步）" + (bare ? "；沒有石像時 " + bare + " 步" : ""));
  lines.push("最短路線數量：" + r.count + "；窮舉狀態數：" + r.states);
  for (const p of r.paths) lines.push("  " + p.join(" → "));
  if (expected) {
    const match = r.count === 1 && r.paths[0].join(" ") === expected;
    lines.push(match ? "✓ 與 levels.js 的解答一致，而且唯一" : "✗ 與 levels.js 的解答不一致：" + expected);
    ok = match;
  }
  lines.push("每座石像的作用（換成不會動的石塊，石僧則拿掉）：");
  spec.statues.forEach((s, i) => {
    const r2 = E.solve(E.compile(E.without(spec, i)), { maxPaths: 1 });
    const v = r2.best === null ? "無解" : r2.best + " 步" + (r2.count > 1 ? " ×" + r2.count : "");
    const tag = r2.best !== null && r2.best < r.best ? "封住捷徑" : r2.count > 1 ? "讓解唯一" : "沒有影響";
    lines.push("  " + (s.name || s.kind).padEnd(4, "　") + " " + s.at + "  拿掉後 " + v + "（" + tag + "）");
  });
  if (L.shadow) {
    const r3 = E.solve(E.compile(Object.assign({}, spec, { shadow: false })), { maxPaths: 1 });
    lines.push("  沒有影子時：" + (r3.best === null ? "無解" : r3.best + " 步" + (r3.count > 1 ? " ×" + r3.count : "")));
  }
  if (L.hasGates) {
    const r4 = E.solve(E.compile(Object.assign({}, spec, { plates: [] })), { maxPaths: 1 });
    lines.push("  拿掉機關時：" + (r4.best === null ? "無解" : r4.best + " 步"));
  }
  if (verbose) {
    const path = r.paths[0].map((k) => (k === "出口" ? E.EXIT : L.idx(k)));
    const frames = E.simulate(L, path);
    lines.push("時間表：");
    frames.slice(1).forEach((f, j) => {
      const t = j + 1;
      if (!f.ctx) { lines.push("  " + String(t).padStart(2) + " 出口"); return; }
      const acts = L.statues.map((s) => (s.name || s.kind) + describe(L, s, t, f.ctx));
      lines.push("  " + String(t).padStart(2) + " " + L.key(f.state.pos).padEnd(3) + (L.hasGates ? " 柱" + f.state.g : "") + "  " + acts.join("  "));
    });
  }
  return { ok, text: lines.join("\n") };
}

let allOk = true;
if (codes.length) {
  for (const code of codes) {
    const spec = E.decode(code.replace(/^#?map-/, ""));
    const errs = E.validate(spec);
    if (errs.length) { console.log("地圖有問題：\n  " + errs.join("\n  ")); allOk = false; continue; }
    console.log(report("自訂地圖 " + code, spec).text + "\n");
  }
} else {
  for (const lv of LEVELS) {
    const { ok, text } = report(lv.name + "「" + lv.title + "」", lv.spec, lv.solution);
    console.log(text + "\n");
    allOk = allOk && ok;
  }
}
process.exit(allOk ? 0 : 1);
