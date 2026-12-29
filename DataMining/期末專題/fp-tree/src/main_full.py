# Data Mining 期末專題 A：FP-Tree 查詢（英文介面、完整輸出、不存檔）
# 用法：python main_full.py [資料檔]，沒給資料檔就讀 ../../t2.txt

import math
import os
import sys

from fp_growth import find_frequent_patterns, generate_association_rules

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DATA = os.path.join(HERE, "..", "..", "t2.txt")


def load_transactions(path):
    # 讀「T001:20,13,83」格式，回傳 [[商品, ...], ...]
    data = []
    with open(path, encoding="utf-8-sig") as f:
        for line in f:
            if ":" in line:
                items = line.split(":", 1)[1].split(",")
                data.append([x.strip() for x in items if x.strip()])
    return data


def item_key(x):
    # 排序用：數字依數值大小，其他（如 I5）依文字
    return (0, int(x), "") if x.isdigit() else (1, 0, x)


def fmt(items):
    return "{" + ", ".join(sorted(items, key=item_key)) + "}"


def parse_supp(text, n):
    # 0～1 的小數當比例（無條件進位成次數），大於 1 的整數當次數
    value = float(text)
    if 0 < value <= 1:
        return max(1, math.ceil(value * n - 1e-9))
    if value > 1 and value == int(value):
        return int(value)
    raise ValueError


def parse_conf(text):
    value = float(text)
    if 0 < value <= 1:
        return value
    raise ValueError


def pattern_lines(patterns, n):
    # 次數多的排前面；次數一樣時項目多的排前面
    ranked = sorted(patterns.items(),
                    key=lambda kv: (-kv[1], -len(kv[0]),
                                    [item_key(x) for x in kv[0]]))
    return ["%s  support = %d (%.1f%%)" % (fmt(s), c, c / n * 100)
            for s, c in ranked]


def rule_lines(rules, patterns, n):
    # 信賴度高的排前面，其次看支持度
    def supp(r):
        return patterns[tuple(sorted(r[0] + r[1]))]

    ranked = sorted(rules, key=lambda r: (-r[2], -supp(r), len(r[0]),
                                          [item_key(x) for x in r[0] + r[1]]))
    return ["%s -> %s  confidence = %.1f%%  support = %d (%.1f%%)"
            % (fmt(r[0]), fmt(r[1]), r[2] * 100, supp(r), supp(r) / n * 100)
            for r in ranked]


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_DATA
    transactions = load_transactions(path)
    n = len(transactions)
    print("Transactions: %d, Items: %d"
          % (n, len({x for t in transactions for x in t})))

    while True:
        text = input("\nmin_supp (ratio 0-1 or count, q to quit): ").strip()
        if text.lower() == "q":
            break
        try:
            minc = parse_supp(text, n)
            text = input("min_conf (0-1, Enter to skip rules): ").strip()
            conf = parse_conf(text) if text else None
        except ValueError:
            print("Invalid input.")
            continue

        patterns = find_frequent_patterns(transactions, minc)
        out = ["", "Frequent itemsets:"] + pattern_lines(patterns, n)
        total = "\nTotal: %d itemsets" % len(patterns)
        if conf:
            rules = generate_association_rules(patterns, conf)
            out += ["", "Association rules:"] + rule_lines(rules, patterns, n)
            total += ", %d rules" % len(rules)
        # 總數放最後：結果很長時，不用往回捲就看得到
        out.append(total + " (min_supp = %d%s)"
                   % (minc, ", min_conf = %g" % conf if conf else ""))
        print("\n".join(out))


if __name__ == "__main__":
    try:
        main()
    except (EOFError, KeyboardInterrupt):
        print()                                 # Ctrl+C／Ctrl+Z 也能正常離開
