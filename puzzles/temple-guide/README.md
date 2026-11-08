---
id: temple-guide
category: puzzles
summary: 古廟逃脫說明書：兩部合併的玩法與解法 HTML
tech: [HTML, Node]
entry: [index.html, build.js]
status: stable
depends: [temple-depths]
---

# 古廟逃脫說明書

把基礎篇《[古廟跳格子陷阱](../temple-hopscotch/)》和進階篇《[古廟地宮迴廊](../temple-depths/)》整合成一份 HTML 說明書：玩法、規則、守衛一覽、八個解題技巧、五關的簡潔解法、難度一覽，以及簡報分頁建議（14 頁）。內容寫成可以直接拆成投影片的段落，每一章都標了對應的簡報頁碼。

| 檔案 | 內容 |
| --- | --- |
| [`古廟逃脫說明書.html`](古廟逃脫說明書.html) | 可直接用瀏覽器打開或列印的單一檔案（列印時每章自動換頁） |
| [`index.html`](index.html) | 同一份的 Artifact 發佈版本 |
| [`src/guide.html`](src/guide.html) | 說明書本文（章節文字都在這裡改） |
| [`build.js`](build.js) | 產生上面兩個檔案；五關的地圖、開場狀態、簡潔解法與難度表在這裡 |

```sh
node build.js   # 重新產生；每一關的答案都會用 ../temple-depths/engine.js 重新窮舉，不一致就停止
```
