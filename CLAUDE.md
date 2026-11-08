# CLAUDE.md — Agent 路由規則

這個 repo 放許多彼此獨立的專案。**不要為了找東西而掃整個 repo。**

## 讀取順序（由粗到細，找到就停）

1. [`INDEX.md`](INDEX.md) — 專案路由表。依「關鍵字／一句話」定位專案路徑。
2. `<分類>/<專案>/README.md` — 該專案的檔案地圖、指令與注意事項。
3. 只打開任務需要的原始檔。

跨專案任務：先看 INDEX 的「依賴」欄，只讀被依賴的專案 README。

## 結構標準

```
<分類>/<專案-slug>/
├── README.md      必備：專案說明 + 檔案表 + 指令（用 _templates/project/README.md）
│                  多部分專案：此為總覽，各部分再放自己的 README
├── src/           原始碼／原稿（要手動編輯的東西）
├── export/        產出物（html、pdf、docx、圖片…），可重新產生
└── index.html 等   專案入口（依專案類型）
```

- 分類與專案名一律小寫英文 kebab-case（`temple-escape`），可含中文的只有檔案內容與產出檔名。
- 一個主題一個專案；系列／多個子成品放在專案內的「部分」子資料夾（如 `temple-escape/{hopscotch,depths,guide}/`），每個部分各自有 README、`src/`、`export/`，專案根目錄 README 放總覽與部分表。
- 專案只能放在某個分類目錄下；根目錄只放索引與設定，不放專案檔案。
- 專案之間不要直接 import 對方的內部檔案；非用不可就在 INDEX「依賴」欄與雙方 README 註明。
- 產出物放 `export/`，不要和原始碼混放。

## 新增專案 checklist

1. 選分類（沒有合適的就新增分類目錄，並建立 `<分類>/README.md`）。
2. 複製 `_templates/project/README.md` 到 `<分類>/<slug>/README.md`，填完 front matter 與檔案表。
3. 在 `INDEX.md` 加一列；若是新分類，也加到「分類」表。
4. 在 `<分類>/README.md` 加一列。
5. 搬移／改名專案時，grep 全 repo 修正相對連結，並更新 INDEX。

## 不要做

- 不要讀或修改 `export/` 內的產出檔來改內容——改 `src/` 或 build 腳本後重新產生。
- 不要未經要求建立 PR。
