import { tr, zh, setLanguage, displayName, expressionNames } from './i18n.js'
import {
  T,
  V,
  M,
  clamp,
  rad,
  uid,
  copy,
  comp,
  layer,
  labels,
  by,
  active,
  at,
  val,
  feed,
  sample,
  put,
  key,
  world,
  base,
  reparent,
  errors,
  ports,
  connect,
  graph,
} from './core.js'
import { canvas, render, opaqueAt, hits, camera, flat, cameras } from './render.js'
import { paths, han, contours } from './geometry.js'
import { invalidate } from './particles.js'
import { unlock, startSound, elapsed, silence, level } from './audio.js'
import { $, $$, B, icon, options, grow, sep, esc, toast, colors, fx, names, timecode } from './ui.js?v=2'
let P,
  C,
  L,
  t = 0,
  tool = 'pick',
  tab = 'timeline',
  zoom = 1,
  grid = false,
  helpers = false,
  mute = false,
  snap = true,
  loop = true,
  playing = false,
  exporting = false,
  preview = '适合',
  prop = 'position',
  component = 0,
  speed = false,
  openRows = new Set(),
  selected = new Set(),
  clipboard = [],
  nodeSel = new Set(),
  wire,
  pen = [],
  undo = [],
  redo = [],
  before,
  edit,
  stored,
  group = null,
  pan = [0, 0]
const demo = await fetch('./demo.json').then((r) => r.json()),
  editor = $('#editor'),
  overlay = $('#overlay'),
  view = $('#view'),
  modal = $('#modal'),
  props = $('#props')
const time = () => timecode(t, C.fps),
  chosen = () => C.layers.filter((l) => P.selection.includes(l.id)),
  allKeys = () =>
    C.layers.flatMap((l) => Object.entries(l.k).flatMap(([p, ks]) => ks.map((k) => ({ k, p, l }))))
const textTime = (x) => Number(x.toFixed(3)),
  zoomUI = () => parseFloat(getComputedStyle(document.body).zoom) || 1
function snapshot() {
  P.time = t
  return JSON.stringify(P)
}
function begin() {
  if (!before) before = snapshot()
}
function commit() {
  if (before && before !== snapshot()) {
    undo.push(before)
    if (undo.length > 90) undo.shift()
    redo = []
  }
  before = null
  edit = null
}
function change(fn) {
  stop()
  begin()
  try {
    fn()
    commit()
    invalidate()
    refresh()
  } catch (e) {
    if (before) {
      let s = before
      before = null
      restore(JSON.parse(s))
    }
    toast(e.message)
  }
}
function restore(data, reset = false) {
  stop()
  P = data
  C = P.comps.find((c) => c.id === P.current) || P.comps[0]
  t = clamp(P.time || 0, 0, C.d)
  L = by(C, P.selection[0])
  selected.clear()
  nodeSel.clear()
  group = null
  wire = null
  pen = []
  edit = null
  before = null
  if (reset) {
    tab = 'timeline'
    prop = 'position'
    helpers = false
    tool = 'pick'
    zoom = 1
    openRows.clear()
    pan = [0, 0]
    preview = '适合'
  }
  invalidate()
  refresh()
}
function history(a, b) {
  if (!a.length) return toast('没有更多历史记录')
  b.push(snapshot())
  restore(JSON.parse(a.pop()))
}
function select(id, multi = false) {
  P.selection = multi
    ? P.selection.includes(id)
      ? P.selection.filter((x) => x !== id)
      : [id, ...P.selection]
    : id
      ? [id]
      : []
  L = by(C, P.selection[0])
  selected.clear()
  prop = Object.keys(L?.k || {})[0] || 'position'
  component = 0
  helpers = true
  props.scrollTop = 0
}
function switchComp(c) {
  C = c
  P.current = c.id
  t = 0
  select(c.layers[0]?.id)
  tab = 'timeline'
  group = null
  pan = [0, 0]
  preview = '适合'
  zoom = 1
}
function add(type, opts = {}) {
  let l = layer(C, type, opts)
  select(l.id)
  tab = 'timeline'
  editor.scrollTop = 0
  return l
}
$('#languages').addEventListener('click', (event) => {
  const link = event.target.closest('a')
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  if (exporting || link.lang === document.documentElement.lang) return
  const nodeType = $('#nodeType')?.value
  const scroll = [editor, props, $('#project')].map(el => [el, el.scrollLeft, el.scrollTop])
  $('#toast').hidden = true
  setLanguage(link.lang)
  refresh()
  if (nodeType) $('#nodeType').value = nodeType
  for (const [el, x, y] of scroll) el.scrollTo(x, y)
})

const action = (a, b) => B(a, '', a, b)
function toolbar() {
  $('#filebar').innerHTML =
    B('new', '新建', 'new') +
    B('open', '打开', 'open') +
    B('demo', '示例') +
    sep +
    action('undo', '撤销 · Ctrl Z') +
    action('redo', '重做 · Ctrl Shift Z')
  $('#tools').innerHTML = Object.entries({
    pick: '选择 V',
    anchor: '锚点 Y',
    rotate: '旋转 R',
    scale: '缩放 S',
    shape: '绘制矩形',
    ellipse: '绘制椭圆',
    pen: '钢笔 P · 回车完成，点首点闭合',
    text: '添加文字 T',
    pin: '放置图钉',
  })
    .map(([k, v], i) => (i === 4 ? sep : '') + B('tool:' + k, '', k, v, tool === k))
    .join('')
  $('#actions').innerHTML =
    B('help', '操作指南') +
    sep +
    B('settings', '合成设置', 'adjust') +
    B('save', '保存工程', 'save', '保存工程 · Ctrl S').replace('class=""', 'class="primary"')
  $('#addComp').innerHTML = B('comp', '', 'new', '新建合成')
  $('#objects').innerHTML = Object.entries(labels)
    .filter(([k]) => k !== 'pre')
    .map(([k, n]) => B('add:' + k, n, k))
    .join('')
  $('#effects').innerHTML = fx
    .map((n, i) => B('fx:' + n, n, ['ellipse', 'particles', 'copy', 'adjust'][i]))
    .join('')
  $('#project').innerHTML =
    '<div class="card"><canvas width="160" height="90" id="thumb"></canvas><div style="min-width:0;overflow:hidden">' +
    esc(displayName(C)) +
    '<br><small>' +
    C.w +
    ' × ' +
    C.h +
    '<br>' +
    C.fps +
    ' fps · ' +
    C.d +
    ' s</small></div></div>' +
    P.comps
      .map(
        (c) =>
          '<div class="row">' +
          B('switch:' + c.id, displayName(c), 'pre', displayName(c), c === C) +
          (C !== c ? B('instance:' + c.id, '', 'new', '插入预合成实例') : '') +
          '</div>',
      )
      .join('')
  const cues = C.layers
    .filter((x) => x.k.cue?.length)
    .map((x) => B('jumpCue:' + x.id, displayName(x) + '　' + textTime(x.k.cue[0].t) + ' s', 'key', '跳转至联动帧'))
    .join('')
  $('#stagebar').innerHTML =
    icon('pre') +
    '　' +
    esc(displayName(C)) +
    sep +
    cues +
    grow +
    '<small>WebGL 2　·　' +
    C.w +
    ' × ' +
    C.h +
    '</small>' +
    sep +
    B('grid', '', 'grid', '网格', grid) +
    B('helpers', '', 'anchor', '图层控件', helpers)
  $('#transport').innerHTML =
    '<select id="zoom" aria-label="' + (zh ? '视图缩放' : 'View zoom') + '">' +
    options(['适合', '50%', '75%', '100%', '150%', '200%'], preview) +
    '</select>' +
    B('fit', '', 'scale', '复位视图') +
    '<div class="center">' +
    action('prev', '上个关键帧 J') +
    action('left', '上一帧') +
    B('play', '', playing ? 'pause' : 'play', '空格播放或暂停') +
    action('right', '下一帧') +
    action('next', '下个关键帧 K') +
    B('loop', '', 'loop', '循环工作区', loop) +
    '</div>' +
    grow +
    '<meter id="meter" title="' + tr('音色包络') + '" min="0" max="100"></meter>' +
    B('mute', '', mute ? 'mute' : 'audio', '声音') +
    '<small id="tc"></small>'
}
function refresh() {
  L = by(C, P.selection[0])
  toolbar()
  inspect()
  bottom()
  fit()
  paint()
}
function fit() {
  let f = $('#frame'),
    z = zoomUI(),
    k =
      preview === '适合'
        ? Math.min((view.clientWidth - 32) / C.w, (view.clientHeight - 26) / C.h)
        : parseFloat(preview) / 100
  f.style.width = C.w * k + 'px'
  f.style.height = C.h * k + 'px'
  f.style.transform = 'translate(' + pan[0] / z + 'px,' + pan[1] / z + 'px)'
}
function paint() {
  try {
    render(P, C, t)
  } catch (e) {
    errors.add((zh ? '无法绘制 ' : 'Render failed · ') + tr(e.message))
    console.error(e)
  }
  $('#thumb')?.getContext('2d').drawImage(canvas, 0, 0, 160, 90)
  $('#tc').textContent = time()
  $('#meter').value = level(C, t)
  $('#empty').innerHTML = C.layers.length
    ? ''
    : (zh
        ? '空白合成<br><small>使用上方绘图工具，或从左侧添加图层</small><br><br>'
        : 'Empty composition<br><small>Draw with a tool above or add a layer from the left.</small><br><br>') +
      B('add:text', '添加文字', 'text') +
      B('add:shape', '添加形状', 'shape')
  if ($('#clock')) $('#clock').textContent = time()
  $('#meter').style.setProperty('--level', Math.min(100, level(C, t) * 2.25) + '%')
  if ($('#needle')) $('#needle').style.left = 'calc(var(--track) + (100% - var(--track)) * ' + t / C.d + ')'
  if (tab === 'curve') curve()
  if (tab === 'nodes') nodeValues()
  if (L) {
    let o = at(C, L, t)
    for (let el of $$('#props [data-p]')) {
      if (el === document.activeElement || el.type === 'checkbox' || el.tagName === 'SELECT') continue
      let v = el.dataset.p === 'name' ? displayName(o) : o[el.dataset.p]
      if (el.dataset.i != null) v = v?.[el.dataset.i]
      if (typeof v === 'number') el.value = textTime(v)
      else if (v != null) el.value = v
    }
    for (let el of $$('#props [data-act^="key:"]'))
      el.classList.toggle('on', !!L.k[el.dataset.act.slice(4)]?.some((k) => Math.abs(k.t - t) < 1e-5))
  }
  guides()
  $('#warn').textContent = [...errors].map(tr).join(' · ')
}
function seek(x) {
  t = clamp(x, 0, Math.max(0, C.d - 1 / C.fps))
  if (playing) startSound(C, t, mute)
  paint()
}
function stop() {
  if (!playing) return
  playing = false
  silence()
  let b = $('[data-act="play"]')
  if (b) b.innerHTML = icon('play')
}
function play() {
  if (playing) {
    stop()
    paint()
    return
  }
  if (t < C.start || t >= C.end) t = C.start
  playing = true
  startSound(C, t, mute)
  $('[data-act="play"]').innerHTML = icon('pause')
  function tick() {
    if (!playing || exporting) return
    t = elapsed()
    if (t >= C.end) {
      if (!loop) {
        t = C.end - 1 / C.fps
        stop()
      } else {
        t = C.start
        startSound(C, t, mute)
      }
    }
    paint()
    if (playing) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
function dialog(title, html, fn) {
  modal.innerHTML =
    '<form><h3 id="dialogTitle">' +
    esc(tr(title)) +
    '</h3>' +
    html +
    '<div class="end">' +
    B('close', '取消') +
    '<button class="primary">' + tr('确定') + '</button></div></form>'
  for (const input of modal.querySelectorAll('input,textarea')) {
    if (!input.hasAttribute('aria-label')) input.setAttribute('aria-labelledby', 'dialogTitle')
  }
  modal.showModal()
  modal.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    let data = Object.fromEntries(new FormData(e.target))
    try {
      fn(data)
      modal.close()
    } catch (e) {
      toast(e.message)
    }
  }
}
function settings(mode) {
  let c =
    mode === 'settings'
      ? C
      : comp(tr('合成') + ' ' + String(mode === 'new' ? 1 : P.comps.length + 1).padStart(2, '0'))
  let fields = {
    name: '合成名',
    w: '宽度',
    h: '高度',
    fps: '帧率',
    d: '时长 s',
    start: '工作区起点',
    end: '工作区终点',
    shutter: '快门角度',
    phase: '快门相位',
  }
  dialog(
    { new: '新建工程', comp: '新建合成', settings: '合成设置' }[mode],
    Object.entries(fields)
      .map(
        ([p, n]) =>
          '<div class="row"><label>' +
          tr(n) +
          '</label><input required aria-label="' + tr(n) + '" name="' +
          p +
          '" value="' +
          esc(p === 'name' ? displayName(c) : c[p]) +
          '" type="' +
          (p === 'name' ? 'text' : 'number') +
          '" step="any"></div>',
      )
      .join('') +
      '<div class="row"><label>' + tr('运动模糊') + '</label><input name="blur" aria-label="' + tr('运动模糊') + '" type="checkbox" ' +
      (c.blur ? 'checked' : '') +
      '></div>',
    (d) => {
      if (+d.w < 16 || +d.h < 16 || +d.d <= 0 || +d.fps < 1 || +d.fps > 240)
        throw Error('请检查尺寸、时长和帧率')
      change(() => {
        if (+d.end === c.end && c.end === c.d) d.end = d.d
        let prev = c.d
        if (d.name !== displayName(c)) c.name = d.name
        for (let p in fields) if (p !== 'name') c[p] = +d[p]
        c.end = clamp(c.end, 0.001, c.d)
        c.start = clamp(c.start, 0, c.end - 0.001)
        c.blur = !!d.blur
        for (let l of c.layers) if (l.end === prev) l.end = c.d
        if (mode === 'new') P.comps = [c]
        if (mode === 'comp') P.comps.push(c)
        if (mode !== 'settings') switchComp(c)
        t = Math.min(t, c.d)
      })
    },
  )
}
function save() {
  let a = document.createElement('a')
  a.download = displayName(C) + '.dieying.json'
  a.href = URL.createObjectURL(new Blob([snapshot()], { type: 'application/json' }))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
  toast('已导出可编辑工程')
}
function validateProject(data) {
  const safeId = (x) =>
    typeof x === 'string' &&
    /^[a-zA-Z0-9_-]{1,80}$/.test(x) &&
    !['constructor', 'prototype', '__proto__'].includes(x)
  function verify(ok) {
    if (!ok) throw Error('工程结构或引用无效')
  }
  for (let c of data.comps) {
    verify(
      safeId(c.id) &&
        Number.isFinite(c.w) &&
        Number.isFinite(c.h) &&
        Number.isFinite(c.fps) &&
        Number.isFinite(c.d) &&
        c.fps > 0,
    )
    for (let n of c.nodes) {
      verify(
        safeId(n.id) &&
          Object.hasOwn(ports, n.kind) &&
          Number.isFinite(n.x) &&
          Number.isFinite(n.y) &&
          Array.isArray(n.inputs),
      )
      if (n.group) n.groupColor = '#695b9d'
    }
    for (let l of c.layers) {
      verify(safeId(l.id) && typeof l.name === 'string' && typeof l.type === 'string')
      for (let p of [...Object.keys(l.k), ...Object.keys(l.e)])
        verify(
          safeId(p) &&
            Object.hasOwn(l, p) &&
            !['id', 'type', 'parent', 'name', 'k', 'e', 'pins', 'masks', 'fx', 'ops'].includes(p),
        )
      for (let arr of Object.values(l.k))
        verify(Array.isArray(arr) && arr.every((x) => Number.isFinite(x.t)))
      for (let expr of Object.values(l.e)) verify(typeof expr === 'string')
      for (let x of [...l.pins, ...l.ops, ...l.masks, ...l.fx]) verify(safeId(x.id))
      let seen = new Set()
      for (let a = l; a; a = by(c, a.parent)) {
        verify(!seen.has(a))
        seen.add(a)
      }
    }
    let visited = new Set()
    function visit(n, path) {
      if (!n || visited.has(n)) return
      verify(!path.includes(n))
      for (let id of n.inputs)
        visit(
          c.nodes.find((x) => x.id === id),
          [...path, n],
        )
      visited.add(n)
    }
    c.nodes.forEach((n) => visit(n, []))
  }
}
$('#file').onchange = async (e) => {
  let f = e.target.files[0]
  if (!f) return
  try {
    let data = JSON.parse(await f.text())
    validateProject(data)
    if (
      data.version !== 1 ||
      !Array.isArray(data.comps) ||
      !data.comps.length ||
      !data.comps.every(
        (c) =>
          c.d > 0 &&
          c.h > 0 &&
          c.w > 0 &&
          Array.isArray(c.layers) &&
          c.layers.every((l) => Object.hasOwn(labels, l.type) && /^[a-z0-9-]+$/i.test(l.id) && l.k && l.e),
      )
    )
      throw Error('无法识别此工程')
    let old = snapshot()
    try {
      restore(data, true)
      undo.push(old)
      redo = []
      toast((zh ? '已载入 ' : 'Opened ') + displayName(C))
    } catch (e) {
      restore(JSON.parse(old), true)
      throw e
    }
  } catch (err) {
    toast((zh ? '打开失败 · ' : 'Open failed · ') + tr(err.message))
  }
  e.target.value = ''
}
const unfolded = new Map()
function layerList(except, filter = () => true) {
  return [['', tr('无')], ...C.layers.filter((l) => l !== except && filter(l)).map((l) => [l.id, displayName(l)])]
}
function inspect() {
  $('#propbar').innerHTML =
    tr('属性') +
    grow +
    (L
      ? '<small>' +
        esc(tr(labels[L.type])) +
        '</small>' +
        sep +
        action('copy', '复制图层 Ctrl D') +
        action('trash', '删除图层')
      : '')
  if (!L) {
    props.innerHTML =
      '<div class="block muted">' +
      (zh ? '未选择图层<br>在画布或时间轴中选择一个对象。' : 'No layer selected<br>Select a layer on the canvas or timeline.') +
      '<br><br>' +
      B('settings', '编辑合成', 'adjust') +
      '</div>'
    return
  }
  if (P.selection.length > 1) {
    props.innerHTML =
      '<div class="block">' +
      (zh ? '已选择 ' + P.selection.length + ' 个图层' : P.selection.length + ' layers selected') +
      '<br>' +
      B('pre', '预合成', 'pre') +
      B('clear', '取消选择') +
      '</div>'
    return
  }
  let o = at(C, L, t),
    type = o.type,
    list = layerList(L),
    geom = layerList(L, (l) => ['text', 'solid', 'shape'].includes(l.type))
  if (type === 'particles') {
    o.source = feed(C, L, '发射')?.id
    o.collider = feed(C, L, '碰撞')?.id
  }
  let choices = {
    parent: list,
    matte: list,
    source: geom,
    collider: geom,
    ref: P.comps.filter((c) => c !== C).map((c) => [c.id, displayName(c)]),
    targetId: geom,
    particleId: layerList(L, (l) => l.type === 'particles'),
    blend: ['正常', '相加', '滤色', '正片叠底', '叠加'],
    matteMode: ['Alpha', '亮度', 'Alpha 反转', '亮度反转'],
    shape: ['矩形', '椭圆', '路径'],
    texture: ['无', '锻纹', '星盘'],
    align: ['居中', '左齐', '右齐'],
    unit: ['字符', '词', '行'],
    kind: {
      light: ['平行光', '点光'],
      particles: ['表面', '曲线', '点'],
      field: ['距离', '噪声', '旋涡'],
      sound: ['钟鸣', '弦音', '锻击', '气流'],
    }[type],
  }
  function row(p, n = names[p] || p) {
    n = tr(n)
    let v = ['blur', 'open'].includes(p) ? Boolean(o[p]) : o[p],
      attr = 'data-p="' + esc(p) + '" aria-label="' + esc(n) + '"',
      anim =
        !['start', 'end', 'name', 'text', 'interval'].includes(p) && !choices[p] && typeof v !== 'boolean'
    let input = (v, i) =>
      '<input ' +
      attr +
      (i != null ? ' data-i="' + i + '" title="' + 'XYZ'[i] + '"' : '') +
      ' type="' +
      (typeof v === 'number'
        ? 'number" step="any'
        : String(v).startsWith('#') && p !== 'name'
          ? 'color'
          : 'text') +
      '" value="' +
      esc(typeof v === 'number' ? textTime(v) : v) +
      '">'
    let el = choices[p]
      ? '<select ' + attr + '>' + options(choices[p], v || '') + '</select>'
      : typeof v === 'boolean'
        ? '<input type="checkbox" ' + attr + (v ? ' checked' : '') + '>'
        : p === 'paths'
          ? B('morph', '记录形态')
          : Array.isArray(v)
            ? v.map(input).join('')
            : input(v)
    if (p === 'text') return '<textarea rows="1" ' + attr + '>' + esc(v) + '</textarea>'
    return (
      '<div class="row">' +
      (anim ? B('anim:' + p, '', 'clock', '开关动画', !!o.k[p]) : '') +
      '<label class="' +
      (prop === p ? 'active' : '') +
      '" data-act="prop:' +
      esc(p) +
      '" title="' +
      esc(p) +
      '">' +
      esc(n) +
      '</label><div class="vals">' +
      el +
      '</div>' +
      (anim
        ? B('key:' + p, '', 'key', '添加或移除关键帧') +
          (p === 'paths' ? '' : B('expr:' + p, 'ƒx', '', '表达式', !!o.e[p]))
        : '') +
      '</div>'
    )
  }
  let rows = (s) =>
    s
      .split(' ')
      .map((p) => row(p))
      .join('')
  function section(name, s, show = false) {
    return (
      '<details data-section="' + esc(name) + '" ' +
      ((unfolded.get(type + name) ?? show) ? 'open' : '') +
      '><summary>' +
      tr(name) +
      '</summary>' +
      s +
      '</details>'
    )
  }
  let html =
    '<div class="block"><div class="row">' +
    icon(type) +
    '<input data-p="name" aria-label="' + tr('名称') + '" value="' +
    esc(displayName(o)) +
    '">' +
    B('up', '↑', '', '上移') +
    B('down', '↓', '', '下移') +
    '</div></div>'
  if (type === 'text') {
    html += section(
      '文字',
      rows('text size write spacing leading align') +
        B('charset', '楷体笔画 · 9,574 字　↗', '', '查询字库'),
      true,
    )
    html += section('文字动画器', rows('unit from to offset soft shift spin zoom fade'))
  }
  if (['shape', 'solid'].includes(type))
    html += section(
      '轮廓',
      rows('shape width height corner source') +
        (o.shape === '路径' ? rows('open paths') + B('hole', '追加轮廓') : '') +
        B('path', '转可编辑路径'),
      true,
    )
  if (['text', 'shape', 'solid'].includes(type)) {
    html += section(
      '外观与挤出',
      rows('color three depth bevel metal rough glow texture amount fill stroke ink cast receive') +
        (type === 'text' ? B('outline', '生成关联实体', 'solid') + B('path', '转为路径副本') : ''),
      true,
    )
    html += section(
      '变形与图钉',
      rows('bend twist') +
        B('tool:pin', '在画布放置图钉', 'pin') +
        o.pins
          .map(
            (pin, i) =>
              row(pin.id, tr('位置') + ' ' + (i + 1)) +
              row(pin.id + 'rot', '旋转') +
              row(pin.id + 'scale', '缩放') +
              B('remove:pins:' + i, '删除图钉'),
          )
          .join(''),
    )
    html += section(
      '形状操作',
      ['修剪', '重复', '并集', '差集', '交集'].map((x) => B('op:' + x, x, 'new')).join('') +
        o.ops
          .map(
            (a, i) =>
              sub(a, i, 'ops') +
              row(a.id, a.kind === '修剪' ? '进度 %' : a.kind === '重复' ? '数量' : '横向偏移') +
              (a.kind === '重复'
                ? row(a.id + 'move', '步距')
                : a.target !== undefined
                  ? '<select aria-label="' + tr('目标点') + '" data-target="' + i + '">' + options(geom, a.target) + '</select>'
                  : ''),
          )
          .join(''),
    )
  }
  if (type === 'null')
    html += section(
      '控制器',
      row('power', '力度 %') + rows('cue') + B('cue', '移动联动时刻', 'clock'),
      true,
    )
  if (type === 'light') html += section('照明', rows('kind color power target cast'), true)
  if (type === 'camera') html += section('镜头', rows('target fov focus aperture'), true)
  if (type === 'field')
    html += section('空间场', rows('kind radius power direction frequency targetId particleId'), true)
  if (type === 'sound') html += section('合成器', rows('kind volume pitch decay interval'), true)
  if (type === 'pre')
    html += section(
      '预合成',
      rows('ref remap') + B('map', '启用时间重映射') + B('switch:' + o.ref, '进入合成'),
      true,
    )
  if (type === 'particles') {
    html += section(
      '发射器',
      rows('kind source radius rate speed spread life seed') +
        o.emitters
          .map(
            (id, i) =>
              '<div class="row"><select aria-label="' + tr('发射器') + '" data-emitter="' +
              i +
              '">' +
              options(geom, id) +
              '</select>' +
              B('remove:emitters:' + i, '', 'trash') +
              '</div>',
          )
          .join('') +
        B('emitter', '添加发射源', 'new'),
      true,
    )
    html +=
      section(
        '寿命与拖尾',
        row('size', '初始大小') + rows('finalSize color finalColor trail trailWidth'),
        true,
      ) +
      section(
        '动力与碰撞',
        rows('gravity drag force pull collider bounce friction hitColor secondary'),
        true,
      )
  }
  html += section('变换', rows('position anchor scale rotation rx ry opacity parent'), true)
  html += section('图层与时间', rows('start end blend blur matte matteMode'), true)
  function sub(a, i, list) {
    return (
      '<div class="sub"><div class="row">' +
      esc(tr(a.kind)) +
      grow +
      B('order:' + list + ':' + i + ':-1', '↑', '', '上移') +
      B('order:' + list + ':' + i + ':1', '↓', '', '下移') +
      B('remove:' + list + ':' + i, '', 'trash') +
      '</div></div>'
    )
  }
  html += section(
    '蒙版',
    ['矩形', '椭圆', '路径'].map((k) => B('mask:' + k, k, 'new')).join('') +
      o.masks
        .map(
          (a, i) =>
            sub(a, i, 'masks') +
            row(a.id + 'soft', '羽化') +
            B('invert:' + i, '反转', '', '反转', a.invert) +
            B('editmask:' + i, '编辑路径') +
            B('maskkey:' + i, '记录形态', 'key'),
        )
        .join(''),
    !!o.masks.length,
  )
  html += section(
    '效果',
    o.fx
      .map(
        (a, i) =>
          sub(a, i, 'fx') +
          row(a.id, a.kind === '色相饱和度' ? '色相' : '半径') +
          ['power', 'move', 'color', 'threshold', 'sat', 'light']
            .filter((b) => o[a.id + b] != null)
            .map((b) =>
              row(
                a.id + b,
                {
                  power: '强度 %',
                  move: '偏移',
                  color: '颜色',
                  threshold: '阈值',
                  sat: '饱和度',
                  light: '亮度',
                }[b],
              ),
            )
            .join(''),
      )
      .join('') + (zh ? '<small>从左侧效果库添加</small>' : '<small>Add effects from the left panel.</small>'),
    true,
  )
  html += section(
    '节点参数',
    C.nodes
      .filter((n) => n.layer === o.id && o[n.id] !== undefined)
      .map((n) => row(n.id, n.kind))
      .join('') || (zh ? '<small>选择节点中的参数图层</small>' : '<small>Select a layer linked to a parameter node.</small>'),
    true,
  )
  props.innerHTML = html
  for (let d of $$('#props details'))
    d.ontoggle = () => unfolded.set(type + d.dataset.section, d.open)
  if (o.lock) {
    for (let x of $$('#props input,#props button,#props textarea,#props select')) x.disabled = true
    props.insertAdjacentHTML('afterbegin', B('lock:' + o.id, '图层已锁定 · 解锁', 'lock'))
  }
}
function setProp(l, p, v) {
  if (l.type === 'particles' && ['source', 'collider'].includes(p)) {
    let sink = C.nodes.find((n) => n.layer === l.id && n.kind === (p === 'source' ? '发射' : '碰撞'))
    if (sink) {
      let node = C.nodes.find((n) => n.kind === '几何源' && n.layer === v)
      if (!node && v) {
        node = { kind: '几何源', id: uid(), layer: v, x: sink.x + 195, y: sink.y, inputs: [] }
        C.nodes.push(node)
      }
      if (v) connect(C, sink, 0, node)
      else C.nodes = C.nodes.filter((n) => n !== sink)
    }
  }
  if (p === 'parent') {
    reparent(C, l, v, t)
    return
  }
  if (p === 'anchor') {
    let a = at(C, l, t),
      d = new V(...v).sub(new V(...a.anchor))
    let m = base(C, l, t)
      .invert()
      .multiply(world(C, l, t))
    d.applyMatrix3(new T.Matrix3().setFromMatrix4(m))
    put(l, 'position', t, new V(...a.position).add(d).toArray())
  }
  if (p === 'name' && v) {
    for (let target of C.layers)
      for (let k in target.e)
        target.e[k] = target.e[k].replaceAll('layer("' + l.name + '")', 'layer("' + v + '")')
  }
  if (p === 'depth' && v > 0) l.three = true
  if (p === 'shape' && v === '路径' && !l.paths) {
    l.paths = paths(C, l, t).flatMap((a) =>
      contours(a.path).out.map((e) =>
        e.it.segments.map((s) => [
          s.point.x,
          s.point.y,
          s.handleIn.x,
          s.handleIn.y,
          s.handleOut.x,
          s.handleOut.y,
        ]),
      ),
    )
  }
  if (p === 'kind' && l.type === 'particles' && v === '点' && l.source) l.source = ''
  if (p === 'start') v = clamp(v, 0, l.end - 0.001)
  if (p === 'end') v = clamp(v, l.start + 0.001, C.d)
  if (['width', 'height', 'size', 'life', 'radius', 'zoom', 'fov', 'decay'].includes(p))
    v = Math.max(0.01, v)
  if (['metal', 'rough', 'opacity', 'write', 'spread', 'bounce', 'friction'].includes(p))
    v = clamp(v, 0, 100)
  if (['depth', 'stroke', 'bevel', 'trail', 'secondary', 'interval', 'pitch', 'drag'].includes(p))
    v = Math.max(0, v)
  if (['secondary', 'trail'].includes(p)) v = Math.min(v, 60)
  put(l, p, t, v)
}
props.addEventListener('input', (e) => {
  let el = e.target,
    { p, i, target, emitter } = el.dataset
  if (!L || L.lock || (el.type === 'number' && !el.value)) return
  stop()
  begin()
  edit = el
  try {
    if (target !== undefined) L.ops[target].target = el.value
    else if (emitter !== undefined) L.emitters[emitter] = el.value
    else if (p) {
      let v = el.type === 'number' ? +el.value : el.type === 'checkbox' ? el.checked : el.value
      if (i !== undefined) {
        let a = copy(sample(L, p, t))
        a[i] = v
        v = a
      }
      setProp(L, p, v)
      if (curveProps().includes(p)) {
        prop = p
        component = +(i || 0)
      }
    }
    invalidate()
    paint()
    if (tab === 'timeline') timeline()
  } catch (e) {
    toast(e.message)
    el.value = L[p]
  }
})
props.addEventListener('change', (e) => {
  if (edit === e.target) {
    commit()
    if (e.target.tagName === 'SELECT' || e.target.type === 'checkbox') inspect()
  }
})
props.addEventListener('focusout', () => {
  if (edit) commit()
})
function addFx(kind) {
  let id = uid()
  L.fx.push({ kind, id })
  L[id] = kind === '色相饱和度' ? 0 : 12
  if (kind === '投影') {
    L[id + 'color'] = '#000000'
    L[id + 'move'] = [12, -12, 0]
    L[id + 'power'] = 75
  }
  if (kind === '发光') {
    L[id + 'power'] = 65
    L[id + 'threshold'] = 0.2
  }
  if (kind === '色相饱和度') {
    L[id + 'sat'] = 100
    L[id + 'light'] = 100
  }
}
function bakePath() {
  let pathsOut = paths(C, L, t).flatMap((a) =>
    contours(a.path).out.map((e) =>
      e.it.segments.map((s) => [
        s.point.x,
        s.point.y,
        s.handleIn.x,
        s.handleIn.y,
        s.handleOut.x,
        s.handleOut.y,
      ]),
    ),
  )
  let l = L
  if (l.type === 'text') {
    let o = copy(l)
    delete o.id
    l = add('shape', { ...o, type: 'shape', name: displayName(o) + ' · ' + tr('路径') })
    by(C, o.parent)
  } else {
    l.ops = []
    l.source = ''
  }
  l.shape = '路径'
  l.paths = pathsOut
  helpers = true
}
function addMask(kind) {
  let id = uid(),
    w = L.type === 'text' ? L.size : L.width,
    h = L.type === 'text' ? L.size : L.height
  L.masks.push({ id, kind, invert: false })
  L[id + 'soft'] = 2
  L[id] =
    kind === '椭圆'
      ? Array.from({ length: 40 }, (_, i) => [
          Math.cos((i * Math.PI) / 20) * w * 0.4,
          Math.sin((i * Math.PI) / 20) * h * 0.4,
        ])
      : kind === '路径'
        ? [
            [0, h * 0.45],
            [-w * 0.5, -h * 0.36],
            [w * 0.5, -h * 0.36],
          ]
        : [
            [-w * 0.35, h * 0.35],
            [w * 0.35, h * 0.35],
            [w * 0.35, -h * 0.35],
            [-w * 0.35, -h * 0.35],
          ]
  tool = 'mask' + id
  helpers = true
}
function bottom() {
  $('#tabs').innerHTML =
    '<div id="resize"></div>' +
    Object.entries({ timeline: '时间轴', curve: '曲线', nodes: '节点' })
      .map(([k, n]) => B('tab:' + k, n, k, n, tab === k).replace('class="', 'class="tab '))
      .join('') +
    sep +
    (tab === 'timeline'
      ? B('pre', '预合成', 'pre', 'Ctrl Shift C') +
        B('ease', '缓入缓出', '', 'F9') +
        B('stretch', '拉伸') +
        grow +
        B('snap', '', 'snap', '吸附', snap) +
        sep +
        '<small>－</small><input id="timelineZoom" aria-label="' + (zh ? '时间轴缩放' : 'Timeline zoom') + '" type="range" min="1" max="8" step=".25" value="' +
        zoom +
        '"><small>＋</small>'
      : tab === 'curve'
        ? curveTools()
        : graphTools())
  if (tab === 'timeline') timeline()
  if (tab === 'curve') curve()
  if (tab === 'nodes') nodes()
}
let refs = []
function timeline() {
  refs = allKeys()
  const ticks = Math.max(1, Math.floor(14 * zoom)),
    step = Math.max(1 / C.fps, Math.ceil((C.d / ticks) * 2) / 2)
  let html =
    '<div id="sheet" style="position:relative;width:' +
    zoom * 100 +
    '%;min-height:100%;--space:' +
    (step / C.d) * 100 +
    '%"><div id="ruler" class="line"><div class="entry"><div title="' + tr('单击输入秒数') + '" data-act="seconds" id="clock">' +
    time() +
    '</div>' +
    grow +
    '<small>' +
    C.fps +
    ' fps</small></div><div class="track"><div class="range" style="left:' +
    (C.start / C.d) * 100 +
    '%;width:' +
    ((C.end - C.start) / C.d) * 100 +
    '%"></div>'
  for (let s = 0; s < C.d; s += step)
    html += '<span class="tick" style="left:' + (s / C.d) * 100 + '%">' + textTime(s) + 's</span>'
  html += '</div></div>'
  function track(l, p) {
    let out = '<div class="track" data-layer="' + l.id + '">'
    if (!p)
      out +=
        '<div class="bar" style="left:' +
        (l.start / C.d) * 100 +
        '%;width:' +
        ((l.end - l.start) / C.d) * 100 +
        '%"><em data-edge="start"></em><em data-edge="end"></em></div>'
    let times = new Set()
    for (let [i, r] of refs.entries()) {
      if (l !== r.l || (p && p !== r.p) || times.has(r.k.t)) continue
      times.add(r.k.t)
      let chosen =
        selected.has(r.k) || (!p && refs.some((x) => x.l === l && x.k.t === r.k.t && selected.has(x.k)))
      out +=
        '<div data-key="' +
        i +
        '" data-one="' +
        (p ? 1 : 0) +
        '" title="' +
        esc(tr(names[r.p] || r.p)) +
        ' · ' +
        textTime(r.k.t) +
        ' s" class="key ' +
        (chosen ? 'chosen ' : '') +
        (r.k.out === '曲线' ? 'soft' : '') +
        '" style="left:' +
        (r.k.t / C.d) * 100 +
        '%"></div>'
    }
    return out + '</div>'
  }
  for (let [i, l] of C.layers.entries()) {
    let open = openRows.has(l.id),
      color = colors[l.type]
    html +=
      '<div class="line ' +
      (P.selection.includes(l.id) ? 'sel' : '') +
      '" style="--c:' +
      color +
      '"><div class="entry" data-layer="' +
      l.id +
      '">' +
      B('hide:' + l.id, '', l.hide ? 'hide' : 'eye', '显示或隐藏') +
      B('lock:' + l.id, '', l.lock ? 'lock' : 'unlock', '锁定') +
      '<span class="num">' +
      (i + 1) +
      '</span><span class="dot" style="background:' +
      color +
      '"></span>' +
      B('expand:' + l.id, open ? '⌄' : '›', '', '展开属性') +
      '<span style="color:' +
      color +
      '">' +
      icon(l.type) +
      '</span><span class="name" title="' +
      esc(displayName(l)) +
      '">' +
      esc(displayName(l)) +
      '</span><select aria-label="' + tr('父级') + '" data-parent="' +
      l.id +
      '" ' +
      (l.lock ? 'disabled' : '') +
      '>' +
      options(layerList(l), l.parent || '') +
      '</select></div>' +
      track(l) +
      '</div>'
    if (open)
      for (let p of new Set([
        ...Object.keys(l.k),
        ...Object.keys(l.e),
        'position',
        'scale',
        'rotation',
        'opacity',
      ])) {
        html +=
          '<div class="line"><div class="entry" style="padding-left:76px" data-layer="' +
          l.id +
          '">' +
          B('focus:' + l.id + ':' + p, names[p] || tr('参数') + ' ' + p.slice(0, 5), 'curve', '查看曲线') +
          grow +
          B('plus:' + l.id + ':' + p, '', 'key', '增加关键帧') +
          '</div>' +
          track(l, p) +
          '</div>'
      }
  }
  editor.innerHTML = html + '<div id="needle"></div></div>'
  $('#needle').style.left = 'calc(var(--track) + (100% - var(--track)) * ' + t / C.d + ')'
}
function retime(items) {
  let linked = new Set(items.filter((x) => x.p === 'cue').map((x) => x.l.id))
  let data = allKeys()
    .filter((x) => !x.l.lock && (items.some((y) => x.k === y.k) || linked.has(x.k.link)))
    .map(({ k }) => [k, k.t])
  let layers = C.layers.filter((l) => linked.has(l.sync)).map((l) => [l, l.start, l.end])
  return (delta) => {
    let d = clamp(delta, -Math.min(...data.map((x) => x[1])), C.d - Math.max(...data.map((x) => x[1])))
    for (let [k, s] of data) k.t = s + d
    for (let [l, a, b] of layers) {
      l.start = clamp(a + d, 0, C.d)
      l.end = b === C.d ? b : clamp(b + d, l.start, C.d)
    }
    for (let l of C.layers) for (let ks of Object.values(l.k)) ks.sort((a, b) => a.t - b.t)
  }
}
function drag(e, move, finish = () => {}, mutate = true) {
  e.preventDefault()
  stop()
  if (mutate) begin()
  let x = e.clientX,
    y = e.clientY
  function go(ev) {
    move(ev.clientX - x, ev.clientY - y, ev)
  }
  function up(ev) {
    window.removeEventListener('pointermove', go)
    try {
      finish(ev)
    } finally {
      if (mutate) {
        commit()
        invalidate()
        refresh()
      }
    }
  }
  window.addEventListener('pointermove', go)
  window.addEventListener('pointerup', up, { once: true })
}
const snapped = (s) => (snap ? Math.round(s * C.fps) / C.fps : s)
function timelineDown(e) {
  let el = e.target,
    row = el.closest('[data-layer]'),
    l = by(C, row?.dataset.layer)
  if (el.closest('button,select,input')) return
  if (el.closest('.entry') && l) {
    select(l.id, e.ctrlKey || e.shiftKey)
    refresh()
    return
  }
  let rect = $('#ruler .track').getBoundingClientRect(),
    toTime = (x) => snapped(((x - rect.left) / rect.width) * C.d)
  if (el.closest('#ruler') || el.matches('#sheet')) {
    stop()
    seek(toTime(e.clientX))
    drag(e, (_, __, ev) => seek(toTime(ev.clientX)), undefined, false)
    return
  }
  if (!l || l.lock) return
  let idx = el.dataset.key
  if (idx != null) {
    let r = refs[idx],
      one = el.dataset.one === '1'
    if (!e.shiftKey && !selected.has(r.k)) selected.clear()
    if (!e.shiftKey && L !== l) {
      P.selection = [l.id]
      L = l
    }
    prop = r.p
    component = 0
    for (let x of refs) if (r === x || (!one && x.l === l && x.k.t === r.k.t)) selected.add(x.k)
    let start = r.k.t,
      move = retime(refs.filter((x) => selected.has(x.k)))
    stop()
    seek(start)
    timeline()
    inspect()
    drag(e, (dx) => {
      move(snapped(start + (dx * C.d) / rect.width) - start)
      t = r.k.t
      invalidate()
      timeline()
      paint()
    })
  } else if (el.closest('.bar')) {
    let { start, end } = l,
      edge = el.dataset.edge,
      move = retime(refs.filter((x) => x.l === l))
    select(l.id)
    inspect()
    timeline()
    drag(e, (dx) => {
      let d = snapped((dx * C.d) / rect.width)
      if (edge === 'start') l.start = clamp(start + d, 0, end - 0.001)
      else if (edge === 'end') l.end = clamp(end + d, start + 0.001, C.d)
      else {
        d = clamp(d, -start, C.d - end)
        l.start = start + d
        l.end = end + d
        move(d)
      }
      invalidate()
      timeline()
      paint()
    })
  } else {
    let box = document.createElement('div')
    document.body.append(box)
    if (!e.shiftKey) selected.clear()
    drag(
      e,
      (dx, dy, ev) => {
        box.style.cssText =
          'position:fixed;background:#52cdb522;border:1px solid #52cdb5;pointer-events:none;z-index:20;left:' +
          Math.min(e.clientX, ev.clientX) +
          'px;top:' +
          Math.min(e.clientY, ev.clientY) +
          'px;width:' +
          Math.abs(dx) +
          'px;height:' +
          Math.abs(dy) +
          'px'
      },
      () => {
        const b = box.getBoundingClientRect()
        for (let key of $$('.key')) {
          let r = key.getBoundingClientRect()
          if (r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top)
            selected.add(refs[key.dataset.key].k)
        }
        box.remove()
        timeline()
      },
      false,
    )
  }
}
let plot
function curveProps() {
  return L
    ? [
        ...new Set([
          ...Object.keys(L.k),
          ...Object.keys(L.e),
          'position',
          'scale',
          'rotation',
          'opacity',
          'depth',
          'power',
        ]),
      ].filter((p) => typeof L[p] === 'number' || (Array.isArray(L[p]) && typeof L[p][0] === 'number'))
    : []
}
function curveTools() {
  let a = curveProps()
  if (!L) return tr('先选择图层')
  if (!a.includes(prop)) prop = a[0]
  return (
    '<select id="curveProp" aria-label="' + (zh ? '曲线属性' : 'Curve property') + '" style="width:122px">' +
    options(
      a.map((p) => [p, tr(names[p] || p)]),
      prop,
    ) +
    '</select>' +
    (Array.isArray(L[prop])
      ? '<select id="component" aria-label="' + (zh ? '分量' : 'Component') + '" style="width:55px">' +
        options(
          [
            [0, 'X'],
            [1, 'Y'],
            [2, 'Z'],
          ],
          component,
        ) +
        '</select>'
      : '') +
    B('speed', speed ? '速度曲线' : '值曲线', 'curve', '切换值与速度', speed) +
    grow +
    ['in', 'out']
      .map(
        (p) =>
          '<small>' +
          tr(p === 'in' ? '进入' : '离开') +
          '</small><select aria-label="' + (p === 'in' ? tr('进入') : tr('离开')) + '" style="width:78px" data-interp="' +
          p +
          '">' +
          options(['线性', '曲线', '定格'], [...selected][0]?.[p]) +
          '</select>',
      )
      .join('') +
    B('ease', '缓入缓出')
  )
}
function curve() {
  if (!L) {
    editor.innerHTML = '<div class="block">' + (zh ? '在时间轴选择图层后查看曲线。' : 'Select a layer on the timeline to see its curves.') + '</div>'
    return
  }
  let w = editor.clientWidth,
    h = editor.clientHeight
  if (w < 100 || h < 65) return
  let ks = L.k[prop] || [],
    xs = (x) => 40 + (x / C.d) * (w - 60),
    get = (v) => (Array.isArray(v) ? (v[component] ?? 0) : v)
  const value = (s) => val(C, L, prop, s)
  function read(s) {
    let v = value(s)
    if (!speed) return get(v)
    let b = value(s + 0.001)
    return (Array.isArray(v) ? new V(...v).distanceTo(new V(...b)) : b - v) * 1000
  }
  let arr = Array.from({ length: 301 }, (_, i) => read((C.d * i) / 300)),
    lo = Math.min(...arr),
    hi = Math.max(...arr),
    sy = (h - 60) / Math.max(1, hi - lo)
  if (plot?.freeze) {
    lo = plot.lo
    sy = plot.sy
  }
  const y = (v) => h - 32 - (v - lo) * sy
  plot = { lo, sy, w, h, freeze: plot?.freeze }
  let s = '<svg id="plot" viewBox="0 0 ' + w + ' ' + h + '">'
  for (let i = 0; i < 6; i++) {
    let v = lo + ((hi - lo) * i) / 5
    s +=
      '<path stroke="#292d36" d="M40 ' +
      y(v) +
      ' H' +
      w +
      '"/><text fill="#8590a4" x="3" y="' +
      y(v) +
      '" font-size="10">' +
      Math.round(v) +
      '</text>'
  }
  for (let i = 0; i <= Math.ceil(C.d) && i < 100; i++)
    s +=
      '<path stroke="#2a2e38" d="M' +
      xs(i) +
      ' 0 V' +
      h +
      '"/><text x="' +
      xs(i) +
      '" y="' +
      (h - 6) +
      '" fill="#838da1" font-size="11">' +
      i +
      's</text>'
  s +=
    '<polyline fill="none" stroke="#67dfbd" stroke-width="2" points="' +
    arr.map((v, i) => xs((C.d * i) / 300) + ',' + y(v)).join(' ') +
    '"/><path stroke="#ff866c" d="M' +
    xs(t) +
    ' 0 V' +
    h +
    '"/>'
  for (let [i, k] of ks.entries()) {
    let x = xs(k.t),
      v = read(k.t),
      yy = y(v)
    for (let [p, n] of [
      ['a', i - 1],
      ['b', i + 1],
    ]) {
      let q = ks[n]
      if (!q || speed) continue
      let u = p === 'a' ? 1 - k.a[0] : k.b[0],
        z = p === 'a' ? 1 - k.a[1] : k.b[1],
        hx = x + u * (xs(q.t) - x),
        hy = y(v + z * (read(q.t) - v))
      s +=
        '<path stroke="#927a65" d="M' +
        x +
        ' ' +
        yy +
        ' L' +
        hx +
        ' ' +
        hy +
        '"/><circle data-curve="' +
        i +
        p +
        '" cx="' +
        hx +
        '" cy="' +
        hy +
        '" r="4" fill="#ffb779"/>'
    }
    s +=
      '<circle data-curve="' +
      i +
      'k" cx="' +
      x +
      '" cy="' +
      yy +
      '" r="5" stroke="#111" fill="' +
      (selected.has(k) ? '#ffb779' : 'white') +
      '"/>'
  }
  editor.innerHTML = s + '</svg>'
}
function curveDown(e) {
  if (!L || L.lock) return
  let tag = e.target.dataset.curve,
    z = zoomUI(),
    sx = C.d / (plot.w - 60) / z
  if (!tag) {
    seek((e.clientX - editor.getBoundingClientRect().left - 40 * z) * sx)
    drag(
      e,
      (x, y, ev) => seek((ev.clientX - editor.getBoundingClientRect().left - 40 * z) * sx),
      undefined,
      false,
    )
    return
  }
  let ks = L.k[prop],
    i = parseInt(tag),
    k = ks[i],
    p = tag.at(-1),
    v = copy(k.v),
    s = k.t
  selected = new Set([k])
  let a = k[p]?.slice(),
    move = retime([{ l: L, k, p: prop }])
  plot.freeze = true
  drag(
    e,
    (dx, dy) => {
      if (p === 'k') {
        move(snapped(s + dx * sx) - s)
        if (!speed)
          k.v = Array.isArray(v)
            ? v.map((x, j) => x - (j === component ? dy / plot.sy / z : 0))
            : v - dy / plot.sy / z
        t = k.t
      } else {
        let q = ks[i + (p === 'a' ? -1 : 1)],
          d = Array.isArray(v) ? q.v[component] - v[component] : q.v - v,
          sign = p === 'a' ? -1 : 1
        k[p] = [clamp(a[0] + (dx * sx) / Math.abs(q.t - s)), a[1] - (dy / plot.sy / z / (d || 1)) * sign]
        k[p === 'a' ? 'in' : 'out'] = '曲线'
      }
      invalidate()
      paint()
    },
    () => (plot.freeze = false),
  )
}
function graphTools() {
  return (
    '<select style="width:116px" aria-label="' + (zh ? '节点类型' : 'Node type') + '" id="nodeType">' +
    options(Object.keys(ports)) +
    '</select>' +
    B('node', zh ? '节点' : 'Add node', 'new') +
    B('duplicateNode', '复制') +
    B('group', '封装组') +
    B('ungroup', '解组') +
    grow +
    (zh ? '<small>从右端口拖到左端口 · 右键断开 · Shift 多选</small>' : '<small>Drag right to left · Right-click to disconnect · Shift to select multiple nodes</small>')
  )
}
const pc = { 标量: '#ffbd77', 向量: '#97a3ff', 场: '#d399ff', 颜色: '#ff8ca8', 几何: '#64dbba' }
function nodes() {
  let w = editor.clientWidth - 10,
    h = editor.clientHeight - 10,
    html = '',
    lines = ''
  const collapsed = (n) => (n?.group && n.folded ? C.nodes.find((x) => x.group === n.group) : n)
  for (let n of C.nodes) {
    if (collapsed(n) !== n) continue
    if (n.folded) {
      let members = C.nodes.filter((x) => x.group === n.group)
      html +=
        '<div class="node focus" data-node="' +
        n.id +
        '" style="left:' +
        n.x +
        'px;top:' +
        n.y +
        'px"><b>◈ ' + (zh ? '节点组' : 'Group') + ' · ' +
        members.length +
        '</b><small>' +
        members.map((a) => tr(a.kind)).join(' / ') +
        '</small><br>' +
        B('unfold:' + n.id, '展开编辑') +
        '</div>'
      for (let x of members)
        for (let id of x.inputs) {
          let from = collapsed(C.nodes.find((z) => z.id === id))
          if (from && from !== n)
            lines +=
              '<path stroke="#bdaaff" stroke-width="2" d="M' +
              (from.x + 166) +
              ' ' +
              (from.y + 41) +
              ' L' +
              n.x +
              ' ' +
              (n.y + 35) +
              '"/>'
        }
      continue
    }
    let spec = ports[n.kind],
      color = pc[spec[0]] || '#72c1f1'
    w = Math.max(w, n.x + 186)
    h = Math.max(h, n.y + 120)
    let list = layerList(null, (l) =>
      n.kind === '场源'
        ? l.type === 'field'
        : ['碰撞', '发射'].includes(n.kind)
          ? l.type === 'particles'
          : ['显示', '几何源'].includes(n.kind)
            ? ['solid', 'text', 'shape'].includes(l.type)
            : true,
    )
    let obj = by(C, n.layer)
    html +=
      '<div class="node ' +
      (nodeSel.has(n.id) ? 'focus' : '') +
      '" data-node="' +
      n.id +
      '" style="left:' +
      n.x +
      'px;top:' +
      n.y +
      'px;' +
      (n.group ? 'box-shadow:0 0 0 3px ' + n.groupColor : '') +
      '"><b style="color:' +
      color +
      '">' +
      (n.group ? '◈ ' : '') +
      tr(n.kind) +
      '　<small>' +
      tr(spec[0]) +
      '</small></b><select aria-label="' + (zh ? '绑定图层' : 'Layer binding') + '" data-binding="' +
      n.id +
      '">' +
      options(list, n.layer) +
      '</select><div class="row"><small data-value="' +
      n.id +
      '"></small>' +
      grow +
      B('locate:' + n.id, '定位') +
      B('delnode:' + n.id, '×', '', '删除') +
      '</div>'
    if (spec[0] !== '输出')
      html +=
        '<span class="socket" data-out="' +
        n.id +
        '" style="right:-7px;top:35px;background:' +
        color +
        '"></span>'
    for (let i = 1; i < spec.length; i++) {
      let a = collapsed(C.nodes.find((x) => x.id === n.inputs[i - 1])),
        y = n.y + 18 + i * 19
      html +=
        '<span class="socket" title="' +
        tr(spec[i]) +
        '" data-in="' +
        n.id +
        ':' +
        (i - 1) +
        '" style="left:-7px;top:' +
        (y - n.y - 6) +
        'px;background:' +
        pc[spec[i]] +
        '"></span>'
      if (a)
        lines +=
          '<path stroke="' +
          pc[spec[i]] +
          '" stroke-width="2" d="M' +
          (a.x + 166) +
          ' ' +
          (a.y + 41) +
          ' C' +
          (a.x + 245) +
          ' ' +
          (a.y + 41) +
          ' ' +
          (n.x - 90) +
          ' ' +
          y +
          ' ' +
          n.x +
          ' ' +
          y +
          '"/>'
    }
    html += '</div>'
  }
  editor.innerHTML =
    '<div id="graph" style="width:' +
    w +
    'px;height:' +
    h +
    'px"><svg fill="none">' +
    lines +
    '<path id="wire" stroke="#ffbf77" stroke-width="2"/></svg>' +
    html +
    '</div>'
  nodeValues()
}
function nodeValues() {
  for (let el of $$('[data-value]')) {
    let n = C.nodes.find((x) => x.id === el.dataset.value),
      l = by(C, n?.layer)
    if (!l) continue
    let v = val(C, l, n.id, t)
    if (v === undefined) {
      let src = n,
        source
      for (let i = 0; src && i <= C.nodes.length; i++) {
        if (src.kind === '几何源') {
          source = by(C, src.layer)
          break
        }
        src = C.nodes.find((x) => x.id === src.inputs[0])
      }
      v =
        n.kind === '场源'
          ? tr(l.kind)
          : source
            ? source.type === 'text'
              ? source.text + ' · ' + (han[source.text]?.[0].length || 0) + (zh ? ' 笔' : ' strokes')
              : tr(source.shape)
            : tr('未连接')
    }
    el.textContent = Array.isArray(v) ? v.map(textTime).join(',') : typeof v === 'number' ? textTime(v) : v
  }
}
function nodeDown(e) {
  if (e.target.closest('button,select,input')) return
  let box = e.target.closest('[data-node]'),
    n = C.nodes.find((x) => x.id === box?.dataset.node)
  if (!n) {
    nodeSel.clear()
    nodes()
    return
  }
  if (e.target.dataset.out) {
    let rect = $('#graph').getBoundingClientRect(),
      z = zoomUI()
    drag(
      e,
      (dx, dy, ev) =>
        $('#wire').setAttribute(
          'd',
          'M' +
            (n.x + 166) +
            ' ' +
            (n.y + 41) +
            ' L' +
            (ev.clientX - rect.left) / z +
            ' ' +
            (ev.clientY - rect.top) / z,
        ),
      (ev) => {
        let data = ev.target.dataset.in
        if (!data) return
        let [id, i] = data.split(':'),
          target = C.nodes.find((x) => x.id === id)
        try {
          connect(C, target, +i, n)
          toast((zh ? '已连接 ' : 'Connected ') + tr(n.kind) + ' → ' + tr(target.kind))
        } catch (e) {
          toast(e.message)
        }
      },
    )
  } else if (e.target.dataset.in) {
    let i = e.target.dataset.in.split(':')[1]
    change(() => connect(C, n, +i, null))
  } else {
    if (!e.shiftKey && !nodeSel.has(n.id)) nodeSel.clear()
    nodeSel.add(n.id)
    if (n.group) for (let x of C.nodes) if (x.group === n.group) nodeSel.add(x.id)
    let pos = C.nodes.filter((x) => nodeSel.has(x.id)).map((x) => [x, x.x, x.y])
    drag(e, (dx, dy) => {
      for (let [a, x, y] of pos) {
        a.x = Math.max(10, x + dx / zoomUI())
        a.y = Math.max(6, y + dy / zoomUI())
      }
      nodes()
    })
  }
}
function addNode(kind) {
  let id = uid(),
    n = {
      id,
      kind,
      inputs: [],
      x: 25 + (C.nodes.length % 5) * 196,
      y: 24 + Math.floor(C.nodes.length / 5) * 109,
      layer: L?.id || '',
    }
  if (['碰撞', '发射', '场源'].includes(kind))
    n.layer = C.layers.find((l) => l.type === (kind === '场源' ? 'field' : 'particles'))?.id || ''
  if (['标量', '向量', '颜色'].includes(kind)) {
    if (!L) throw Error('请先选择参数的所属图层')
    L[id] = { 标量: 3, 向量: [80, 0, 0], 颜色: '#f18a53' }[kind]
  }
  C.nodes.push(n)
  nodeSel = new Set([id])
}
editor.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return
  if (tab === 'timeline') timelineDown(e)
  if (tab === 'curve') curveDown(e)
  if (tab === 'nodes') nodeDown(e)
})
editor.oncontextmenu = (e) => {
  if (e.target.dataset.in) {
    e.preventDefault()
    nodeDown(e)
  }
}
const camFor = (l) => (l.three ? camera : flat)
function project(p, cam) {
  let v = p.clone().project(cam)
  return [((v.x + 1) * C.w) / 2, ((1 - v.y) * C.h) / 2]
}
function ray(e, cam) {
  let r = canvas.getBoundingClientRect(),
    caster = new T.Raycaster()
  caster.setFromCamera(
    { x: ((e.clientX - r.left) * 2) / r.width - 1, y: 1 - ((e.clientY - r.top) * 2) / r.height },
    cam,
  )
  return caster
}
function plane(e, m, cam, z = 0) {
  let r = ray(e, cam).ray.applyMatrix4(m.clone().invert())
  return r.at((z - r.origin.z) / (r.direction.z || 0.00001), new V())
}
function pick(e) {
  for (let { cam, list } of hits) {
    let r = ray(e, cam)
    for (let hit of r.intersectObjects(list, true)) {
      let l = hit.object.userData.layer
      if (!l || l.lock || hit.object.material?.opacity < 0.001 || l.type === 'particles') continue
      if (hit.object.userData.tex && !opaqueAt(hit.object.userData.tex, hit.uv)) continue
      let o = at(C, l, t)
      if (o.masks.length) {
        let pt = hit.point.clone().applyMatrix4(world(C, l, t).invert())
        if (!o.masks.some((m) => inside(pt, o[m.id]) !== m.invert)) continue
      }
      if (l.matte) {
        let m = by(C, l.matte)
        if (m) {
          let pt = plane(e, world(C, m, t), camFor(m))
          let inMatte =
            active({ ...m, hide: false }, t) &&
            paths(C, m, t).some((a) => a.alpha > 0 && a.path.contains([pt.x, pt.y])) &&
            at(C, m, t).opacity > 0
          if (inMatte === l.matteMode.includes('反转')) continue
        }
      }
      return l
    }
  }
}
function inside(v, pts) {
  let yes = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    let [x, y] = pts[i],
      [u, w] = pts[j]
    if (y > v.y !== w > v.y && v.x < ((u - x) * (v.y - y)) / (w - y) + x) yes = !yes
  }
  return yes
}
function guides() {
  overlay.setAttribute('viewBox', '0 0 ' + C.w + ' ' + C.h)
  let s = '',
    k = C.w / canvas.clientWidth
  const circle = ([x, y], tag, r = 4, color = '#68e4ce') =>
    '<circle data-h="' +
    tag +
    '" cx="' +
    x +
    '" cy="' +
    y +
    '" r="' +
    r * k +
    '" fill="' +
    color +
    '" stroke="#151d2a" stroke-width="' +
    k +
    '"/>'
  const line = (a, col = '#67dfbd', extra = '') =>
    '<polyline fill="none" stroke="' +
    col +
    '" stroke-width="' +
    k +
    '" points="' +
    a.map((x) => x.join(',')).join(' ') +
    '" ' +
    extra +
    '/>'
  if (grid)
    for (let i = 1; i < 12; i++)
      s +=
        line(
          [
            [(i * C.w) / 12, 0],
            [(i * C.w) / 12, C.h],
          ],
          '#ffffff40',
        ) +
        line(
          [
            [0, (i * C.h) / 12],
            [C.w, (i * C.h) / 12],
          ],
          '#ffffff40',
        )
  if (helpers && !playing && !exporting)
    for (let l of chosen()) {
      let cam = camFor(l),
        m = world(C, l, t),
        o = at(C, l, t),
        pt = (v, z = 0) => project(new V(v[0], v[1], z).applyMatrix4(m), cam)
      let a = project(new V(...o.anchor).applyMatrix4(m), cam)
      let item = hits.flatMap((x) => x.list).find((x) => x.userData.layer === l),
        arr = []
      if (item) {
        item.traverse((x) => {
          if (x.geometry) {
            let pos = x.geometry.attributes.position
            for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 800)))
              arr.push(project(new V().fromBufferAttribute(pos, i).applyMatrix4(x.matrixWorld), cam))
          }
        })
      }
      if (l.type === 'field') {
        let b = pt([o.radius, 0])
        s +=
          '<circle cx="' +
          a[0] +
          '" cy="' +
          a[1] +
          '" r="' +
          Math.hypot(a[0] - b[0], a[1] - b[1]) +
          '" fill="#9d77ff16" stroke="#b491ff"/>'
      }
      if (['light', 'camera'].includes(l.type)) {
        let p = project(new V(...o.position), flat),
          q = project(new V(...o.target), flat)
        s +=
          line([p, q], '#ffc976') + circle(p, 'position', 9, '#ffc976') + circle(q, 'target', 6, '#ffc976')
      }
      if (arr.length && l.type !== 'particles') {
        let xs = arr.map((v) => v[0]),
          ys = arr.map((v) => v[1]),
          x = Math.min(...xs),
          y = Math.min(...ys),
          u = Math.max(...xs),
          v = Math.max(...ys),
          points = [
            [x, y],
            [u, y],
            [u, v],
            [x, v],
          ]
        s +=
          line([...points, points[0]], '#6fe3c990', 'stroke-dasharray="5 4"') +
          points.map((p) => circle(p, 'scale')).join('') +
          line([
            [(x + u) / 2, y],
            [(x + u) / 2, y - 20 * k],
          ]) +
          circle([(x + u) / 2, y - 20 * k], 'rotate', 5)
      }
      if (o.k.position) {
        let ks = o.k.position
        let coords = ks.map((q) =>
          project(new V(...q.v).applyMatrix4(base(C, l, q.t)), l.three ? cameras(C, q.t).cam : flat),
        )
        let trace = Array.from({ length: 91 }, (_, i) => {
          let time = ks[0].t + ((ks.at(-1).t - ks[0].t) * i) / 90
          return project(
            new V(...val(C, l, 'position', time)).applyMatrix4(base(C, l, time)),
            l.three ? cameras(C, time).cam : flat,
          )
        })
        s += line(trace, '#ffc97b')
        for (let [i, q] of ks.entries()) {
          s += circle(coords[i], 'motion:' + i, 5, '#ffc97b')
          for (let side of ['prev', 'next'])
            if (q[side]) {
              let p = project(
                new V(...q.v).add(new V(...q[side])).applyMatrix4(base(C, l, q.t)),
                l.three ? cameras(C, q.t).cam : flat,
              )
              s += line([coords[i], p], '#ffc97b') + circle(p, 'motion:' + i + ':' + side, 4, '#fee5a3')
            }
        }
      }
      if (l.three && l.type !== 'camera')
        for (let i = 0; i < 3; i++) {
          let vec = new V(...o.anchor)
          vec.setComponent(i, vec.getComponent(i) + 50 * k)
          let p = project(vec.applyMatrix4(m), cam)
          s +=
            line([a, p], ['#ff766a', '#68e4ce', '#85aaff'][i]) +
            circle(p, 'axis:' + i, 3, ['#ff766a', '#68e4ce', '#85aaff'][i])
        }
      if (l.type !== 'camera') s += circle(a, 'anchor', 6, '#fcfeff')
      for (let pin of l.pins)
        s += circle(
          pt([pin.origin[0] + o[pin.id][0], pin.origin[1] + o[pin.id][1]], o.depth / 2),
          'pin:' + pin.id,
          6,
          '#ffbf50',
        )
      if (o.shape === '路径' && o.paths)
        for (let [ri, ring] of o.paths.entries())
          for (let [i, v] of ring.entries()) {
            let p = pt(v, o.depth / 2)
            s += circle(p, 'point:' + ri + ':' + i)
            for (let j of [2, 4])
              if (v[j] || v[j + 1]) {
                let q = pt([v[0] + v[j], v[1] + v[j + 1]], o.depth / 2)
                s += line([p, q]) + circle(q, 'point:' + ri + ':' + i + ':' + j, 3, 'white')
              }
          }
      for (let m of o.masks)
        if (tool === 'mask' + m.id) {
          let pts = o[m.id].map((p) => pt(p))
          s +=
            line([...pts, pts[0]], '#f1aeff') +
            pts.map((p, i) => circle(p, 'mask:' + m.id + ':' + i, 4, '#f1aeff')).join('')
        }
    }
  if (pen.length) {
    let pts = pen.map((p) =>
      tool === 'hole'
        ? project(new V(...p.slice(0, 2), 0).applyMatrix4(world(C, L, t)), camFor(L))
        : project(new V(...p.slice(0, 2), 0), flat),
    )
    s += line(pts) + pts.map((p, i) => circle(p, i ? 'pen' : 'close', 5)).join('')
  }
  overlay.innerHTML = s
}
function endPen(open) {
  if (pen.length < 2) return
  change(() => {
    if (tool === 'hole' && L) {
      put(L, 'paths', t, [...sample(L, 'paths', t), pen])
      L.open = false
    } else {
      let mid = [0, 1].map((i) => pen.reduce((s, a) => s + a[i], 0) / pen.length)
      for (let p of pen) {
        p[0] -= mid[0]
        p[1] -= mid[1]
      }
      add('shape', {
        shape: '路径',
        paths: [pen],
        open,
        position: [...mid, 0],
        fill: !open,
        stroke: open ? 5 : 0,
      })
    }
    pen = []
    tool = 'pick'
  })
}
overlay.onpointerdown = (e) => {
  if (e.button === 1 || (e.altKey && e.button === 0 && !e.target.dataset.h)) {
    let a = pan
    drag(
      e,
      (x, y) => {
        pan = [a[0] + x, a[1] + y]
        fit()
      },
      undefined,
      false,
    )
    return
  }
  if (e.button !== 0) return
  let [h, a, b, d] = e.target.dataset.h?.split(':') || []
  if (tool === 'pen' || tool === 'hole') {
    if (h === 'close' && pen.length >= 3) return endPen(false)
    let m = tool === 'hole' ? world(C, L, t) : new M(),
      cam = tool === 'hole' ? camFor(L) : flat,
      point = plane(e, m, cam)
    let data = [point.x, point.y, 0, 0, 0, 0]
    pen.push(data)
    guides()
    drag(
      e,
      (_, __, ev) => {
        let q = plane(ev, m, cam).sub(point)
        data.splice(2, 4, -q.x, -q.y, q.x, q.y)
        guides()
      },
      undefined,
      false,
    )
    return
  }
  if (['shape', 'ellipse'].includes(tool)) {
    let start = plane(e, new M(), flat)
    begin()
    let l = add('shape', { shape: tool === 'shape' ? '矩形' : '椭圆', position: start.toArray() })
    drag(
      e,
      (_, __, ev) => {
        let q = plane(ev, new M(), flat)
        l.position = start.clone().lerp(q, 0.5).toArray()
        l.width = Math.abs(q.x - start.x)
        l.height = Math.abs(q.y - start.y)
        paint()
      },
      () => (tool = 'pick'),
    )
    return
  }
  if (tool.startsWith('mask') && !h && L && !L.lock) {
    let id = tool.slice(4)
    if (L.masks.some((m) => m.id === id && m.kind === '路径')) {
      change(() => {
        let points = copy(sample(L, id, t)),
          q = plane(e, world(C, L, t), camFor(L))
        let index = 0,
          best = Infinity
        for (let i = 0; i < points.length; i++) {
          let line = new T.Line3(new V(...points[i], 0), new V(...points[(i + 1) % points.length], 0)),
            dist = line.closestPointToPoint(q, true, new V()).distanceTo(q)
          if (dist < best) {
            best = dist
            index = i
          }
        }
        points.splice(index + 1, 0, [q.x, q.y])
        put(L, id, t, points)
      })
      return
    }
  }
  if (tool === 'pin' && L && !L.lock) {
    change(() => {
      let id = uid()
      L.pins.push({
        id,
        origin: plane(e, world(C, L, t), camFor(L), at(C, L, t).depth / 2).toArray(),
        radius: Math.max(55, C.h / 5),
      })
      L[id] = [0, 0, 0]
      L[id + 'rot'] = 0
      L[id + 'scale'] = 100
      unfolded.set(L.type + '变形与图钉', true)
    })
    return
  }
  if (!h) {
    let l = pick(e)
    if (l !== L || e.shiftKey || !l) {
      select(l?.id, e.shiftKey)
      refresh()
    }
    if (!l || e.shiftKey) return
    h = ['rotate', 'scale', 'anchor'].includes(tool) ? tool : 'move'
  }
  if (!L || L.lock) return
  let o = at(C, L, t),
    cam = camFor(L),
    m = world(C, L, t),
    parent = base(C, L, t),
    start = plane(e, m, cam, o.depth / 2)
  let p0 = plane(e, parent, cam, o.position[2]),
    pivot = new V(...o.position)
  let k = h === 'motion' ? L.k.position[+a] : null,
    original = k && copy(k.v)
  let startK = k && plane(e, base(C, L, k.t), L.three ? cameras(C, k.t).cam : flat, k.v[2])
  let restoreK = k && copy(k[b] || [0, 0, 0])
  drag(e, (dx, dy, ev) => {
    let p = plane(ev, parent, cam, o.position[2]),
      delta = p.clone().sub(p0),
      q = plane(ev, m, cam, o.depth / 2),
      dv = q.clone().sub(start)
    if (h === 'anchor') setProp(L, 'anchor', new V(...o.anchor).add(dv).toArray())
    if (h === 'move') put(L, 'position', t, pivot.clone().add(delta).toArray())
    if (h === 'axis') {
      let r = new V(...o.position)
      r.setComponent(
        +a,
        r.getComponent(+a) + (+a === 2 ? (-dy * C.h) / canvas.clientHeight : delta.getComponent(+a)),
      )
      put(L, 'position', t, r.toArray())
    }
    if (h === 'scale') {
      let ratio = p.distanceTo(pivot) / Math.max(0.01, p0.distanceTo(pivot))
      put(
        L,
        'scale',
        t,
        o.scale.map((v) => v * ratio),
      )
    }
    if (h === 'rotate') {
      let A = p0.clone().sub(pivot),
        B = p.sub(pivot)
      put(L, 'rotation', t, o.rotation + (Math.atan2(B.y, B.x) - Math.atan2(A.y, A.x)) / rad)
    }
    if (h === 'position' || h === 'target')
      put(L, h, t, new V(...o[h]).add(plane(ev, new M(), flat).sub(plane(e, new M(), flat))).toArray())
    if (h === 'pin') put(L, a, t, new V(...o[a]).add(dv).toArray())
    if (h === 'point' || h === 'mask') {
      let name = h === 'mask' ? a : 'paths',
        data = copy(o[name]),
        u = h === 'mask' ? data[b] : data[a][b],
        j = +(d || 0)
      if (e.shiftKey && h === 'point') {
        u.splice(2, 4, -dv.x, -dv.y, dv.x, dv.y)
      } else {
        u[j] += dv.x
        u[j + 1] += dv.y
      }
      put(L, name, t, data)
    }
    if (k) {
      let d = plane(ev, base(C, L, k.t), L.three ? cameras(C, k.t).cam : flat, k.v[2]).sub(startK)
      if (e.shiftKey) {
        k.next = d.toArray()
        k.prev = d.negate().toArray()
      } else if (e.altKey) {
        delete k.next
        delete k.prev
      } else if (b) k[b] = new V(...restoreK).add(d).toArray()
      else k.v = new V(...original).add(d).toArray()
    }
    invalidate()
    paint()
  })
}
view.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    let k = canvas.clientWidth / C.w
    preview = Math.round(clamp(k * (e.deltaY > 0 ? 0.87 : 1.15), 0.1, 3) * 100) + '%'
    fit()
    paint()
  },
  { passive: false },
)
function precompose() {
  let layers = chosen()
  if (!layers.length) throw Error('请选择图层')
  if (layers.some((l) => l.lock)) throw Error('所选图层已锁定')
  let index = C.layers.indexOf(layers[0]),
    sub = { ...copy(C), id: uid(), layers: layers.map((l) => copy(l)), name: tr('预合成') + ' ' + P.comps.length }
  for (let l of sub.layers)
    if (l.parent && !by(sub, l.parent)) {
      let p = by(C, l.parent)
      if (p) sub.layers.push({ ...copy(p), type: 'null' })
    }
  for (let l of C.layers)
    if (!layers.includes(l) && layers.some((x) => x.id === l.parent)) reparent(C, l, '', t)
  sub.nodes = sub.nodes.filter((n) => by(sub, n.layer))
  C.nodes = C.nodes.filter((n) => !layers.some((l) => l.id === n.layer))
  C.layers = C.layers.filter((l) => !layers.includes(l))
  P.comps.push(sub)
  let l = add('pre', { ref: sub.id, name: sub.name })
  C.layers.shift()
  C.layers.splice(index, 0, l)
}
function interpolation(p, mode) {
  let items = selected.size ? [...selected] : L?.k[prop] || []
  if (!items.length) throw Error('请先选择关键帧')
  for (let k of items) {
    k[p] = mode
    if (mode === '曲线') {
      k.a = [0.67, 1]
      k.b = [0.33, 0]
    }
  }
}
function toggleKey(l, p, animation) {
  if (animation && l.k[p]) {
    l[p] = sample(l, p, t)
    delete l.k[p]
    return
  }
  let list = l.k[p],
    k = list?.find((k) => Math.abs(t - k.t) < 1e-5)
  if (k) {
    selected.delete(k)
    list.splice(list.indexOf(k), 1)
    if (!list.length) {
      l[p] = k.v
      delete l.k[p]
    }
  } else put(l, p, t, sample(l, p, t), true)
  prop = p
  component = 0
}
function remove() {
  if (selected.size) {
    for (let l of C.layers)
      if (!l.lock)
        for (let [p, arr] of Object.entries(l.k)) {
          let rest = arr.filter((k) => !selected.has(k))
          if (!rest.length) {
            l[p] = sample(l, p, t)
            delete l.k[p]
          } else l.k[p] = rest
        }
    selected.clear()
    return
  }
  let ids = chosen()
    .filter((l) => !l.lock)
    .map((l) => l.id)
  for (let l of C.layers) if (ids.includes(l.parent)) reparent(C, l, '', t)
  C.layers = C.layers.filter((l) => !ids.includes(l.id))
  C.nodes = C.nodes.filter((n) => !ids.includes(n.layer))
  select(null)
}
function jump(dir) {
  let ks = allKeys()
    .map((x) => x.k.t)
    .filter((s) => (s - t) * dir > 0.00001)
  seek(ks.length ? (dir > 0 ? Math.min(...ks) : Math.max(...ks)) : dir > 0 ? C.d : 0)
}
function act(code) {
  let [cmd, a, b, d] = code.split(':'),
    l = by(C, a),
    n = C.nodes.find((x) => x.id === a)
  if (cmd === 'close') return modal.close()
  if (cmd === 'charset')
    return dialog(
      '字库查询',
      zh
        ? '<p>输入汉字查看是否收录，未收录的汉字显示空框。</p><input id="checkFont" placeholder="例如　龙回鼎"><p id="fontResult"></p><small>汉字轮廓源自文鼎字型 © 1999 Arphic Technology。按 <a href="./vendor/ARPHICPL.TXT" target="_blank">Arphic Public License</a> 分发，无担保。</small>'
        : '<p>Enter Chinese characters to check the stroke library. A box replaces any missing glyph.</p>' +
          '<input id="checkFont" aria-label="Chinese characters" placeholder="Try 龙回鼎"><p id="fontResult"></p>' +
          '<small>Outlines © 1999 Arphic Technology. Distributed without warranty under the <a href="./vendor/ARPHICPL.TXT" target="_blank">Arphic Public License</a>.</small>',
      () => {},
    )
  if (cmd === 'help')
    return dialog(
      '叠影 · 操作指南',
      zh
        ? '<p>点击时间标尺定位，空格播放，方向键逐帧。J / K 跳关键帧，F9 缓入缓出。Ctrl S 保存，Ctrl Z 撤销。</p><p>在「字坯」改字。在「锤击控制」拖动菱形调整整组时刻，改力度控制凹陷和飞溅。节点中从输出拖到输入，点输入断开。</p><p>点秒表开启动画，点菱形加帧，ƒx 编写表达式。画布上按 Shift 拖位置关键点创建切线，Alt 拖恢复尖角。钢笔拖出切线，点首点闭合，Enter 完成开放路径。</p><p>滚轮缩放，按住中键平移。Shift 多选图层，Ctrl Shift C 预合成。切换合成后，项目中的加号可插入第二个实例。</p><small>字库包含 9,574 个汉字。未收录的字符显示空框。</small>'
        : '<p>Click the ruler to seek. Space plays or pauses. Arrow keys step one frame. J and K jump between keyframes. F9 eases the selection. Ctrl S saves and Ctrl Z undoes.</p>' +
          '<p>Edit the glyph on the Source text layer. Drag the diamond on Hammer control to retime the impact. Force % controls the dent and sparks. In Nodes, drag an output to an input. Click the input to disconnect.</p>' +
          '<p>Click a stopwatch to animate a property, the diamond to add a keyframe, or ƒx to write an expression. Shift-drag a position key on the canvas to add tangents. Alt-drag to restore a corner.</p>' +
          '<p>With the Pen tool, drag out handles, then click the first point to close or press Enter to leave the path open. Scroll to zoom and drag with the middle button to pan.</p>' +
          '<p>Shift-click to select multiple layers and press Ctrl Shift C to precompose. Switch compositions and click + in Project to insert another instance.</p>' +
          '<small>The built-in stroke library covers 9,574 Chinese characters. Missing glyphs appear as boxes.</small>',
      () => {},
    )
  if (['new', 'comp', 'settings'].includes(cmd)) return settings(cmd)
  if (cmd === 'jumpCue') {
    stop()
    seek(l.k.cue[0].t)
    return
  }
  if (cmd === 'demo') {
    undo.push(snapshot())
    redo = []
    return restore(copy(demo), true)
  }
  if (cmd === 'save') return save()
  if (cmd === 'open') return $('#file').click()
  if (cmd === 'undo') return history(undo, redo)
  if (cmd === 'redo') return history(redo, undo)
  if (cmd === 'play') return play()
  if (cmd === 'seconds')
    return dialog(
      '跳转到时间（秒）',
      '<input type="number" name="t" step="any" value="' + textTime(t) + '">',
      (d) => seek(+d.t),
    )
  if (cmd === 'prev' || cmd === 'next') return jump(cmd === 'prev' ? -1 : 1)
  if (cmd === 'left' || cmd === 'right') {
    stop()
    return seek(t + (cmd === 'left' ? -1 : 1) / C.fps)
  }
  if (cmd === 'stretch' || cmd === 'cue')
    return dialog(
      cmd === 'cue' ? '移动联动时刻（秒）' : '所选关键帧时间倍率',
      '<input type="number" step="any" name="n" value="' +
        (cmd === 'cue' ? (L.k.cue?.[0]?.t ?? t) : 1.5) +
        '">',
      ({ n }) =>
        change(() => {
          let list = allKeys().filter((x) => selected.has(x.k)),
            s = Math.min(...list.map((x) => x.k.t))
          if (cmd === 'cue') {
            let k = L.k.cue?.[0]
            if (!k) {
              put(L, 'cue', +n, 100, true)
              L.k.cue[0].link = L.id
              t = +n
            } else {
              retime([{ k, l: L, p: 'cue' }])(+n - k.t)
              t = k.t
            }
          } else {
            if (!list.length) throw Error('请先框选关键帧')
            for (let { k } of list) k.t = clamp(s + (k.t - s) * Math.max(0.001, +n), 0, C.d)
            for (let { p, l } of list) l.k[p].sort((a, b) => a.t - b.t)
          }
        }),
    )
  if (cmd === 'expr')
    return dialog(
      tr('表达式') + ' · ' + tr(names[a] || a),
      '<textarea name="expr" rows="4" placeholder="value + wiggle(2, 5)">' +
        esc(expressionNames(C.layers, L.e[a])) +
        '</textarea><small>time · value · wiggle(2, 5) · loopOut("cycle") · ease(time,0,1,0,100)<br>thisComp.layer("' +
        (zh ? '锤击控制' : 'Hammer control') + '").transform.rotation.valueAtTime(time - 0.1)<br>' +
        (zh ? '留空移除表达式' : 'Leave blank to remove the expression.') + '</small>',
      ({ expr }) =>
        change(() => {
          if (expr.trim()) L.e[a] = expressionNames(C.layers, expr.trim(), true)
          else delete L.e[a]
          prop = a
        }),
    )
  if (cmd === 'tab') {
    tab = a
    editor.scrollTop = 0
    editor.scrollLeft = 0
    bottom()
    return
  }
  if ((cmd === 'tool' && a !== 'text') || cmd === 'hole') {
    tool = a || 'hole'
    pen = []
    helpers = true
    toolbar()
    guides()
    return
  }
  if (cmd === 'focus') {
    select(a)
    prop = b
    tab = 'curve'
    return refresh()
  }
  if (cmd === 'prop') {
    if (curveProps().includes(a)) {
      prop = a
      component = 0
      if (tab === 'curve') bottom()
      for (let el of $$('#props label')) el.classList.toggle('active', el.dataset.act === code)
    }
    return
  }
  if (cmd === 'expand') {
    openRows.has(a) ? openRows.delete(a) : openRows.add(a)
    return timeline()
  }
  if (cmd === 'locate') {
    select(n.layer)
    props.scrollTop = props.scrollHeight
    inspect()
    props.scrollTop = props.scrollHeight
    return guides()
  }
  if (cmd === 'switch') {
    let c = P.comps.find((c) => c.id === a)
    if (c) {
      stop()
      switchComp(c)
      refresh()
    }
    return
  }
  if (cmd === 'clear') {
    select(null)
    return refresh()
  }
  if (cmd === 'speed') {
    speed = !speed
    bottom()
    return
  }
  if (cmd === 'fit') {
    preview = '适合'
    pan = [0, 0]
    return refresh()
  }
  if (cmd === 'editmask') {
    tool = 'mask' + L.masks[a].id
    helpers = true
    guides()
    return
  }
  if (['grid', 'snap', 'helpers', 'mute', 'loop'].includes(cmd)) {
    if (cmd === 'grid') grid = !grid
    if (cmd === 'snap') snap = !snap
    if (cmd === 'helpers') helpers = !helpers
    if (cmd === 'loop') loop = !loop
    if (cmd === 'mute') {
      mute = !mute
      if (playing) startSound(C, t, mute)
    }
    return refresh()
  }
  change(() => {
    if (cmd === 'add' || cmd === 'tool') {
      tool = 'pick'
      add(a)
      if (a === 'text') {
        setTimeout(() => {
          let el = $('[data-p="text"]')
          el?.focus()
          el?.select()
        })
      }
      return
    }
    if (cmd === 'instance') {
      let sub = P.comps.find((c) => c.id === a)
      function includes(x, seen = []) {
        return (
          x === C ||
          (!!x &&
            !seen.includes(x) &&
            x.layers.some(
              (l) =>
                l.type === 'pre' &&
                includes(
                  P.comps.find((c) => c.id === l.ref),
                  [...seen, x],
                ),
            ))
        )
      }
      if (includes(sub)) throw Error('预合成不能循环引用')
      add('pre', { ref: a, name: sub.name })
      return
    }
    if (cmd === 'hide' || cmd === 'lock') {
      l[cmd] = !l[cmd]
      return
    }
    if (cmd === 'pre') return precompose()
    if (cmd === 'node') {
      addNode($('#nodeType').value)
      requestAnimationFrame(() => $('.node.focus')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
      return
    }
    if (cmd === 'unfold') {
      for (let x of C.nodes) if (x.group === n.group) x.folded = false
      return
    }
    if (cmd === 'delnode') {
      C.nodes = C.nodes.filter((x) => x !== n)
      for (let x of C.nodes) x.inputs = x.inputs.map((id) => (id === a ? null : id))
      return
    }
    if (cmd === 'duplicateNode') {
      let copies = C.nodes.filter((x) => nodeSel.has(x.id)).map((n) => copy(n)),
        ids = Object.fromEntries(copies.map((n) => [n.id, uid()]))
      for (let n of copies) {
        let l = by(C, n.layer)
        if (l?.[n.id] !== undefined) l[ids[n.id]] = copy(l[n.id])
        n.id = ids[n.id]
        n.inputs = n.inputs.map((x) => ids[x] || x)
        n.x += 25
        n.y += 95
        C.nodes.push(n)
      }
      return
    }
    if (cmd === 'group' || cmd === 'ungroup') {
      if (nodeSel.size < 2 && cmd === 'group') throw Error('按 Shift 选择多个节点')
      let id = uid()
      for (let n of C.nodes)
        if (nodeSel.has(n.id)) {
          n.group = cmd === 'group' ? id : null
          n.groupColor = '#695b9d'
          n.folded = !!n.group
        }
      return
    }
    if (cmd === 'trash') return remove()
    if (cmd === 'ease') {
      interpolation('in', '曲线')
      interpolation('out', '曲线')
      return
    }
    if (cmd === 'plus') {
      if (!l.lock) toggleKey(l, b, false)
      return
    }
    if (!L || L.lock) throw Error('先选择一个未锁定的图层')
    if (cmd === 'copy') {
      let q = copy(L)
      q.id = uid()
      q.name = displayName(L) + ' ' + tr('副本')
      C.layers.splice(C.layers.indexOf(L), 0, q)
      select(q.id)
    }
    if (cmd === 'up' || cmd === 'down') {
      let i = C.layers.indexOf(L)
      C.layers.splice(i, 1)
      C.layers.splice(clamp(i + (cmd === 'up' ? -1 : 1), 0, C.layers.length), 0, L)
    }
    if (cmd === 'fx') {
      addFx(a)
      unfolded.set(L.type + '效果', true)
      setTimeout(() => (props.scrollTop = props.scrollHeight))
    }
    if (cmd === 'anim' || cmd === 'key') toggleKey(L, a, cmd === 'anim')
    if (cmd === 'outline') {
      let o = at(C, L, t)
      add('solid', {
        source: L.id,
        name: displayName(L) + ' · ' + tr('实体'),
        position: o.position,
        depth: 65,
        color: o.color,
      })
    }
    if (cmd === 'path') bakePath()
    if (cmd === 'morph') put(L, 'paths', t, copy(sample(L, 'paths', t)), true)
    if (cmd === 'op') {
      let id = uid(),
        op = { id, kind: a }
      L.ops.push(op)
      L[id] = a === '重复' ? 3 : a === '修剪' ? 75 : 0
      if (a === '重复') L[id + 'move'] = [120, 0, 0]
      else if (a === '修剪') {
        L.stroke = L.stroke || 4
      } else op.target = ''
    }
    if (cmd === 'mask') addMask(a)
    if (cmd === 'invert') L.masks[a].invert = !L.masks[a].invert
    if (cmd === 'maskkey') {
      let id = L.masks[a].id
      put(L, id, t, sample(L, id, t), true)
    }
    if (cmd === 'order') {
      let ar = L[a]
      ar.splice(clamp(+b + +d, 0, ar.length - 1), 0, ar.splice(+b, 1)[0])
    }
    if (cmd === 'remove') L[a].splice(+b, 1)
    if (cmd === 'emitter') L.emitters.push('')
    if (cmd === 'map') {
      L.k.remap = [key(L.start, 0, '线性'), key(L.end, L.end - L.start, '线性')]
      prop = 'remap'
      openRows.add(L.id)
    }
  })
}
document.addEventListener('click', (e) => {
  let el = e.target.closest('[data-act]')
  if (el && !exporting && !el.disabled) act(el.dataset.act)
})
document.addEventListener('pointerdown', (e) => {
  if (!exporting) unlock()
  if (e.target.id === 'resize') {
    let h = $('footer').clientHeight
    drag(
      e,
      (x, y) => {
        document.body.style.setProperty(
          '--bottom',
          clamp(h - y / zoomUI(), 150, document.body.clientHeight - 300) + 'px',
        )
        fit()
        paint()
      },
      undefined,
      false,
    )
  }
})
document.addEventListener('change', (e) => {
  let el = e.target,
    { parent, binding, interp } = el.dataset
  if (el.id === 'zoom') {
    preview = el.value
    pan = [0, 0]
    fit()
    paint()
  }
  if (el.id === 'component') {
    component = +el.value
    curve()
  }
  if (el.id === 'curveProp') {
    prop = el.value
    selected.clear()
    component = 0
    bottom()
  }
  if (parent) change(() => reparent(C, by(C, parent), el.value, t))
  if (interp) change(() => interpolation(interp, el.value))
  if (binding)
    change(() => {
      let n = C.nodes.find((n) => n.id === binding),
        prev = by(C, n.layer),
        next = by(C, el.value)
      if (prev?.[n.id] !== undefined && next) next[n.id] = prev[n.id]
      n.layer = el.value
    })
})
document.addEventListener('input', (e) => {
  if (e.target.id === 'checkFont')
    $('#fontResult').textContent = [...e.target.value]
      .map((ch) => ch + ' ' + (han[ch] ? han[ch][0].length + (zh ? ' 笔' : ' strokes') : tr('未收录')))
      .join('　')
  if (e.target.id === 'timelineZoom') {
    zoom = +e.target.value
    timeline()
  }
})
document.addEventListener('keydown', (e) => {
  if (exporting || modal.open || e.target.matches('input,textarea,select,[contenteditable]')) return
  unlock()
  let k = e.key.toLowerCase(),
    ctrl = e.ctrlKey || e.metaKey
  if (ctrl && k === 'c' && !e.shiftKey) {
    clipboard = allKeys()
      .filter((x) => selected.has(x.k))
      .map((x) => ({ k: copy(x.k), p: x.p, id: x.l.id }))
    toast(zh ? '复制了 ' + clipboard.length + ' 帧' : 'Keyframes copied · ' + clipboard.length)
    return
  }
  if (ctrl && k === 'v' && clipboard.length) {
    e.preventDefault()
    return change(() => {
      let min = Math.min(...clipboard.map((x) => x.k.t))
      for (let q of clipboard) {
        let l = by(C, q.id)
        if (!l || l.lock) continue
        let s = clamp(t + q.k.t - min, 0, C.d)
        put(l, q.p, s, q.k.v, true)
        Object.assign(
          l.k[q.p].find((k) => Math.abs(k.t - s) < 1e-5),
          copy(q.k),
          { t: s, link: null },
        )
      }
    })
  }
  if (k === 'enter' && pen.length) return endPen(true)
  if (k === 'escape') {
    pen = []
    tool = 'pick'
    return act('clear')
  }
  let cmd = ctrl
    ? {
        z: e.shiftKey ? 'redo' : 'undo',
        y: 'redo',
        d: 'copy',
        c: e.shiftKey ? 'pre' : null,
        s: 'save',
        o: 'open',
      }[k]
    : {
        ' ': 'play',
        f9: 'ease',
        arrowleft: 'left',
        arrowright: 'right',
        j: 'prev',
        k: 'next',
        delete: 'trash',
        backspace: 'trash',
        v: 'tool:pick',
        s: 'tool:scale',
        r: 'tool:rotate',
        y: 'tool:anchor',
        p: 'tool:pen',
        t: 'add:text',
      }[k]
  if (cmd) {
    e.preventDefault()
    act(cmd)
  }
})
new ResizeObserver(() => {
  if (C) {
    fit()
    paint()
  }
}).observe(view)
let fps = 0
window.videoExport = {
  runs: ['demo'],
  async begin(id, opts) {
    if (id !== 'demo' || ![3, 60].includes(opts.fps)) throw Error('Unsupported run or rate')
    stop()
    if (!exporting) stored = { data: snapshot(), tab, helpers, grid, prop }
    exporting = true
    grid = false
    document.activeElement.blur()
    modal.close()
    fps = opts.fps
    restore(copy(demo), true)
    await document.fonts.ready
    return { frames: 15 * fps }
  },
  async frame(i) {
    if (!exporting || !Number.isInteger(i) || i < 0 || i >= 15 * fps) throw RangeError('Frame')
    t = i / fps
    paint()
    void document.body.offsetHeight
  },
  end() {
    if (!exporting) return
    exporting = false
    tab = stored.tab
    helpers = stored.helpers
    grid = stored.grid
    prop = stored.prop
    restore(JSON.parse(stored.data))
  },
}
restore(copy(demo), true)
$('#loading').remove()
