// 產生試玩頁：把 engine.js、rules.js、levels.js 與簡報三關（../quick/src/talk.js）內嵌進 src/page.html
//   index.html                  發佈成 Artifact 用（沒有 <html>/<head>，發佈時自動包上）
//   export/古廟地宮迴廊.html     可直接用瀏覽器打開的單一檔案（也是 GitHub Pages 和 Drive 上的那一份）
// 用法：node build.js
const fs = require("fs");
const path = require("path");
const here = (...p) => path.join(__dirname, ...p);
const read = (p) => fs.readFileSync(here(p), "utf8");

const E = require("./src/engine.js");
const R = require("./src/rules.js");
const P = require("./src/pics.js");

// 簡報三關：重新窮舉核對步數與路線數，並確認解答區要畫的走法走得通
const talk = require("../quick/src/talk.js").map((lv) => {
  const spec = E.decode(lv.code), L = E.compile(spec), r = E.solve(L, { maxPaths: 1 });
  if (r.best !== lv.best || r.count !== lv.count) throw new Error(lv.name + " 窮舉結果是 " + r.best + " 步、" + r.count + " 條，talk.js 寫 " + lv.best + " 步、" + lv.count + " 條");
  const solution = lv.route || lv.sample, path = solution.split(" ");
  const frames = E.simulate(L, path.map((k) => (k === "出口" ? E.EXIT : L.idx(k))));
  if (path.length !== lv.best || frames.length !== path.length + 1 || frames.some((f) => f.hit || f.illegal)) throw new Error(lv.name + " 的走法走不通：" + solution);
  const points = lv.points || [], titles = (lv.visual || {}).steps || [], diagrams = lv.diagrams || [];
  if (titles.length !== points.length || diagrams.length !== points.length) throw new Error(lv.name + " 的 points、visual.steps、diagrams 數量不同");
  // 解答的連環圖與路線（和簡報同一份資料）：每張圖的安全或失敗、每條路線的步數都要和引擎相同
  const run = (p) => { const keys = p.split(" "), f = E.simulate(L, keys.map((k) => (k === "出口" ? E.EXIT : L.idx(k)))); return { keys, f, last: f[f.length - 1], full: f.length === keys.length + 1 && !f.some((x) => x.illegal) }; };
  const V = lv.visual || {}, panels = V.panels || [];
  for (const p of panels) for (const f of p.frames) { const r = run(f.path); if (!r.full || r.last.hit === f.ok) throw new Error(lv.name + " 解答圖「" + f.say + "」和規則不符"); }
  const routes = V.routes || [{ name: lv.route ? "" : "其中一種走法", path: solution }];
  for (const w of routes) { const r = run(w.path); if (!r.full || r.last.hit || r.keys.length !== lv.best) throw new Error(lv.name + " 的路線「" + w.name + "」走不通：" + w.path); }
  const n = (k) => spec.statues.filter((s) => s.kind === k).length;
  const cast = [["guard", "刀衛"], ["lion", "石獅"], ["archer", "弓手"]].filter(([k]) => n(k)).map(([k, t]) => t + (n(k) > 1 ? " " + n(k) : "")).join("、");
  return {
    id: lv.id, talk: true, open: !lv.route, name: lv.tier, title: lv.name, blurb: spec.w + "×" + spec.h + " · " + cast, spec, solution,
    ask: lv.route ? "最少要走幾步，才能毫髮無傷地走出去？" : "你能走出去嗎？走得出去就算過關。",
    panels, routes,
    sum: !lv.route ? "沒有標準答案，走得出去就過關。最快的走法有 " + lv.count + " 種。" : lv.count > 1 ? "最快的走法有 " + lv.count + " 條，走哪一條都對。" : "最快的走法只有這一條。",
    steps: points.map((p, i) => ({ title: titles[i], diagram: diagrams[i], html: "<p>" + p + "</p>" })),
  };
});

// 靜態頁：不能執行程式時（例如 iPhone 從「檔案」預覽）看到的內容，遊戲畫好棋盤後會自動換掉
const url = R.PLAY_URL ? '<p>這裡不能執行遊戲。請用瀏覽器打開：<br><a href="' + R.PLAY_URL + '">' + R.PLAY_URL + "</a></p>" : "<p>這裡不能執行遊戲，請改用電腦或手機的瀏覽器打開。</p>";
const fallback = "<h1>古廟逃脫</h1>" + url + "<h2>玩法</h2><div class='pics'>" + P.playPics() + "</div><h2>守衛</h2>" +
  Object.keys(R.GUARDS).map((k) => "<p><strong>" + R.GUARDS[k].name + "</strong>：" + R.GUARDS[k].say + "</p>").join("") +
  "<h2>地圖</h2><div class='pics maps'>" + talk.map(P.levelMap).join("") + "</div>";

// 支援下限：iOS 14.5、Chrome／Edge 87。沒有舊手機可測，所以寫到舊瀏覽器不懂的語法就停止建置
function portable(html) {
  const bad = [], css = html.slice(html.indexOf("<style>"), html.indexOf("</style>")).replace(/\/\*[\s\S]*?\*\//g, "");
  const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
  if (/<link\b|@import|<(script|img|iframe|source|video|audio)\b[^>]*\bsrc\s*=|url\(\s*["']?(https?:)?\/\//i.test(html)) bad.push("載入了外部資源，離線或在 Google Drive 裡會壞掉");
  for (const p of ["inset", "aspect-ratio"]) if (new RegExp("[;{\\s]" + p + "\\s*:").test(css)) bad.push("CSS 用了 " + p + "，舊手機不支援");
  for (const rule of css.match(/\{[^{}]*\}/g) || []) {
    const decl = rule.slice(1, -1).split(";").map((d) => d.trim()).filter(Boolean);
    decl.forEach((d, i) => {
      if (!d.includes("color-mix(")) return;
      const prop = d.split(":")[0].trim(), prev = decl[i - 1] || "";
      if (prop.startsWith("--")) bad.push("color-mix 不能寫在變數 " + prop + " 裡");
      else if (prev.split(":")[0].trim() !== prop || prev.includes("color-mix(")) bad.push("color-mix 前面少了固定色：" + d.slice(0, 60));
    });
  }
  const api = js.match(/\breplaceAll\(|Object\.hasOwn\b|structuredClone\b|\.findLast(Index)?\(|\.toSorted\(|\.replaceChildren\(|\?\?=|\|\|=|&&=|(?<!\bL)\.at\(/g);
  if (api) bad.push("JS 用了較新的語法：" + [...new Set(api)].join("、"));
  if (bad.length) throw new Error("這樣寫有些裝置會跑版或打不開：\n・" + bad.join("\n・"));
}

const page = read("src/page.html")
  .replace("<!--@FALLBACK@-->", () => fallback)
  .replace("<!--@PLAYPICS@-->", () => P.playPics())
  .replace("<!--@EXTRAPICS@-->", () => P.extraPics())
  .replace("/*@RULES@*/", () => read("src/rules.js").trim())
  .replace("/*@ENGINE@*/", () => read("src/engine.js").trim())
  .replace("/*@LEVELS@*/", () => read("src/levels.js").trim())
  .replace("/*@TALK@*/", () => "window.TEMPLE_TALK = " + JSON.stringify(talk).replace(/</g, "\\u003c") + ";");
portable(page);
fs.writeFileSync(here("index.html"), page);

const head = page.slice(0, page.indexOf("</style>") + "</style>".length);
const rest = page.slice(head.length);
const standalone = [
  "<!doctype html>",
  '<html lang="zh-Hant">',
  "<head>",
  '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
  "<style>:root { padding-top: env(safe-area-inset-top, 0px); padding-bottom: env(safe-area-inset-bottom, 0px); } body { margin: 0; }</style>",
  head,
  "</head>",
  "<body>",
  rest.trim(),
  "</body>",
  "</html>",
  "",
].join("\n");
fs.mkdirSync(here("export"), { recursive: true });
fs.writeFileSync(here("export", "古廟地宮迴廊.html"), standalone);
console.log("index.html", page.length, "bytes; export/古廟地宮迴廊.html", standalone.length, "bytes");
