# 图片增强工具 · 实施规划（v1，取消 16K）

> 依据：`docs/research/image-upscaler.md`
> 决策日期：2026-11-29 · 范围：4K / 8K，纯浏览器，不上传

---

## 1. 已锁定的决策

| # | 决策项 | 结论 |
| --- | --- | --- |
| 1 | 分辨率上限 | **4K / 8K / 16K**，16K 桌面限定（按实测反馈恢复） |
| 2 | 交互简化 | 只保留 4K/8K/16K 三档，删掉自定义长边；默认走无模型快速模式，一个「高品質」开关才启用模型 |
| 3 | 不做 | 截图/文字模式、人脸修复、视频、URL 抓图 |
| 4 | 模型 | 高品質默认 `realesr-general-x4v3`（fp16 2.4 MB）；进阶里可选 `x4plus`（34 MB，「极致」）；插画模型与类型选择已移除 |
| 5 | 措辞 | 全站**不出现「AI」**，统一用「分辨率增强 / 清晰化 / 放大」 |
| 6 | 设备 | 手机只给 4K；桌面给 4K/8K |
| 7 | 入口 | 独立页 `/tools/image-upscaler`（含 `[locale]` 镜像） |
| 8 | 第一步 | 2–3 天 spike 验证性能，再动 v1 |

---

## 2. 这些决策带来的 4 个影响

### 2.1 「4K」和「8K」耗时几乎一样 ⚠️

x4plus 只有 ×4 一个档位。1080p → 4K 需要 ×2，实际做法是**先跑 ×4 再 Lanczos 缩回 3840**，算力和 1080p → 8K 完全相同。

- 后果：用户会疑惑「为什么 4K 也要等 45 秒」。
- 处理：UI 直接写真实 ETA（不按分辨率线性缩放），并在说明里讲「一次 ×4 推理，再落到你要的尺寸」。

### 2.2 图片类型选择已移除

早期加过插画模型 `anime_6B`（9.2 MB）。按「减少心智负担」的反馈，已删掉图片类型选择和该模型资产；高品質模式统一用轻量模型，极致档用 x4plus。

### 2.3 降噪/锐化用前后处理实现，不引入模型 ✅

x4plus 本身没有降噪档位。方案：

- **降噪**（前置，在源图上做）：双边滤波 / 引导滤波，强度 0–100，分块前统一处理一次。
- **锐化**（后置，在输出上做）：unsharp mask，半径 0.8–1.5 px，强度 0–100。
- 两者都在 Worker 里用 typed array 实现，几十毫秒级，不需要额外模型。

### 2.4 34 MB 模型 + 批量队列 = 等待时间叠加 ⚠️

- 10 张 1080p 批量 ≈ 8 分钟。必须有：队列 ETA、单张可取消、整批可取消、完成即出结果。
- 移动端 34 MB 下载 + 慢速推理，体验会差；建议手机端仍然只给 4K，并把「预计 2–5 分钟」写在按钮旁边，而不是开始后才告诉用户。

---

## 3. 范围

**In**

- 拖拽 / 选择 / 粘贴输入；PNG、JPEG、WebP、AVIF、BMP 解码（沿用浏览器 `createImageBitmap`）
- 目标：**4K / 8K / 16K**（长边 3840 / 7680 / 15360），手机只给 4K
- 默认「快速」：`createImageBitmap` 的 `resizeQuality: "high"` 浏览器原生高质量重采样，**不下载模型、不走 Worker**，16K 也在秒级到十几秒
- 可选「高品質」：本地模型分块推理，默认 2.4 MB 轻量模型；进阶里可切 34 MB 极致模型（仅 WebGPU）
- 微调（仅高品質模式的「进阶」折叠区显示）：降噪 0–100、锐化 0–100，已有默认值
- 性能优化：同尺寸 tile 合批推理（WebGPU 4 张/批，WASM 2 张/批），减少 kernel 启动次数；overlap 从 24 降到 16
- 输出：PNG / JPEG / WebP，质量可调，保留透明通道
- 对比滑块 + 100% 像素检查
- 批量：多选、队列、单张下载、ZIP 打包
- 模型下载进度 + `Cache Storage` 持久化（二次访问不再下载）

**Out**

- 16K、8K 以上、任意倍率 > ×8
- 人脸/人像修复
- 截图文字增强（已被排除；站内 `image-to-text` 保持独立）
- 视频、GIF 逐帧
- 服务端推理

---

## 4. 页面结构

```
┌──────────────────────────────────────────────┐
│ 标题：把图片放大到 4K / 8K                    │
│ 副标题：在浏览器里完成，图片不会离开你的设备   │
├───────────────────────┬──────────────────────┤
│  拖入 / 选择 / 粘贴    │  目标：4K ▸ 8K ▸ 自定义│
│  （空态 + 示例图）      │  长边 [ 7680 ]        │
│                       │  降噪 ────●── 40      │
│                       │  锐化 ──●──── 20      │
│                       │  输出：WebP ▾ 质量 90 │
│                       │  [ 开始处理 ]          │
│                       │  预计 45 秒 · 133 MB   │
├───────────────────────┴──────────────────────┤
│  结果区：对比滑块 / 100% 查看 / 下载           │
│  批量：任务卡片列表 + 全部下载(ZIP)            │
├──────────────────────────────────────────────┤
│  说明：这是「输出分辨率」，细节由模型重建       │
└──────────────────────────────────────────────┘
```

状态机：`idle → 加载模型 → 解码 → 分块推理（进度%）→ 合成 → 编码 → 完成 / 失败`

---

## 5. 技术架构

```
src/features/upscaler/
  components/
    upscaler-tool.tsx        页面外壳（客户端）
    drop-zone.tsx            复用 image-studio 的交互
    target-picker.tsx        4K/8K/自定义 + 实时 ETA/内存
    tune-panel.tsx           降噪 / 锐化 / 格式 / 质量
    compare-slider.tsx       clip-path 前后对比
    job-list.tsx             批量队列（复用 image-studio/job-card 形态）
  lib/
    engine.ts                ORT session 管理、模型缓存、EP 选择
    plan.ts                  目标尺寸 → 倍数 → 分块方案 → ETA
    tiles.ts                 分块 + overlap + 羽化权重
    preprocess.ts            降噪（双边/引导滤波）
    postprocess.ts           锐化（unsharp mask）
    worker.ts                推理 Worker（OffscreenCanvas + 消息协议）
    encode.ts                导出（复用 image-studio/lib/encode.ts）
    settings.ts              URL 状态（复用 url-state 约定）
    types.ts
public/upscale/
  realesr-general-x4v3-fp16.onnx   ~2.4 MB  默认高品質模型
  realesrgan-x4plus-fp16.onnx      ~33.7 MB 可选的「极致」模型（WebGPU）
  manifest.json                    体积 / 哈希 / 来源 / 许可证
scripts/
  verify-upscale-models.mjs   校验 SHA-256（模型为预构建资产，仓库内不生成）
```

关键实现约束（来自调研，都是别人的坑）：

1. 推理放 Worker；主线程只做 UI 和编码触发。
2. WebGPU 的 canvas 与 2D 合成 canvas **必须是两个**。
3. 合成时 `alpha: false` + 先填白，避免 JPEG 的 alpha=0 变透明。
4. 每块用余弦羽化权重混合，overlap 默认 24（12 起步会看到接缝）。
5. 模型文件本地托管，绝不走第三方 CDN。
6. `pushErrorScope` 抓 WebGPU 静默错误，失败回落 canvas 2D 并明确提示。
7. 逐块 `drawImage` 写入目标 canvas，**不**把整图转 float 张量。
8. 目标尺寸非 4 的整数倍时，最后一次 `drawImage` 精确缩放到目标。

---

## 6. 资产与许可证

| 文件 | 体积 | 许可证 | 来源 |
| --- | ---: | --- | --- |
| `realesrgan-x4plus-fp16.onnx` | ~34 MB | BSD-3-Clause ✅ | `RealESRGAN_x4plus.pth`（GitHub Release v0.1.0）导出 |

- 运行时复用已有的 `public/ocr/ort-wasm-simd-threaded.jsep.{mjs,wasm}`（21.8 MB），**不新增** ORT 体积。
- 模型体积进 git（与现有 `public/ocr/rec.onnx` 的做法一致），并在 `NOTICE.md` 补一条 BSD-3 归属。
- 缓存策略：`Cache-Control: public, max-age=31536000, immutable` + 文件名带版本/哈希。

---

## 7. 性能预算

系数取自公开基准（MoUpscale：x4v3 在 WebGPU 上 600×400 耗时 420 ms ≈ 1.75 s/输入 Mpx），x4plus 约 13× 计算量 → **≈ 23 s/输入 Mpx**（独显）。

| 源 | 目标 | 倍数 | 独显 ETA | 核显 ETA | 输出内存 |
| --- | --- | --- | ---: | ---: | ---: |
| 1280×720 | 4K | ×3 | ~21 s | ~60 s | 33 MB |
| 1920×1080 | 4K | ×2 | ~47 s | ~2.3 min | 33 MB |
| 1920×1080 | 8K | ×4 | ~47 s | ~2.3 min | 133 MB |
| 3840×2160 | 8K | ×2 | ~3 min | ~9 min | 133 MB |
| 600×400 | 4K | ×6.4 | ~6 s | ~17 s | 33 MB |

> 全部为估算，误差 ±2×。**spike 的唯一目的就是把这几个数字换成实测值**，并写进 `plan.ts` 的 ETA 公式。

UI 文案模板：`预计 47 秒 · 输出 7680×4320 · 约 133 MB 内存`（桌面）/ `预计 2–3 分钟`（手机，不给精确值）。

---

## 8. 任务分解

### S0 · Spike（2–3 天，先做）

| # | 任务 | 产出 | 验收 |
| --- | --- | --- | --- |
| S0-1 | 从官方权重导出 fp16 ONNX（工具只在本地临时目录使用，不进仓库） | `public/upscale/*.onnx` + SHA-256 | `onnx.checker` 通过；ORT Web 能建 session |
| S0-2 | 最小可跑页面（临时 `public/spike/upscaler.html`）：WebGPU EP + 分块 + 羽化 + 下载 | 一个能出图的 HTML | 1920×1080 → 8K 出图无接缝 |
| S0-3 | 基准测量：tile 128/256/512/768 × 独显/核显/WASM | 表格 | 得到 s/Mpx 系数，写回 `plan.ts` |
| S0-4 | 峰值内存与稳定性：连续 3 张 8K、一次批量 5 张 | 记录 | 不崩 tab；峰值内存 < 1.2 GB |
| S0-5 | 画质对照：与官方 `realesrgan-ncnn-vulkan` 输出并排 | 对照图 | 肉眼无明显差异（fp16 不掉画质） |
| S0-6 | 浏览器矩阵：Chrome / Edge / Safari 26 / Firefox（WASM 兜底） | 结论 | 每种情况有明确降级路径 |

**Go / No-Go 判据**：独显 1080p→8K ≤ 90 s、核显 ≤ 4 min、无崩溃 → 进 S1；否则回到「默认模型换 x4v3」重新评估。

### S1 · v1（8–10 天）

| # | 任务 | 依赖 |
| --- | --- | --- |
| S1-1 | 路由 + 页面骨架 + i18n 分组（`messages/{en,zh-Hant}.json` → `upscaler`） | S0 |
| S1-2 | `engine.ts`：session 单例、模型下载进度、Cache Storage、EP 选择 | S0-1 |
| S1-3 | `tiles.ts` + `plan.ts`：分块、羽化、ETA、尺寸/内存校验 | S0-3 |
| S1-4 | Worker 协议 + 进度回传 + 取消 | S1-2 |
| S1-5 | 对比滑块、100% 查看、下载 | S1-4 |
| S1-6 | 降噪 / 锐化前后处理 | S1-4 |
| S1-7 | 批量队列 + ZIP（复用 `image-studio/lib/zip.ts`） | S1-5 |
| S1-8 | 设备能力守卫：手机 4K 上限、无 WebGPU 提示、内存预检 | S1-3 |
| S1-9 | `next.config.ts` COOP/COEP、`tools-page` 注册、`sitemap`、SEO metadata | S1-1 |
| S1-10 | 测试：`plan.test.ts`、`tiles.test.ts`、`settings.test.ts`；e2e 一条 4K 冒烟 | 全部 |
| S1-11 | `npm run seo:audit:baseline` 刷新 + `NOTICE.md` 归属 | S1-9 |

---

## 9. 验收清单

- [ ] 1920×1080 → 8K 在独显机器上 < 90 s，输出无接缝、无黑块
- [ ] 手机 Safari / Chrome Android 只能选 4K，且开始前有耗时提示
- [ ] 无 WebGPU 时给出明确说明，不静默卡死
- [ ] 第二次访问不重新下载模型
- [ ] 断网后仍能处理（模型已缓存）
- [ ] 5 张批量不崩、可单张取消、ZIP 可下载
- [ ] 透明 PNG 输出保留 alpha
- [ ] 全站无「AI」字样；SEO baseline 已刷新
- [ ] `NOTICE.md` 有 Real-ESRGAN BSD-3 归属

---

## 10. 风险

| 风险 | 触发条件 | 应对 |
| --- | --- | --- |
| 34 MB 模型首图等待过久 | 弱网 / 手机 | 显式下载按钮 + 进度条 + 缓存提示；不做自动预加载 |
| 4K 与 8K 耗时相同引起误解 | 1080p 源 | UI 直接给真实 ETA，文案解释「一次 ×4」 |
| x4plus 在手机上跑 4K 超过 3 分钟 | 中低端机 | 手机端限制输入 ≤ 1 Mpx + 明确提示，必要时只允许 WebP/JPEG 输出 |
| fp16 转换掉画质 | 转换参数不当 | S0-5 与 ncnn 官方输出对照；不行就退回 fp32（67 MB） |
| ORT 1.22 的 WebGPU 有 bug | 特定 GPU/驱动 | 评估升级到 1.31（需回归 OCR 页并重拷 jsep wasm） |
| 批量 + 慢模型导致用户放弃 | 10 张以上 | 队列 ETA + 允许先出 1 张预览再继续 |

---

## 10.5 S0-1 结果（2026-11-29 完成）

**产物**

| 文件 | 体积 | SHA-256 |
| --- | ---: | --- |
| `public/upscale/realesrgan-x4plus-fp16.onnx` | 33.7 MB | `cbc227491caffab649d99d0c6804fc4890af3f222f01e7a0f995ac0a4d3804db` |

| `public/upscale/realesr-general-x4v3-fp16.onnx` | 2.4 MB | `0d77a1f8bd28af13dfbf30fe890765dee86a9b0821136f9b9ef250bb8421cdfc` |

- 清单：`public/upscale/manifest.json`；校验脚本：`node scripts/verify-upscale-models.mjs`
- 模型是**预构建资产**：导出时用的 Python 工具只在本地临时目录用过，按你的要求没有进入仓库。
- 复现方式：从 Real-ESRGAN 官方 release 取 `.pth`，按 manifest 里的来源/architecture 自行导出 fp16 ONNX；仓库只保留二进制、哈希和许可证归属。

**验证**

| 检查 | 结果 |
| --- | --- |
| `onnx.checker.check_model` | 三个模型通过 |
| fp32 vs PyTorch 前向（64×64 随机输入） | 最大绝对误差 2e-6 / 3e-6 / 1.7e-3 ✅ |
| fp16 vs fp32 | PSNR 80.99 / 68.79 / 68.79 dB ✅（肉眼无差） |
| ORT Web 1.22 + WASM EP | 三个模型都成功建 session 并推理，1×3×32×32 → 1×3×128×128 ✅ |
| 算子集合 | Conv / LeakyRelu / PRelu / Concat / Add / Mul / Cast / Resize / DepthToSpace / Constant |
| Resize scales | 常量（onnxsim 折叠），WebGPU 走快速路径 |

**决策**：只发布 fp16；fp32 文件不进仓库。输入/输出保持 float32，中间权重与激活为 fp16。
仓库内不保留任何 Python 代码；模型作为静态资产放在 `public/upscale/`。

---

## 10.6 S0-2 结果（2026-11-29 完成）

**临时 spike 页面已删除**，验证过的逻辑直接搬进项目内的 Next.js 工具页（`src/features/upscaler/`）。

**验证通过**

| 检查 | 结果 |
| --- | --- |
| Worker 里加载 ORT WebGPU bundle | ✅ 成功（复用 `/ocr/` 下的 jsep wasm，无新增运行时下载） |
| Provider 回退 `auto: webgpu → wasm` | ✅ 本机无 WebGPU，自动落到 WASM |
| 分块推理 + 精确 core 裁剪拼接 | ✅ 6 块（tile 128 / overlap 24）输出无可见网格接缝 |
| 透明通道 | ✅ 源 alpha 最近邻放大，输出 alpha=255 |
| 输出 4× 尺寸 + PNG 下载 | ✅ 320×180 → 1280×720，PNG 1.6 MB |
| WebGPU 实测 | ❌ **本机 headless Chromium 没有 `navigator.gpu`**，即使加了 `--enable-unsafe-webgpu` / SwiftShader / Dawn flags 也拿不到 adapter — 必须在真实 Chrome 上验 |

**一个实现改进**：没有做羽化 alpha 累积，而是**带 overlap 推理后只取 core 区域写入目标**。相邻块的输出像素严格不重叠，天然无接缝，也不需要 398 MB 的 float 累积缓冲（8K 输出只需要 133 MB 的 RGBA）。

**性能实测（WASM 单线程，本机 headless 环境）**

| 模型 | tile | 输入 → 输出 | 块数 | 加载 | 推理 | 折算 |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| photo x4plus | 256 | 320×180 → 1280×720 | 2 | 7.3 s | **150.3 s** | ~2600 s/输入Mpx |
| illustration anime6b | 512 | 320×180 → 1280×720 | 1 | 1.7 s | 42.5 s | ~740 s/输入Mpx |
| illustration anime6b | 128 | 320×180 → 1280×720 | 6 | 2.0 s | 72.1 s | ~1250 s/输入Mpx |

**这推翻了「用大模型做 WASM 兜底」的可行性**：按 2600 s/Mpx 外推，x4plus 处理 1080p 需要 **约 90 分钟**。这也促成了后来的决策：高品質默认改用 2.4 MB 轻量模型，34 MB 模型只作为 WebGPU 下的可选「极致」档。

**已决策：A** — 追加 `realesr-general-x4v3` fp16（2.4 MB），无 WebGPU 时自动切换到「兼容模式」；
高质量档仍只在 WebGPU 上跑。该模型已导出并通过 ORT Web 校验（见 §10.5）。

另外：tile 越大越快（512 比 128 快 1.7×，因为 overlap 重复计算更少）。S1 默认 tile 建议 256–512，不要 128。

---

## 11. 下一步

1. ✅ 文案与 SEO 草案：`docs/research/image-upscaler-copy.md`
2. ✅ S0-1：三个 fp16 模型 + `manifest.json` + 校验脚本（仓库内无 Python）
3. ✅ S0-2：Worker + 分块 core 拼接 + PNG 下载，端到端跑通
4. ✅ 决策 A：轻量兼容模型已就位
5. ✅ **项目内集成**：`/tools/image-upscaler` 路由 + `src/features/upscaler/` + 4K/8K/自定义单图闭环、双语、SEO baseline
6. ✅ 实测反馈修复：预览框改为固定高度；WebGPU 默认 tile 降到 128（避免 Conv 缓冲超限）；WebGPU kernel 失败时自动回退兼容模型
7. ✅ 按实测反馈简化：删掉自定义长边，只留 4K/8K/16K；默认无模型快速模式，另设「高品質」开关；16K 桌面限定
8. ⏭ 待你在真实 Chrome 上重测高品質 WebGPU 4K/8K，用实测系数替换 ETA 估算
9. ⏭ 之后再补：批量队列 + ZIP、更细的设备守卫

快速模式实测（320×180 源）：4K 0.3 秒、16K 5.2 秒（浏览器原生高质量重采样 + WebP 编码），16K 输出画布约 506 MB。

高品質模式优化（2026-11-29 第二轮反馈）：
- 删掉图片类型选择，降噪/锐化移到「进阶」折叠区并给默认值（降噪 0、锐化 15）
- 默认模型换成 2.4 MB 的 x4v3（约 13× 快于 x4plus），进阶里保留「极致」开关切回 34 MB x4plus（仅 WebGPU）
- 删除已无用的 anime6b 模型资产（9 MB）
- 同尺寸 tile 合批推理：WebGPU 4 张/批、WASM 2 张/批；overlap 24 → 16；WASM tile 256 → 384
- 实测 WASM 标准模型 960×540 → 4K 约 115 秒（此前同等条件预估 104 秒）；batch=4 的 ONNX 图已在 ORT Web 验证可用

**约束**：不新增独立 HTML 页面，不引入 Python 代码；模型是 `public/upscale/` 下的预构建资产，仓库只保留校验脚本。
