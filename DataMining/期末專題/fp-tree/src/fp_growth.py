# FP-Growth 核心：建 FP-Tree、挖頻繁項目集、產生關聯規則。
#
# 出處：Evan Dempsey，pyfpgrowth 1.0（https://github.com/evandempsey/fp-growth）
# 本檔改寫自原始碼 pyfpgrowth/pyfpgrowth.py：修正 4 個問題（標示 [修正1]～[修正4]），
# 另有幾處等價改寫；改了哪裡、怎麼改，見 ../參考來源與修改說明.md。
#
# 原作授權（ISC License）：
# Copyright (c) 2016, Evan Dempsey
# All rights reserved.
#
# Permission to use, copy, modify, and/or distribute this software for any
# purpose with or without fee is hereby granted, provided that the above
# copyright notice and this permission notice appear in all copies.
#
# THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
# WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
# MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
# ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
# WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
# ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
# OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

import itertools


class FPNode(object):
    """FP-Tree 上的一個節點。"""

    def __init__(self, value, count, parent):
        self.value = value      # 這個節點代表的商品
        self.count = count      # 走到這個節點的交易筆數
        self.parent = parent    # 父節點（往根走用）
        self.link = None        # 指向「同一商品」的下一個節點（header 串列）
        self.children = []      # 子節點

    def get_child(self, value):
        # 找出代表 value 的子節點，沒有就回傳 None
        for node in self.children:
            if node.value == value:
                return node
        return None

    def add_child(self, value):
        # 新增一個次數為 1 的子節點
        child = FPNode(value, 1, self)
        self.children.append(child)
        return child


class FPTree(object):
    """一棵 FP-Tree；條件樹（conditional tree）也用同一個類別。"""

    def __init__(self, transactions, threshold, root_value, root_count):
        # root_value／root_count：條件樹的「後綴商品」和它的次數；主樹是 None
        self.frequent = self.find_frequent_items(transactions, threshold)
        self.headers = self.build_header_table(self.frequent)
        self.root = self.build_fptree(
            transactions, root_value, root_count, self.frequent, self.headers)

    @staticmethod
    def find_frequent_items(transactions, threshold):
        # 數每個商品出現幾次，只留下次數 >= 門檻的
        items = {}
        for transaction in transactions:
            for item in transaction:
                items[item] = items.get(item, 0) + 1
        for key in list(items.keys()):
            if items[key] < threshold:
                del items[key]
        return items

    @staticmethod
    def build_header_table(frequent):
        # header 表：每個頻繁商品指向它在樹上的第一個節點
        return {key: None for key in frequent}

    def build_fptree(self, transactions, root_value, root_count,
                     frequent, headers):
        # 把每筆交易依「次數多 → 少」排序後插進樹裡
        root = FPNode(root_value, root_count, None)
        for transaction in transactions:
            sorted_items = [x for x in transaction if x in frequent]
            # [修正2] 原本只依次數排序，次數相同的商品會照交易內的順序，
            # 不同交易可能排得不一樣，違反 FP-Tree「全樹同一順序」的前提。
            # 加上商品本身當第二排序鍵，讓順序固定。
            sorted_items.sort(key=lambda x: (-frequent[x], str(x)))
            if len(sorted_items) > 0:
                self.insert_tree(sorted_items, root, headers)
        return root

    def insert_tree(self, items, node, headers):
        # 遞迴把一串商品插進樹：已有子節點就次數 +1，沒有就新增
        first = items[0]
        child = node.get_child(first)
        if child is not None:
            child.count += 1
        else:
            child = node.add_child(first)
            # 新節點接到 header 串列的尾端
            if headers[first] is None:
                headers[first] = child
            else:
                current = headers[first]
                while current.link is not None:
                    current = current.link
                current.link = child
        remaining_items = items[1:]
        if len(remaining_items) > 0:
            self.insert_tree(remaining_items, child, headers)

    def tree_has_single_path(self, node):
        # 樹是不是只有一條路徑（每個節點最多一個子節點）
        num_children = len(node.children)
        if num_children > 1:
            return False
        elif num_children == 0:
            return True
        else:
            return self.tree_has_single_path(node.children[0])

    def mine_patterns(self, threshold):
        # 單一路徑：直接列舉組合；否則對每個商品建條件樹遞迴下去
        if self.tree_has_single_path(self.root):
            return self.generate_pattern_list()
        else:
            return self.zip_patterns(self.mine_sub_trees(threshold))

    def zip_patterns(self, patterns):
        # 在條件樹裡，把後綴商品接到每個找到的項目集上
        suffix = self.root.value
        if suffix is not None:
            new_patterns = {}
            for key in patterns.keys():
                new_patterns[tuple(sorted(list(key) + [suffix]))] = patterns[key]
            # [修正3] 原本漏了「後綴商品自己」這個項目集，
            # 只要條件樹不是單一路徑，單一商品就會從結果裡消失。
            new_patterns[(suffix,)] = self.root.count
            return new_patterns
        return patterns

    def generate_pattern_list(self):
        # 單一路徑時，路徑上任意組合都是頻繁項目集；次數取組合中最小的
        patterns = {}
        items = self.frequent.keys()
        if self.root.value is None:
            suffix_value = []
        else:
            suffix_value = [self.root.value]
            patterns[tuple(suffix_value)] = self.root.count
        for i in range(1, len(items) + 1):
            for subset in itertools.combinations(items, i):
                pattern = tuple(sorted(list(subset) + suffix_value))
                patterns[pattern] = min([self.frequent[x] for x in subset])
        return patterns

    def mine_sub_trees(self, threshold):
        # 從次數最少的商品開始，替每個商品建條件樹並挖出項目集
        patterns = {}
        mining_order = sorted(self.frequent.keys(),
                              key=lambda x: self.frequent[x])
        for item in mining_order:
            suffixes = []
            conditional_tree_input = []
            # 沿 header 串列找出這個商品在樹上的所有節點
            node = self.headers[item]
            while node is not None:
                suffixes.append(node)
                node = node.link
            # 每個節點往根走，得到前綴路徑（條件模式基）
            for suffix in suffixes:
                frequency = suffix.count
                path = []
                parent = suffix.parent
                while parent.parent is not None:
                    path.append(parent.value)
                    parent = parent.parent
                for i in range(frequency):
                    conditional_tree_input.append(path)
            # 用前綴路徑建條件樹，遞迴挖下去
            subtree = FPTree(conditional_tree_input, threshold,
                             item, self.frequent[item])
            subtree_patterns = subtree.mine_patterns(threshold)
            for pattern in subtree_patterns.keys():
                if pattern in patterns:
                    patterns[pattern] += subtree_patterns[pattern]
                else:
                    patterns[pattern] = subtree_patterns[pattern]
        return patterns


def find_frequent_patterns(transactions, support_threshold):
    """找出次數 >= support_threshold 的所有頻繁項目集。

    回傳 {(商品, ...): 次數}，key 是排序過的 tuple。
    """
    # [修正1] 先把每筆交易裡重複的商品去掉；原本同一筆交易裡
    # 重複出現的商品會被算成好幾次，支持度因此偏高。
    transactions = [list(dict.fromkeys(t)) for t in transactions]
    tree = FPTree(transactions, support_threshold, None, None)
    return tree.mine_patterns(support_threshold)


def generate_association_rules(patterns, confidence_threshold):
    """從頻繁項目集產生信賴度 >= confidence_threshold 的關聯規則。

    回傳 [(前項, 後項, 信賴度), ...]。
    """
    # [修正4] 原本用 dict 以「前項」當 key 存規則，同一個前項只會留下
    # 最後一條（例如 1→2、1→3 只剩一條），大部分規則因此消失。改成 list。
    rules = []
    for itemset in patterns.keys():
        upper_support = patterns[itemset]
        for i in range(1, len(itemset)):
            for antecedent in itertools.combinations(itemset, i):
                antecedent = tuple(sorted(antecedent))
                consequent = tuple(sorted(set(itemset) - set(antecedent)))
                if antecedent in patterns:
                    lower_support = patterns[antecedent]
                    confidence = float(upper_support) / lower_support
                    if confidence >= confidence_threshold:
                        rules.append((antecedent, consequent, confidence))
    return rules
