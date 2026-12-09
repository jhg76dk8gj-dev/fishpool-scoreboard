# 麻將盃 Scoreboard — 部署說明

`mj_scoreboard_2026.html` 係一版自足嘅排行榜網頁。打開時會**即時讀取 Google Sheet** 嘅
`2026`(排行)同 `2026D`(每場明細)兩個 tab,所以**改分只需改個 sheet,網頁會自動更新**,
唔使重新部署。

- Sheet: `TWMJ蔣氏眼鏡 X 生利海味麻將盃排行榜`
  (id `1D58M4a7LDiq9Gicqm_WrMaxHfNr-SaLMMfVWHXJ5pO0`)
- 個 sheet 已設為「知道連結即可檢視」,所以網頁讀得到(已測試 OK)。

---

## 點樣入分 / 改分
1. 開 Google Sheet → `2026D` tab。
2. 喺最底加一行:A 欄填日期,之後喺對應玩家欄填分(÷2 後嘅結算分)。
3. 存檔。排行榜網頁下次打開(或撳「↻ 更新」)就會見到。
   > ⚠️ 注意:`2026` 排行 tab 而家係**靜態數字**,加場唔會自動重算名次。
   > 要真正全自動,請叫我將 `2026` 改成**公式版**(見 working note open item ①)。

---

## 部署上網(GitHub repo → Netlify,全程唔使打指令)

### Step 1 — 整個 GitHub repo
1. 去 https://github.com 開 account(有就跳過)。
2. 撳右上 **+ → New repository**。
3. Repository name 填 `fishpool-scoreboard`,揀 **Public**,**唔好**剔 Add a README。
4. 撳 **Create repository**。
5. 喺個新 repo 版面撳 **uploading an existing file**(或 Add file → Upload files)。
6. 將呢個 `mj_scoreboard_2026.html` 拖入去 → 撳 **Commit changes**。
   > 💡 若果想個站**根網址**就係排行榜(獨立站),可以順便再加一個 `index.html`
   > 入面一行 `<meta http-equiv="refresh" content="0; url=mj_scoreboard_2026.html">` 自動跳轉;
   > 或者直接用網址 `.../mj_scoreboard_2026.html`。

### Step 2 — 連落 Netlify
1. 去 https://app.netlify.com → **Add new site → Import an existing project**。
2. 揀 **GitHub** → 授權 → 揀 `fishpool-scoreboard` repo。
3. Build command 留空,Publish directory 留 `/`(或空白)→ **Deploy**。
4. 一兩分鐘後,會有個網址例如 `https://xxxx.netlify.app` → 開嚟睇,排行榜應該出到。

### Step 3 —(可選)用自己網域
想個排行榜住 `fishpool-mpgc.com` 下面:
- **同一個站**:將 `mj_scoreboard_2026.html` 放入你現有網站 repo(例如 `scoreboard/` 資料夾)→
  行 `fishpool-mpgc.com/scoreboard/mj_scoreboard_2026.html`。
- **獨立子網域**:喺 Netlify 呢個站 **Domain settings → Add domain** 填
  `scoreboard.fishpool-mpgc.com`,再去 GoDaddy 加一條 CNAME 指去 Netlify 畀你嘅位址。

---

## 以後更新
- **改分數** → 改 Google Sheet,網頁自動變,**唔使掂 repo**。
- **改網頁外觀 / 功能** → 改 `mj_scoreboard_2026.html` → 再 upload 上 GitHub commit → Netlify 自動重新部署。

## 本機預覽
直接 double-click `mj_scoreboard_2026.html` 可能因 CORS 讀唔到 sheet。想本機試,喺呢個資料夾行:
`python3 -m http.server 8000` 再開 `http://localhost:8000`。
或者最簡單 —— 部署咗上 Netlify 直接喺真網址試。
