// 產生試玩頁：把 engine.js 與 levels.js 內嵌進 src/page.html
//   index.html                  發佈成 Artifact 用（沒有 <html>/<head>，發佈時自動包上）
//   export/古廟地宮迴廊.html     可直接用瀏覽器打開的單一檔案
// 用法：node build.js
const fs = require("fs");
const path = require("path");
const here = (...p) => path.join(__dirname, ...p);
const read = (p) => fs.readFileSync(here(p), "utf8");

const page = read("src/page.html")
  .replace("/*@ENGINE@*/", () => read("src/engine.js").trim())
  .replace("/*@LEVELS@*/", () => read("src/levels.js").trim());
fs.writeFileSync(here("index.html"), page);

const head = page.slice(0, page.indexOf("</style>") + "</style>".length);
const rest = page.slice(head.length);
const standalone = [
  "<!doctype html>",
  '<html lang="zh-Hant">',
  "<head>",
  '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
  "<style>body { margin: 0; }</style>",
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
