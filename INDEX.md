# INDEX — 路由核心

查找順序：**① 本表定位專案 → ② 專案 `README.md` → ③ 只開需要的檔案。** 不要掃整個 repo。
新增／搬移／刪除專案或部分時，同步更新本檔（規則見 [CLAUDE.md](CLAUDE.md)）。

## 專案

| ID | 路徑 | 一句話 | 技術 | 狀態 | 關鍵字 |
| --- | --- | --- | --- | --- | --- |
| `temple` | [`temple/`](temple/) | 古廟逃脫：石像邏輯謎題系列 | HTML、Node、Python | stable | 古廟 謎題 邏輯 石像 解題 說明書 簡報 地圖工坊 |
| `black-myth-wukong` | [`black-myth-wukong/`](black-myth-wukong/) | 黑神話：悟空 真結局與 Steam 全成就攻略爬取（每個網頁一份 Markdown，簡中附繁中版） | Python | stable | 黑神話 悟空 攻略 真結局 二郎神 成就 Steam 爬蟲 Markdown 簡繁轉換 |

## temple — 部分

| 部分 | 路徑 | 內容 | 入口 | 依賴 |
| --- | --- | --- | --- | --- |
| hopscotch | [`temple/hopscotch/`](temple/hopscotch/) | 基礎篇：古廟跳格子陷阱（2 關；刀衛、石獅、弓手） | `index.html` | — |
| depths | [`temple/depths/`](temple/depths/) | 進階篇：古廟地宮迴廊（3 層；石僧、千里眼、影子、機關）+ 地圖工坊 | `index.html` | — |
| guide | [`temple/guide/`](temple/guide/) | 兩部合併的玩法與解法說明書（14 頁簡報分段） | `index.html` | depths（`build.js` 載入其 `engine.js`、`levels.js` 驗證答案） |

## temple — 我想做 X → 去哪裡

| 任務 | 檔案 | 之後要做 |
| --- | --- | --- |
| 改基礎篇規則／驗證關卡 | [`temple/hopscotch/src/solver.py`](temple/hopscotch/src/solver.py) | `python3 src/solver.py` |
| 改基礎篇試玩頁 | [`temple/hopscotch/index.html`](temple/hopscotch/index.html)（手寫，無 build） | — |
| 改基礎篇說明書文字 | [`temple/hopscotch/export/manual.md`](temple/hopscotch/export/manual.md)（圖在 `export/img/`） | 重產 PDF／Word |
| 改進階篇規則引擎／求解器 | [`temple/depths/src/engine.js`](temple/depths/src/engine.js) | `node build.js`、`node src/solver.js`，再重跑 guide build |
| 改進階篇關卡地圖／提示／答案 | [`temple/depths/src/levels.js`](temple/depths/src/levels.js) | `node build.js`、`node src/solver.js`，再重跑 guide build |
| 改進階篇頁面排版／工坊 UI | [`temple/depths/src/page.html`](temple/depths/src/page.html) | `node build.js` |
| 驗證進階篇／解自訂地圖 | [`temple/depths/src/solver.js`](temple/depths/src/solver.js) | `node src/solver.js [-v｜地圖碼]` |
| 改說明書章節文字 | [`temple/guide/src/guide.html`](temple/guide/src/guide.html) | `node build.js` |
| 改說明書的關卡資料／難度表 | [`temple/guide/build.js`](temple/guide/build.js) | `node build.js` |
| 取得成品（單檔 HTML／PDF／Word） | 各部分的 `export/` | — |

`index.html` 與 `export/` 內的 HTML 是 build 產物，不要手改（hopscotch 的 `index.html` 例外，它是手寫的）。

## black-myth-wukong — 我想做 X → 去哪裡

單一成品，不分部分。

| 任務 | 檔案 | 之後要做 |
| --- | --- | --- |
| 看爬下來的攻略 | [`black-myth-wukong/export/index.md`](black-myth-wukong/export/index.md) | — |
| 新增／移除來源網址、調整正文選擇器 | [`black-myth-wukong/src/sources.json`](black-myth-wukong/src/sources.json) | `python3 src/crawl.py`，再 `python3 src/convert.py` |
| 改爬蟲或 Markdown 轉換 | [`black-myth-wukong/src/crawl.py`](black-myth-wukong/src/crawl.py) | `python3 src/crawl.py` |
| 改簡繁譯名／修正轉錯的字 | [`black-myth-wukong/src/glossary.tsv`](black-myth-wukong/src/glossary.tsv) | `python3 src/convert.py --strict` |
| 確認「待人工確認」的轉換無誤 | [`black-myth-wukong/src/review-ok.txt`](black-myth-wukong/src/review-ok.txt)（報告：`export/conversion-report.md`） | `python3 src/convert.py --strict` |

`export/` 全部由指令產生，不要手改。

## 狀態值

`active` 開發中｜`stable` 完成僅維護｜`archived` 不再更新
