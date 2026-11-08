#!/usr/bin/env python3
"""把簡體中文來源的 Markdown 轉成繁體（台灣用字），並產生簡繁歧義審核報告。

用法：
    python3 src/convert.py

處理順序（避免一簡對多繁造成的意思錯誤）：
  1. 網址、圖片連結先以佔位符保護，不參與轉換。
  2. 詞表整詞替換（長詞優先），也以佔位符保護：
       a. 官方：Steam 簡中↔繁中 81 項成就名稱與說明（export/.official-glossary.tsv，crawl.py 產生）
       b. 手動：src/glossary.tsv（台灣社群用字、人工判讀，附依據）
  3. 其餘文字用 OpenCC s2tw（只轉字形＋台灣字形，不做 s2twp 的詞彙替換，避免改動專有名詞原意）。
  4. 逐字比對：凡原文含「一簡對多繁」的字，記錄其前後文與轉換結果，寫進 export/conversion-report.md。
     依據分為「官方詞表／手動詞表／OpenCC 詞組判定／OpenCC 單字預設」；
     最後一類若未列在 src/review-ok.txt（人工複核確認無誤的詞），就列為「待人工確認」。

輸出：export/<category>/<id>.zh-tw.md、export/conversion-report.md
"""
import json
import os
import re
import sys
from collections import defaultdict
from pathlib import Path

import opencc

ROOT = Path(__file__).resolve().parent.parent
EXPORT = ROOT / "export"
SRC = ROOT / "src"
CC = opencc.OpenCC("s2tw")

# 一簡對多繁的字（取自 OpenCC STCharacters 字典中有多個候選者）
_dict = Path(opencc.__file__).parent / "dictionary" / "STCharacters.txt"
AMBIG = {}
for _line in _dict.read_text(encoding="utf-8").splitlines():
    _k, _v = _line.split("\t")
    _vs = _v.split(" ")
    if len(_vs) > 1:
        AMBIG[_k] = _vs

PH_OPEN, PH_CLOSE = "", ""
URL_RE = re.compile(r"\]\([^)\s]*\)|<https?://[^>\s]+>|https?://[^\s)>\]]+")


def load_tsv(path, kind):
    out = []
    if not path.exists():
        return out
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip() or line.startswith("#"):
            continue
        cols = line.split("\t")
        if len(cols) < 2:
            sys.exit(f"{path.name}:{n} 欄位不足：{line!r}")
        out.append({"s": cols[0], "t": cols[1], "kind": kind,
                    "why": cols[2] if len(cols) > 2 else "", "note": cols[3] if len(cols) > 3 else ""})
    return out


def load_glossary():
    entries = load_tsv(EXPORT / ".official-glossary.tsv", "官方") + load_tsv(SRC / "glossary.tsv", "手動")
    # 同一簡體詞以手動詞表為準（後者覆蓋前者），再依長度由長到短排序
    by = {}
    for e in entries:
        by[e["s"]] = e
    return sorted(by.values(), key=lambda e: -len(e["s"]))


def load_review_ok():
    """人工複核確認無誤的寫法。每行一個或多個（空白分隔）：
    三字窗格（前一字＋歧義字＋後一字，與報告相同），或任意長度的詞（只要涵蓋該字即算）。"""
    f = SRC / "review-ok.txt"
    if not f.exists():
        return set()
    ok = []
    for line in f.read_text(encoding="utf-8").splitlines():
        line = line.split("#", 1)[0].strip()
        if line:
            ok += [w for w in line.split() if "→" not in w]  # 行首「簡→繁」只是說明
    return set(ok)


class Protector:
    def __init__(self):
        self.store = []

    def put(self, text):
        self.store.append(text)
        return f"{PH_OPEN}{len(self.store) - 1}{PH_CLOSE}"

    def restore(self, text):
        return re.sub(PH_OPEN + r"(\d+)" + PH_CLOSE, lambda m: self.store[int(m.group(1))], text)


def protect(text, glossary, prot, hits):
    text = URL_RE.sub(lambda m: prot.put(m.group(0)), text)
    if glossary:
        pat = re.compile("|".join(re.escape(e["s"]) for e in glossary))
        index = {e["s"]: e for e in glossary}

        def rep(m):
            e = index[m.group(0)]
            hits[(e["s"], e["t"], e["kind"])] += 1
            return prot.put(e["t"])
        # 佔位符本身不含中文，不會被詞表誤配
        text = pat.sub(rep, text)
    return text


def covered(line, i, ok_words):
    for w in ok_words:
        start = line.find(w)
        while start != -1:
            if start <= i < start + len(w):
                return w
            start = line.find(w, start + 1)
    return None


def audit_line(src_line, out_line, fname, lineno, ok_words, records):
    """src_line 為詞表保護後、OpenCC 轉換前的文字；out_line 為 OpenCC 結果（長度相同時逐字對齊）。"""
    if len(src_line) != len(out_line):
        records["unaligned"].append((fname, lineno))
        return
    for i, ch in enumerate(src_line):
        if ch not in AMBIG:
            continue
        got = out_line[i]
        single = CC.convert(ch)
        ctx_l = re.sub(PH_OPEN + r"\d+" + PH_CLOSE, "◆", src_line[max(0, i - 6):i])[-4:]
        ctx_r = re.sub(PH_OPEN + r"\d+" + PH_CLOSE, "◆", src_line[i + 1:i + 7])[:4]
        key = (ch, got)
        ctx = f"{ctx_l}【{ch}】{ctx_r}"
        if got != single:
            records["phrase"][key].append((ctx, fname, lineno))
        else:
            tri = re.sub(r"[\s\u3000\xa0]", "␣", ctx_l[-1:] + ch + ctx_r[:1])
            bucket = "ok" if (tri in ok_words or covered(src_line, i, ok_words)) else "pending"
            records[bucket][key].append((ctx, fname, lineno))


def convert_file(path, glossary, ok_words, records, hits):
    text = path.read_text(encoding="utf-8")
    fm_end = text.index("\n---\n", 4) + 5
    fm, body = text[:fm_end], text[fm_end:]
    fm = re.sub(r'^(title: )(".*")$', lambda m: m.group(1) + CC.convert(m.group(2)), fm, flags=re.M)
    fm = fm.replace('lang: "zh-Hans"', 'lang: "zh-Hant"')
    fm = fm.replace("\n---\n", f'\nconverted_from: "{path.name}"\nconverter: "OpenCC s2tw + 詞表（官方 Steam 繁中＋手動）"\n---\n', 1) \
        if fm.startswith("---\n") else fm
    prot = Protector()
    out_lines = []
    for n, line in enumerate(body.split("\n"), fm.count("\n") + 1):
        p = protect(line, glossary, prot, hits)
        o = CC.convert(p)
        audit_line(p, o, path.name, n, ok_words, records)
        out_lines.append(prot.restore(o))
    body_t = "\n".join(out_lines)
    note = ("> 本檔由簡體原文自動轉換為繁體（台灣用字）：專有名詞依 Steam 官方繁中與台灣社群用字校正，"
            "一簡對多繁的字已逐筆審核（見 [conversion-report.md](../conversion-report.md)）。"
            f"有疑義處以原文 [{path.name}]({path.name}) 為準。\n")
    body_t = re.sub(r"^(# .*\n\n)", lambda m: m.group(1) + note + "\n", body_t, count=1, flags=re.M)
    title_line = re.search(r"^# (.*)$", body_t, re.M)
    if title_line:
        body_t = body_t.replace(title_line.group(0), "# " + CC.convert(title_line.group(1)), 1)
    out = path.with_name(path.stem + ".zh-tw.md")
    out.write_text(fm + body_t, encoding="utf-8")
    return out


def esc(s):
    return s.replace("|", "\\|")


def write_report(records, hits, glossary, files):
    L = ["# 簡→繁 轉換審核報告", "",
         "簡體來源轉成繁體時，一個簡體字可能對應多個繁體字（例如「钟」→ 鐘／鍾、「斗」→ 鬥／斗、「只」→ 只／隻、"
         "「发」→ 發／髮、「后」→ 後／后、「干」→ 乾／幹／干），選錯就會改變原意。本報告列出每一處這類字的處理依據。", "",
         "## 處理流程", "",
         "1. 網址與圖片連結不轉換。",
         "2. **官方詞表**：Steam 簡中↔繁中 81 項成就名稱與說明，整詞替換。",
         "3. **手動詞表**：[`src/glossary.tsv`](../src/glossary.tsv)，台灣社群（巴哈姆特）實際用字與人工判讀結果，整詞替換，每筆附依據。",
         "4. 其餘交給 OpenCC `s2tw`（字形＋台灣字形，不做詞彙替換）。OpenCC 依詞組字典判定的（如「之後」「頭髮」「樹幹」）列為「OpenCC 詞組判定」。",
         "5. OpenCC 只能用單字預設值的，逐筆人工複核：確認無誤的詞記在 [`src/review-ok.txt`](../src/review-ok.txt)，"
         "需改字的補進手動詞表後重轉。", "",
         f"轉換檔案：{len(files)} 份。", ""]

    def count(bucket):
        return sum(len(v) for v in records[bucket].values())
    L += ["## 統計", "", "| 依據 | 處數 |", "| --- | ---: |",
          f"| 官方詞表命中 | {sum(c for (s, t, k), c in hits.items() if k == '官方')} |",
          f"| 手動詞表命中 | {sum(c for (s, t, k), c in hits.items() if k == '手動')} |",
          f"| OpenCC 詞組判定（歧義字） | {count('phrase')} |",
          f"| OpenCC 單字預設・已人工複核 | {count('ok')} |",
          f"| **OpenCC 單字預設・待人工確認** | **{count('pending')}** |", ""]
    if records["unaligned"]:
        L += [f"> 注意：{len(records['unaligned'])} 行轉換前後長度不同，無法逐字對齊審核：" +
              "、".join(f"{f}:{n}" for f, n in records["unaligned"][:20]), ""]

    L += ["## 待人工確認", ""]
    if not records["pending"]:
        L += ["（無：所有單字預設的歧義字都已人工複核。）", ""]
    else:
        L += ["| 簡 | 轉成 | 次數 | 前後文（最多 5 例） |", "| --- | --- | ---: | --- |"]
        for (ch, got), occ in sorted(records["pending"].items(), key=lambda x: -len(x[1])):
            ex = "；".join(sorted({c for c, _, _ in occ})[:5])
            L.append(f"| {ch} | {got} | {len(occ)} | {esc(ex)} |")
        L.append("")

    L += ["## 詞表命中", "", "| 簡體 | 繁體 | 來源 | 次數 | 依據 |", "| --- | --- | --- | ---: | --- |"]
    why = {e["s"]: e["why"] for e in glossary}
    for (s, t, k), c in sorted(hits.items(), key=lambda x: (x[0][2] != "手動", -x[1])):
        L.append(f"| {esc(s)} | {esc(t)} | {k} | {c} | {esc(why.get(s, ''))} |")
    L.append("")

    L += ["## OpenCC 詞組判定的歧義字", "", "OpenCC 依詞組字典選了非預設字形的地方（抽樣前後文），供抽查。", "",
          "| 簡 | 轉成 | 次數 | 前後文（最多 5 例） |", "| --- | --- | ---: | --- |"]
    for (ch, got), occ in sorted(records["phrase"].items(), key=lambda x: (x[0][0], -len(x[1]))):
        ex = "；".join(sorted({c for c, _, _ in occ})[:5])
        L.append(f"| {ch} | {got} | {len(occ)} | {esc(ex)} |")
    L.append("")

    L += ["## 單字預設・已人工複核", "", "| 簡 | 轉成 | 次數 | 前後文（最多 5 例） |", "| --- | --- | ---: | --- |"]
    for (ch, got), occ in sorted(records["ok"].items(), key=lambda x: (x[0][0], -len(x[1]))):
        ex = "；".join(sorted({c for c, _, _ in occ})[:5])
        L.append(f"| {ch} | {got} | {len(occ)} | {esc(ex)} |")
    L.append("")
    (EXPORT / "conversion-report.md").write_text("\n".join(L), encoding="utf-8")


def main():
    glossary = load_glossary()
    ok_words = load_review_ok()
    records = {"phrase": defaultdict(list), "ok": defaultdict(list), "pending": defaultdict(list), "unaligned": []}
    hits = defaultdict(int)
    files = []
    for path in sorted(EXPORT.glob("*/*.md")):
        if path.name.endswith(".zh-tw.md"):
            continue
        head = path.read_text(encoding="utf-8")[:600]
        if 'lang: "zh-Hans"' not in head:
            continue
        files.append(convert_file(path, glossary, ok_words, records, hits))
    write_report(records, hits, glossary, files)
    pending = sum(len(v) for v in records["pending"].values())
    print(f"轉換 {len(files)} 份；待人工確認 {pending} 處（{len(records['pending'])} 組）")
    if "--strict" in sys.argv and pending:
        sys.exit(1)


if __name__ == "__main__":
    main()
