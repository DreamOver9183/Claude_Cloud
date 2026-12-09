# 驗證工具：用最直接的暴力法算出「標準答案」，和 FP-Growth 的結果逐一比對。
# 用法：python verify.py [資料檔] [門檻次數 ...]，預設門檻 46 30 20

import itertools
import os
import sys
import time

from fp_growth import find_frequent_patterns, generate_association_rules
from main import DEFAULT_DATA, load_transactions


def brute_force(transactions, minc):
    """逐層（Apriori）列舉候選項目集，直接數每一組出現在幾筆交易。"""
    sets = [frozenset(t) for t in transactions]
    result = {}
    level = [frozenset([x]) for x in {x for t in sets for x in t}]
    k = 1
    while level:
        counts = {c: sum(1 for t in sets if c <= t) for c in level}
        frequent = {c: v for c, v in counts.items() if v >= minc}
        result.update(frequent)
        k += 1
        # 兩兩合併成 k 項的候選，且所有 (k-1) 項子集都必須是頻繁的
        cands = set()
        for a, b in itertools.combinations(list(frequent), 2):
            u = a | b
            if len(u) == k and all(frozenset(s) in frequent
                                   for s in itertools.combinations(u, k - 1)):
                cands.add(u)
        level = list(cands)
    return result


def brute_rules(truth, conf):
    """從標準答案的項目集列出所有信賴度 >= conf 的規則。"""
    rules = set()
    for s, v in truth.items():
        for r in range(1, len(s)):
            for a in itertools.combinations(s, r):
                a = frozenset(a)
                if v / truth[a] >= conf:
                    rules.add((a, s - a))
    return rules


def main():
    path = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].isdigit() else DEFAULT_DATA
    args = [a for a in sys.argv[1:] if a.isdigit()]
    thresholds = [int(a) for a in args] or [46, 30, 20]
    transactions = [items for _, items in load_transactions(path)]
    print("資料：%s，%d 筆交易" % (os.path.basename(path), len(transactions)))
    all_ok = True
    for minc in thresholds:
        t0 = time.time()
        truth = brute_force(transactions, minc)
        t1 = time.time()
        got = {frozenset(k): v for k, v in find_frequent_patterns(transactions, minc).items()}
        t2 = time.time()
        ok = got == truth
        # 規則也比對一次（min_conf = 0.9）
        rules = {(frozenset(a), frozenset(c))
                 for a, c, _ in generate_association_rules(
                     find_frequent_patterns(transactions, minc), 0.9)}
        ok_rules = rules == brute_rules(truth, 0.9)
        all_ok = all_ok and ok and ok_rules
        print("min_supp=%3d 次：項目集 %6d 組 %s，規則 %7d 條 %s（FP-Growth %.2fs／暴力法 %.2fs）"
              % (minc, len(got), "一致" if ok else "不一致",
                 len(rules), "一致" if ok_rules else "不一致", t2 - t1, t1 - t0))
    print("全部一致" if all_ok else "有不一致！")
    sys.exit(0 if all_ok else 1)


if __name__ == "__main__":
    main()
