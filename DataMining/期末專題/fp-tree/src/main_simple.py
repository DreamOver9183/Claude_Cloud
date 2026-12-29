from pathlib import Path

from fp_growth import find_frequent_patterns, generate_association_rules

# 讀資料：「T001:20,13,83」→ [20, 13, 83]
transactions = []
for line in open(Path(__file__).resolve().parents[2] / "t2.txt"):
    transactions.append([int(x) for x in line.split(":")[1].split(",")])

while True:
    min_supp = float(input("min_supp: "))
    min_conf = float(input("min_conf: "))
    if min_supp <= 1:                           # 比例換算成次數
        min_supp *= len(transactions)

    patterns = find_frequent_patterns(transactions, min_supp)
    patterns = dict(sorted(patterns.items(), key=lambda p: (len(p[0]), p[0])))
    rules = generate_association_rules(patterns, min_conf)

    for itemset, count in patterns.items():
        print(itemset, count)
    for left, right, conf in rules:
        print(left, "->", right, round(conf, 3))
    print(len(patterns), "itemsets,", len(rules), "rules")
