#!/usr/bin/env python3
"""爬取 sources.json 列出的攻略網頁，每個來源各存成一份 Markdown。

用法：
    python3 src/crawl.py                 # 全部重抓
    python3 src/crawl.py --only <id>...  # 只抓指定來源
    python3 src/crawl.py --cache DIR     # HTML 快取到 DIR（已存在就不重抓，調整選擇器用）

輸出：export/<category>/<id>.md、export/index.md
"""
import argparse
import datetime as dt
import hashlib
import html as htmlmod
import json
import re
import sys
import time
from pathlib import Path
from urllib.parse import urljoin, urlparse, parse_qs, urlencode, urlunparse

import requests
from bs4 import BeautifulSoup, Comment
from markdownify import MarkdownConverter

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ROOT / "src" / "sources.json"
EXPORT = ROOT / "export"
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")
MIN_CHARS = 150  # 3DM、巴哈部分頁面以截圖為主，文字本來就少

session = requests.Session()
session.headers.update({"User-Agent": UA})
CACHE: Path | None = None


# ---------------------------------------------------------------- 下載

def fetch(url, headers=None, cookies=None):
    key = hashlib.sha1((url + json.dumps(headers or {}) + json.dumps(cookies or {})).encode()).hexdigest()[:16]
    if CACHE:
        f = CACHE / f"{key}.html"
        if f.exists():
            return f.read_text(encoding="utf-8")
    last = None
    for attempt in range(4):
        try:
            r = session.get(url, headers=headers, cookies=cookies, timeout=60)
            r.raise_for_status()
            if not r.encoding or r.encoding.lower() == "iso-8859-1":
                r.encoding = r.apparent_encoding
            text = r.text
            if CACHE:
                (CACHE / f"{key}.html").write_text(text, encoding="utf-8")
            time.sleep(1.2)
            return text
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(2 ** (attempt + 1))
    raise RuntimeError(f"下載失敗 {url}: {last}")


# ---------------------------------------------------------------- HTML → Markdown

class MD(MarkdownConverter):
    """圖片優先取 lazy-load 屬性，連結與圖片轉絕對網址。"""

    def __init__(self, base, **kw):
        super().__init__(heading_style="ATX", bullets="-", strip=["span", "font"], **kw)
        self.base = base

    def convert_img(self, el, text, *args, **kw):
        src = (el.get("data-src") or el.get("data-original") or el.get("data-lazy-src")
               or el.get("data-url") or el.get("src") or "")
        if not src or src.startswith("data:"):
            return ""
        yt = re.search(r"youtube\.com/embed/([\w-]+)", src)
        if yt:  # 有些站把影片 iframe 塞在 lazy-load 屬性裡
            return f"[▶ YouTube 影片](https://www.youtube.com/watch?v={yt.group(1)})"
        src = urljoin(self.base, src.strip())
        alt = (el.get("alt") or "").strip().replace("[", "").replace("]", "")
        return f"![{alt}]({src})"

    def convert_a(self, el, text, *args, **kw):
        href = el.get("href") or ""
        text = (text or "").strip()
        if not href or href.startswith(("javascript:", "#")):
            return text
        if not text:
            return ""
        return f"[{text}]({urljoin(self.base, href)})"


JUNK = ["script", "style", "noscript", "iframe", "form", "button", "svg", "nav", "footer", "aside", "ins"]
JUNK_CLASS = re.compile(r"(comment|share|advert|ad-|ads|sidebar|related|recommend|breadcrumb|copyright|"
                        r"social|newsletter|author-box|toc-toggle|popup|banner)", re.I)


# 遮罩／按鈕類元素：機核劇透遮罩（內文仍在 HTML 裡）、遊民分頁目錄按鈕
OVERLAYS = ".story_hidden, .post_ding_top"


def clean(node):
    for c in node.find_all(string=lambda s: isinstance(s, Comment)):
        c.extract()
    for t in node.select(OVERLAYS):
        t.decompose()
    for t in node.find_all(JUNK):
        t.decompose()
    for t in node.find_all(True):
        if t.attrs is None:
            continue
        cls = " ".join(t.get("class") or []) + " " + (t.get("id") or "")
        if JUNK_CLASS.search(cls) and t.name not in ("body", "article", "main"):
            t.decompose()
    return node


JUNK_LINES = re.compile(r"^\s*(\[Subscribe Now to Remove Ads\]\(.*\)|安卓版暂无下载|苹果版暂无下载)\s*$", re.M)
RELATED_HEAD = re.compile(r"^(#{1,6})\s+.*\bRelated\b.*$|^-?\s*(Wukong\s+)?Related Guides\s*$|^\|\s*Related Guides\s*\|.*$", re.M)


def drop_related(md):
    """刪除「Related / Related Guides」小節（到下一個同級或更高級標題為止）。"""
    out, skip_level = [], None
    for line in md.split("\n"):
        h = re.match(r"^(#{1,6})\s", line)
        if skip_level is not None:
            if h and len(h.group(1)) <= skip_level:
                skip_level = None
            else:
                continue
        m = RELATED_HEAD.match(line)
        if m:
            skip_level = len(m.group(1)) if m.group(1) else 6
            continue
        out.append(line)
    return "\n".join(out)


def to_md(node, base):
    md = MD(base).convert(str(node))
    md = JUNK_LINES.sub("", md)
    md = drop_related(md)
    md = re.sub(r"[ \t　\xa0]+\n", "\n", md)
    md = re.sub(r"\n{3,}", "\n\n", md)
    return md.strip()


def page_title(soup):
    t = soup.find("title")
    return htmlmod.unescape(t.get_text()).strip() if t else ""


def pick(soup, selectors):
    for sel in selectors:
        n = soup.select_one(sel)
        if n and len(n.get_text(strip=True)) > 200:
            return n
    return None


# ---------------------------------------------------------------- 各站擷取

BLOCKS = {"p", "li", "ul", "ol", "table", "h2", "h3", "h4", "blockquote", "figure", "dl", "pre"}


def densest(soup):
    """段落密度最高的容器（類 readability）：直屬區塊子元素的文字量最大者。"""
    best, score = None, 0
    for el in soup.find_all(["div", "article", "section", "main", "td"]):
        sc = sum(len(c.get_text(strip=True)) for c in el.find_all(BLOCKS, recursive=False))
        if sc > score:
            best, score = el, sc
    return best or soup.body


def ex_generic(url, html, selector=None):
    soup = BeautifulSoup(html, "lxml")
    title = (soup.select_one("meta[property='og:title']") or {}).get("content") or page_title(soup)
    for t in soup(["script", "style", "noscript"]):
        t.decompose()
    node = pick(soup, [selector]) if selector else None
    if node is None:
        node = densest(soup)
    return title.strip(), to_md(clean(node), url)


def ex_3dm(url, html):
    soup = BeautifulSoup(html, "lxml")
    title = page_title(soup).split("_")[0]
    node = pick(soup, [".news_warp_center", ".Content_L .detail", ".content", "body"])
    clean(node)
    for t in node.select(".page_fenye, .pagewrap, .news_fenye, .gl_pagelist, .tc"):
        t.decompose()
    for t in node.find_all("table"):  # 雲電腦等廣告表格
        if t.find("a", href=re.compile(r"soft\.3dmgame\.com")):
            t.decompose()
    return title, to_md(node, url)


def ex_gamersky(url, html):
    soup = BeautifulSoup(html, "lxml")
    title = page_title(soup).split("-游民星空")[0]
    node = pick(soup, [".Mid2L_con", ".MidLcon", "body"])
    clean(node)
    for t in node.select(".page_css, .pagecss, .gs_ccs_solve, .gs_nc_editor, .gs_bot_author, .appGameBuyCardIframe"):
        t.decompose()
    return title, to_md(node, url)


def ex_bwiki(url, html):
    soup = BeautifulSoup(html, "lxml")
    h = soup.select_one("#firstHeading")
    title = h.get_text(strip=True) if h else page_title(soup)
    node = pick(soup, ["#mw-content-text .mw-parser-output", "#mw-content-text", "body"])
    clean(node)
    for t in node.select(".bili-wiki-nav, .wiki-bot, .navbox, .mw-editsection, .toc, #toc"):
        t.decompose()
    return title, to_md(node, url)


def ex_bilibili(url, html):
    soup = BeautifulSoup(html, "lxml")
    title = page_title(soup).split(" - 哔哩哔哩")[0]
    node = pick(soup, [".opus-module-content", ".bili-rich-text", ".opus-detail", "#read-article-holder", ".article-content"])
    if node is None:
        # opus 正文可能只在 __INITIAL_STATE__ 裡
        m = re.search(r"window\.__INITIAL_STATE__\s*=\s*(\{.*?\});\s*\(function", html, re.S)
        if not m:
            raise RuntimeError("bilibili：找不到正文")
        state = json.loads(m.group(1))
        texts = []

        def walk(o):
            if isinstance(o, dict):
                if "words" in o and isinstance(o["words"], str):
                    texts.append(o["words"])
                for v in o.values():
                    walk(v)
            elif isinstance(o, list):
                for v in o:
                    walk(v)
        walk(state)
        return title, "\n\n".join(texts)
    clean(node)
    return title, to_md(node, url)


def bahamut_floor_md(sec, url):
    author = sec.select_one(".c-post__header__author .username, .userid, .username")
    floor = sec.select_one(".floor")
    date = sec.select_one(".edittime")
    body = sec.select_one(".c-article__content")
    head = " ".join(x.get_text(" ", strip=True) for x in (floor, author) if x)
    if date:
        head += f"（{date.get('data-mtime') or date.get_text(strip=True)}）"
    return head.strip(), to_md(clean(body), url) if body else ""


def ex_bahamut(url, html):
    soup = BeautifulSoup(html, "lxml")
    title = page_title(soup).split(" @")[0]
    parts = []
    pages = [soup]
    if "/C.php" in url:
        last = 1
        for a in soup.select(".BH-pagebtnA a"):
            if a.get_text(strip=True).isdigit():
                last = max(last, int(a.get_text(strip=True)))
        for p in range(2, last + 1):
            u = urlparse(url)
            q = parse_qs(u.query)
            q["page"] = [str(p)]
            pages.append(BeautifulSoup(fetch(urlunparse(u._replace(query=urlencode(q, doseq=True)))), "lxml"))
    for psoup in pages:
        for sec in psoup.select("section.c-section[id^='post_']"):
            head, body = bahamut_floor_md(sec, url)
            if body:
                parts.append((head, body))
    if not parts:
        raise RuntimeError("巴哈：找不到樓層")
    out = []
    for i, (head, body) in enumerate(parts):
        out.append(f"## {head or '樓主'}\n\n{body}" if i == 0 else f"### {head}\n\n{body}")
    if len(parts) > 1:
        out.insert(1, "---\n\n## 回覆")
    return title, "\n\n".join(out)


def steam_schema(lang):
    al = {"tchinese": "zh-TW", "schinese": "zh-CN", "english": "en-US"}[lang]
    html = fetch(f"https://steamcommunity.com/stats/2358720/achievements/?l={lang}",
                 headers={"Accept-Language": al}, cookies={"Steam_Language": lang})
    raw = re.search(r'id="valve-ssr-data"[^>]*>(.*?)</script>', html, re.S).group(1)
    found = {"ach": [], "pct": {}}

    def walk(o):
        if isinstance(o, str) and o[:1] in "{[":
            try:
                o = json.loads(o)
            except ValueError:
                return
        if isinstance(o, dict):
            if isinstance(o.get("achievements"), list) and o["achievements"] and "api_name" in o["achievements"][0]:
                found["ach"] = o["achievements"]
            if isinstance(o.get("percentages"), dict):
                found["pct"] = o["percentages"]
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)
    walk(json.loads(raw))
    return found["ach"], found["pct"]


def write_official_glossary(tc, sc):
    """官方簡↔繁對照（成就全名、去掉「第N難」的短名、說明），供 convert.py 整詞替換。"""
    suffix = re.compile(r"第?[一二三四五六七八九十]+[难難]$")
    pairs = {}
    for a in tc:
        b = sc[a["api_name"]]
        pairs[b["name"]] = a["name"]
        pairs[suffix.sub("", b["name"])] = suffix.sub("", a["name"])
        pairs[b["description"]] = a["description"]
    lines = ["# 由 crawl.py 自動產生：Steam 官方成就 简体中文 → 繁體中文（勿手改）"]
    lines += [f"{k}\t{v}\tSteam 官方成就" for k, v in pairs.items() if k]
    (EXPORT / ".official-glossary.tsv").write_text("\n".join(lines) + "\n", encoding="utf-8")


def ex_steam(url, html):
    tc, pct = steam_schema("tchinese")
    sc, _ = steam_schema("schinese")
    en, _ = steam_schema("english")
    sc = {a["api_name"]: a for a in sc}
    en = {a["api_name"]: a for a in en}
    write_official_glossary(tc, sc)
    esc = lambda s: s.replace("|", "\\|")  # noqa: E731
    rows = ["| # | 成就（繁中） | 說明（繁中） | 简体中文 | English | 全球達成率 |",
            "| ---: | --- | --- | --- | --- | ---: |"]
    for i, a in enumerate(tc, 1):
        k = a["api_name"]
        p = pct.get(str(a["internal_key"]))
        rows.append("| {} | {} | {} | {}：{} | {}: {} | {} |".format(
            i, esc(a["name"]), esc(a["description"]),
            esc(sc[k]["name"]), esc(sc[k]["description"]),
            esc(en[k]["name"]), esc(en[k]["description"]),
            f"{p:.1f}%" if p is not None else "—"))
    body = (f"《黑神話：悟空》Steam 成就共 **{len(tc)}** 項。下表依官方順序列出繁中／簡中／英文名稱與說明，"
            "以及抓取當下的全球達成率。官方說明多為謎語式提示，實際達成方式請參考同資料夾的 BWIKI、遊民星空等攻略。\n\n"
            + "\n".join(rows))
    return "黑神話：悟空 Steam 成就一覽（官方）", body


EXTRACT = {"generic": ex_generic, "3dm": ex_3dm, "gamersky": ex_gamersky, "bwiki": ex_bwiki,
           "bilibili": ex_bilibili, "bahamut": ex_bahamut, "steam": ex_steam}


def gamersky_pages(url, html):
    soup = BeautifulSoup(html, "lxml")
    base = url.rsplit(".", 1)[0]
    nums = {1}
    for a in soup.select("a[href]"):
        m = re.search(re.escape(base.rsplit("/", 1)[1]) + r"_(\d+)\.shtml", a["href"])
        if m:
            nums.add(int(m.group(1)))
    return [url] + [f"{base}_{n}.shtml" for n in sorted(nums) if n > 1]


# ---------------------------------------------------------------- 主流程

def crawl_one(src, today):
    urls = list(src["urls"])
    first = fetch(urls[0])
    if src.get("paginate") and src["type"] == "gamersky":
        urls = gamersky_pages(urls[0], first)
    ex = EXTRACT[src["type"]]
    sections, titles = [], []
    for i, u in enumerate(urls):
        html = first if i == 0 else fetch(u)
        t, body = ex(u, html, src["selector"]) if src.get("selector") else ex(u, html)
        titles.append(t)
        sections.append((t, u, body))
    if len(sections) == 1:
        title, body = sections[0][0], sections[0][2]
    else:
        title = titles[0]
        if src["type"] == "3dm":
            title = "黑神话悟空 结局攻略（3DM 全剧情流程图文攻略：普通结局＋隐·真结局）"
        body = "\n\n".join(f"## 第 {n} 頁：{t}\n\n> 原網址：<{u}>\n\n{b}"
                           for n, (t, u, b) in enumerate(sections, 1))
    title = re.sub(r"\s+", " ", title).strip()
    fm = {
        "title": title,
        "site": src["site"],
        "source": urls[0] if len(urls) == 1 else urls,
        "fetched": today,
        "category": src["category"],
        "lang": src["lang"],
    }
    out = ["---"]
    for k, v in fm.items():
        if isinstance(v, list):
            out.append(f"{k}:")
            out += [f"  - {x}" for x in v]
        else:
            out.append(f"{k}: {json.dumps(v, ensure_ascii=False)}")
    out += ["---", "", f"# {title}", "",
            f"> 來源：{src['site']}｜原網址：<{urls[0]}>" + (f"（共 {len(urls)} 頁合併）" if len(urls) > 1 else "")
            + f"｜抓取日期：{today}", "", body, ""]
    path = EXPORT / src["category"] / f"{src['id']}.md"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(out), encoding="utf-8")
    chars = len(re.sub(r"\s|!\[[^\]]*\]\([^)]*\)|\]\([^)]*\)", "", body))
    return {"id": src["id"], "title": title, "site": src["site"], "url": urls[0], "pages": len(urls),
            "category": src["category"], "lang": src["lang"], "chars": chars, "path": str(path.relative_to(EXPORT))}


def write_index(results, today):
    meta_f = EXPORT / ".crawl-meta.json"
    meta = json.loads(meta_f.read_text(encoding="utf-8")) if meta_f.exists() else {}
    for r in results:
        meta[r["id"]] = r
    meta_f.write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    order = [s["id"] for s in json.loads(SOURCES.read_text(encoding="utf-8"))["sources"]]
    lang_name = {"zh-Hant": "繁中", "zh-Hans": "簡中", "en": "英文"}
    lines = ["# 黑神話：悟空 攻略爬取索引", "",
             f"最後更新：{today}。每個來源網頁各存成一份 Markdown；簡中來源另有 `.zh-tw.md` 繁中轉換版"
             "（轉換方式與歧義審核見 [conversion-report.md](conversion-report.md)）。", ""]
    for cat, name in (("true-ending", "真結局（隱藏結局）"), ("achievements", "Steam 全成就／全收集")):
        lines += [f"## {name}", "", "| 檔案 | 標題 | 來源 | 語言 | 頁數 | 字數 |", "| --- | --- | --- | --- | ---: | ---: |"]
        for i in order:
            r = meta.get(i)
            if not r or r["category"] != cat:
                continue
            link = f"[{r['id']}]({r['path']})"
            if r["lang"] == "zh-Hans":
                link += f"（[繁中版]({r['path'][:-3]}.zh-tw.md)）"
            t = r["title"].replace("|", "\\|")
            lines.append(f"| {link} | {t} | [{r['site']}]({r['url']}) | {lang_name[r['lang']]} | {r['pages']} | {r['chars']} |")
        lines.append("")
    (EXPORT / "index.md").write_text("\n".join(lines), encoding="utf-8")


def main():
    global CACHE
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", nargs="*")
    ap.add_argument("--cache")
    a = ap.parse_args()
    if a.cache:
        CACHE = Path(a.cache)
        CACHE.mkdir(parents=True, exist_ok=True)
    today = dt.date.today().isoformat()
    sources = json.loads(SOURCES.read_text(encoding="utf-8"))["sources"]
    if a.only:
        sources = [s for s in sources if s["id"] in a.only]
    results, bad = [], []
    for s in sources:
        try:
            r = crawl_one(s, today)
            results.append(r)
            flag = "" if r["chars"] >= MIN_CHARS else "  ⚠ 正文過短"
            if flag:
                bad.append(s["id"])
            print(f"{r['chars']:>7}  {r['pages']}p  {s['id']}{flag}")
        except Exception as e:  # noqa: BLE001
            bad.append(s["id"])
            print(f"   FAIL      {s['id']}: {e}")
    write_index(results, today)
    if bad:
        print("需檢查：", " ".join(bad))
        sys.exit(1)


if __name__ == "__main__":
    main()
