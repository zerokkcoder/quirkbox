# 图片高清修复 / 超分辨率工具 — 可行性调研

> 目标：在 StarRudder 里做一个「把图片放大到 4K / 8K / 16K」的工具。
> 调研日期：2026-11-29 · 结论针对本仓库现状（Next.js 16 + 纯前端 + 无上传）

---

## 0. 结论先行

**建议做，但要把「16K」定义成有条件能力，而不是默认承诺。**

| 判断 | 内容 |
| --- | --- |
| 4K / 8K | ✅ 纯浏览器可稳定实现（桌面 Chrome/Edge + WebGPU，约 4–20 秒/张） |
| 16K | ⚠️ 技术可行（15360×8640 的 canvas 在本机实测可创建、可编码），但内存约 0.5–1 GB、耗时 1–4 分钟，只能在桌面端提供，且必须分块 + 逐块写回 |
| 成本 | ✅ 几乎为零：算力在用户 GPU，服务器只出静态资源（模型 2.5–34 MB，可缓存） |
| 与品牌契合 | ✅ 完全符合「不上传、不保存」；⚠️ 与品牌规范里「不承诺 AI」一条冲突，需要措辞决策 |
| 最大风险 | 不是技术，而是**「16K」是营销数字而非真实细节**——超过 ×4 之后模型是在编造，必须用 UI 讲清楚 |
| 建议排期 | spike 2–3 天 → v1（4K/8K）8–10 天 → v1.1（16K + 批量 + 文字模式）5–7 天 |

一句话技术路线：**ONNX Runtime Web + WebGPU，跑 Real-ESRGAN 系列（+ Real-CUGAN），分块推理、羽化拼接、逐块写入目标 canvas，最后整张编码导出。**

---

## 1. 先把「4K / 8K / 16K」翻译成工程指标

16:9 下三种目标分辨率：

| 目标 | 像素尺寸 | 总像素 | RGBA8 画布 | Float32 RGB 张量 | 备注 |
| --- | --- | ---: | ---: | ---: | --- |
| 4K UHD | 3840 × 2160 | 8.3 M | 33 MB | 100 MB | WebGPU 单 buffer 上限（默认 128 MB）刚好够 |
| 8K UHD | 7680 × 4320 | 33.2 M | 133 MB | 398 MB | 单张量已超 buffer 上限，必须分块 |
| 16K UHD | 15360 × 8640 | 132.7 M | 531 MB | 1.59 GB | 只能分块 + 直接写进画布，绝不能整图转 float 张量 |

放大倍数是关键变量，而不是目标名字：

| 源图长边 | → 4K (3840) | → 8K (7680) | → 16K (15360) |
| --- | --- | --- | --- |
| 1920（1080p） | ×2 | ×4 | ×8（两趟） |
| 3840（4K） | 不用放大 | ×2 | ×4 |
| 7680 | — | 不用放大 | ×2 |
| 800（手机缩略图） | ×4.8 | ×9.6 ❌ | ×19 ❌ |

两条产品铁律：

1. **单趟 AI 放大不要超过 ×4**。×8 = 两趟 ×4，中间结果会累积伪影；×16 基本是「插值 + 编造」，只能当打印距离下的观感需求。
2. **源图太小要拦截**。200 px 的图放到 16K 没有意义，纯属浪费几分钟算力。建议：目标长边 / 源长边 > 8 时给出明确警告，> 12 时禁止。

---

## 2. 技术路线对比

| 路线 | 原理 | 质量 | 速度 | 实现成本 | 许可证 | 结论 |
| --- | --- | --- | --- | --- | --- | --- |
| Canvas 双三次 / Lanczos | 传统插值 | 无新细节，边缘发软 | 极快（<1 s） | 极低 | — | 作为兜底/超快模式 |
| Anime4K（WGSL/WebSR） | 轻量 CNN，为动画线条设计 | 动画极好，照片一般 | 很快 | 中（要自己写/接 WebGPU 管线） | MIT | 动画模式的备选 |
| **ORT Web + WebGPU** | 把 ESRGAN 系列导成 ONNX，跑在用户 GPU | 好 | 中（见 §4） | 中 | 模型 BSD-3 / MIT | ✅ **主路线** |
| TensorFlow.js（UpscalerJS / web-realesrgan） | 同类模型，tfjs 后端 | 好 | 比 ORT 慢，fp16 无加速 | 中 | MIT | 次选（生态成熟但性能天花板低） |
| 服务端 GPU（Real-ESRGAN / SUPIR / TensorRT） | 上传到服务器 | 最好（可用扩散模型） | 快 | 高（GPU 费用、队列、存储） | 复杂 | ❌ 违背「不上传」卖点，只在 16K 兜底时考虑 |

**为什么选 ORT Web 而不是 tfjs**：web-realesrgan 的作者自己写了「WebGPU 大约是本地原生执行的一半速度，而且 tfjs-webgpu 里 fp16 和 fp32 一样快」。ORT WebGPU 支持 fp16 模型、IO binding、动态 shape（tfjs 的模型必须按 tile 尺寸分别导出，很别扭）。

**为什么不用 SUPIR / Stable Diffusion 类方案**：质量确实更高，但模型 2–6 GB、单张几十秒到几分钟、许可证（SDXL OpenRAIL++）限制商用，纯浏览器完全不可行。

---

## 3. 模型选型

体积取 fp16 转换后的量级（fp32 约为 2 倍）：

| 模型 | 架构 | 倍率 | fp16 体积 | 相对速度 | 适用 | 许可证 |
| --- | --- | --- | ---: | --- | --- | --- |
| realesr-general-x4v3 | SRVGGNetCompact | ×4 | **2.5 MB** | 快（基准 1×） | 通用照片，**默认模型** | BSD-3-Clause ✅ |
| realesr-animevideov3 | SRVGGNetCompact | ×4 | **1.3 MB** | 最快 | 动画 / 插画 | BSD-3-Clause ✅ |
| RealESRGAN_x4plus | RRDBNet(23) | ×4 | **34 MB** | 慢 10–15× | 高质量照片，「精修」开关 | BSD-3-Clause ✅ |
| RealESRGAN_x4plus_anime_6B | RRDBNet(6) | ×4 | 9.2 MB | 慢 3–4× | 插画高质量 | BSD-3-Clause ✅ |
| Real-CUGAN 2x / 4x | Cascade U-Net | ×2 / ×4 | 2.6 / 2.9 MB | 比 ESRGAN **快 5–10×** | 动画为主，照片也可 | MIT ✅ |
| SwinIR / HAT | Transformer | ×4 | 47 / 177 MB | 很慢 | 不推荐（浏览器里 op 覆盖和速度都差） | Apache-2.0 |
| GFPGAN / CodeFormer | 人脸修复 | — | 300 MB+ | 慢 | ❌ v1 不做 | ⚠️ 依赖 StyleGAN2 权重（NVIDIA 非商用），商用有风险 |

要点：

- **默认用 realesr-general-x4v3（2.5 MB）**：秒下、够快、质量对大多数图够用。把 34 MB 的 x4plus 做成显式的「高质量模型（下载 34 MB）」按钮，符合本站「不偷偷跑网络」的调性。
- **Real-CUGAN 值得认真评估**：MIT、快 5–10×、质量接近，可能是比 ESRGAN 更好的默认选择（尤其在核显/移动端）。
- **人脸修复先不做**。它才是「高清修复」里用户最想要的部分，但许可证和模型体积都不友好；等 v2 单独评估。
- **文字/截图不要用 AI 模型**：ESRGAN 会把字体重绘成糊字。截图应该走「整数倍 + Lanczos + 轻度锐化」，这条路径几乎免费，而且和站内已有的 image-to-text 形成互补。

---

## 4. 性能：实测 + 推算

### 4.1 本机实测（canvas 与编码，非推理）

本机 headless Chromium（Playwright 1.65 内置，2026-11-29）：

| 项目 | 结果 |
| --- | --- |
| 创建 + 绘制 15360×8640 canvas | 945 ms ✅ 成功 |
| 创建 + 绘制 16384×16384 canvas | 2154 ms ✅ 成功 |
| 16K PNG 编码（噪声图，最坏情况） | **10.5 s / 345 MB** |
| 16K JPEG 编码（质量 0.92） | **5.1 s / 75 MB** |
| 8K PNG 编码（噪声图） | 2.6 s / 86.6 MB |
| 8K JPEG 编码 | 1.05 s / 18.9 MB |
| 16K WebP | 可编码，但 flat 图就要 12 s；WebP 上限 16383，再大就废 |

结论：**16K 的瓶颈在推理和内存，不在 canvas 或编码**。编码 5–10 秒是可以接受的（进度条覆盖即可）。

### 4.2 推理性能（引用公开基准 + 外推）

MoUpscale（MIT，ORT WebGPU + x4v3）公布的实测：

| 输入 | 后端 | 耗时 |
| --- | --- | --- |
| 600×400（0.24 Mpx） | WebGPU（RTX / Metal） | 420 ms |
| 600×400 | WASM SIMD 4 线程 | 1850 ms |
| 1200×800（0.96 Mpx） | WASM SIMD 4 线程 | 5400 ms |

按 1.75 s/输入百万像素（WebGPU 独显）外推：

| 任务 | 模型 | WebGPU 独显 | WebGPU 核显 | WASM 4 线程 |
| --- | --- | ---: | ---: | ---: |
| 1080p → 4K | x4v3 + Lanczos | ~4 s | ~12 s | ~18 s |
| 1080p → 8K | x4v3 | ~4 s | ~12 s | ~18 s |
| 1080p → 16K | x4v3 ×2 趟 | ~18 s | ~55 s | ~80 s |
| 4K → 16K | x4v3 | ~15 s | ~45 s | ~65 s |
| 1080p → 8K | x4plus | ~45 s | ~2.5 min | ~4 min |

> 误差可能 ±2×，且核显/移动端波动极大。**这组数字必须用 spike 校准**，并且要在 UI 上按实测中位数给 ETA，而不是写死。

---

## 5. 16K 的硬约束清单

| 约束 | 现状 | 应对 |
| --- | --- | --- |
| WebGPU 覆盖率 | 全局 88.6%（caniuse 2026-10）；Chrome/Edge/Opera/Android Chrome 全支持；**Firefox 仍默认关闭**；Safari 26+ 仅部分支持 | 检测 `navigator.gpu`；无 WebGPU → WASM（慢，明确提示）或直接禁用 16K |
| Chrome canvas 面积上限 | 268,435,456 px（16384²）；16K 16:9 是 132.7 M ✅ | 通过 |
| 移动端 Safari | 画布面积上限低一个数量级 | 移动端最高只给 4K，16K 隐藏 |
| 内存 | 16K 输出画布 531 MB + 分块缓冲 ~150 MB | 分块、逐块 `drawImage` 写入、及时 `close()` ImageBitmap |
| WebGPU buffer 上限 | 默认 maxBufferSize 256 MB / maxStorageBufferBindingSize 128 MB | 分块 ≤ 512²，天然安全 |
| 编码 | 16K PNG 345 MB | 默认 JPEG/WebP；PNG 给「高质量/打印」选项并提示体积 |
| 页面崩溃 | OOM 会让整个 tab 挂掉 | 任务前做内存预检（`performance.memory` / deviceMemory），超阈值降级或警告 |

---

## 6. 推荐架构

```
[文件] → createImageBitmap
  → Worker（OffscreenCanvas）
      ├─ 规划：目标长边 → 倍数 → 模型链（x2/x4/多趟）
      ├─ 分块：tile 256–512，overlap 12–32
      ├─ ORT WebGPU session（懒加载模型 + Cache Storage 持久化）
      ├─ 每块输出 → 羽化 alpha 混合 → 直接 drawImage 进目标 canvas
      └─ 进度回传（块数 / 预估剩余秒数）
  → 主线程：canvas.toBlob（JPEG/WebP/PNG）→ 下载
```

关键实现细节（都是别人踩过的坑）：

1. **推理必须在 Worker 里**，否则 4–20 秒的同步 GPU 提交会把 UI 卡死。
2. **一个 canvas 只能有一种 context**：WebGPU 用的 canvas 和 2D 合成/导出的 canvas 必须分开（webgpu-upscaler 因此崩过一次）。
3. **JPEG 的 alpha 是 0**：合成时强制 `alpha: false` + 先填白，否则导出透明图。
4. **羽化混合**：overlap 12 起步，用余弦/线性权重，否则会出现网格接缝。
5. **模型文件本地托管 + `Cache Storage` 缓存**，绝不依赖第三方 CDN（webgpu-upscaler 就因为 CDN 404 直接挂掉）。
6. **WebGPU 错误是静默的**：用 `pushErrorScope`/`popErrorScope` 捕获，失败时回落到 canvas 2D 插值，而不是给用户一张黑图。
7. **fp16 模型**：体积减半，WebGPU 上更快；转换用 `onnxconverter-common` 的 `float16` 转换（保留 IO 为 fp32）。
8. **导出分辨率取整**：模型只做整数倍，最终用 `drawImage` 缩到精确目标尺寸（例如 ×4 得到 4320 再缩到 3840）。

---

## 7. 与本仓库的契合度（很关键，能省一大半工作量）

已经具备、可直接复用的：

| 已有资产 | 复用方式 |
| --- | --- |
| `onnxruntime-web@1.22` + `public/ocr/ort-wasm-simd-threaded.jsep.wasm`（21.8 MB） | 同一份 runtime 直接复用；WebGPU 走 `onnxruntime-web/webgpu` 入口 |
| `next.config.ts` 里给 OCR 页配的 COOP/COEP | 新路由照抄一份（线程化 WASM 需要 `crossOriginIsolated`） |
| `scripts/copy-ocr-assets.mjs` | 同款脚本拷模型到 `public/upscale/` |
| `features/image-studio/lib/encode.worker.ts` | Worker 消息协议、`Transferable` 传输的写法 |
| `features/image-studio/lib/zip.ts` + `job-card` 队列 | 批量下载、任务卡片 UI |
| `image-to-text` 的 `setOcrProgressHandler` 模式 | 进度回调的组件解耦写法 |
| `docs/adr/0001`（本地 CSPRNG、不持久化） | 「不上传」承诺的既有表述，直接沿用 |

需要新增的：

```
src/app/[locale]/tools/image-upscaler/page.tsx      # 照 image-converter 的写法（instant=false + connection()）
src/app/tools/image-upscaler/page.tsx               # 非 locale 前缀镜像
src/components/sections/upscaler-page.tsx
src/features/upscaler/
  components/  drop-zone · compare-slider · resolution-picker · model-picker · progress
  lib/         engine.ts · tiles.ts · plan.ts · encode.ts · worker.ts · settings.ts · types.ts
public/upscale/*.onnx
scripts/copy-upscale-assets.mjs
messages/{en,zh-Hant}.json  → 新增 upscaler 分组 + tools.upscaler
next.config.ts               → 新路由的 COOP/COEP
src/components/sections/tools-page.tsx + sitemap.ts  → 注册
```

**一个必须提前决策的品牌冲突**：`docs/brand.md` §3 明确写「不承诺付费、AI 或账户」。这个工具本质就是 AI。建议走「不出现 AI 字样」的措辞路线（「分辨率增强」「清晰化」「放大到 4K/8K」），或者同步修订品牌规范——不要两边不一致。

---

## 8. 产品设计建议

**输入**：拖拽 / 选择 / 粘贴（`Ctrl+V`）。不做 URL 抓取（CORS + 隐私双重麻烦）。

**目标选择**（不是「倍数」，而是用户真正想的东西）：

```
4K  3840 × 2160   适合 4K 屏 / A4 打印 300dpi
8K  7680 × 4320   适合海报 / 大幅面
16K 15360 × 8640  适合展板 / 超大幅面（仅桌面，实验性）
自定义长边 ……
```

下方实时显示：`输出 7680×4320 · 需要 ×4 · 预计 6 秒 · 预计内存 133 MB`。

**模式**（决定用哪个模型，比让用户选模型名友好得多）：

- 照片 → x4v3（默认）/ x4plus（高质量开关）
- 插画 / 动画 → animevideov3 或 Real-CUGAN
- 截图 / 文字 → 不跑模型，整数倍 + Lanczos + 锐化（瞬间完成）

**质量开关**（少量、有意义）：降噪强度（Real-CUGAN 有 0/1/2/3 档）、去 JPEG 块效应、轻度锐化。

**结果**：前后对比滑块（`clip-path` 就够，别上 WebGL）、100% 像素检查、下载 PNG/JPEG/WebP、批量队列。

**必须做的诚实提示**（这是差异化的信任来源）：

> 4K/8K/16K 是**输出分辨率**。AI 会重建细节，超过 ×4 之后新增的细节是模型推测出来的，适合观看/打印距离下的观感，不适合法证或原始素材归档。

**SEO**：`image upscaler`、`4K upscaler`、`8K upscaler`、`16K`、`圖片無損放大`、`照片清晰化` 都是高流量词；竞品几乎全部要上传，这是本站的天然优势。改完 copy 记得跑 `npm run seo:audit:baseline`。

---

## 9. 竞品与定位

| 产品 | 形态 | 免费额度 | 上限 | 隐私 |
| --- | --- | --- | --- | --- |
| Bigjpg | 云端 | 20 张/月、5 MB、4× | 付费 $6–22 → 16×、50 MB | 上传 |
| Upscayl | 桌面开源（AGPL-3.0） | 无限 | 受显存限制 | 本地，但要装软件 |
| chaiNNer | 桌面（GPL-3.0） | 无限 | 节点式，门槛高 | 本地 |
| upscale.media / imgupscaler 等 | 云端 | 少量 | 付费 | 上传 |
| Topaz Gigapixel | 桌面付费 | 无 | 强 | 本地 |
| **本工具（目标）** | **浏览器** | **不限量** | **8K 稳、16K 实验** | **不上传** |

差异点只有一个但足够硬：**打开网页、不装软件、不上传、不限张数**。

---

## 10. 风险清单

| 风险 | 影响 | 缓解 |
| --- | --- | --- |
| 用户预期错位（以为 16K = 真实细节） | 差评、口碑 | 文案前置说明 + 对比图只用真实场景 |
| 低端设备/移动端直接崩 tab | 严重 | 能力探测 + 硬上限 + 内存预检 |
| Firefox 无 WebGPU（默认关闭） | 覆盖 ~3–5% | WASM 兜底并提示「较慢」 |
| ORT 1.22 → 1.31 升级 | WebGPU 性能/兼容性变化，可能影响 OCR 页 | 单独 PR 升级 + 回归 OCR + 重新拷 wasm |
| 模型许可证 | 法务 | 只用 BSD-3 / MIT（ESRGAN、CUGAN、Anime4K）；避开 GFPGAN/CodeFormer |
| 带宽成本（34 MB 模型 × 用户数） | 自建 nginx 出流量 | 默认 2.5 MB 模型 + 长期缓存 + Cache Storage |
| 品牌「不承诺 AI」冲突 | 文案不一致 | 提前决策措辞（见 §7） |

---

## 11. 里程碑

| 阶段 | 内容 | 工期 |
| --- | --- | --- |
| **S0 Spike** | 导 1 个 ONNX（x4v3），Worker + WebGPU 跑通，测 3 台设备的 s/Mpx，验证 8K 全流程 | 2–3 天 |
| **S1 v1** | 4K/8K、照片+插画两模式、对比滑块、单图下载、i18n、SEO | 8–10 天 |
| **S2 v1.1** | 16K（桌面限定）、批量 + ZIP、截图模式、模型缓存、ETA 校准 | 5–7 天 |
| **S3 v2（可选）** | 人脸修复、Real-CUGAN 全档位、服务端兜底 | 视数据决定 |

S0 必须先做，因为它决定 S1 的默认模型、tile 尺寸和 ETA 文案。

### S0 要量化的指标

1. `s/输入 Mpx`：x4v3 与 x4plus，分别在 独显 / 核显 / WASM 上。
2. 8K 与 16K 全流程峰值内存（`performance.measureUserAgentSpecificMemory` 或 Chrome 任务管理器）。
3. tile 尺寸 vs 速度曲线（128 / 256 / 512 / 768）。
4. 接缝可见度：overlap 12 / 24 / 32 的对比截图。
5. 模型加载时间（2.5 MB / 34 MB，首次 vs Cache Storage 命中）。
6. WebGPU 在 Worker 里的稳定性（Chrome / Edge / Safari 26）。

---

## 12. 参考资料

- ONNX Runtime Web · WebGPU EP 与 IO binding：https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html
- Real-ESRGAN（BSD-3-Clause，37.7k★）：https://github.com/xinntao/Real-ESRGAN
  - 权重体积（GitHub Release API 实测）：`realesr-general-x4v3.pth` 4.7 MB、`realesr-animevideov3.pth` 2.4 MB、`realesr-general-wdn-x4v3.pth` 4.7 MB
- Real-CUGAN（MIT，bilibili/ailab/Real-CUGAN）：https://github.com/bilibili/ailab/tree/main/Real-CUGAN
- web-realesrgan（tfjs，435★，fp16 模型体积与踩坑）：https://github.com/xororz/web-realesrgan
- MoUpscale（ORT Web + WebGPU + 分块，MIT，性能基准与内存分析）：https://github.com/dimasmong/MoUpscale
- webgpu-upscaler（WebGPU 实战 8 条硬规则）：https://github.com/patmos-io/webgpu-upscaler
- Upscayl（AGPL-3.0，53.4k★，桌面端对照）：https://github.com/upscayl/upscayl
- WebGPU 浏览器支持（全局 88.63%）：https://caniuse.com/webgpu
- Bigjpg 定价与上限：https://bigjpg.com/
