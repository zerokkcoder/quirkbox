# 图片放大工具 · 文案与 SEO 草案

> 配套：`docs/research/image-upscaler-plan.md`（已锁定：4K/8K、无「AI」字样、独立页 `/tools/image-upscaler`）
> 目标：可以直接粘进 `messages/en.json` 与 `messages/zh-Hant.json`

---

## 1. SEO 定位

### 1.1 一句话策略

竞品（Bigjpg、upscale.media、imgupscaler）全部要上传、限张数、加水印或付费。我们**唯一但足够硬的差异**是：**打开网页就能放大，图片不离开设备，不限张数**。

所以文案不拼「我们的模型更强」，拼「**不用上传**」和「**说清楚 4K/8K 到底是什么**」。

### 1.2 关键词

| 优先级 | English | 繁體中文 | 意图 |
| --- | --- | --- | --- |
| 主 | image upscaler | 圖片放大工具 | 找工具 |
| 主 | upscale image to 4K | 圖片放大到 4K | 带目标 |
| 主 | upscale image to 8K | 圖片放大到 8K | 带目标 |
| 次 | image enhancer / photo enhancer | 照片清晰化 | 模糊照片救急 |
| 次 | increase image resolution | 提升圖片解析度 | 打印/电商 |
| 次 | enlarge image without blur | 模糊圖片變清晰 | 痛点型 |
| 长尾 | upscale image for print | 圖片放大列印 | 场景 |
| 长尾 | batch image upscaler | 批次圖片放大 | 批量 |
| 长尾 | upscale illustration / anime image | 插畫放大 | 画种 |
| 争议词 | upscale without losing quality | 無損放大 | **只放在正文 FAQ，不进标题** |

> 「無損放大 / without losing quality」流量大但技术上不成立。放进标题就是虚假承诺；放进 FAQ 里正面回答，既吃到搜索意图，又是可信度来源。

### 1.3 标题与描述（已按 `SEO_RULES` 卡长度）

| 项 | 内容 | 长度 |
| --- | --- | --- |
| EN title | `Image Upscaler — Enlarge Photos to 4K & 8K` | 42 + ` \| StarRudder` = 55 ≤ 70 ✅ |
| ZH title | `圖片放大工具 — 4K/8K 解析度提升` | 20 + 13 = 33 ≤ 45 ✅ |
| EN description | `Enlarge photos to 4K or 8K in your browser — sharpen, denoise and upscale locally. No upload, no signup, no watermark, no batch limits.` | 135 ≤ 170 ✅ |
| ZH description | `在瀏覽器中把圖片放大到 4K 或 8K，可降噪、銳化並批次處理。不上傳、不註冊、無浮水印。` | 45 ≤ 120 ✅ |

### 1.4 页面结构（H1 唯一，SEO gate 要求）

```
H1  把圖片放大到 4K 與 8K
  H2  4K 與 8K 代表什麼
  H2  什麼時候用照片模式，什麼時候用插畫模式
  H2  放大是怎麼在你的瀏覽器裡完成的
  H2  批次處理與輸出格式
  H2  常見問題
      H3  放大會失真嗎？
      H3  所謂「無損放大」是真的嗎？
      H3  為什麼手機只能到 4K？
```

### 1.5 内链

| 来源 | 锚文本 |
| --- | --- |
| `/tools` 列表卡片 | 圖片放大工具 |
| `/tools/image-converter` | 需要先換格式？用圖片格式轉換器 |
| `/tools/image-to-text` | 截圖裡的文字，用圖片轉文字 |
| 首页 tools 区 | 同卡片 |
| 新页面 → 回链 | 換格式 · 壓縮 · 轉文字 |

### 1.6 其他

- OG 图：新增 `src/app/tools/image-upscaler/opengraph-image.tsx`（`buildMetadata` 会自动指向 `/tools/<slug>/opengraph-image`），标题 `Image Upscaler`，副标题 `4K and 8K, on your own device.`，footer `No uploads · nothing stored`，accent 用 `#3E5C9E`。
- 改完 copy 必须 `npm run seo:audit:baseline`，否则 pre-commit 会拦。
- 句子不能和 `image-converter` / `image-to-text` 复用（Jaccard ≥ 0.15 会失败），下面所有句子都是新写的。

---

## 2. 文案（可直接粘贴）

### 2.1 `messages/en.json`

```json
"upscaler": {
  "title": "Image Upscaler",
  "seoTitle": "Image Upscaler — Enlarge Photos to 4K & 8K",
  "description": "Enlarge photos to 4K or 8K in your browser — sharpen, denoise and upscale locally. No upload, no signup, no watermark, no batch limits.",
  "intro": "Pick a photo, choose 4K or 8K, and let your own device rebuild the detail. The file is read here and stays here.",
  "howTo": "Drop an image, set the output size, adjust noise reduction or sharpening, then download — or queue several and take them all as one ZIP.",
  "keywords": [
    "image upscaler",
    "upscale image to 4k",
    "upscale image to 8k",
    "increase image resolution",
    "batch image upscaler"
  ],
  "dropTitle": "Drop images here",
  "browse": "Choose images",
  "pasteHint": "or paste with Ctrl + V",
  "targetTitle": "Output size",
  "target4k": "4K",
  "target8k": "8K",
  "targetCustom": "Custom",
  "longEdge": "Long edge",
  "outputSize": "Output",
  "estimate": "About {seconds}s",
  "estimateSlow": "About {minutes} min on this device",
  "memoryHint": "Peak memory around {mb} MB",
  "modeTitle": "Image type",
  "modePhoto": "Photo",
  "modePhotoHint": "Portraits, products, landscapes",
  "modeIllustration": "Illustration",
  "modeIllustrationHint": "Line art, anime, flat colour",
  "tuneTitle": "Fine tuning",
  "denoise": "Noise reduction",
  "sharpen": "Sharpening",
  "formatTitle": "Format",
  "quality": "Quality",
  "start": "Enlarge",
  "cancel": "Cancel",
  "processing": "Enlarging…",
  "loadingModel": "Loading the model",
  "modelHint": "The 34 MB model downloads once and stays cached in this browser.",
  "modelCached": "Model ready",
  "compare": "Drag to compare",
  "viewActual": "View at 100%",
  "resultTitle": "Result",
  "batchTitle": "Queue",
  "queued": "Waiting",
  "emptyTitle": "Nothing queued",
  "emptyHint": "Drop a photo above to see how far it can go.",
  "privacyNote": "Your photos are decoded, enlarged and encoded inside this tab. The only network request is the model file itself.",
  "disclaimer": "4K and 8K are output sizes, not recovered detail. The model rebuilds texture from what it can see, so results look best at normal viewing distance — keep the original for archival or evidence.",
  "limitsNote": "Desktop browsers can reach 8K. Phones and tablets stop at 4K. The largest single jump is eight times the original.",
  "errorGpu": "This browser cannot use the GPU right now. Enlarging will run on the CPU and take much longer.",
  "errorMemory": "This image is too large for the available memory. Try a smaller output size.",
  "errorSize": "That would be more than eight times the original. Pick a smaller output size.",
  "errorGeneric": "Something went wrong while enlarging. The original is untouched.",
  "feedback": "Tell us what looks off"
},
```

```json
"tools": {
  "upscaler": {
    "title": "Image Upscaler",
    "description": "Enlarge photos to 4K or 8K on your own device — no upload, no queue, no watermark."
  }
}
```

### 2.2 `messages/zh-Hant.json`

```json
"upscaler": {
  "title": "圖片放大工具",
  "seoTitle": "圖片放大工具 — 4K/8K 解析度提升",
  "description": "在瀏覽器中把圖片放大到 4K 或 8K，可降噪、銳化並批次處理。不上傳、不註冊、無浮水印。",
  "intro": "選一張圖，指定 4K 或 8K，讓你的裝置自己把細節補回來。檔案在這裡讀取，也在這裡結束。",
  "howTo": "拖入圖片、設定輸出尺寸、調整降噪或銳化，再下載；也可以一次排進多張，最後打包成一個壓縮檔。",
  "keywords": [
    "圖片放大",
    "圖片放大到 4k",
    "圖片放大到 8k",
    "提升圖片解析度",
    "批次圖片放大"
  ],
  "dropTitle": "把圖片拖進來",
  "browse": "選擇圖片",
  "pasteHint": "或按 Ctrl + V 貼上",
  "targetTitle": "輸出尺寸",
  "target4k": "4K",
  "target8k": "8K",
  "targetCustom": "自訂",
  "longEdge": "長邊",
  "outputSize": "輸出",
  "estimate": "約 {seconds} 秒",
  "estimateSlow": "這台裝置約需 {minutes} 分鐘",
  "memoryHint": "尖峰記憶體約 {mb} MB",
  "modeTitle": "圖片類型",
  "modePhoto": "照片",
  "modePhotoHint": "人像、商品、風景",
  "modeIllustration": "插畫",
  "modeIllustrationHint": "線稿、動畫、平塗",
  "tuneTitle": "細節微調",
  "denoise": "降噪",
  "sharpen": "銳化",
  "formatTitle": "格式",
  "quality": "品質",
  "start": "開始放大",
  "cancel": "取消",
  "processing": "放大中…",
  "loadingModel": "正在載入模型",
  "modelHint": "34 MB 模型只下載一次，之後會快取在這個瀏覽器。",
  "modelCached": "模型已就緒",
  "compare": "拖曳比較",
  "viewActual": "以 100% 檢視",
  "resultTitle": "結果",
  "batchTitle": "待處理",
  "queued": "等待中",
  "emptyTitle": "還沒有圖片",
  "emptyHint": "先把一張照片拖進來，看看它能走到多遠。",
  "privacyNote": "照片的解碼、放大與編碼都在這個分頁內完成，唯一的網路請求是模型檔案本身。",
  "disclaimer": "4K 與 8K 指的是輸出尺寸，不是找回原始細節。模型會依現有線索重建紋理，適合正常觀看距離；若需存檔或作為證據，請保留原圖。",
  "limitsNote": "桌面瀏覽器可到 8K，手機與平板最高 4K。單次最大放大倍率為原始尺寸的八倍。",
  "errorGpu": "這個瀏覽器目前無法使用 GPU，放大會改由處理器執行，速度會慢很多。",
  "errorMemory": "這張圖超出可用記憶體，請改用較小的輸出尺寸。",
  "errorSize": "這會超過原始尺寸的八倍，請選小一點的輸出。",
  "errorGeneric": "放大過程出錯，原始檔案沒有被更動。",
  "feedback": "回報看起來不對的地方"
}
```

```json
"tools": {
  "upscaler": {
    "title": "圖片放大工具",
    "description": "用自己的裝置把照片放大到 4K 或 8K，不上傳、不排隊、不加浮水印。"
  }
}
```

---

## 3. 页面正文（SEO 可见文本，SSR 输出）

> 每段都独立成句，避免和 `image-converter` 撞句。

### 3.1 English

**H1 · Enlarge images to 4K and 8K**

> Bring a small photo up to a size you can print, without sending it anywhere. Everything below runs in this tab.

**H2 · What 4K and 8K actually mean**

> 4K is 3840 pixels on the long edge and 8K is 7680. Both numbers describe the file you get back, not detail that was missing from the original. A sharp 1080p photo has room to grow; a heavily compressed thumbnail does not.

**H2 · Photo mode or illustration mode**

> Photo mode is trained on camera images and keeps skin, foliage and fabric looking natural. Illustration mode holds hard edges and flat colour together, which suits line art, comics and animation frames. Choosing the wrong one mostly costs sharpness, not correctness.

**H2 · How the work stays on your device**

> The model downloads once and is cached by the browser. After that, your image is split into overlapping tiles, enlarged on the GPU, blended back together and encoded locally. No copy of your file is uploaded, and closing the tab clears the queue.

**H2 · Batch, formats and print**

> Queue as many images as you like and download them individually or as a single ZIP. PNG keeps transparency, JPEG keeps files small, WebP sits in between. For print, aim for 300 pixels per inch at the final size and let the tool handle the rest.

**H2 · Frequently asked**

> **Will upscaling make my photo blurry?** No — it usually removes compression noise and steadies edges. What it cannot do is invent a face that was never in focus.
>
> **Is "lossless upscaling" real?** Not in the strict sense. Any enlargement adds pixels; the question is whether they look plausible. We rebuild them from the surrounding image and say so plainly.
>
> **Why does my phone stop at 4K?** Because an 8K canvas needs well over a gigabyte of memory, and mobile browsers close tabs that ask for that much.

### 3.2 繁體中文

**H1 · 把圖片放大到 4K 與 8K**

> 把小圖帶到可以列印的尺寸，而且不必把它送到任何地方。下面所有事都在這個分頁裡發生。

**H2 · 4K 與 8K 代表什麼**

> 4K 是長邊 3840 像素，8K 是 7680 像素。這兩個數字說的是你拿回來的檔案大小，不是原圖裡本來沒有的細節。清楚的 1080p 照片還有成長空間，壓爛的縮圖則沒有。

**H2 · 照片模式與插畫模式**

> 照片模式以相機影像訓練，皮膚、樹葉與布料會維持自然。插畫模式守住硬邊與平塗色塊，適合線稿、漫畫與動畫影格。選錯模式多半只是損失銳利度，不會弄壞內容。

**H2 · 為什麼檔案不會離開裝置**

> 模型只下載一次，之後由瀏覽器快取。接下來圖片會被切成互相重疊的小塊，在 GPU 上放大、接回整張，再於本機編碼。你的檔案不會被上傳，關掉分頁佇列就清空。

**H2 · 批次、格式與列印**

> 想排幾張就排幾張，可以逐張下載，也能打包成一個壓縮檔。PNG 保留透明、JPEG 檔案最小、WebP 介於兩者之間。要列印的話，用最終尺寸回推 300 ppi，其餘交給工具。

**H2 · 常見問題**

> **放大會讓照片變糊嗎？** 不會，通常還會壓掉壓縮雜訊、把邊緣站穩。它做不到的是把一張沒對到焦的臉變清楚。
>
> **「無損放大」是真的嗎？** 嚴格說不是。任何放大都會新增像素，差別只在這些像素看起來合不合理。我們從周圍重建，也把這件事講明白。
>
> **為什麼手機只能到 4K？** 因為 8K 畫布要超過 1 GB 記憶體，行動瀏覽器會直接把這樣的分頁關掉。

---

## 4. 落地清单

| # | 文件 | 动作 |
| --- | --- | --- |
| 1 | `messages/en.json` | 加 `upscaler` 分组 + `tools.upscaler` |
| 2 | `messages/zh-Hant.json` | 同上 |
| 3 | `src/app/tools/image-upscaler/opengraph-image.tsx` | 新建，`OGCard` 文案见 §1.6 |
| 4 | `src/components/sections/tools-page.tsx` | 注册卡片（分类：图片） |
| 5 | `src/app/sitemap.ts` | 加两条路由 |
| 6 | `src/app/[locale]/tools/image-upscaler/page.tsx` | `buildMetadata` 用 `upscaler.seoTitle` / `description` / `keywords` |
| 7 | `scripts/seo-baseline.json` | `npm run seo:audit:baseline` 刷新 |

**过 gate 自查**

- [ ] H1 只有一个
- [ ] 标题 55 / 33 字符，描述 135 / 45 字符（含站点后缀）
- [ ] 可见文本 ≥ 40 词 / ≥ 30 字
- [ ] 与 `image-converter`、`image-to-text` 无重复句
- [ ] 全页无「AI」字样（含 keywords、alt、OG）
- [ ] 没有「无损」「without losing quality」出现在标题或描述里
