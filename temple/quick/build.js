// 產生《古廟逃脫・三階速解》簡報：驗證三關（含步數上限）後填進 src/deck.html。
// 產生器和三階試煉共用：../trials/src/deckgen.js（規則引擎在 ../depths/src/engine.js）。
//   index.html                       發佈成 Artifact 用（沒有 <html>/<head>）
//   export/古廟三階速解-簡報.html      可直接用瀏覽器打開、放映或列印的單一檔案
// 用法：node build.js
const path = require("path");
require("../trials/src/deckgen.js").build({
  dir: __dirname,
  levels: require("./src/levels.js"),
  deck: path.join(__dirname, "src", "deck.html"),
  exportName: "古廟三階速解-簡報.html",
  cell: { normal: 84, adv: 62, epic: 60 },
  tabs: ["題目", "玩法", "普通", "進階", "史詩"],
});
