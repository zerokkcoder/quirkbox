# Third-party data / 第三方資料

## EFF Large Wordlist

- **Upstream file / 原始檔案**: https://www.eff.org/files/2016/07/18/eff_large_wordlist.txt
- **Announcement / 公告**: https://www.eff.org/deeplinks/2016/07/new-wordlists-random-passphrases
- **Original work / 原作者**: Electronic Frontier Foundation, compiled by Joseph Bonneau, © 2016
- **Licence / 授權**: CC BY 4.0 — https://creativecommons.org/licenses/by/4.0/
  (per https://www.eff.org/copyright; a legacy CC BY 3.0 badge is still shown on that page /
  依 eff.org/copyright 的 EFF 原創素材政策；該頁仍掛著舊的 CC BY 3.0 徽章)
- **Retrieved / 取用日期**: 2026-11-27
- **Format / 格式**: 7776 words (6^5), five-dice Diceware usage / 7776 詞（6 的 5 次方），五骰 Diceware 用法
- **Modifications / 修改**: vendored verbatim as a TypeScript constant in
  `src/features/password-generator/lib/wordlist.ts`; the dice-number column was removed.
  以 TypeScript 常數原樣內嵌，僅移除骰號欄位。
- **Used by / 使用處**: `/tools/password-generator` passphrase mode / 口令模式

EFF asks that redistributed material note where it came from, so the links above are
kept intact. "Diceware" is a trademark of Arnold G. Reinhold; the EFF list is EFF's own
wordlist, not Reinhold's original list.
EFF 希望轉散布時註明出處，故保留上述連結。「Diceware」為 Arnold G. Reinhold 的商標；
EFF 詞表是 EFF 自製的替代詞表，不是 Reinhold 原版。

## Real-ESRGAN models

- **Upstream / 原始專案**: https://github.com/xinntao/Real-ESRGAN
- **Official weights / 官方權重**: `RealESRGAN_x4plus.pth` (v0.1.0) and
  `RealESRGAN_x4plus_anime_6B.pth` (v0.2.2.4), published in the project's GitHub releases
- **Original work / 原作者**: Xintao Wang et al., © 2019
- **Licence / 授權**: BSD-3-Clause — https://github.com/xinntao/Real-ESRGAN/blob/master/LICENSE
- **Retrieved / 取用日期**: 2026-11-29
- **Files / 檔案**: `public/upscale/realesrgan-x4plus-fp16.onnx`,
  `public/upscale/realesr-general-x4v3-fp16.onnx`
- **Modifications / 修改**: ONNX opset 17 with dynamic height/width, graph-simplified,
  weights converted to float16 while keeping float32 input/output. No architecture changes.
  The prebuilt assets are vendored; no model-generation code is kept in this repository.
  / 已匯出為 ONNX opset 17（長寬動態）、化簡圖、權重轉 float16（輸入輸出維持 float32），架構未改動。
  只保留預先建好的模型檔案，專案內不含模型產生程式。

The models are shipped by Real-ESRGAN under BSD-3-Clause; the BSD-3 notice is reproduced
in that repository's LICENSE file linked above. / 模型依 Real-ESRGAN 的 BSD-3-Clause 授權散布，
完整授權條款見上方連結。

