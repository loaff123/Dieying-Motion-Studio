# Verification · 验收记录

## Local run on 19 December 2026

Chrome 159.0.8154.108 on Windows used WebGL 2 through ANGLE on an RTX 5070. The checks used a clean Chrome profile, scripted mouse and keyboard input, direct renderer checks and the public frame API. The desktop checks used 1366 × 768 and 1600 × 900. A 3840 × 2160 check sampled frame 503 at 60 fps with the whole editor visible. The canvas occupied 2155 × 1212 pixels in that layout.

The loopback server started on a free port and opened Chrome. All required files came from the same origin. The frame test blocked requests to other origins. The Node entry point and the Windows command wrapper both started the editor. The wrapper opened a new loopback port in Chrome.

| Check | Observed result |
| --- | --- |
| Frame runs | Only `demo`. 45 frames at 3 fps and 900 at 60 fps, all 945 sampled. |
| Shared times | 45/45 matched by SHA-256 of canvas RGBA, timecode, playhead position, inspector values and audio envelope. No tolerance applied. |
| Seeking | 9 additional requests per rate, including backwards jumps, repeats and the impact. All 18 matched the corresponding baseline and stayed fixed after a delay. |
| End | Edited the source text after returning to the normal editor. |
| Editing | Changed 龙 to 回 and 鼎, moved the hit to 8.5 s, undid and redid the move. Reloaded at 8.8 s with matching canvas and clock. Changing strength to 45 changed the frame and undo restored it. |
| Graph | Tested output branching, rejected type mismatch and cycle, disconnection, repair and undo. |
| Sound | Web Audio entered the running state. Starting at 7.5 s scheduled the metal transient 0.5 s later. A tap on the master bus measured RMS around 0.0115 before impact and 0.0876 just after. Hardware output latency was not measured. |
| New project | Constructed a five-second ring animation with a parent, boolean hole, space and time handles and two instances. The tested anchor, parenting and precomposition changes preserved the sampled image. Undo, redo and time remapping worked. Reloaded JSON and the sampled image matched. |
| Picking | Clicks through the middle of 回 selected the lower layer both before and after turning the text into a precomposition. |
| Additional tests | 19 checks covered transform preservation, spatial speed, expressions, boolean results, compositing, shutter sampling, deformation, glyph holes, particles and procedural distribution. |

### Browser checks

In a signed-out Chrome session I opened the public repository, checked the ten internal links in the README and followed the link to GitHub Pages. After refreshing the editor I changed the glyph twice, dragged the playhead, moved the strike to 8.5 seconds, saved the project, edited it again and reopened the saved file. The canvas and clock matched the saved state at 8.8 seconds. There were no failed resource requests or console errors.

A separate browser test enabled motion blur in both the composition and the layer, verified that the moving shape changed and checked that undo restored the original image. It also toggled the open-path checkbox after converting the shape to a path.

### Reproduce the frame comparison

Open the editor, keep the viewport fixed and run this in the browser console. It checks the canvas and selected UI state, without encoding a movie. Full browser screenshots and different GPUs can vary.

```js
const api = window.videoExport
const baseline = []
async function readFrame(i) {
  await api.frame(i)
  const q = s => document.querySelector(s)
  const c = q('#screen')
  const gl = c.getContext('webgl2')
  const rgba = new Uint8Array(c.width * c.height * 4)
  gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
  const digest = await crypto.subtle.digest('SHA-256', rgba)
  return JSON.stringify([
    ...new Uint8Array(digest), q('#clock').textContent, q('#needle').style.left,
    q('#meter').value, ...Array.from(document.querySelectorAll('#props [data-p]'), e => e.value)
  ])
}
try {
  for (const fps of [3, 60]) {
    const { frames } = await api.begin('demo', { fps })
    console.assert(frames === 15 * fps)
    for (let i = 0; i < frames; i++) {
      if (fps === 3) baseline.push(await readFrame(i))
      else if (i % 20 === 0) console.assert(await readFrame(i) === baseline[i / 20], i)
      else await api.frame(i)
    }
    for (const k of [26,25,24,4,25,0,44,24,24]) {
      console.assert(await readFrame(k * fps / 3) === baseline[k], fps, k)
    }
  }
} finally {
  api.end()
}
```

## 中文自检

按[操作说明](GUIDE.zh-CN.md)复现双工程测试。下面按八个方向区分实测范围与限制，未组织独立用户盲测。

| 方向 | 已通过的检查 | 部分实现或未测 |
| --- | --- | --- |
| 时间轴、曲线与表达式 | 改时、拖曲线手柄、跨层延时、循环回退、拒绝任意代码及 pingpong。直线时间沿一段弯曲轨迹采样 40 个间隔，最长与最短位移比约 1.003。 | 长度采用数值近似。速度曲线可读和移帧，斜率手柄在值曲线中编辑。表达式为受限子集。 |
| 图形、文字与程序几何 | 三种布尔结果可区分，汉字孔洞、多字符、换字、节点分布、分支、循环和端口检查通过。 | 形变需要轮廓与点的次序一致。书写用中线和分段裁切近似，极复杂交叠笔画、自交路径及全部字形未逐个检查。按词以空白划分。 |
| 合成、预合成与运动模糊 | 蒙版反转、Alpha 遮罩、调整模糊、快门差异、双实例与时间重映射通过。 | 运动模糊取六个子样本。预合成会保留外部父级的变换副本，跨组合成的灯光、表达式、遮罩依赖和非连续选层并非全部自动迁移。子合成音频不嵌套混音。 |
| 三维场景与渲染 | 确认 WebGL 2、挤出侧壁、孔洞投影、材质、变形和点选。检查桌面与 4K 布局。 | 连续的普通三维图层共享深度。单独应用效果、蒙版、非正常混合或插入二维层会分隔深度组。透明排序、景深、阴影分辨率和极端倒角有限。 |
| 粒子与碰撞 | 换字、改力度、击打后的变形表面发射、反弹、拖尾及跳帧一致性。 | 以 30 Hz 固定步长积分并做帧间外推。用线段与网格求交，按相邻网格估算表面速度。高速、薄面和拓扑突变可能漏碰。首次远跳会补算。 |
| 编辑操作与工程一致性 | 锚点、换父级、撤销重做、两个工程存取、联动帧和透明点击通过。 | 只验证了所述工程与时间点。极端父级缩放、强透视下的手柄以及大工程内存上限未系统测试。 |
| 界面设计 | 中文桌面界面、缩放、检查器和各面板在 Chrome 中实测。 | 未测试手机、其他浏览器和无障碍读屏。 |
| 示例动画 | 15 秒四阶段，动态锤击、声音、画布和时间轴同步。完整取样 45 + 900 帧，45 个共同时间点及 18 次跳帧全部一致。 | 逐帧模式静音，音频状态以包络显示。没有测量扬声器延迟。渲染负荷高时正常播放会跳过部分显示帧。 |

逐帧比较针对同机、固定视口下的画布 RGBA 和指定界面状态。4K 只抽检了整页，未在 4K 重跑全部 945 帧。
