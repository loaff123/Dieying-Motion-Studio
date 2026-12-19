import { tr } from './i18n.js'

export const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)],
  esc = (s) =>
    String(s ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
const icons = {
  new: 'M12 4V20M4 12H20',
  open: 'M2 19V5H9L11 8H21V11M2 19L5 11H22L19 19Z',
  save: 'M4 3H16L20 7V21H4ZM8 3V9H15V3M8 21V14H16V21',
  undo: 'M4 6V12H10M4 12Q10 2 18 8Q23 12 19 18',
  redo: 'M20 6V12H14M20 12Q14 2 6 8Q1 12 5 18',
  pick: 'M5 3L20 13L13 14L9 21Z',
  anchor: 'M12 2V7M12 17V22M2 12H7M17 12H22M12 5A7 7 0 1 1 11.99 5M12 11V13',
  rotate: 'M4 9A8 8 0 1 1 5 17M4 4V10H10',
  scale: 'M4 4H11M4 4V11M20 20H13M20 20V13M4 4L20 20',
  shape: 'M4 4H20V20H4Z',
  ellipse: 'M12 3A9 9 0 1 1 11.99 3',
  pen: 'M3 21L7 7L15 5L19 9L17 17ZM3 21L11 13M11 10A2 2 0 1 1 10.99 10M15 5L18 2L22 6L19 9',
  text: 'M4 7V4H20V7M12 4V20M8 20H16',
  null: 'M4 8V4H8M16 4H20V8M4 16V20H8M16 20H20V16M9 12H15M12 9V15',
  solid: 'M12 2L21 7V17L12 22L3 17V7ZM3 7L12 12L21 7M12 12V22',
  particles: 'M5 3V11M1 7H9M16 9L18 14L23 16L18 18L16 23L14 18L9 16L14 14ZM18 2V6M16 4H20',
  camera: 'M2 6H15V18H2ZM15 10L22 6V18L15 14',
  light: 'M8 15Q0 4 12 2Q24 4 16 15L15 17H9ZM10 21H14',
  field: 'M12 12Q10 7 7 11Q4 17 12 18Q21 19 21 11Q21 2 11 2Q2 2 2 12Q2 22 14 22',
  sound: 'M6 18V6L19 3V16M6 18A2.5 2.5 0 1 1 5.99 18M19 16A2.5 2.5 0 1 1 18.99 16M6 10L19 7',
  adjust: 'M4 6H9M13 6H20M4 12H14M18 12H20M4 18H6M10 18H20M10 4V8M16 10V14M8 16V20',
  pre: 'M2 5H22V19H2ZM10 9L15 12L10 15Z',
  grid: 'M3 3H21V21H3ZM9 3V21M15 3V21M3 9H21M3 15H21',
  play: 'M7 4L20 12L7 20Z',
  pause: 'M6 4H10V20H6ZM14 4H18V20H14Z',
  prev: 'M5 5V19M18 5L8 12L18 19Z',
  next: 'M19 5V19M6 5L16 12L6 19Z',
  left: 'M15 5L8 12L15 19',
  right: 'M9 5L16 12L9 19',
  eye: 'M2 12Q12 -2 22 12Q12 26 2 12ZM12 9A3 3 0 1 1 11.99 9',
  hide: 'M3 3L21 21M4 9L2 12Q10 21 16 17M9 6Q16 4 22 12L20 15',
  lock: 'M5 10H19V21H5ZM8 10V6A4 4 0 0 1 16 6V10',
  unlock: 'M5 10H19V21H5ZM8 10V6A4 4 0 0 1 16 6',
  key: 'M12 3L21 12L12 21L3 12Z',
  clock: 'M12 6A8 8 0 1 1 11.99 6M12 10V14L15 15M10 2H14',
  timeline: 'M3 5H14V9H3ZM9 14H21V18H9ZM7 2V21',
  curve: 'M3 19C14 19 8 5 21 5M3 3V19H21',
  nodes: 'M2 9H8V15H2ZM16 3H22V9H16ZM16 15H22V21H16ZM8 12H12V6H16M12 12V18H16',
  audio: 'M3 9H7L13 4V20L7 15H3ZM17 8Q21 12 17 16M20 5Q26 12 20 19',
  mute: 'M3 9H7L13 4V20L7 15H3ZM17 9L23 15M17 15L23 9',
  pin: 'M4 20L10 14M5 10L14 19M8 12L13 5L18 10L12 15M12 4L19 11',
  trash: 'M3 6H21M6 6L7 21H17L18 6M9 3H15M10 10V17M14 10V17',
  copy: 'M8 8H20V21H8ZM4 16V3H16',
  snap: 'M4 4V13A8 8 0 1 0 20 13V4H15V13A3 3 0 0 1 9 13V4ZM4 8H9M15 8H20',
  loop: 'M20 9L16 5H6Q3 5 3 9V12M20 4V9H15M4 15L8 19H18Q21 19 21 15V12M4 20V15H9',
}
export const icon = (name) =>
  icons[name]
    ? '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      icons[name] +
      '"/></svg>'
    : ''
export const B = (act, s = '', pic = '', title = s, on = false) => {
  const custom = act.startsWith('switch:') || act.startsWith('jumpCue:')
  const label = custom ? s : tr(s)
  const hint = act.startsWith('switch:') ? title : tr(title || (pic === 'trash' ? '删除' : ''))
  const symbol = !label || ['ƒx', '↑', '↓', '›', '⌄', '×'].includes(label)
  return (
    '<button type="button" data-act="' +
    esc(act) +
    '" title="' +
    esc(hint) +
    '" aria-label="' +
    esc(symbol ? hint : label) +
    '" class="' +
    (on ? 'on' : '') +
    '">' +
    icon(pic) +
    esc(label) +
    '</button>'
  )
}
export const options = (a, value) =>
  a
    .map((i) => {
      let [key, title] = Array.isArray(i) ? i : [i, tr(i)]
      return (
        '<option value="' +
        esc(key) +
        '" ' +
        (key == value ? 'selected' : '') +
        '>' +
        esc(title) +
        '</option>'
      )
    })
    .join('')
export const grow = '<span class="grow"></span>',
  sep = '<i></i>'
let timer
export function toast(s) {
  let x = $('#toast')
  x.hidden = false
  x.textContent = tr(s)
  clearTimeout(timer)
  timer = setTimeout(() => (x.hidden = true), 3500)
}
export const colors = {
  text: '#f1a85e',
  shape: '#71c5ff',
  null: '#c3a0ff',
  solid: '#759bff',
  camera: '#4cc9d4',
  light: '#ffd981',
  field: '#bf87f3',
  pre: '#75d39a',
  particles: '#fd866e',
  adjust: '#b39af1',
  sound: '#68cea5',
}
export const fx = ['高斯模糊', '发光', '投影', '色相饱和度']
export const names = {
  position: '位置',
  scale: '缩放 %',
  rotation: '旋转 Z',
  anchor: '锚点',
  rx: '旋转 X',
  ry: '旋转 Y',
  opacity: '不透明度',
  name: '名称',
  text: '源文字',
  size: '字号',
  spacing: '字距',
  leading: '行距 %',
  align: '对齐',
  write: '书写 %',
  unit: '分组',
  from: '起点 %',
  to: '终点 %',
  offset: '偏移 %',
  soft: '软边 %',
  shift: '字符位移',
  spin: '字符旋转',
  zoom: '字符缩放',
  fade: '字符透明',
  color: '基础色',
  three: '三维空间',
  depth: '挤出深度',
  bevel: '倒角',
  rough: '粗糙度',
  metal: '金属度',
  glow: '自发光',
  cast: '投射阴影',
  receive: '接收阴影',
  fill: '填充',
  stroke: '描边宽度',
  ink: '描边颜色',
  bend: '弯曲',
  twist: '扭转',
  texture: '纹理',
  amount: '凹凸强度',
  shape: '形状',
  width: '宽度',
  height: '高度',
  corner: '圆角',
  open: '开放路径',
  parent: '父级',
  start: '入点 s',
  end: '出点 s',
  blur: '运动模糊',
  blend: '混合模式',
  matte: '轨道遮罩',
  matteMode: '通道',
  target: '目标点',
  kind: '类型',
  power: '强度',
  fov: '视角',
  focus: '焦距',
  aperture: '光圈',
  pitch: '频率 Hz',
  volume: '音量',
  decay: '时长 s',
  interval: '间隔 s',
  remap: '源时间 s',
  source: '几何源',
  rate: '每秒发射',
  speed: '初速度',
  life: '寿命 s',
  gravity: '重力',
  force: '方向力',
  pull: '吸引力',
  seed: '随机种子',
  drag: '阻力',
  finalSize: '结束大小',
  finalColor: '结束颜色',
  spread: '散射 %',
  radius: '范围',
  trail: '拖尾长度',
  trailWidth: '拖尾宽度',
  collider: '碰撞体',
  hitColor: '碰撞变色',
  bounce: '反弹 %',
  friction: '摩擦 %',
  secondary: '次级数量',
  frequency: '频率',
  direction: '方向',
  targetId: '作用几何',
  particleId: '作用粒子',
  cue: '联动锚点',
  ref: '源合成',
  paths: '路径形变',
}
export function timecode(t, fps) {
  const f = Math.floor(t * fps + 1e-5)
  return [Math.floor(f / fps / 3600), Math.floor(f / fps / 60) % 60, Math.floor(f / fps) % 60, f % fps]
    .map((x) => ('0' + x).slice(-2))
    .join(':')
}
