# Data Mining 期末專題 B：Suffix Tree 序列查詢
# 用法：python main.py [資料檔]，沒給資料檔就讀 ../../t2.txt

import bisect
import os
import sys
import time

from stree import STree

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DATA = os.path.join(HERE, "..", "..", "t2.txt")
SHOW = 20         # 畫面上最多顯示幾筆
CONTEXT = 2       # 結果前後各多顯示幾個商品
BASE = 0x4E00     # 商品編碼的起始字元（不會和樹的結尾符號重複）


def load_transactions(path):
    """讀「T001:20,13,83」格式的檔案，回傳 [(交易編號, [商品, ...]), ...]。"""
    data = []
    with open(path, encoding="utf-8-sig") as f:
        for line in f:
            line = line.strip()
            if not line or ":" not in line:
                continue                         # 跳過空行和格式不對的行
            tid, items = line.split(":", 1)
            items = [x.strip() for x in items.split(",") if x.strip()]
            data.append((tid.strip(), items))
    return data


def build_codebook(sequences):
    """每種商品對應一個專屬字元。

    不直接用 "71,2,3" 這種字串建樹，是因為查 "1,2,3" 會誤配到 "71,2,3"；
    一個商品一個字元，比對就一定以「整個商品」為單位。
    """
    codes = {}
    for seq in sequences:
        for item in seq:
            if item not in codes:
                codes[item] = chr(BASE + len(codes))
    return codes


def parse_query(text):
    # 逗號（半形、全形）或空白都可以當分隔
    return text.replace("，", " ").replace(",", " ").split()


def search(tree, codes, query):
    """回傳 [(第幾筆交易, 交易內起點), ...]，位置從 0 起算。"""
    if any(item not in codes for item in query):
        return []                               # 有資料裡沒有的商品，一定找不到
    pattern = "".join(codes[x] for x in query)
    hits = []
    for p in tree.find_all(pattern):
        k = bisect.bisect_right(tree.word_starts, p) - 1   # p 落在第 k 個字串
        hits.append((k, p - tree.word_starts[k]))
    return sorted(hits)


def format_hits(hits, query, ids, seqs):
    """把結果整理成一行一行的文字。"""
    n_tx = len({k for k, _ in hits})
    lines = ["查詢 [%s]：找到 %d 處，分布在 %d 筆交易"
             % (", ".join(query), len(hits), n_tx)]
    L = len(query)
    for k, off in hits:
        seq = seqs[k]
        left = seq[max(0, off - CONTEXT):off]          # 前面幾個商品
        right = seq[off + L:off + L + CONTEXT]         # 後面幾個商品
        context = ", ".join(left + ["[" + ", ".join(query) + "]"] + right)
        if off - CONTEXT > 0:
            context = "…, " + context
        if off + L + CONTEXT < len(seq):
            context = context + ", …"
        # 區段用「第幾個到第幾個」表示，從 1 起算
        lines.append("  %-6s 第 %2d～%2d 個：%s" % (ids[k], off + 1, off + L, context))
    return lines


def show(lines):
    # 只印標題和前 SHOW 筆，其餘提示可以存檔看
    for line in lines[:SHOW + 1]:
        print(line)
    if len(lines) > SHOW + 1:
        print("  ……其餘 %d 筆沒有顯示（可存成檔案查看）" % (len(lines) - SHOW - 1))


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_DATA
    data = load_transactions(path)
    ids = [tid for tid, _ in data]
    seqs = [items for _, items in data]
    codes = build_codebook(seqs)

    start = time.perf_counter()
    tree = STree(["".join(codes[x] for x in seq) for seq in seqs])
    print("=== Suffix Tree 序列查詢 ===")
    print("資料：%s（%d 筆交易、%d 種商品），建樹耗時 %.2f 秒"
          % (os.path.basename(path), len(seqs), len(codes), time.perf_counter() - start))
    print("輸入要找的商品序列，用逗號或空白分隔（如 1,2,3）；輸入 q 離開。")

    while True:
        text = input("\n查詢序列> ").strip()
        if text.lower() == "q":
            break
        query = parse_query(text)
        if not query:
            print("請至少輸入一個商品。")
            continue

        start = time.perf_counter()
        hits = search(tree, codes, query)
        lines = format_hits(hits, query, ids, seqs)
        show(lines)
        print("（耗時 %.2f 毫秒）" % ((time.perf_counter() - start) * 1000))

        name = input("要存完整結果嗎？輸入檔名，Enter 跳過> ").strip()
        if name:
            with open(name, "w", encoding="utf-8") as f:
                f.write("\n".join(lines) + "\n")
            print("已存到 %s" % os.path.abspath(name))


if __name__ == "__main__":
    try:
        main()
    except (EOFError, KeyboardInterrupt):
        print()                                 # Ctrl+C／Ctrl+Z 也能正常離開
