# 純邏輯版

兩題演算法的最精簡版本：只留演算法本身與最簡註解，沒有讀檔、輸入介面、防呆和授權聲明。

| 檔案 | 內容 | 行數 |
| --- | --- | --- |
| [`fp_growth.py`](fp_growth.py) | A 題：建 FP-Tree、FP-Growth 遞迴挖頻繁項目集、產生關聯規則 | 68 |
| [`suffix_tree.py`](suffix_tree.py) | B 題：McCreight 建廣義後綴樹、查詢序列的所有出現位置 | 80 |

## 和正式版的關係

這兩個檔案是重新撰寫的獨立實作，沒有複製 pyfpgrowth 或 suffix-trees 的程式碼，所以不需要附上它們的授權聲明。演算法依據的論文和正式版相同，見 [`../fp-tree/參考來源與修改說明.md`](../fp-tree/參考來源與修改說明.md)、[`../suffix-tree/參考來源與修改說明.md`](../suffix-tree/參考來源與修改說明.md)。

和正式版（`fp-tree/src/`、`suffix-tree/src/`）的差別：

| | 正式版 | 純邏輯版 |
| --- | --- | --- |
| FP-Growth | 改寫自 pyfpgrowth，單一路徑時直接列舉組合；header 用鏈結串列 | 每個商品一律遞迴建條件樹；header 用 list；項目集用 `frozenset` |
| 關聯規則 | `generate_association_rules()`，回傳 tuple | `association_rules()`，回傳 `frozenset` |
| 後綴樹輸入 | 字串，所以商品要先轉成字元（`main.py` 的 `build_codebook()`） | 直接吃商品清單，每個商品就是一個符號，不用轉換 |
| 位置換算 | 在 `main.py` 用 `bisect` 換算 | `find_all()` 直接回傳（第幾筆序列, 起點） |
| 收集葉子 | 遞迴 | 用堆疊走訪 |

## 用法

```python
from fp_growth import frequent_patterns, association_rules
from suffix_tree import SuffixTree

tx = [["1", "2", "3"], ["2", "3"], ["1", "2", "3", "4"]]

patterns = frequent_patterns(tx, 2)          # {frozenset({'2', '3'}): 3, ...}，門檻是次數
rules = association_rules(patterns, 0.8)     # [(前項, 後項, 信賴度), ...]

st = SuffixTree(tx)
st.find_all(["2", "3"])                      # [(0, 1), (1, 0), (2, 1)]，位置從 0 起算
```

## 驗證

用 `t2.txt` 和正式版、暴力法比對（2026-12-09）：

- FP-Growth：min_supp 為 46、30、20、15、12、10 次時，頻繁項目集（含次數）都和正式版一致；30 次時也和暴力法一致；46、20 次時，min_conf 0.9 的規則都和正式版一致。
- 後綴樹：8 個代表性查詢加 5,000 次隨機查詢，交易和位置都和逐一比對的結果一致；另外用 `banana` 等小例子測了重疊和重複字元的情況。
