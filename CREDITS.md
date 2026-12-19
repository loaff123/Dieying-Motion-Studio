# Credits and redistribution · 来源与再分发

- [Three.js 0.180.0](https://www.npmjs.com/package/three/v/0.180.0) supplies the WebGL renderer and math library. The module and core builds are included under the [MIT license](vendor/THREE-LICENSE.txt).
- [Paper.js 0.12.18](https://www.npmjs.com/package/paper/v/0.12.18) supplies vector paths and boolean operations. The core build is included under the [MIT license](vendor/PAPER-LICENSE.txt).
- [Hanzi Writer Data 2.0.1](https://www.npmjs.com/package/hanzi-writer-data/v/2.0.1) by David Chanin derives its outlines from [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) and Arphic Technology fonts. Copyright © 1999 Arphic Technology Co., Ltd. On 19 December 2026 I collected the stroke outlines and medians of 9,574 Han characters into a single gzip-compressed UTF-8 JSON object, [strokes.bin](vendor/strokes.bin). Each character maps to an array containing the strokes and medians. The modified data is freely available under the [Arphic Public License](vendor/ARPHICPL.TXT), without warranty. The notice is in the decompressed file. Run `node -e "console.log(require('node:zlib').gunzipSync(require('node:fs').readFileSync('vendor/strokes.bin')).toString())"` to inspect the full data.
- [Latin outlines](vendor/latin.json) are the unmodified Helvetiker Bold typeface JSON distributed with Three.js in examples/fonts. See the bundled [Magenta license](vendor/LATIN-LICENSE.txt).
- The project responds to Wendystar0628's [AE-style motion editor brief](https://github.com/Wendystar0628/AI-All-Round-Bench/blob/4731f58f5000a560d8c518aa84dc560a389ec08b/topics/十项全能/题面/复杂交互应用/AE风味动效设计编辑器.md). The brief and reference screenshots are excluded. I built the interface, demo, geometry pipeline, procedural surfaces, effects and synthesizer for this project.

## 中文

中文笔画来自文鼎字型、Make Me a Hanzi 与 Hanzi Writer Data。2026 年 12 月 19 日将 9,574 个汉字的笔画轮廓及中心线重新打包，按随附的文鼎公共许可证免费提供，无担保。拉丁字形沿用 Three.js 附带的 Helvetiker Bold 数据。上述链接列出各项来源和随附许可。仓库只包含本项目成品与说明。
