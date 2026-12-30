---
id: temple
summary: 古廟逃脫系列：石像邏輯謎題，基礎篇 + 進階篇 + 合併說明書 + 三階試煉簡報 + 三階速解簡報
tech: [HTML, Node, Python]
entry: [hopscotch/index.html, depths/index.html, guide/index.html, trials/index.html, quick/index.html]
status: archived
---

# 古廟逃脫

主角踩著石磚走出古廟，石像在每一步各做一個動作，一次都不能被打到，用最少步數走出去。系列共五個部分，各自獨立建置：

| 部分 | 路徑 | 內容 | 入口 | 指令 |
| --- | --- | --- | --- | --- |
| 基礎篇 | [`hopscotch/`](hopscotch/) | 古廟跳格子陷阱（2 關；刀衛、石獅、弓手） | `index.html` | `python3 src/solver.py` |
| 進階篇 | [`depths/`](depths/) | 古廟地宮迴廊（上台版簡報的 3 關 + 地宮 3 層；石僧、千里眼、影子、機關 + 地圖工坊） | `index.html` | `node build.js`、`node src/solver.js` |
| 說明書 | [`guide/`](guide/) | 兩部合併的玩法與解法（14 頁簡報分段） | `index.html` | `node build.js` |
| 三階試煉 | [`trials/`](trials/) | 普通、進階、史詩各一關（16／31／60 步，最短路線不只一條）＋ 13 頁 HTML 簡報 | `export/古廟三階試煉-簡報.html` | `node build.js` |
| 三階速解 | [`quick/`](quick/) | 另一組普通、進階、史詩（9／17／26 步，給人現場推）＋ 精簡簡報（HTML 11 頁、PPTX 圖解版 12 頁、PPTX 上台版 10 頁） | `export/古廟三階速解-簡報.html` | `node build.js` |

## 每個部分的統一結構

```
<部分>/
├── README.md    檔案表與指令
├── index.html   Artifact 發佈版（build 產生或手寫）
├── src/         原始碼／原稿（手動編輯這裡）
└── export/      單檔 HTML、PDF、Word、圖片等產出物
```

## 依賴

`guide/build.js` 會載入 `depths/src/engine.js`、`depths/src/levels.js` 重新驗證每一關答案；`trials/` 和 `quick/` 共用簡報產生器 `trials/src/deckgen.js`，它也載入 `depths/src/engine.js`，題目頁的試玩連結開的是 `depths/export/` 的試玩頁。改動 depths 的規則引擎後要重跑 `guide/`、`trials/`、`quick/` 的 `build.js`；改了 `deckgen.js` 要重跑 `trials/` 和 `quick/`。
