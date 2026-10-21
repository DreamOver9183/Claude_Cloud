"""古廟跳格子陷阱：窮舉驗證最少步數與解的唯一性。

用法：python3 solver.py
"""
from collections import deque

W, H = 5, 7
COLS = "ABCDE"
HOLES = {"A1", "A3", "A4", "A7", "D5", "E3", "E5", "E7"}
# (名稱, 種類, 位置, 初始面向, 石獅初始蓄力)
STATUES = [
    ("刀衛甲", "guard", "B1", "N", 0),
    ("刀衛乙", "guard", "B4", "W", 0),
    ("石獅甲", "lion", "A2", "E", 0),
    ("石獅乙", "lion", "D2", "N", 0),
]
START, EXIT_FROM = "C1", "C7"
DIRS = {"N": (0, 1), "E": (1, 0), "S": (0, -1), "W": (-1, 0)}
ORDER = "NESW"
PERIOD = 24  # 刀衛週期 8、石獅週期 3 的最小公倍數


def pos(k):
    return COLS.index(k[0]), int(k[1:]) - 1


def key(c, r):
    return f"{COLS[c]}{r + 1}"


def in_bounds(c, r):
    return 0 <= c < W and 0 <= r < H


STATUE_CELLS = {s[2] for s in STATUES}


def walkable(k):
    return in_bounds(*pos(k)) and k not in HOLES and k not in STATUE_CELLS


def hits(t):
    """第 t 步（t >= 1）所有石像攻擊到的格子。"""
    out = set()
    for _, kind, at, d0, charge in STATUES:
        c, r = pos(at)
        if kind == "guard":
            # 攻擊、右轉交替；第 1 步是攻擊
            if (t - 1) % 2 == 0:
                d = ORDER[(ORDER.index(d0) + (t - 1) // 2) % 4]
                dx, dy = DIRS[d]
                if in_bounds(c + dx, r + dy):
                    out.add(key(c + dx, r + dy))
        else:
            # 蓄力、蓄力、橫掃（左前、正前、右前）
            if (charge + t - 1) % 3 == 2:
                dx, dy = DIRS[d0]
                fx, fy = c + dx, r + dy
                px, py = dy, -dx
                for a, b in ((fx + px, fy + py), (fx, fy), (fx - px, fy - py)):
                    if in_bounds(a, b):
                        out.add(key(a, b))
    return out


def neighbors(k):
    c, r = pos(k)
    for dx, dy in DIRS.values():
        if in_bounds(c + dx, r + dy) and walkable(key(c + dx, r + dy)):
            yield key(c + dx, r + dy)


def solve():
    """BFS 於 (位置, 步數 mod PERIOD)，回傳最少步數與所有最短路線。"""
    if START in hits(1):
        return None, []
    first = (START, 1)
    dist = {(START, 1 % PERIOD): 1}
    parents = {first: [None]}
    q = deque([first])
    best, ends = None, []
    while q:
        k, t = q.popleft()
        if best is not None and t + 1 > best:
            continue
        if k == EXIT_FROM:
            best = t + 1  # 走出出口那一步
            ends.append((k, t))
            continue
        for n in neighbors(k):
            nt = t + 1
            if n in hits(nt):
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
    best, paths = solve()
    print(f"最少步數：{best}（含走出出口那一步）")
    print(f"最短路線數量：{len(paths)}")
    for p in paths:
        print("  " + " → ".join(p) + " → 出口")
    print("\n每一步會被攻擊的格子：")
    for t in range(1, (best or 12) + 1):
        print(f"  第 {t:>2} 步：{' '.join(sorted(hits(t))) or '—'}")
