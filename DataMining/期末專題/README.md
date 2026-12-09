# Data Mining 期末專題

老師的題目在 [`Data Mining 期末專題說明.ppt`](Data%20Mining%20期末專題說明.ppt)：對交易資料做查詢，**FP-Tree 和 Suffix Tree 二選一**。這裡兩題都做了，繳交時選一題即可。

| 路徑 | 內容 | 入口 | 依賴 |
| --- | --- | --- | --- |
| [`fp-tree/`](fp-tree/) | A 題：輸入 min_supp／min_conf，找出頻繁項目集與關聯規則，可重複查詢 | [`fp-tree/README.md`](fp-tree/README.md)、`src/main.py` | `t2.txt` |
| [`suffix-tree/`](suffix-tree/) | B 題：輸入商品序列，找出出現的交易編號與區段，可重複查詢 | [`suffix-tree/README.md`](suffix-tree/README.md)、`src/main.py` | `t2.txt` |
| [`pure-logic/`](pure-logic/) | 兩題的純邏輯版：只留演算法與最簡註解，沒有介面、防呆、聲明（獨立重寫，結果和正式版一致） | [`pure-logic/README.md`](pure-logic/README.md) | — |
| `fp-tree/參考來源與修改說明.md`、`suffix-tree/參考來源與修改說明.md` | 兩題各一份：參考的開源程式與論文、原版改了哪裡、怎麼改 | — | — |
| `t2.txt` | 老師給的資料：154 筆交易（T001～T154），每筆 12～40 個商品，商品編號 1～98 | — | — |
| `Data Mining 期末專題說明.ppt` | 題目說明投影片（8 頁） | — | — |

## 題目要求（摘自投影片）

- 資料格式：`ID: Item1,Item2,……`，例如 `T001: I5,I3,I7……`
- FP-Tree：使用者輸入 min_supp 或 min_conf，找出所有符合條件的特徵，可重複輸入搜尋
- Suffix Tree：使用者輸入想查詢的字串，找出所有符合條件的編號及區段，可重複輸入搜尋
- Demo：在電腦教室編譯原始碼並執行；要附說明書說明程式碼和操作方式；使用第三方公開程式必須註明出處；繳交核心原始碼和說明文件的壓縮檔

## 資料的特徵

- 132 筆交易裡有重複的商品（例如 T004 有兩個 95、兩個 18）。A 題計算支持度時要去重；B 題要保留原本的順序和重複。
- 59 筆交易含連續的 `1,2,3,4,5,6,7,8,9`（T151 後面還接著 10），看起來是老師刻意埋的測試樣式：A 題的 1～9 會組成 511 個頻繁項目集，B 題查 `1,2,3` 會剛好找到這 59 筆。

## 指令

兩題都只用 Python 標準函式庫（Python 3.8 以上），在各自的 `src/` 底下執行：

```sh
cd fp-tree/src      && python main.py      # A 題互動查詢
cd suffix-tree/src  && python main.py      # B 題互動查詢
python verify.py                           # 在各自的 src/ 底下，和暴力法比對結果
```
