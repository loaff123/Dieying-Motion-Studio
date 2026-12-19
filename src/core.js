import { tr, zh, displayName } from './i18n.js'
import * as T from '../vendor/three.module.min.js'
export { T }
export const V = T.Vector3,
  M = T.Matrix4,
  rad = Math.PI / 180,
  clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  mix = (a, b, u) => a + (b - a) * u,
  uid = () => crypto.randomUUID().slice(0, 12),
  copy = structuredClone
export const labels = {
  text: '文字',
  shape: '形状',
  solid: '三维几何',
  null: '空对象',
  pre: '预合成',
  light: '灯光',
  camera: '摄像机',
  particles: '粒子',
  sound: '音色',
  adjust: '调整',
  field: '空间场',
}
export const comp = (name = '合成 01') => ({
  id: uid(),
  name,
  w: 1280,
  h: 720,
  d: 10,
  fps: 30,
  start: 0,
  end: 10,
  layers: [],
  nodes: [],
  shutter: 180,
  phase: -90,
  blur: false,
})
export function layer(c, type, opts = {}) {
  let l = {
    id: uid(),
    name: tr(labels[type]) + ' ' + (c.layers.length + 1),
    type,
    start: 0,
    end: c.d,
    position: [0, 0, 0],
    anchor: [0, 0, 0],
    scale: [100, 100, 100],
    rotation: 0,
    rx: 0,
    ry: 0,
    opacity: 100,
    three: ['solid', 'particles', 'camera', 'light', 'field'].includes(type),
    k: {},
    e: {},
    fx: [],
    masks: [],
    ops: [],
    pins: [],
    blur: false,
    open: false,
    blend: '正常',
    matteMode: 'Alpha',
  }
  Object.assign(l, {
    color: '#63dfc5',
    metal: 35,
    rough: 33,
    glow: 0,
    depth: type === 'solid' ? 60 : 0,
    bevel: type === 'solid' ? 4 : 0,
    bend: 0,
    twist: 0,
    cast: true,
    receive: true,
    width: 300,
    height: 220,
    corner: 6,
    shape: '矩形',
    stroke: 0,
    ink: '#ffffff',
    fill: true,
    texture: '无',
    amount: 60,
  })
  Object.assign(
    l,
    {
      text: {
        text: '回',
        size: 520,
        leading: 110,
        spacing: 0,
        align: '居中',
        write: 100,
        unit: '字符',
        from: 0,
        to: 100,
        offset: 0,
        soft: 0,
        shift: [0, 0, 0],
        spin: 0,
        zoom: 100,
        fade: 100,
      },
      pre: { remap: 0 },
      light: { kind: '平行光', position: [-450, 600, 750], target: [0, 0, 0], power: 3, color: '#fff0dc' },
      camera: {
        position: [0, 0, c.h / 2 / Math.tan(18 * rad)],
        target: [0, 0, 0],
        fov: 36,
        focus: c.h / 2 / Math.tan(18 * rad),
        aperture: 0,
      },
      field: { kind: '旋涡', radius: 300, power: 50, frequency: 1, direction: [0, -100, 0] },
      particles: {
        kind: '表面',
        rate: 100,
        speed: 380,
        life: 1.4,
        drag: 0.55,
        seed: 17,
        size: 4,
        finalSize: 0.5,
        color: '#fff4c1',
        finalColor: '#ff6012',
        gravity: 470,
        force: [0, 0, 0],
        pull: 0,
        bounce: 62,
        friction: 18,
        secondary: 0,
        trail: 6,
        trailWidth: 2,
        spread: 100,
        radius: 0,
        hitColor: '#ff5a23',
        emitters: [],
      },
      sound: { kind: '钟鸣', pitch: 220, volume: 32, decay: 1.2, interval: 0 },
      null: { power: 100, cue: 0 },
    }[type],
    opts,
  )
  c.layers.unshift(l)
  return l
}
export const by = (c, id) => c.layers.find((l) => l.id === id),
  active = (l, t) => !l.hide && t >= l.start && t < l.end
export const key = (t, v, ease = '曲线') => ({ t, v, in: ease, out: ease, a: [0.67, 1], b: [0.33, 0] })
export function put(l, p, t, v, force = false) {
  let list = l.k[p]
  if (!list && !force) {
    l[p] = v
    return
  }
  list ??= l.k[p] = []
  let k = list.find((k) => Math.abs(k.t - t) < 0.00001)
  if (k) k.v = v
  else {
    list.push(key(t, v, '线性'))
    list.sort((a, b) => a.t - b.t)
  }
}
export function blend(a, b, u) {
  if (Array.isArray(a)) return a.map((x, i) => blend(x, b[i] ?? x, u))
  if (typeof a === 'string' && a.startsWith('#'))
    return (
      '#' +
      [1, 3, 5]
        .map((i) =>
          Math.round(
            clamp(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), u), 0, 255),
          )
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    )
  return typeof a === 'number' ? mix(a, b, u) : u >= 1 ? b : a
}
const cubic = (a, b, x) => 3 * (1 - x) * x * ((1 - x) * a + x * b) + x * x * x
export function sample(l, p, t) {
  const ks = l.k[p]
  if (!ks?.length) return l[p]
  let i = ks.findIndex((k) => k.t > t)
  if (i < 0) return ks.at(-1).v
  if (!i) return ks[0].v
  const a = ks[i - 1],
    b = ks[i]
  if (a.out === '定格' || b.in === '定格') return a.v
  let u = (t - a.t) / (b.t - a.t)
  if (a.out === '曲线' || b.in === '曲线') {
    const [ax, ay] = a.out === '曲线' ? a.b : [1 / 3, 1 / 3],
      [bx, by] = b.in === '曲线' ? b.a : [2 / 3, 2 / 3]
    let left = 0,
      right = 1
    for (let j = 0; j < 20; j++) {
      let f = (left + right) / 2
      if (cubic(ax, bx, f) < u) left = f
      else right = f
    }
    u = u === 0 ? 0 : cubic(ay, by, (left + right) / 2)
  }
  if (p === 'position' && (a.next || b.prev)) {
    let A = new V(...a.v),
      B = new V(...b.v)
    const path = new T.CubicBezierCurve3(
      A,
      A.clone().add(new V(...(a.next || []))),
      B.clone().add(new V(...(b.prev || []))),
      B,
    )
    return path.getPointAt(clamp(u)).toArray()
  }
  return blend(a.v, b.v, u)
}
export const errors = new Set()
// A small arithmetic grammar. References stay inside this composition.
const combine = (a, b, op) =>
  Array.isArray(a)
    ? a.map((v, i) => combine(v, Array.isArray(b) ? b[i] : b, op))
    : Array.isArray(b)
      ? b.map((v) => op(a, v))
      : op(a, b)
function evaluate(c, l, p, t, stack) {
  let value = sample(l, p, t),
    expr = l.e[p]
  if (!expr) return value
  let id = l.id + '.' + p
  if (stack.includes(id)) throw Error((zh ? '表达式循环 ' : 'Expression cycle in ') + displayName(l) + ' / ' + p)
  let tokens = expr
    .match(/\s+|"(?:\\.|[^"\\])*"|'[^']*'|\d+(?:\.\d*)?|\.\d+|[\w\u4e00-\u9fff]+|./gu)
    .filter((x) => x.trim())
  if (tokens.length > 256) throw Error('表达式过长')
  let i = 0,
    peek = () => tokens[i],
    take = (s) => {
      let x = tokens[i++]
      if (!x || (s && x !== s)) throw Error((zh ? '需要 ' : 'Expected ') + (s || (zh ? '数值' : 'a value')))
      return x
    }
  function args(left = '(', right = ')') {
    take(left)
    let a = []
    while (peek() !== right) {
      a.push(parse())
      if (peek() !== ',') break
      take()
    }
    take(right)
    return a
  }
  function atom() {
    let x = take()
    if (x === '-') return combine(0, atom(), (a, b) => a - b)
    if (x === '(') {
      let a = parse()
      take(')')
      return a
    }
    if (x === '[') {
      i--
      return args('[', ']')
    }
    if (/^['"]/.test(x)) return x.slice(1, -1)
    if (Number.isFinite(+x)) return +x
    if (x === 'time') return t
    if (x === 'value') return value
    if (x === 'valueAtTime') return sample(l, p, args()[0])
    if (x === 'wiggle') {
      const [f, a] = args(),
        u = f * t,
        j = Math.floor(u),
        r = (n) => rng(Math.imul(n, 876481) + 391)() * 2 - 1
      let noise = (n) => mix(r(j + 873 * n), r(j + 873 * n + 1), u - j) * a
      return Array.isArray(value) ? value.map((v, n) => v + noise(n)) : value + noise(0)
    }
    if (x === 'loopOut') {
      let mode = args()[0],
        ks = l.k[p],
        s = ks?.[0]?.t,
        b = ks?.at(-1)?.t,
        d = b - s
      if (!(d > 0) || t <= b) return value
      let q = (t - s) / d
      return sample(l, p, s + d * (mode === 'pingpong' ? 1 - Math.abs((q % 2) - 1) : q % 1))
    }
    if (x === 'ease' || x === 'linear') {
      let [time, a, b, d, e] = args(),
        u = clamp((time - a) / (b - a))
      return blend(d, e, x === 'ease' ? u * u * (3 - 2 * u) : u)
    }
    if (['sin', 'cos', 'abs', 'min', 'max', 'sqrt', 'round'].includes(x)) return Math[x](...args())
    let target = l
    if (x === 'thisComp') {
      take('.')
      take('layer')
      let name = args()[0]
      target = c.layers.find((k) => k.name === name)
      if (!target) throw Error((zh ? '找不到图层 ' : 'Unknown layer ') + name)
      take('.')
      x = take()
    }
    if (x === 'thisLayer') {
      take('.')
      x = take()
    }
    if (x === 'transform') {
      take('.')
      x = take()
    }
    if (
      !Object.hasOwn(target, x) ||
      (!['number', 'string'].includes(typeof target[x]) && !Array.isArray(target[x]))
    )
      throw Error((zh ? '未知属性 ' : 'Unknown property ') + x)
    let time = t
    if (peek() === '.' && tokens[i + 1] === 'valueAtTime') {
      i += 2
      time = args()[0]
    }
    return evaluate(c, target, x, time, [...stack, id])
  }
  function parse(min = 0) {
    let v = atom()
    while (peek() === '[' || peek() === '.') {
      let x = take(),
        k = take()
      if (x === '[') take(']')
      v = v[/^[xyz]$/.test(k) ? 'xyz'.indexOf(k) : +k]
    }
    while (true) {
      let op = peek(),
        rank = ['+', '-'].includes(op) ? 1 : ['*', '/', '%'].includes(op) ? 2 : 0
      if (rank <= min) return v
      take()
      v = combine(v, parse(rank), (a, b) =>
        op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? a / b : a % b,
      )
    }
  }
  let result = parse()
  if (
    i !== tokens.length ||
    !Number.isFinite(t) ||
    Array.isArray(value) !== Array.isArray(result) ||
    (Array.isArray(value) && value.length !== result.length) ||
    ![result]
      .flat()
      .every((v) => Number.isFinite(v) || (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)))
  )
    throw Error('无效的值或维度')
  return result
}
export function val(c, l, p, t) {
  try {
    return evaluate(c, l, p, t, [])
  } catch (e) {
    errors.add(displayName(l) + ' · ' + p + ' · ' + tr(e.message) + (zh ? '，已回退' : '. Using the original value.'))
    return sample(l, p, t)
  }
}
export const ports = {
  几何源: ['几何'],
  平移: ['几何', '几何', '向量'],
  分布: ['几何', '几何', '标量', '向量'],
  变形: ['几何', '几何', '场'],
  标量: ['标量'],
  向量: ['向量'],
  颜色: ['颜色'],
  场源: ['场'],
  显示: ['输出', '几何', '颜色'],
  发射: ['输出', '几何'],
  碰撞: ['输出', '几何'],
}
export function connect(c, node, i, from) {
  if (!from) {
    node.inputs[i] = null
    return
  }
  if (ports[node.kind][i + 1] !== ports[from.kind][0]) throw Error('端口类型不匹配')
  function check(n) {
    if (n === node) throw Error('连线造成循环')
    n?.inputs.forEach((id) => id && check(c.nodes.find((a) => a.id === id)))
  }
  check(from)
  node.inputs[i] = from.id
}
export function graph(c, l, t) {
  let out = l.branch
    ? c.nodes.find((n) => n.id === l.branch)
    : c.nodes.find((n) => n.layer === l.id && n.kind === '显示')
  function read(id, seen = []) {
    if (!id) return
    let n = c.nodes.find((n) => n.id === id)
    if (!n || seen.includes(n)) return
    let target = by(c, n.layer),
      [a, b, d] = n.inputs.map((id) => read(id, [...seen, n]))
    if (n.kind === '场源') return target?.id
    if (n.kind === '几何源') return target && { source: target.id, ops: [] }
    if (['标量', '向量', '颜色'].includes(n.kind)) return target ? val(c, target, n.id, t) : n.value
    if (a?.ops) {
      if (n.kind === '分布') a.ops.push({ count: b ?? 3, move: d || [80, 0, 0] })
      if (n.kind === '平移') a.ops.push({ count: 1, move: b || [50, 0, 0], single: true })
      if (n.kind === '变形') a.field = b
      if (n.kind === '显示') a.color = b
      return a
    }
  }
  return out ? read(out.id) || { missing: true } : null
}
export function feed(c, l, kind) {
  let sink = c.nodes.find((n) => n.layer === l.id && n.kind === kind)
  if (!sink) return by(c, kind === '发射' ? l.source : l.collider)
  const branch = sink.inputs[0],
    display = c.nodes.find((n) => n.kind === '显示' && n.inputs[0] === branch && branch)
  if (display) return by(c, display.layer)
  let node = c.nodes.find((n) => n.id === branch)
  for (let i = 0; node && i < c.nodes.length; i++) {
    if (node.kind === '几何源') {
      let source = by(c, node.layer)
      return source && { ...source, branch }
    }
    node = c.nodes.find((n) => n.id === node.inputs[0])
  }
  errors.add(tr(kind) + (zh ? '节点未连接' : ' node disconnected'))
}
export function at(c, l, t) {
  let o = { ...l }
  for (let p of new Set([...Object.keys(l.k), ...Object.keys(l.e)])) o[p] = val(c, l, p, t)
  return o
}
export function local(o) {
  const q = new T.Quaternion().setFromEuler(new T.Euler(o.rx * rad, o.ry * rad, o.rotation * rad, 'ZYX'))
  return new M()
    .compose(new V(...o.position), q, new V(...o.scale).multiplyScalar(0.01))
    .multiply(new M().makeTranslation(...o.anchor.map((a) => -a)))
}
export function base(c, l, t, seen = new Set()) {
  if (seen.has(l)) throw Error('父级循环')
  seen.add(l)
  let parent = by(c, l.parent)
  return (parent ? world(c, parent, t, seen) : new M()).multiply(
    l.bind ? new M().fromArray(l.bind) : new M(),
  )
}
export function world(c, l, t, seen) {
  return base(c, l, t, seen).multiply(local(at(c, l, t)))
}
export function reparent(c, l, id, t) {
  let prev = base(c, l, t),
    p = by(c, id)
  for (let x = p; x; x = by(c, x.parent)) if (x === l) throw Error('禁止父级循环')
  l.parent = id
  l.bind = (p ? world(c, p, t).invert() : new M()).multiply(prev).toArray()
}
export function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
