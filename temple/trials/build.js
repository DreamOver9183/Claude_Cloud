// 產生《古廟逃脫・三階試煉》簡報：驗證三關後填進 src/deck.html（產生器在 src/deckgen.js）。
//   index.html                       發佈成 Artifact 用（沒有 <html>/<head>）
//   export/古廟三階試煉-簡報.html      可直接用瀏覽器打開、放映或列印的單一檔案
// 用法：node build.js
const path = require("path");
require("./src/deckgen.js").build({
  dir: __dirname,
  levels: require("./src/levels.js"),
  deck: path.join(__dirname, "src", "deck.html"),
  exportName: "古廟三階試煉-簡報.html",
  cell: { normal: 54, adv: 50, epic: 42 },
});
