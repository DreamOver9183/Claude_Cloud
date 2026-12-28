/* 玩法與守衛的說明文字，只寫在這裡。
 * 網頁遊戲（../build.js 內嵌進 page.html）和上台簡報（../../quick/build_pptx.js --talk）都讀這一份，兩邊才不會說得不一樣。
 * 每句不超過 16 字；細節用圖說明。改完要重跑：node build.js，以及在 quick/ 跑 node build_pptx.js --talk。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TempleRules = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  return {
    // 遊戲網址：簡報感謝頁的 QR code 和網頁的靜態說明頁都用它。設成空字串，兩邊就都不放網址
    PLAY_URL: "https://dreamover9183.github.io/temple-escape/",
    // 每種守衛的名稱、一句話說明、每個動作的名稱（kind 和 engine.js 的 action() 相同）
    GUARDS: {
      guard: { name: "刀衛", say: "打面前 1 格，再右轉", acts: { attack: "攻擊", turn: "右轉" } },
      lion: { name: "石獅", say: "每蓄力 2 步，掃前方 3 格", acts: { charge: "蓄力", sweep: "橫掃" } },
      archer: { name: "弓手", say: "每拉弓 3 步，射一直線", acts: { charge: "拉弓", shoot: "放箭" } },
    },
    // 四條玩法，順序就是每一步的順序；每句配一張圖，more 是圖下的小字
    PLAY: [
      { id: "move", say: "你先走 1 格，不能停", more: "走過的格子可以再走" },
      { id: "act", say: "守衛再動，紅格會失敗", more: "箭能飛過深淵，守衛會擋" },
      { id: "block", say: "深淵、守衛不能踩" },
      { id: "count", say: "進起點、出出口各算 1 步" },
    ],
    // 只有地宮三層和自訂地圖才有的規則
    EXTRA: [
      { id: "monk", say: "石僧來回走，撞到就失敗" },
      { id: "eye", say: "被千里眼看到，下步中箭" },
      { id: "shadow", say: "影子佔住你的上一格" },
      { id: "gates", say: "踩機關，石柱升降對調" },
    ],
  };
});
