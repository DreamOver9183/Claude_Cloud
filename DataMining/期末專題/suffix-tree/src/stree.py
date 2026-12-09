# 廣義後綴樹（Generalized Suffix Tree）核心：McCreight 線性時間建樹、子字串搜尋。
#
# 出處：Peter Us，suffix-trees 0.4.0（https://github.com/ptrus/suffix-trees）
# 本檔節錄自原始碼 suffix_trees/STree.py：只保留這次用到的
# 「多字串建樹（McCreight）」與 find_all()，刪掉 Ukkonen 線上建樹、lcs、
# bytes 輸入等功能，演算法本身沒有改動；改了哪裡見 ../參考來源與修改說明.md。
#
# 原作授權（MIT License）：
# Copyright (c) 2015 Peter Us
#
# Permission is hereby granted, free of charge, to any person obtaining a copy
# of this software and associated documentation files (the "Software"), to deal
# in the Software without restriction, including without limitation the rights
# to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
# copies of the Software, and to permit persons to whom the Software is
# furnished to do so, subject to the following conditions:
#
# The above copyright notice and this permission notice shall be included in all
# copies or substantial portions of the Software.
#
# THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
# IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
# FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
# AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
# LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
# OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
# SOFTWARE.


class STree:
    """一棵廣義後綴樹：把多個字串的所有後綴放進同一棵樹。"""

    def __init__(self, strings):
        self.root = _SNode()
        self.root.depth = 0
        self.root.idx = 0
        self.root.parent = self.root
        self.root._add_suffix_link(self.root)   # 根的後綴連結指向自己
        self.word = ""                          # 所有字串接起來的大字串
        self.word_starts = []                   # 每個字串在大字串裡的起點
        self._build_generalized(strings)

    def _build_generalized(self, xs):
        # 每個字串後面接一個獨一無二的結尾符號，再接成一個大字串建樹；
        # 結尾符號互不相同，所以搜尋結果不會跨到兩個字串的交界
        terminal_gen = self._terminal_symbols()
        _xs = "".join([x + next(terminal_gen) for x in xs])
        self._generalized_word_starts(xs)
        self._build(_xs)

    def _generalized_word_starts(self, xs):
        # 記下每個字串的起點（字串長度 + 1 個結尾符號）
        self.word_starts = []
        i = 0
        for x in xs:
            self.word_starts.append(i)
            i += len(x) + 1

    def _build(self, x):
        self.word = x
        self._build_McCreight(x)

    def _build_McCreight(self, x):
        # McCreight（1976）線性時間建樹：依序插入每個後綴 x[i:]，
        # 利用後綴連結跳到下一個後綴該插入的位置，不必每次從根開始比
        u = self.root   # 目前所在節點
        d = 0           # 目前已比對的深度（字元數）
        for i in range(len(x)):
            # 沿著樹往下走，直到和後綴 x[i:] 不再相同
            while u.depth == d and u._has_transition(x[d + i]):
                u = u._get_transition_link(x[d + i])
                d = d + 1
                while d < u.depth and x[u.idx + d] == x[i + d]:
                    d = d + 1
            # 停在邊的中間：把邊切開，插入新的內部節點
            if d < u.depth:
                u = self._create_node(x, u, d)
            # 在 u 底下掛上代表後綴 x[i:] 的葉節點
            self._create_leaf(x, i, u, d)
            # 補上 u 的後綴連結，再跳過去處理下一個後綴
            if not u._get_suffix_link():
                self._compute_slink(x, u)
            u = u._get_suffix_link()
            d = d - 1
            if d < 0:
                d = 0

    def _create_node(self, x, u, d):
        # 在 u 和它父節點 p 之間，深度 d 的位置插入新節點 v
        i = u.idx
        p = u.parent
        v = _SNode(idx=i, depth=d)
        v._add_transition_link(u, x[i + d])
        u.parent = v
        p._add_transition_link(v, x[i + p.depth])
        v.parent = p
        return v

    def _create_leaf(self, x, i, u, d):
        # 新葉節點：代表從位置 i 開始的後綴，深度到字串結尾
        w = _SNode()
        w.idx = i
        w.depth = len(x) - i
        u._add_transition_link(w, x[i + d])
        w.parent = u
        return w

    def _compute_slink(self, x, u):
        # 後綴連結：路徑標籤「aβ」的節點指向路徑標籤「β」的節點
        d = u.depth
        v = u.parent._get_suffix_link()
        while v.depth < d - 1:
            v = v._get_transition_link(x[u.idx + v.depth + 1])
        if v.depth > d - 1:
            v = self._create_node(x, v, d - 1)
        u._add_suffix_link(v)

    def find_all(self, y):
        """回傳 y 在大字串中所有出現的起點（set）；找不到回傳空 set。"""
        node = self.root
        while True:
            edge = self._edge_label(node, node.parent)
            if edge.startswith(y):
                break                           # y 全部比對完了
            # 比對這條邊上的字元，比完的部分從 y 前面拿掉
            i = 0
            while i < len(edge) and edge[i] == y[0]:
                y = y[1:]
                i += 1
            if i != 0:
                if i == len(edge) and y != "":
                    pass                        # 整條邊都對上，繼續往下走
                else:
                    return set()                # 邊的中途對不上
            node = node._get_transition_link(y[0])
            if not node:
                return set()
        # 這個節點底下的每片葉子，都是一個出現位置
        leaves = node._get_leaves()
        return {n.idx for n in leaves}

    def _edge_label(self, node, parent):
        # 父節點到這個節點的那條邊上的字
        return self.word[node.idx + parent.depth: node.idx + node.depth]

    @staticmethod
    def _terminal_symbols():
        # 結尾符號取自 Unicode 私用區，保證不會和資料裡的字元重複
        symbols = list(range(0xE000, 0xF8FF + 1)) + \
            list(range(0xF0000, 0xFFFFD + 1)) + \
            list(range(0x100000, 0x10FFFD + 1))
        for i in symbols:
            yield chr(i)
        raise ValueError("Too many input strings.")


class _SNode:
    """後綴樹的節點。"""

    __slots__ = ["_suffix_link", "transition_links", "idx", "depth", "parent"]

    def __init__(self, idx=-1, parentNode=None, depth=-1):
        self._suffix_link = None
        self.transition_links = {}  # 第一個字元 → 子節點
        self.idx = idx              # 這個節點代表的後綴在大字串中的起點
        self.depth = depth          # 從根到這個節點的字元數
        self.parent = parentNode

    def _add_suffix_link(self, snode):
        self._suffix_link = snode

    def _get_suffix_link(self):
        return self._suffix_link

    def _get_transition_link(self, suffix):
        return self.transition_links.get(suffix)

    def _add_transition_link(self, snode, suffix):
        self.transition_links[suffix] = snode

    def _has_transition(self, suffix):
        return suffix in self.transition_links

    def is_leaf(self):
        return len(self.transition_links) == 0

    def _get_leaves(self):
        # 遞迴收集這個節點底下所有葉子
        if self.is_leaf():
            return {self}
        return {x for n in self.transition_links.values() for x in n._get_leaves()}
