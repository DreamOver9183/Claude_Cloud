# 專案索引 INDEX

> **這是全 repo 的路由表。** Agent 與人都先看這裡，找到專案後只進入該專案的 `README.md`，不要掃整個 repo。
> 新增、搬移、刪除專案時必須同步更新此表（規則見 [CLAUDE.md](CLAUDE.md)）。

## 專案

| ID | 分類 | 路徑 | 一句話 | 技術 | 入口 | 狀態 | 依賴 | 關鍵字 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `temple-hopscotch` | puzzles | [`puzzles/temple-hopscotch/`](puzzles/temple-hopscotch/) | 古廟跳格子陷阱：石像邏輯謎題（基礎篇，2 關） | HTML、Python | `index.html`、`solver.py` | stable | — | 謎題 邏輯 石像 解題 |
| `temple-depths` | puzzles | [`puzzles/temple-depths/`](puzzles/temple-depths/) | 古廟地宮迴廊：續篇，3 層 + 自訂地圖工坊 | HTML、Node | `index.html`、`build.js` | stable | — | 謎題 引擎 求解器 工坊 |
| `temple-guide` | puzzles | [`puzzles/temple-guide/`](puzzles/temple-guide/) | 古廟逃脫說明書：兩部合併的玩法與解法 HTML | HTML、Node | `index.html`、`build.js` | stable | `temple-depths`（用其 `engine.js` 驗證答案） | 說明書 簡報 解法 |

## 分類

| 分類 | 路徑 | 放什麼 | 分類索引 |
| --- | --- | --- | --- |
| puzzles | [`puzzles/`](puzzles/) | 邏輯謎題、小遊戲及其說明書 | [`puzzles/README.md`](puzzles/README.md) |

狀態值：`active`（開發中）、`stable`（完成，僅維護）、`archived`（不再更新）。
