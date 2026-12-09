# 驗證工具：用最直接的逐一比對法算出「標準答案」，和後綴樹的結果比對。
# 用法：python verify.py [資料檔] [隨機查詢次數]，預設 3000 次

import os
import random
import sys

from main import DEFAULT_DATA, build_codebook, load_transactions, search
from stree import STree


def brute_force(seqs, query):
    """把每筆交易的每個位置都拿來和 query 比一次。"""
    L = len(query)
    return sorted((k, i) for k, s in enumerate(seqs)
                  for i in range(len(s) - L + 1) if s[i:i + L] == query)


def main():
    path = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].isdigit() else DEFAULT_DATA
    rounds = int(sys.argv[-1]) if sys.argv[-1].isdigit() else 3000
    seqs = [items for _, items in load_transactions(path)]
    codes = build_codebook(seqs)
    tree = STree(["".join(codes[x] for x in s) for s in seqs])
    print("資料：%s，%d 筆交易" % (os.path.basename(path), len(seqs)))

    # 1. 固定的代表性查詢
    fixed = [["1", "2", "3"], ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
             ["9", "10"], ["1"], ["71"], ["95", "18"], ["99"], ["I5"]]
    bad = 0
    for q in fixed:
        got, want = search(tree, codes, q), brute_force(seqs, q)
        bad += got != want
        print("  查 %-28s 後綴樹 %3d 處／標準答案 %3d 處 %s"
              % (",".join(q), len(got), len(want), "一致" if got == want else "不一致"))

    # 2. 隨機查詢：七成從資料裡截一段，三成隨便組
    random.seed(0)
    items = list(codes)
    for _ in range(rounds):
        s = random.choice(seqs)
        i = random.randrange(len(s))
        L = random.randint(1, 6)
        q = s[i:i + L] if random.random() < 0.7 else random.sample(items, L)
        bad += search(tree, codes, q) != brute_force(seqs, q)
    print("隨機 %d 次查詢，不一致 %d 次" % (rounds, bad))
    print("全部一致" if bad == 0 else "有不一致！")
    sys.exit(0 if bad == 0 else 1)


if __name__ == "__main__":
    main()
