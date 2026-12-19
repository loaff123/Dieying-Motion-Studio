# Dieying Motion Studio · 叠影

[Open the editor](https://loaff123.github.io/Dieying-Motion-Studio/) · [中文版](https://loaff123.github.io/Dieying-Motion-Studio/?lang=zh) · [中文操作说明](GUIDE.zh-CN.md) · [Verification / 验收记录](VERIFICATION.md) · [Credits](CREDITS.md)

The hammer falls eight seconds into a 15-second animation. Change 龙 to 回 in the text field on the right, then scrub past the impact. The letter is rebuilt from its strokes, so the bevels, shadows and sparks follow the new outline.

I built this as a desktop browser editor. It opens in English. Use **English / 中文** in the top bar to change the interface without reloading the project. The artwork, your layer names and any expressions you save stay intact. The opening scene is an editable [project file](demo.json). All geometry, lighting, simulation and sound are generated in the browser.

## Try it

1. Open the editor in desktop Chrome with WebGL 2 enabled. Press Space to play. The first load includes about 12 MB of Chinese stroke data.
2. Click **Hammer control** above the canvas to jump to impact. Drag the diamond on the **Hammer control** timeline row to move the hammer, deformation, spark burst and sound together. Select that row to edit **Force %**.
3. **Save** downloads a JSON file. **Open** loads it again. Your edits stay on your device. Save before refreshing.
4. Choose **New** to start empty. Add a layer from the left, enable the stopwatch beside a property, scrub ahead, then edit the value to create a second key. Use **Curve** to adjust timing or **Nodes** to reroute geometry.

## Run locally

Download the repository and open **启动动效编辑器.cmd** on Windows with Node.js and Chrome installed. Alternatively, run `node server.cjs --no-open` from the project root and open the loopback URL printed in the terminal. No package installation or build step is needed. The site can also be served directly from a static subdirectory.

[Core and expressions](src/core.js) · [Geometry](src/geometry.js) · [Particles](src/particles.js) · [WebGL compositor](src/render.js) · [Audio](src/audio.js) · [Editing](src/app.js)

The frame API steps through the built-in project with the whole editor visible. It supports 3 and 60 fps. Capture and encoding are up to the caller. See [verification and limitations](VERIFICATION.md) for a reproducible test.

---

## 中文

锤头在第 8 秒落下。把右侧的「龙」换成「回」，再拖过击打点，可以看到笔画、孔洞、倒角、投影和火星跟着变化。打开时载入的是一份 15 秒的[可编辑工程](demo.json)。

- [直接打开中文版](https://loaff123.github.io/Dieying-Motion-Studio/?lang=zh)，或用左上角的「English / 中文」切换界面。切换时保留编辑状态、源文字和表达式。
- 点击画布上方的「锤击控制」定位落锤。拖动时间轴上同名图层的菱形，锤头、形变、火星和锤音会一起移动。选中该行可以调整力度。
- 点「保存工程」下载 JSON 文件，点「打开」继续编辑。刷新会重新载入示例，请先保存。
- 点「新建」可以从空白合成开始。添加图层，点属性旁的秒表，再拖动标尺到另一时刻修改数值，就能记录关键帧。

建议使用开启 WebGL 2 的桌面 Chrome。首次载入包含约 12 MB 的汉字笔画数据。离线使用时下载整个仓库，在装有 Node.js 和 Chrome 的 Windows 上双击「启动动效编辑器.cmd」，或运行 `node server.cjs --no-open` 后打开终端显示的本机地址。

[操作说明](GUIDE.zh-CN.md)介绍了钢笔、图钉、表达式、预合成和锻字工程。[验收记录](VERIFICATION.md)列出实测结果与已知限制。
