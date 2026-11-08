"""古廟跳格子陷阱：窮舉驗證每一關的最少步數與解的唯一性。

用法：python3 solver.py
"""
from collections import deque

W, H = 5, 7
COLS = "ABCDE"
START, EXIT_FROM = "C1", "C7"
DIRS = {"N": (0, 1), "E": (1, 0), "S": (0, -1), "W": (-1, 0)}
ORDER = "NESW"
PERIOD = 24  # 刀衛 8、石獅 3、弓手 4 的最小公倍數

# 每座石像：(名稱, 種類, 位置, 面向, 初始狀態)
#   guard  刀衛：攻擊 → 右轉 交替；初始狀態 0 = 下一動攻擊，1 = 下一動右轉
#   lion   石獅：蓄力、蓄力、橫掃；初始狀態 = 已亮的眼睛數（0–2）
#   archer 弓手：拉弓 ×3、放箭；初始狀態 = 已亮的寶石數（0–3）
LEVELS = {
    "第一關：石獅閘門": {
        "holes": {"A1", "A3", "A4", "A7", "D5", "E3", "E5", "E7"},
        "statues": [
            ("刀衛甲", "guard", "B1", "N", 0),
            ("刀衛乙", "guard", "B4", "W", 0),
            ("石獅甲", "lion", "A2", "E", 0),
            ("石獅乙", "lion", "D2", "N", 0),
        ],
    },
    "第二關：交叉火力": {
        "holes": {"B1", "D5", "E7"},
        "statues": [
            ("刀衛甲", "guard", "D3", "S", 0),
            ("刀衛乙", "guard", "D4", "N", 0),
            ("石獅甲", "lion", "C3", "W", 1),
            ("石獅乙", "lion", "D7", "E", 1),
            ("弓手甲", "archer", "E1", "W", 2),
            ("弓手乙", "archer", "B6", "S", 1),
        ],
    },
}


def pos(k):
    return COLS.index(k[0]), int(k[1:]) - 1


def key(c, r):
    return f"{COLS[c]}{r + 1}"


def in_bounds(c, r):
    return 0 <= c < W and 0 <= r < H


class Level:
    def __init__(self, holes, statues):
        self.holes = holes
        self.statues = statues
        self.statue_cells = {s[2] for s in statues}
        self._hits = {}

    def walkable(self, k):
        return in_bounds(*pos(k)) and k not in self.holes and k not in self.statue_cells

    def hits(self, t):
        """第 t 步（t >= 1）所有石像攻擊到的格子。"""
        t = (t - 1) % PERIOD + 1
        if t in self._hits:
            return self._hits[t]
        out = set()
        for _, kind, at, d0, phase in self.statues:
            c, r = pos(at)
            if kind == "guard":
                k = t - 1 + phase
                if k % 2 == 0:
                    turns = sum(1 for j in range(phase, k) if j % 2 == 1)
                    dx, dy = DIRS[ORDER[(ORDER.index(d0) + turns) % 4]]
                    if in_bounds(c + dx, r + dy):
                        out.add(key(c + dx, r + dy))
            elif kind == "lion":
                # 橫掃左前、正前、右前
                if (phase + t - 1) % 3 == 2:
                    dx, dy = DIRS[d0]
                    fx, fy = c + dx, r + dy
                    px, py = dy, -dx
                    for a, b in ((fx + px, fy + py), (fx, fy), (fx - px, fy - py)):
                        if in_bounds(a, b):
                            out.add(key(a, b))
            else:
                # 箭飛到牆邊為止，飛過深淵，被石像擋住
                if (phase + t - 1) % 4 == 3:
                    dx, dy = DIRS[d0]
                    x, y = c + dx, r + dy
                    while in_bounds(x, y) and key(x, y) not in self.statue_cells:
                        out.add(key(x, y))
                        x, y = x + dx, y + dy
        self._hits[t] = out
        return out

    def neighbors(self, k):
        c, r = pos(k)
        for dx, dy in DIRS.values():
            if in_bounds(c + dx, r + dy) and self.walkable(key(c + dx, r + dy)):
                yield key(c + dx, r + dy)

    def solve(self):
        """BFS 於 (位置, 步數 mod PERIOD)，回傳最少步數與所有最短路線。"""
        if START in self.hits(1):
            return None, []
        dist = {(START, 1 % PERIOD): 1}
        parents = {(START, 1): [None]}
        q = deque([(START, 1)])
        best, ends = None, []
        while q:
            k, t = q.popleft()
            if best is not None and t + 1 > best:
                continue
            if k == EXIT_FROM:
                best = t + 1  # 走出出口那一步
                ends.append((k, t))
                continue
            for n in self.neighbors(k):
                nt = t + 1
                if n in self.hits(nt):
                    continue
                state = (n, nt % PERIOD)
                if state not in dist:
                    dist[state] = nt
                    parents[(n, nt)] = [(k, t)]
                    q.append((n, nt))
                elif dist[state] == nt:
                    parents[(n, nt)].append((k, t))
        paths = []

        def walk(node, acc):
            for p in parents[node]:
                if p is None:
                    paths.append([node[0]] + acc)
                else:
                    walk(p, [node[0]] + acc)

        for e in ends:
            walk(e, [])
        return best, paths


if __name__ == "__main__":
    for title, spec in LEVELS.items():
        level = Level(spec["holes"], spec["statues"])
        best, paths = level.solve()
        print(f"== {title}")
        print(f"最少步數：{best}（含走出出口那一步）")
        print(f"最短路線數量：{len(paths)}")
        for p in paths:
            print("  " + " → ".join(p) + " → 出口")
        print("每一步會被攻擊的格子：")
        for t in range(1, (best or 12) + 1):
            print(f"  第 {t:>2} 步：{' '.join(sorted(level.hits(t))) or '—'}")
        print()
