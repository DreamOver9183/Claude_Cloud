"""獨立驗算：用 Python 另外寫一套規則，和 engine.js 對答案。

用法（在 temple/depths）：python -I src/crosscheck.py
  1. 9 關的最少步數與最短路線數，要和關卡資料宣稱的相同。
  2. 已知解答與隨機走法，逐步比對能走的格子、被打的格子、石柱、失敗、過關、步數。
這裡刻意不看 engine.js 的寫法：守衛用「目前狀態」一步一步往前推，不用時間公式。
"""
import json
import os
import re
import subprocess
import sys

DIRS = {"N": (0, 1), "E": (1, 0), "S": (0, -1), "W": (-1, 0)}
RIGHT = {"N": "E", "E": "S", "S": "W", "W": "N"}
BACK = {"N": "S", "S": "N", "E": "W", "W": "E"}
COLS = "ABCDEFGHI"


def cell(k):
    return COLS.index(k[0]), int(k[1])


def name(c):
    return "出口" if c == "EXIT" else COLS[c[0]] + str(c[1])


class Level:
    def __init__(self, code):
        head, *parts = code.split("-")
        self.w, self.h = int(head[0]), int(head[1])
        self.start, self.exit = cell(head[2] + "1"), cell(head[3] + str(self.h))
        self.shadow = head[4] == "1"
        self.holes, self.plates, self.up, self.down = set(), set(), set(), set()
        self.units, begin = [], []
        groups = {"x": self.holes, "p": self.plates, "u": self.up, "d": self.down}
        for p in parts:
            cells = [cell(k) for k in re.findall("[A-I][1-9]", p[1:])]
            if p[0] in groups:
                groups[p[0]].update(cells)
            elif p[0] == "m":  # 石僧：軌道兩端；狀態是（位置, 方向）
                self.units.append(("m", cells[0], cells[1]))
                begin.append((cells[2], p[-1]))
            elif p[0] == "e":  # 千里眼：狀態不變
                self.units.append(("e", cells[0], p[3]))
                begin.append(None)
            else:  # 刀衛、石獅、弓手：狀態是（面向, 做到第幾個動作）
                self.units.append((p[0], cells[0], None))
                begin.append((p[3], int(p[4])))
        self.begin = tuple(begin)
        self.solid = {u[1] for u in self.units if u[0] != "m"}
        self.track_prev = self.shadow or any(u[0] == "e" for u in self.units)

    def inside(self, c):
        return 0 <= c[0] < self.w and 1 <= c[1] <= self.h

    def walls(self, flipped):
        return self.down if flipped else self.up

    def ray(self, c, d, flipped):
        out, (x, y) = [], c
        while True:
            x, y = x + DIRS[d][0], y + DIRS[d][1]
            if not self.inside((x, y)) or (x, y) in self.solid or (x, y) in self.walls(flipped):
                return out
            out.append((x, y))

    def act(self, state, flipped, seen_at, seen_flipped):
        """全部守衛各做一個動作，回傳（被打的格子, 新狀態, 千里眼有沒有射）"""
        hits, nxt, shot = set(), [], False
        for (kind, at, extra), s in zip(self.units, state):
            if kind == "g":
                d, turn = s
                if turn:
                    nxt.append((RIGHT[d], 0))
                else:
                    hits.add((at[0] + DIRS[d][0], at[1] + DIRS[d][1]))
                    nxt.append((d, 1))
            elif kind == "l":
                d, n = s
                if n < 2:
                    nxt.append((d, n + 1))
                else:
                    f, r = (at[0] + DIRS[d][0], at[1] + DIRS[d][1]), DIRS[RIGHT[d]]
                    hits |= {f, (f[0] + r[0], f[1] + r[1]), (f[0] - r[0], f[1] - r[1])}
                    nxt.append((d, 0))
            elif kind == "a":
                d, n = s
                if n < 3:
                    nxt.append((d, n + 1))
                else:
                    hits.update(self.ray(at, d, flipped))
                    nxt.append((d, 0))
            elif kind == "e":
                if seen_at is not None and seen_at in self.ray(at, extra, seen_flipped):
                    hits.update(self.ray(at, extra, flipped))
                    shot = True
                nxt.append(None)
            else:
                (x, y), d = s
                to = (x + DIRS[d][0], y + DIRS[d][1])
                hits.add(to)
                nxt.append((to, BACK[d] if to in (at, extra) else d))
        return {c for c in hits if self.inside(c)}, tuple(nxt), shot

    def options(self, pos, prev, flipped, state):
        if pos is None:
            near = [self.start]
        else:
            near = [(pos[0] + dx, pos[1] + dy) for dx, dy in DIRS.values()]
        monks = {s[0] for u, s in zip(self.units, state) if u[0] == "m"}
        bad = self.holes | self.solid | self.walls(flipped) | monks
        out = [c for c in near if self.inside(c) and c not in bad and not (self.shadow and c == prev)]
        return out + (["EXIT"] if pos == self.exit else [])

    def solve(self):
        front, seen, t = {(None, None, False, self.begin): 1}, set(), 0
        while front:
            t += 1
            won = sum(n for (pos, *_), n in front.items() if pos == self.exit)
            if won:
                return t, won
            nxt = {}
            for (pos, prev, flipped, state), n in front.items():
                for c in self.options(pos, prev, flipped, state):
                    f2 = flipped ^ (c in self.plates)
                    hits, s2, _ = self.act(state, f2, pos, flipped)
                    key = (c, pos if self.track_prev else None, f2, s2)
                    if c not in hits and key not in seen:
                        nxt[key] = nxt.get(key, 0) + n
            seen |= set(nxt)
            front = nxt
        return None


def replay(L, steps, tally):
    """照引擎走過的路再走一次，回傳第一個不同之處；全部相同回傳 None"""
    pos, prev, flipped, state = None, None, False, L.begin
    for i, s in enumerate(steps, 1):
        opts = L.options(pos, prev, flipped, state)
        if sorted(map(name, opts)) != s["opts"]:
            return f"第 {i} 步能走的格子：Python {sorted(map(name, opts))}，引擎 {s['opts']}"
        if L.shadow and prev is not None and prev not in opts:
            tally["影子擋路"] += 1
        tally["步數"] += 1
        if s["to"] == "出口":
            tally["過關"] += 1
            mine = dict(hits=[], g=int(flipped), dead=False, won=True, t=i)
        else:
            c = cell(s["to"])
            f2 = flipped ^ (c in L.plates)
            hits, state, shot = L.act(state, f2, pos, flipped)
            tally["機關翻轉"] += f2 != flipped
            tally["千里眼射擊"] += shot
            tally["失敗"] += c in hits
            mine = dict(hits=sorted(map(name, hits)), g=int(f2), dead=c in hits, won=False, t=i)
            pos, prev, flipped = c, pos, f2
        diff = {k: (v, s[k]) for k, v in mine.items() if v != s[k]}
        if diff:
            return f"第 {i} 步（{s['to']}）不同（Python, 引擎）：{diff}"
    return None


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    here = os.path.dirname(os.path.abspath(__file__))
    raw = subprocess.run(["node", os.path.join(here, "dump.js")], capture_output=True, check=True).stdout
    bad, total = 0, dict.fromkeys(["步數", "失敗", "過關", "千里眼射擊", "影子擋路", "機關翻轉"], 0)
    for lv in json.loads(raw.decode("utf-8")):
        L, tally = Level(lv["code"]), dict.fromkeys(total, 0)
        got, want = L.solve(), (lv["best"], lv["count"])
        diffs = [d for d in (replay(L, w, tally) for w in lv["walks"]) if d]
        ok = got == want and not diffs and lv["walks"][0][-1]["won"] and len(lv["walks"][0]) == lv["best"]
        bad += not ok
        print(f"{'✓' if ok else '✗'} {lv['name']}：最少 {got[0]} 步、{got[1]} 條（宣稱 {want[0]}、{want[1]}）；逐步比對 {tally['步數']} 步，差異 {len(diffs)}")
        for d in diffs[:3]:
            print("    " + d)
        for k in total:
            total[k] += tally[k]
    print("合計：" + "、".join(f"{k} {v}" for k, v in total.items()))
    missing = [k for k, v in total.items() if not v]
    if missing:
        print("✗ 測試沒有走到：" + "、".join(missing))
    sys.exit(1 if bad or missing else 0)


main()
