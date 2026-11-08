---
id: temple-escape
category: puzzles
summary: 古廟逃脫系列：石像邏輯謎題，基礎篇 + 進階篇 + 合併說明書
tech: [HTML, Node, Python]
entry: [hopscotch/index.html, depths/index.html, guide/index.html]
status: stable
---

# 古廟逃脫

主角踩著石磚走出古廟，石像在每一步各做一個動作，一次都不能被打到，用最少步數走出去。系列共三個部分，各自獨立建置：

| 部分 | 路徑 | 內容 | 入口 | 指令 |
| --- | --- | --- | --- | --- |
| 基礎篇 | [`hopscotch/`](hopscotch/) | 古廟跳格子陷阱（2 關；刀衛、石獅、弓手） | `index.html` | `python3 src/solver.py` |
| 進階篇 | [`depths/`](depths/) | 古廟地宮迴廊（3 層；石僧、千里眼、影子、機關 + 地圖工坊） | `index.html` | `node build.js`、`node src/solver.js` |
| 說明書 | [`guide/`](guide/) | 兩部合併的玩法與解法（14 頁簡報分段） | `index.html` | `node build.js` |

## 每個部分的統一結構

```
<部分>/
├── README.md    檔案表與指令
├── index.html   Artifact 發佈版（build 產生或手寫）
├── src/         原始碼／原稿（手動編輯這裡）
└── export/      單檔 HTML、PDF、Word、圖片等產出物
```

## 依賴

`guide/build.js` 會載入 `depths/src/engine.js`、`depths/src/levels.js` 重新驗證每一關答案；改動 depths 的規則引擎後要重跑 `guide/build.js`。
