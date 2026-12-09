from bisect import bisect_right


class Node:
    def __init__(self, start, depth, parent):
        self.start = start    # 經過此節點的某個後綴起點
        self.depth = depth    # 根到此節點的符號數
        self.parent = parent
        self.children = {}    # 邊的第一個符號 → 子節點
        self.link = None      # 後綴連結


class SuffixTree:
    def __init__(self, sequences):
        # 所有序列接成一串，每筆後面接獨一無二的結尾符號
        self.text, self.starts = [], []
        for k, seq in enumerate(sequences):
            self.starts.append(len(self.text))
            self.text += list(seq) + [("$", k)]
        self.root = Node(0, 0, None)
        self.root.parent = self.root.link = self.root
        self._build()

    def _split(self, u, d):
        # 在 u 上方深度 d 處切開邊，插入新節點
        t, p = self.text, u.parent
        v = Node(u.start, d, p)
        p.children[t[u.start + p.depth]] = v
        v.children[t[u.start + d]] = u
        u.parent = v
        return v

    def _set_link(self, u):
        # 路徑 aβ 的節點連到路徑 β 的節點
        t, d = self.text, u.depth
        v = u.parent.link
        while v.depth < d - 1:
            v = v.children[t[u.start + v.depth + 1]]
        if v.depth > d - 1:
            v = self._split(v, d - 1)
        u.link = v

    def _build(self):
        # McCreight：依序插入每個後綴，沿後綴連結跳到下一個插入點
        t, n = self.text, len(self.text)
        u, d = self.root, 0
        for i in range(n):
            while u.depth == d and t[i + d] in u.children:
                u = u.children[t[i + d]]
                d += 1
                while d < u.depth and t[u.start + d] == t[i + d]:
                    d += 1
            if d < u.depth:
                u = self._split(u, d)
            u.children[t[i + d]] = Node(i, n - i, u)
            if u.link is None:
                self._set_link(u)
            u, d = u.link, max(d - 1, 0)

    def find_all(self, pattern):
        # 回傳 [(第幾筆序列, 序列內起點)]，位置從 0 起算
        t, node, d = self.text, self.root, 0
        for sym in pattern:
            if d == node.depth:
                if sym not in node.children:
                    return []
                node = node.children[sym]
            elif t[node.start + d] != sym:
                return []
            d += 1
        # 停下處底下的每片葉子都是一個出現位置
        hits, stack = [], [node]
        while stack:
            v = stack.pop()
            if v.children:
                stack.extend(v.children.values())
            else:
                k = bisect_right(self.starts, v.start) - 1
                hits.append((k, v.start - self.starts[k]))
        return sorted(hits)
