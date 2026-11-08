# CLAUDE.md

這個 repo 放多個獨立專案，**不要為了找東西而掃整個 repo**。

## 讀取順序

1. [`INDEX.md`](INDEX.md)：專案表、部分表、「任務 → 檔案」對照
2. `<專案>/README.md`（或 `<專案>/<部分>/README.md`）
3. 只開任務需要的檔案

## 結構

```
<專案>/                 根目錄下直接放專案（kebab-case），沒有分類層
├── README.md           專案總覽（含 front matter：id、summary、tech、entry、status、depends）
└── <部分>/              有多個子成品時才分部分；單一成品可直接放 src/ export/
    ├── README.md       檔案表 + 指令
    ├── index.html      發佈版入口（純文件專案可用 export/index.md）
    ├── src/            手動編輯的原始碼／原稿
    └── export/         產出物（html、pdf、docx、圖片）
```

- 根目錄只放 `README.md`、`INDEX.md`、`CLAUDE.md`、`_templates/` 與各專案資料夾。
- 產出物（`index.html`、`export/`）改 `src/` 後用 build 重新產生，不要手改。
- 專案／部分之間的依賴要寫在 INDEX 的「依賴」欄與雙方 README。

## 新增或搬移專案

1. 複製 `_templates/project/README.md` 到 `<專案>/README.md` 並填寫。
2. 更新 INDEX.md：專案表、部分表、「任務 → 檔案」對照。
3. 更新根 README.md 的專案表。
4. 搬移或改名時，grep 全 repo 修正相對連結與文件內寫死的路徑。

不要未經要求建立 PR。
