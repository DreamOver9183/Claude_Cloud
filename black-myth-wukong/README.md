---
id: black-myth-wukong
summary: 爬取《黑神話：悟空》真結局流程與 Steam 全成就攻略，每個來源網頁各存成一份 Markdown（簡中來源附繁中轉換版）
tech: [Python]
entry: [export/index.md]
status: stable
depends: []
---

# 黑神話：悟空 攻略爬取

爬取 37 個中（繁／簡）英文攻略網頁，主題是**真結局（隱藏結局：梅山、二郎神）流程**與 **Steam 81 項全成就**。每個來源各存成一份 Markdown，保留原文內容、表格、圖片連結與出處。簡體來源另產生繁中（台灣用字）版，一簡對多繁的字逐筆審核，避免轉錯字改變意思。

從 [`export/index.md`](export/index.md) 開始看。

## 檔案

| 檔案 | 內容 |
| --- | --- |
| `src/sources.json` | 來源清單：檔名、網址（多頁會合併）、分類、語言、正文選擇器（手動編輯） |
| `src/crawl.py` | 爬蟲：下載 → 擷取正文 → 轉 Markdown → `export/<分類>/<檔名>.md`、`export/index.md` |
| `src/convert.py` | 簡→繁：詞表保護 → OpenCC `s2tw` → 歧義字逐筆審核 → `*.zh-tw.md`、`export/conversion-report.md` |
| `src/glossary.tsv` | 手動簡繁詞表（專有名詞、一簡對多繁的字），每筆附依據（手動編輯） |
| `src/review-ok.txt` | 已人工複核、OpenCC 預設即正確的寫法（手動編輯） |
| `export/index.md` | 全部檔案的目錄 |
| `export/true-ending/` | 真結局類：20 份原文＋11 份繁中版 |
| `export/achievements/` | 全成就／全收集類：17 份原文＋9 份繁中版 |
| `export/conversion-report.md` | 簡繁轉換審核報告 |
| `export/.official-glossary.tsv` | Steam 官方簡中↔繁中成就對照（`crawl.py` 產生，`convert.py` 使用） |
| `export/.crawl-meta.json` | 每個來源的標題、字數、頁數（`crawl.py` 產生，用於產生索引） |

`export/` 都是指令產生的，不要手改。

## 指令

```sh
pip install requests beautifulsoup4 lxml markdownify opencc-python-reimplemented

python3 src/crawl.py                    # 重新爬取全部來源
python3 src/crawl.py --only <id> ...     # 只爬指定來源
python3 src/crawl.py --cache /tmp/wk     # HTML 快取到資料夾（調整選擇器時避免重複下載）
python3 src/convert.py                  # 產生繁中版與審核報告
python3 src/convert.py --strict         # 有「待人工確認」就 exit 1
```

## 簡→繁的處理方式

一個簡體字可能對應多個繁體字，例如：

| 簡 | 原文 | 正確 | 錯誤 |
| --- | --- | --- | --- |
| 钟 | 三钟响／美禄千钟 | 三**鐘**響／美祿千**鍾** | 三鍾響／美祿千鐘 |
| 斗 | 山中斗狼／足鞋斗笠 | 山中**鬥**狼／足鞋**斗**笠 | 山中斗狼／足鞋鬥笠 |
| 只 | 八只手／只留其一 | 八**隻**手／**只**留其一 | 八只手／隻留其一 |
| 发 | 赤发鬼 | 赤**髮**鬼 | 赤發鬼 |
| 后 | 击败夜叉王后解锁 | 夜叉王**後** | 夜叉王后（王后） |
| 辟 | 辟火罩 | **辟**火罩 | 闢火罩 |

流程：

1. 網址與圖片連結不轉換。
2. 官方詞表：Steam 簡中↔繁中 81 項成就名稱與說明，整詞替換。
3. 手動詞表 `src/glossary.tsv`：先找官方繁中與台灣社群（巴哈姆特）用字，找不到時依語意判讀，每筆附依據。
4. 其餘交給 OpenCC `s2tw`（只轉字形，不做 `s2twp` 的詞彙替換，以免改動專有名詞）。
5. 原文中每個一簡對多繁的字都記錄依據；OpenCC 只能用單字預設值的，必須列在 `src/review-ok.txt`（已人工複核）才算通過，否則報告列為「待人工確認」。

## 注意事項

- 「冲寒道」查無官方繁中寫法，依語意取「衝寒道」，詞表已標註待官方確認。
- 原文本身的錯字（如「斯哈里国」應為「斯哈哩國」、「下降凡尘」應為「下降塵凡」）保留原樣，不擅自改正。
- 3DM、巴哈部分頁面以截圖為主，文字本來就少；圖片保留原站連結，未下載。
- Fandom、TrueAchievements、keengamer、gamepur、twinfinite、altema、萌娘百科（403／Cloudflare）、今日頭條（404）等來源無法抓取，未收錄。
- 內容版權屬原網站與作者，本專案僅保存出處完整的副本供個人查閱。
