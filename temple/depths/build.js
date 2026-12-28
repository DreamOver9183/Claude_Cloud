// 產生試玩頁：把 engine.js、levels.js 與簡報三關（../quick/src/talk.js）內嵌進 src/page.html
//   index.html                  發佈成 Artifact 用（沒有 <html>/<head>，發佈時自動包上）
//   export/古廟地宮迴廊.html     可直接用瀏覽器打開的單一檔案
// 用法：node build.js
const fs = require("fs");
const path = require("path");
const here = (...p) => path.join(__dirname, ...p);
const read = (p) => fs.readFileSync(here(p), "utf8");

const E = require("./src/engine.js");

// 簡報三關：重新窮舉核對步數與路線數，並確認解答區要畫的走法走得通
const talk = require("../quick/src/talk.js").map((lv) => {
  const spec = E.decode(lv.code), L = E.compile(spec), r = E.solve(L, { maxPaths: 1 });
  if (r.best !== lv.best || r.count !== lv.count) throw new Error(lv.name + " 窮舉結果是 " + r.best + " 步、" + r.count + " 條，talk.js 寫 " + lv.best + " 步、" + lv.count + " 條");
  const solution = lv.route || lv.sample, path = solution.split(" ");
  const frames = E.simulate(L, path.map((k) => (k === "出口" ? E.EXIT : L.idx(k))));
  if (path.length !== lv.best || frames.length !== path.length + 1 || frames.some((f) => f.hit || f.illegal)) throw new Error(lv.name + " 的走法走不通：" + solution);
  const points = lv.points || [], titles = (lv.visual || {}).steps || [], diagrams = lv.diagrams || [];
  if (titles.length !== points.length || diagrams.length !== points.length) throw new Error(lv.name + " 的 points、visual.steps、diagrams 數量不同");
  const n = (k) => spec.statues.filter((s) => s.kind === k).length;
  const cast = [["guard", "刀衛"], ["lion", "石獅"], ["archer", "弓手"]].filter(([k]) => n(k)).map(([k, t]) => t + (n(k) > 1 ? " " + n(k) : "")).join("、");
  return {
    id: lv.id, talk: true, open: !lv.route, name: lv.tier, title: lv.name, blurb: spec.w + "×" + spec.h + " · " + cast, spec, solution,
    ask: lv.route ? "最少要走幾步，才能毫髮無傷地走出去？" : "你能走出去嗎？走得出去就算過關。",
    alt: lv.route && lv.count > 1 ? lv.alt + "。" : "",
    steps: points.map((p, i) => ({ title: titles[i], diagram: diagrams[i], html: "<p>" + p + "</p>" })),
  };
});

const page = read("src/page.html")
  .replace("/*@ENGINE@*/", () => read("src/engine.js").trim())
  .replace("/*@LEVELS@*/", () => read("src/levels.js").trim())
  .replace("/*@TALK@*/", () => "window.TEMPLE_TALK = " + JSON.stringify(talk).replace(/</g, "\\u003c") + ";");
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
