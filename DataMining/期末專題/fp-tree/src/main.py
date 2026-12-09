# Data Mining 期末專題 A：FP-Tree 頻繁項目集與關聯規則查詢
# 用法：python main.py [資料檔]，沒給資料檔就讀 ../../t2.txt

import math
import os
import sys
import time

from fp_growth import find_frequent_patterns, generate_association_rules

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DATA = os.path.join(HERE, "..", "..", "t2.txt")
SHOW = 20          # 每一類結果在畫面上最多顯示幾筆
WARN_RATIO = 0.1   # min_supp 低於 10% 時先提醒：規則可能多到上百萬條


def load_transactions(path):
    """讀「T001:20,13,83」格式的檔案，回傳 [(交易編號, [商品, ...]), ...]。"""
    data = []
    with open(path, encoding="utf-8-sig") as f:
        for line in f:
            line = line.strip()
            if not line or ":" not in line:
                continue                         # 跳過空行和格式不對的行
            tid, items = line.split(":", 1)
            items = [x.strip() for x in items.split(",") if x.strip()]
            data.append((tid.strip(), items))
    return data


def item_key(x):
    # 排序用：數字依數值大小，其他（如 I5）依文字
    return (0, int(x), "") if x.isdigit() else (1, 0, x)


def fmt(items):
    # 把項目集印成 {1, 2, 3}
    return "{" + ", ".join(sorted(items, key=item_key)) + "}"


def parse_supp(text, n):
    """0～1 的小數當比例、大於 1 的整數當次數；回傳「次數」門檻。"""
    value = float(text)
    if 0 < value <= 1:
        return max(1, math.ceil(value * n - 1e-9))   # 扣掉浮點誤差再無條件進位
    if value > 1 and value == int(value):
        return int(value)
    raise ValueError


def parse_conf(text):
    """min_conf 必須是 0～1 的小數。"""
    value = float(text)
    if 0 < value <= 1:
        return value
    raise ValueError


def report(patterns, rules, minc, conf, n):
    """把結果整理成一行一行的文字，回傳 (項目集各行, 規則各行)。"""
    sizes = {}
    for itemset in patterns:
        sizes[len(itemset)] = sizes.get(len(itemset), 0) + 1
    head = "、".join("%d-項集 %d 組" % (k, sizes[k]) for k in sorted(sizes))
    pat_lines = ["頻繁項目集：共 %d 組（min_supp = %d 次 = %.1f%%）%s"
                 % (len(patterns), minc, minc / n * 100,
                    "：" + head if head else "")]
    # 次數多的排前面；次數一樣時項目多的排前面
    ranked = sorted(patterns.items(),
                    key=lambda kv: (-kv[1], -len(kv[0]),
                                    [item_key(x) for x in kv[0]]))
    for itemset, count in ranked:
        pat_lines.append("  %-30s %4d 次（%.1f%%）"
                         % (fmt(itemset), count, count / n * 100))

    rule_lines = []
    if rules is not None:
        rule_lines.append("關聯規則：共 %d 條（min_conf = %.0f%%）"
                          % (len(rules), conf * 100))
        # 信賴度高的排前面，其次看支持度
        ranked = sorted(rules,
                        key=lambda r: (-r[2],
                                       -patterns[tuple(sorted(r[0] + r[1]))],
                                       len(r[0]),
                                       [item_key(x) for x in r[0] + r[1]]))
        for ante, cons, c in ranked:
            supp = patterns[tuple(sorted(ante + cons))]
            rule_lines.append("  %s → %s  信賴度 %.1f%%  支持度 %d 次（%.1f%%）"
                              % (fmt(ante), fmt(cons), c * 100,
                                 supp, supp / n * 100))
    return pat_lines, rule_lines


def show(lines):
    # 只印標題和前 SHOW 筆，其餘提示可以存檔看
    for line in lines[:SHOW + 1]:
        print(line)
    if len(lines) > SHOW + 1:
        print("  ……其餘 %d 筆沒有顯示（可存成檔案查看）" % (len(lines) - SHOW - 1))


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_DATA
    data = load_transactions(path)
    transactions = [items for _, items in data]
    n = len(transactions)
    kinds = len({x for t in transactions for x in t})
    print("=== FP-Tree 頻繁項目集／關聯規則查詢 ===")
    print("資料：%s（%d 筆交易、%d 種商品）" % (os.path.basename(path), n, kinds))
    print("min_supp 可輸入比例（如 0.3）或次數（如 46）；輸入 q 離開。")

    minc = None                                 # 上一次的 min_supp（次數）
    while True:
        prompt = "\nmin_supp%s> " % ("（Enter 沿用 %d 次）" % minc if minc else "")
        text = input(prompt).strip()
        if text.lower() == "q":
            break
        if text == "" and minc:
            new = minc                          # 沿用上一次的門檻
        else:
            try:
                new = parse_supp(text, n)
            except ValueError:
                print("請輸入 0～1 的小數，或大於 1 的整數。")
                continue
        # 門檻太低時，規則數量會爆炸，先確認
        if new < n * WARN_RATIO:
            ok = input("min_supp 只有 %d 次，結果可能非常多、要跑很久，"
                       "確定嗎？(y/N) " % new).strip().lower()
            if ok != "y":
                continue
        minc = new

        text = input("min_conf（0～1，Enter 只看頻繁項目集）> ").strip()
        conf = None
        if text:
            try:
                conf = parse_conf(text)
            except ValueError:
                print("min_conf 請輸入 0～1 的小數。")
                continue

        start = time.perf_counter()
        patterns = find_frequent_patterns(transactions, minc)
        rules = generate_association_rules(patterns, conf) if conf else None
        pat_lines, rule_lines = report(patterns, rules, minc, conf, n)
        print()
        show(pat_lines)
        if rule_lines:
            print()
            show(rule_lines)
        print("\n（耗時 %.2f 秒）" % (time.perf_counter() - start))

        name = input("要存完整結果嗎？輸入檔名，Enter 跳過> ").strip()
        if name:
            with open(name, "w", encoding="utf-8") as f:
                f.write("\n".join(pat_lines + [""] + rule_lines) + "\n")
            print("已存到 %s" % os.path.abspath(name))


if __name__ == "__main__":
    try:
        main()
    except (EOFError, KeyboardInterrupt):
        print()                                 # Ctrl+C／Ctrl+Z 也能正常離開
