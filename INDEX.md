# INDEX — 路由核心

查找順序：**① 本表定位專案 → ② 專案 `README.md` → ③ 只開需要的檔案。** 不要掃整個 repo。
新增／搬移／刪除專案或部分時，同步更新本檔（規則見 [CLAUDE.md](CLAUDE.md)）。

## 專案

| ID | 路徑 | 一句話 | 技術 | 狀態 | 關鍵字 |
| --- | --- | --- | --- | --- | --- |
| `temple` | [`temple/`](temple/) | 古廟逃脫：石像邏輯謎題系列 | HTML、Node、Python | archived | 古廟 謎題 邏輯 石像 解題 說明書 簡報 地圖工坊 三階試煉 三階速解 普通 進階 史詩 |
| `black-myth-wukong` | [`black-myth-wukong/`](black-myth-wukong/) | 黑神話：悟空 真結局與 Steam 全成就攻略爬取（每個網頁一份 Markdown，簡中附繁中版） | Python | stable | 黑神話 悟空 攻略 真結局 二郎神 成就 Steam 爬蟲 Markdown 簡繁轉換 |
| `Arduino_class` | [`Arduino_class/`](Arduino_class/) | 嵌入式系統課作業，依週次分資料夾 | Arduino C++、Kotlin、Node | active | Arduino ESP32-S3 BLE 藍牙 LED 語音 Android App 簡報 作業 繳交 week11 CH10 week12 WiFi 配網 AP Preferences |
| `DataMining` | [`DataMining/`](DataMining/) | 資料探勘課作業；期末專題用 FP-Tree、Suffix Tree 查詢交易資料 | Python | archived | 資料探勘 期末專題 FP-Tree FP-Growth 頻繁項目集 關聯規則 min_supp min_conf Suffix Tree 後綴樹 McCreight t2.txt 逐行說明 |

## temple — 部分

| 部分 | 路徑 | 內容 | 入口 | 依賴 |
| --- | --- | --- | --- | --- |
| hopscotch | [`temple/hopscotch/`](temple/hopscotch/) | 基礎篇：古廟跳格子陷阱（2 關；刀衛、石獅、弓手） | `index.html` | — |
| depths | [`temple/depths/`](temple/depths/) | 進階篇：古廟地宮迴廊（上台版簡報的 3 關 + 地宮 3 層；石僧、千里眼、影子、機關）+ 地圖工坊；線上版 <https://dreamover9183.github.io/temple-escape/>（另一個 repo：[`temple-escape`](https://github.com/DreamOver9183/temple-escape)） | `index.html` | quick（`build.js` 載入其 `src/talk.js`） |
| guide | [`temple/guide/`](temple/guide/) | 兩部合併的玩法與解法說明書（14 頁簡報分段） | `index.html` | depths（`build.js` 載入其 `engine.js`、`levels.js` 驗證答案） |
| trials | [`temple/trials/`](temple/trials/) | 三階試煉：普通、進階、史詩各一關（16／31／60 步，最短路線不只一條）＋ 13 頁 HTML 簡報；簡報產生器 `src/deckgen.js` 與 quick 共用 | `export/古廟三階試煉-簡報.html` | depths（`deckgen.js` 載入其 `engine.js` 驗證；試玩連結開其試玩頁） |
| quick | [`temple/quick/`](temple/quick/) | 三階速解：另一組普通、進階、史詩（9／17／26 步，給人現場推）＋ 11 頁精簡 HTML 簡報（含提示頁、逐步解法、講者視窗），另有 12 頁圖解版 PPTX 與 10 頁上台版 PPTX（新手教學、正式關卡、感謝頁後的隱藏關卡，每關一頁題目、一頁解答） | `export/古廟三階速解-簡報.html` | depths（規則引擎、說明文字 `rules.js`、試玩頁）、trials（`src/deckgen.js`） |

## temple — 我想做 X → 去哪裡

| 任務 | 檔案 | 之後要做 |
| --- | --- | --- |
| 改基礎篇規則／驗證關卡 | [`temple/hopscotch/src/solver.py`](temple/hopscotch/src/solver.py) | `python3 src/solver.py` |
| 改基礎篇試玩頁 | [`temple/hopscotch/index.html`](temple/hopscotch/index.html)（手寫，無 build） | — |
| 改基礎篇說明書文字 | [`temple/hopscotch/export/manual.md`](temple/hopscotch/export/manual.md)（圖在 `export/img/`） | 重產 PDF／Word |
| 改進階篇規則引擎／求解器 | [`temple/depths/src/engine.js`](temple/depths/src/engine.js) | `node build.js`、`node src/solver.js`，再重跑 guide、trials、quick 的 build |
| 改進階篇關卡地圖／提示／答案 | [`temple/depths/src/levels.js`](temple/depths/src/levels.js) | `node build.js`、`node src/solver.js`，再重跑 guide build |
| 改進階篇頁面排版／工坊 UI | [`temple/depths/src/page.html`](temple/depths/src/page.html) | `node build.js` |
| 驗證進階篇／解自訂地圖 | [`temple/depths/src/solver.js`](temple/depths/src/solver.js) | `node src/solver.js [-v｜地圖碼]` |
| 獨立驗算 9 關步數與規則 | [`temple/depths/src/crosscheck.py`](temple/depths/src/crosscheck.py) | `python -I src/crosscheck.py`（在 `depths/`） |
| 改玩法／守衛說明文字、遊戲網址（網頁與上台版簡報共用） | [`temple/depths/src/rules.js`](temple/depths/src/rules.js) | `node build.js`（在 `depths/`）與 `node build_pptx.js --talk`（在 `quick/`） |
| 改說明書章節文字 | [`temple/guide/src/guide.html`](temple/guide/src/guide.html) | `node build.js` |
| 改說明書的關卡資料／難度表 | [`temple/guide/build.js`](temple/guide/build.js) | `node build.js` |
| 改三階試煉的關卡地圖／步數／解法要點 | [`temple/trials/src/levels.js`](temple/trials/src/levels.js) | `node build.js`（在 `trials/`） |
| 改三階試煉簡報的版型或說明、玩法頁 | [`temple/trials/src/deck.html`](temple/trials/src/deck.html) | `node build.js` |
| 改兩份簡報共用的產生器（地圖、驗證、總結圖） | [`temple/trials/src/deckgen.js`](temple/trials/src/deckgen.js) | trials 與 quick 各跑一次 `node build.js` |
| 改三階速解的關卡地圖／步數上限／提示／解法要點 | [`temple/quick/src/levels.js`](temple/quick/src/levels.js) | `npm run build`（在 `quick/`，HTML 與 PPTX 一起產生） |
| 改上台版簡報的新手／正式／隱藏關卡 | [`temple/quick/src/talk.js`](temple/quick/src/talk.js) | `node build_pptx.js --talk`（在 `quick/`），再到 `depths/` 跑 `node build.js` 更新網頁遊戲 |
| 改三階速解簡報的版型或說明、玩法頁 | [`temple/quick/src/deck.html`](temple/quick/src/deck.html) | `npm run build`（在 `quick/`，HTML 與 PPTX 一起產生） |
| 取得成品（單檔 HTML／PDF／Word） | 各部分的 `export/` | — |

`index.html` 與 `export/` 內的 HTML 是 build 產物，不要手改（hopscotch 的 `index.html` 例外，它是手寫的）。

## black-myth-wukong — 內容

單一成品，不分部分；入口是 [`black-myth-wukong/export/index.md`](black-myth-wukong/export/index.md)。簡中來源都有 `.zh-tw.md` 繁中版，下表優先列繁中檔。

| 我想查 | 先看 | 補充 |
| --- | --- | --- |
| 真結局條件與流程 | [`true-ending/bahamut-true-ending-conditions.md`](black-myth-wukong/export/true-ending/bahamut-true-ending-conditions.md) | [`3dm-endings.zh-tw.md`](black-myth-wukong/export/true-ending/3dm-endings.zh-tw.md)（普通結局＋隱·真結局 9 頁）、[`gcores-true-ending.zh-tw.md`](black-myth-wukong/export/true-ending/gcores-true-ending.zh-tw.md)（省流版） |
| 梅山／二郎神打法 | [`true-ending/bwiki-erlang-xiansheng.zh-tw.md`](black-myth-wukong/export/true-ending/bwiki-erlang-xiansheng.zh-tw.md) | [`maxroll-erlang-secret-ending.md`](black-myth-wukong/export/true-ending/maxroll-erlang-secret-ending.md)（英） |
| 81 項成就官方清單＋達成率 | [`achievements/steam-achievements.md`](black-myth-wukong/export/achievements/steam-achievements.md) | 繁／簡／英對照 |
| 每項成就怎麼解 | [`achievements/bwiki-achievement-unlock.zh-tw.md`](black-myth-wukong/export/achievements/bwiki-achievement-unlock.zh-tw.md) | [`gamersky-achievements-by-chapter.zh-tw.md`](black-myth-wukong/export/achievements/gamersky-achievements-by-chapter.zh-tw.md)（依章節）、[`powerpyx-trophy-roadmap.md`](black-myth-wukong/export/achievements/powerpyx-trophy-roadmap.md)（英） |
| 易錯過要素／一周目必做 | [`achievements/bahamut-10-missables.md`](black-myth-wukong/export/achievements/bahamut-10-missables.md) | [`gamersky-achievement-speedrun.zh-tw.md`](black-myth-wukong/export/achievements/gamersky-achievement-speedrun.zh-tw.md)、[`dexerto-missables.md`](black-myth-wukong/export/achievements/dexerto-missables.md)（英） |
| 全收集細節 | [`achievements/bilibili-100-percent-guide.zh-tw.md`](black-myth-wukong/export/achievements/bilibili-100-percent-guide.zh-tw.md) | [`bahamut-collection-codex.md`](black-myth-wukong/export/achievements/bahamut-collection-codex.md)、[`bahamut-five-aggregates-pill.md`](black-myth-wukong/export/achievements/bahamut-five-aggregates-pill.md)、[`233leyuan-seeds.zh-tw.md`](black-myth-wukong/export/achievements/233leyuan-seeds.zh-tw.md) |
| 全部來源列表 | [`export/index.md`](black-myth-wukong/export/index.md) | — |
| 簡繁轉換依據 | [`export/conversion-report.md`](black-myth-wukong/export/conversion-report.md) | — |

## black-myth-wukong — 我想做 X → 去哪裡

| 任務 | 檔案 | 之後要做 |
| --- | --- | --- |
| 看爬下來的攻略 | [`black-myth-wukong/export/index.md`](black-myth-wukong/export/index.md) | — |
| 新增／移除來源網址、調整正文選擇器 | [`black-myth-wukong/src/sources.json`](black-myth-wukong/src/sources.json) | `python3 src/crawl.py`，再 `python3 src/convert.py` |
| 改爬蟲或 Markdown 轉換 | [`black-myth-wukong/src/crawl.py`](black-myth-wukong/src/crawl.py) | `python3 src/crawl.py` |
| 改簡繁譯名／修正轉錯的字 | [`black-myth-wukong/src/glossary.tsv`](black-myth-wukong/src/glossary.tsv) | `python3 src/convert.py --strict` |
| 確認「待人工確認」的轉換無誤 | [`black-myth-wukong/src/review-ok.txt`](black-myth-wukong/src/review-ok.txt)（報告：`export/conversion-report.md`） | `python3 src/convert.py --strict` |

`export/` 全部由指令產生，不要手改。內部依賴：`convert.py` 讀 `crawl.py` 產生的 `export/.official-glossary.tsv`（Steam 官方簡繁對照），所以改來源或爬蟲後要依序跑 crawl → convert。

## Arduino_class — 部分

週次資料夾底下再分作業成品，細節見 [`Arduino_class/week11/README.md`](Arduino_class/week11/README.md)。

| 部分 | 路徑 | 內容 | 入口 | 依賴 |
| --- | --- | --- | --- | --- |
| week11/BT | [`Arduino_class/week11/BT/`](Arduino_class/week11/BT/) | 課堂 BLE UART 起始範例 | `BT.ino` | — |
| week11/BT_CH10 | [`Arduino_class/week11/BT_CH10/`](Arduino_class/week11/BT_CH10/) | 作業韌體：ESP32-S3 BLE 控制 LED、開關送編號 | `BT_CH10.ino` | BT（擴充自它） |
| week11/BT_CH10_App | [`Arduino_class/week11/BT_CH10_App/`](Arduino_class/week11/BT_CH10_App/) | Android App：連線、按鈕、語音、學號播報 | `README.md` | BT_CH10（UUID、指令、學號表要一致） |
| week11/BT_CH10_PPT | [`Arduino_class/week11/BT_CH10_PPT/`](Arduino_class/week11/BT_CH10_PPT/) | 第 3 組報告簡報 | `export/3.pptx` | BT_CH10、BT_CH10_App |
| week11/繳交_第3組 | [`Arduino_class/week11/繳交_第3組/`](Arduino_class/week11/繳交_第3組/) | 繳交檔 `3.pptx`、`3.zip`（另有同名 `.rar`） | — | BT_CH10_PPT、BT_CH10、BT_CH10_App |
| week12 | [`Arduino_class/week12/`](Arduino_class/week12/) | ESP32 Wi-Fi 配網：AP 設定網頁、帳密存 Preferences；另有簡報、示範影片、作業說明 | `f01.ino` | — |

## Arduino_class — 我想做 X → 去哪裡

| 任務 | 檔案 | 之後要做 |
| --- | --- | --- |
| 看作業說明與原始計畫 | [`Arduino_class/week11/CH10_實作計畫.md`](Arduino_class/week11/CH10_實作計畫.md) | — |
| 改韌體腳位、學號、BLE 名稱 | [`Arduino_class/week11/BT_CH10/BT_CH10.ino`](Arduino_class/week11/BT_CH10/BT_CH10.ino) | 燒錄；學號有改就同步改 App 的 `Protocol.kt` 和簡報 |
| 改 App 學號表、語音判斷、UUID | [`Arduino_class/week11/BT_CH10_App/app/src/main/java/edu/arduino/btch10/Protocol.kt`](Arduino_class/week11/BT_CH10_App/app/src/main/java/edu/arduino/btch10/Protocol.kt) | `.\gradlew.bat testDebugUnitTest assembleRelease` |
| 改 App 畫面 | [`Arduino_class/week11/BT_CH10_App/app/src/main/java/edu/arduino/btch10/LedScreen.kt`](Arduino_class/week11/BT_CH10_App/app/src/main/java/edu/arduino/btch10/LedScreen.kt) | 同上 |
| 改簡報內容 | [`Arduino_class/week11/BT_CH10_PPT/src/build_deck.js`](Arduino_class/week11/BT_CH10_PPT/src/build_deck.js) | `npm run build`（在 `BT_CH10_PPT/`） |
| 重做繳交檔 | [`Arduino_class/week11/繳交_第3組/`](Arduino_class/week11/繳交_第3組/) | 複製新的 `3.pptx`，重新打包 `3.zip`、`.rar` |

`BT_CH10_PPT/export/` 和 `繳交_第3組/` 是產出物，不要手改。

## DataMining — 部分

細節見 [`DataMining/期末專題/README.md`](DataMining/期末專題/README.md)。兩題二選一，都讀 `期末專題/t2.txt`。

| 部分 | 路徑 | 內容 | 入口 | 依賴 |
| --- | --- | --- | --- | --- |
| 期末專題/fp-tree | [`DataMining/期末專題/fp-tree/`](DataMining/期末專題/fp-tree/) | A 題：輸入 min_supp／min_conf，找頻繁項目集與關聯規則（核心改寫自 pyfpgrowth 並修正 4 個問題） | `src/main.py` | `期末專題/t2.txt` |
| 期末專題/pure-logic | [`DataMining/期末專題/pure-logic/`](DataMining/期末專題/pure-logic/) | 兩題的純邏輯版：只留演算法與最簡註解（獨立重寫，不含介面、防呆、聲明） | `fp_growth.py`、`suffix_tree.py` | — |
| 期末專題/suffix-tree | [`DataMining/期末專題/suffix-tree/`](DataMining/期末專題/suffix-tree/) | B 題：輸入商品序列，找出現的交易編號與區段（核心節錄自 suffix-trees） | `src/main.py` | `期末專題/t2.txt` |

## DataMining — 我想做 X → 去哪裡

| 任務 | 檔案 | 之後要做 |
| --- | --- | --- |
| 看題目要求、資料特徵 | [`DataMining/期末專題/README.md`](DataMining/期末專題/README.md) | — |
| 改 FP-Growth 演算法 | [`DataMining/期末專題/fp-tree/src/fp_growth.py`](DataMining/期末專題/fp-tree/src/fp_growth.py) | `python verify.py`（在 `fp-tree/src/`），再同步改 `fp-tree/逐行說明.md` 的行號 |
| 改 A 題的輸入、輸出格式 | [`DataMining/期末專題/fp-tree/src/main.py`](DataMining/期末專題/fp-tree/src/main.py)；英文完整輸出版 [`main_full.py`](DataMining/期末專題/fp-tree/src/main_full.py)、極簡版 [`main_simple.py`](DataMining/期末專題/fp-tree/src/main_simple.py) | 同上 |
| 改後綴樹演算法 | [`DataMining/期末專題/suffix-tree/src/stree.py`](DataMining/期末專題/suffix-tree/src/stree.py) | `python verify.py`（在 `suffix-tree/src/`），再同步改 `suffix-tree/逐行說明.md` 的行號 |
| 改 B 題的輸入、輸出格式 | [`DataMining/期末專題/suffix-tree/src/main.py`](DataMining/期末專題/suffix-tree/src/main.py) | 同上 |
| 看參考來源、原版改了哪裡 | [`fp-tree/參考來源與修改說明.md`](DataMining/期末專題/fp-tree/參考來源與修改說明.md)、[`suffix-tree/參考來源與修改說明.md`](DataMining/期末專題/suffix-tree/參考來源與修改說明.md) | 改了核心程式就要同步更新 |
| 只看演算法本身（精簡程式） | [`DataMining/期末專題/pure-logic/`](DataMining/期末專題/pure-logic/) | 改了要和正式版重新比對結果 |
| 展示 A 題 min_conf 的作用 | [`fp-tree/src/demo.txt`](DataMining/期末專題/fp-tree/src/demo.txt)（`t2.txt` 去掉商品 1～9） | 在 `fp-tree/src/` 執行 `python main.py demo.txt` |
| 看 A 題的互動圖解 | [`fp-tree/圖解.html`](DataMining/期末專題/fp-tree/圖解.html)（瀏覽器直接開） | 改了 `fp_growth.py` 要同步改裡面的行號與數字 |
| 看程式逐行解釋 | [`fp-tree/逐行說明.md`](DataMining/期末專題/fp-tree/逐行說明.md)、[`suffix-tree/逐行說明.md`](DataMining/期末專題/suffix-tree/逐行說明.md) | — |

## 狀態值

`active` 開發中｜`stable` 完成僅維護｜`archived` 不再更新
