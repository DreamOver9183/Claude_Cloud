from collections import defaultdict
from itertools import combinations


class Node:
    def __init__(self, item, parent):
        self.item = item
        self.parent = parent
        self.count = 0
        self.children = {}


def build_tree(db, min_count):
    # db: [(商品集合, 次數)]
    freq = defaultdict(int)
    for items, c in db:
        for x in items:
            freq[x] += c
    freq = {x: c for x, c in freq.items() if c >= min_count}

    root = Node(None, None)
    header = defaultdict(list)  # 商品 → 樹上所有該商品節點
    for items, c in db:
        node = root
        # 次數多的在前，同次數依名稱，保證全樹同一順序
        for x in sorted((x for x in items if x in freq), key=lambda x: (-freq[x], str(x))):
            if x not in node.children:
                node.children[x] = Node(x, node)
                header[x].append(node.children[x])
            node = node.children[x]
            node.count += c
    return freq, header


def fp_growth(db, min_count, suffix=frozenset()):
    freq, header = build_tree(db, min_count)
    patterns = {}
    for x, count in freq.items():
        itemset = suffix | {x}
        patterns[itemset] = count
        # 條件模式基：x 每個節點往根走的前綴路徑
        base = []
        for node in header[x]:
            path, p = [], node.parent
            while p.item is not None:
                path.append(p.item)
                p = p.parent
            if path:
                base.append((path, node.count))
        patterns.update(fp_growth(base, min_count, itemset))
    return patterns


def frequent_patterns(transactions, min_count):
    # 交易內重複商品只算一次
    return fp_growth([(set(t), 1) for t in transactions], min_count)


def association_rules(patterns, min_conf):
    rules = []
    for itemset, count in patterns.items():
        for k in range(1, len(itemset)):
            for ante in combinations(itemset, k):
                ante = frozenset(ante)
                conf = count / patterns[ante]  # supp(A∪B) / supp(A)
                if conf >= min_conf:
                    rules.append((ante, itemset - ante, conf))
    return rules
