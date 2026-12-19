import { zh } from './i18n.js'
import { T, V, M, clamp, rad, at, world, by, errors, active, mix, graph, val } from './core.js'
const P = window.paper
P.setup(new P.Size(1, 1))
P.settings.insertItems = false
export const [han, latin] = await Promise.all([
  fetch('./vendor/strokes.bin').then((r) =>
    new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json(),
  ),
  fetch('./vendor/latin.json').then((r) => r.json()),
])
const cache = new Map()
function glyph(ch, progress) {
  let id = ch + progress
  if (cache.has(id)) return cache.get(id).clone()
  let path = new P.CompoundPath()
  if (han[ch]) {
    let [ss, mm] = han[ch]
    for (let i = 0; i < ss.length; i++) {
      let f = progress * ss.length - i
      if (f <= 0) break
      let stroke = new P.Path(ss[i])
      if (f < 1) {
        const m = new P.Path(mm[i]),
          d = m.length * f,
          pt = m.getPointAt(d),
          normal = m.getNormalAt(d)
        if (pt && normal) {
          let h = normal.multiply(1500),
            v = m.getTangentAt(d).multiply(1800)
          let mask = new P.Path([
            pt.add(h),
            pt.subtract(h),
            pt.subtract(h).subtract(v),
            pt.add(h).subtract(v),
          ])
          mask.closed = true
          stroke = stroke.intersect(mask)
        }
      }
      path = path.unite(stroke)
    }
    path.translate([-512, -390])
  } else if (Object.hasOwn(latin.glyphs, ch) && latin.glyphs[ch].o) {
    const g = latin.glyphs[ch],
      a = g.o.trim().split(' ')
    let s = ''
    const point = () => [Number(a.shift()) - g.ha / 2, Number(a.shift()) - 500].join(' ') + ' '
    while (a.length) {
      let cmd = a.shift(),
        end = point()
      s += cmd.toUpperCase() + (cmd === 'q' ? point() : cmd === 'b' ? point() + point() : '') + end
    }
    path = new P.CompoundPath(s.replaceAll('B', 'C'))
    path.scale(0.76, [0, 0])
    for (let p of path.children) p.closed = true
  } else if (ch.trim()) {
    path = new P.CompoundPath('M-330 -400H330V400H-330Z M-280 -350V350H280V-350Z')
  }
  if (cache.size > 320) cache.delete(cache.keys().next().value)
  cache.set(id, path)
  return path.clone()
}
export function contours(path) {
  let parts = path.children?.slice() || [path],
    out = []
  for (let it of parts) {
    if (!it.segments.length) continue
    let a = it.clone(false)
    a.flatten(0.75)
    let pts = a.segments.map((p) => new T.Vector2(p.point.x, p.point.y))
    if (pts.length < 2) continue
    out.push({ pts, closed: it.closed, area: Math.abs(it.area), it, holes: [] })
  }
  out.sort((a, b) => b.area - a.area)
  let list = []
  for (let [i, e] of out.entries()) {
    if (!e.closed) continue
    let parent = out
      .slice(0, i)
      .reverse()
      .find((f) => f.closed && f.it.contains(e.it.firstSegment.point))
    e.hole = parent && !parent.hole
    if (e.hole) {
      parent.holes.push(new T.Path(e.pts))
      continue
    }
    let s = new T.Shape(e.pts)
    s.holes = e.holes
    list.push(s)
  }
  return { list, out }
}
function textPaths(o) {
  let lines = o.text.split('\n'),
    all = [...o.text.replaceAll('\n', '')],
    count = 0,
    word = -1,
    result = []
  for (let [r, line] of lines.entries()) {
    let chars = [...line],
      dx = o.size + o.spacing
    for (let [i, ch] of chars.entries()) {
      if (!ch.trim()) {
        count++
        continue
      }
      if (!han[ch] && !Object.hasOwn(latin.glyphs, ch)) errors.add(zh ? '字库缺字 ' + ch + '，显示空框' : 'Missing glyph ' + ch + '. A box replaces it.')
      if (!i || /\s/.test(chars[i - 1])) word++
      let idx = o.unit === '行' ? r : o.unit === '词' ? word : count,
        N =
          o.unit === '行' ? lines.length : o.unit === '词' ? o.text.trim().split(/\s+/).length : all.length
      let x = (100 * (idx + 0.5)) / N - o.offset,
        w = clamp(Math.min(x - o.from, o.to - x) / Math.max(0.001, o.soft) + 0.5)
      let path = glyph(ch, clamp((o.write / 100) * all.length - count++))
      path.scale((o.size / 1024) * mix(1, o.zoom / 100, w), [0, 0])
      path.rotate(o.spin * w, [0, 0])
      path.translate([
        (i - (chars.length - 1) * { 居中: 0.5, 左齐: 0, 右齐: 1 }[o.align]) * dx + o.shift[0] * w,
        (((lines.length - 1) / 2 - r) * o.size * o.leading) / 100 + o.shift[1] * w,
      ])
      result.push({ path, alpha: mix(1, o.fade / 100, w), z: o.shift[2] * w })
    }
  }
  return result
}
export function makePath(o) {
  if (o.shape === '路径' && o.paths) {
    const a = new P.CompoundPath()
    for (let ring of o.paths) {
      const path = new P.Path(
        ring.map(([x, y, a, b, d, e]) => new P.Segment([x, y], [a || 0, b || 0], [d || 0, e || 0])),
      )
      path.closed = !o.open
      a.addChild(path)
    }
    return a.reorient(false)
  }
  const rect = new P.Rectangle(-o.width / 2, -o.height / 2, o.width, o.height)
  return o.shape === '椭圆' ? new P.Path.Ellipse(rect) : new P.Path.Rectangle(rect, o.corner)
}
export function paths(c, l, t, seen = new Set()) {
  if (!l || seen.has(l)) {
    errors.add('几何引用无效或循环')
    return []
  }
  seen.add(l)
  let o = at(c, l, t),
    net = graph(c, l, t)
  if (net?.missing) {
    errors.add('显示节点缺少几何输入')
    return []
  }
  let source = net?.source || o.source
  let arr =
    o.full && by(c, source)?.type === 'text'
      ? textPaths({ ...at(c, by(c, source), t), write: 100 })
      : source && source !== o.id
        ? paths(c, by(c, source), t, seen)
        : o.type === 'text'
          ? textPaths(o)
          : [{ path: makePath(o), alpha: 1, z: 0 }]
  for (let op of [...(net?.ops || []), ...o.ops]) {
    let n = o[op.id]
    if (op.count !== undefined || op.kind === '重复') {
      let v = op.move || o[op.id + 'move']
      arr = arr
        .flatMap((a) =>
          Array.from({ length: clamp(Math.round(op.count ?? n), 0, 100) }, (_, i) => {
            let j = i + (op.single ? 1 : 0),
              path = a.path.clone(false)
            path.translate([v[0] * j, v[1] * j])
            return { ...a, path, z: a.z + v[2] * j }
          }),
        )
        .slice(0, 500)
    } else if (op.kind === '修剪') {
      for (let a of arr) {
        let ps = a.path.children?.slice() || [a.path],
          remain = ps.reduce((s, x) => s + x.length, 0) * clamp(n / 100)
        let path = new P.CompoundPath()
        for (let s of ps) {
          let length = s.length
          if (remain >= length) path.addChild(s.clone(false))
          else if (remain > 0) {
            let q = s.clone(false)
            q.closed = false
            if (s.closed) q.add(s.firstSegment.clone())
            q.splitAt(remain)
            path.addChild(q)
          }
          remain -= length
        }
        a.path = path
      }
    } else if (op.target) {
      let target = by(c, op.target)
      if (!target) {
        errors.add('布尔运算缺少目标')
        continue
      }
      let tr = world(c, l, t)
        .invert()
        .multiply(world(c, target, t)).elements
      let others = paths(c, target, t, new Set(seen))
      for (let a of arr)
        for (let b of others) {
          let shape = b.path.clone(false)
          shape.transform(new P.Matrix(tr[0], tr[1], tr[4], tr[5], tr[12] + n, tr[13]))
          a.path = a.path[{ 并集: 'unite', 差集: 'subtract', 交集: 'intersect' }[op.kind]](shape)
        }
    }
  }
  return arr
}
export function fieldSampler(c, f, t) {
  let a = at(c, f, t),
    origin = new V().applyMatrix4(world(c, f, t))
  return (p) => {
    let v = p.clone().sub(origin),
      d = v.length(),
      w = clamp(1 - d / Math.max(0.001, a.radius)) ** 2 * a.power
    if (a.kind === '噪声')
      return new V(
        Math.sin(v.y * 0.03 * a.frequency + t),
        Math.cos(v.x * 0.04 * a.frequency + t),
        Math.sin(v.x * 0.05 + t),
      ).multiplyScalar(w)
    if (a.kind === '旋涡') return new V(-v.y, v.x, 0).normalize().multiplyScalar(w)
    return new V(...a.direction).multiplyScalar(w / 100)
  }
}
export function deform(c, o, t, g, m) {
  let fields = c.layers
    .filter(
      (f) =>
        f.type === 'field' &&
        active(f, t) &&
        (o.graphField === f.id || (!f.nodeOnly && (!f.targetId || o.id === f.targetId))),
    )
    .map((f) => fieldSampler(c, f, t))
  if (!o.twist && !o.bend && !o.pins.length && !fields.length) return
  let pos = g.attributes.position,
    inv = m.clone().invert()
  for (let i = 0; i < pos.count; i++) {
    let p = new V().fromBufferAttribute(pos, i),
      q = p.clone(),
      sum = 0,
      v = new V()
    for (let pin of o.pins) {
      let r = p.clone().sub(new V(...pin.origin)),
        w = 1 / (1 + r.lengthSq() / pin.radius ** 2) ** 2
      let u = r
        .clone()
        .applyAxisAngle(new V(0, 0, 1), o[pin.id + 'rot'] * rad)
        .multiplyScalar(o[pin.id + 'scale'] / 100)
        .sub(r)
        .add(new V(...o[pin.id]))
      v.addScaledVector(u, w)
      sum += w
    }
    q.addScaledVector(v, 1 / Math.max(1, sum))
    q.applyAxisAngle(new V(0, 1, 0), (o.twist * rad * q.y) / 300)
    q.y += (o.bend * q.x * q.x) / 90000
    if (fields.length) {
      let a = q.clone().applyMatrix4(m)
      q.copy(a)
      for (let f of fields) q.add(f(a))
      q.applyMatrix4(inv)
    }
    pos.setXYZ(i, q.x, q.y, q.z)
  }
  g.computeVertexNormals()
}
// Split long triangles before non-rigid transforms, sharing midpoint coordinates.
function refine(g) {
  if (g.index) g = g.toNonIndexed()
  const data = g.attributes.position,
    points = []
  function cut(a, b, c, depth) {
    let d = [a.distanceToSquared(b), b.distanceToSquared(c), c.distanceToSquared(a)]
    if (depth >= 7 || Math.max(...d) < 1500) {
      points.push(...a.toArray(), ...b.toArray(), ...c.toArray())
      return
    }
    if (d[1] > d[0] && d[1] >= d[2]) [a, b, c] = [b, c, a]
    else if (d[2] > d[0]) [a, b, c] = [c, a, b]
    const mid = a.clone().lerp(b, 0.5)
    cut(a, mid, c, depth + 1)
    cut(mid, b, c, depth + 1)
  }
  for (let i = 0; i < data.count; i += 3)
    cut(...[i, i + 1, i + 2].map((j) => new V().fromBufferAttribute(data, j)), 0)
  let h = new T.BufferGeometry()
  h.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  h.computeVertexNormals()
  return h
}
const meshCache = new Map()
export function build(c, l, t) {
  let o = at(c, l, t),
    m = world(c, l, t),
    group = new T.Group()
  let net = graph(c, l, t)
  if (net?.color) o.color = net.color
  o.graphField = net?.field
  group.matrixAutoUpdate = false
  group.matrix.copy(m)
  group.userData.layer = l
  let distort = !!(
    o.twist ||
    o.bend ||
    o.pins.some((a) => o[a.id].some((x) => x !== 0) || o[a.id + 'rot'] || o[a.id + 'scale'] !== 100) ||
    c.layers.some(
      (f) =>
        f.type === 'field' && active(f, t) && (!f.targetId || f.targetId === l.id || o.graphField === f.id),
    )
  )
  const signature =
    !o.ops.length &&
    !o.source &&
    !net?.ops?.length &&
    (!net || net.source === o.id) &&
    !o.stroke &&
    JSON.stringify([
      o.type,
      o.text,
      o.write,
      o.size,
      o.spacing,
      o.align,
      o.leading,
      o.from,
      o.to,
      o.offset,
      o.soft,
      o.shift,
      o.spin,
      o.zoom,
      o.fade,
      o.unit,
      o.shape,
      o.width,
      o.height,
      o.corner,
      o.paths,
      o.open,
      o.depth,
      o.bevel,
      o.twist !== 0,
      distort,
    ])
  let saved = meshCache.get(l.id)
  const cached = signature && saved?.signature === signature
  let records = []
  for (let { path, alpha, z, template } of cached ? saved.records : paths(c, l, t)) {
    let g
    if (template) {
      g = template.clone()
      if (!o.fill) continue
    } else {
      let { list, out } = contours(path)
      if (o.stroke > 0)
        for (let { pts, closed } of out) {
          let curve = new T.CurvePath()
          for (let i = 1; i < pts.length + Number(closed); i++) {
            const f = (p) => new V(p.x, p.y, z + o.depth / 2 + 0.2)
            curve.add(new T.LineCurve3(f(pts[i - 1]), f(pts[i % pts.length])))
          }
          if (curve.getLength() <= 0) continue
          let edge = new T.TubeGeometry(curve, Math.max(16, pts.length * 3), o.stroke / 2, 6, closed)
          deform(c, o, t, edge, m)
          let line = new T.Mesh(
            edge,
            new T.MeshBasicMaterial({
              color: o.ink,
              transparent: true,
              opacity: (o.opacity / 100) * alpha,
            }),
          )
          line.userData.layer = l
          group.add(line)
        }
      if (!list.length || !o.fill || alpha <= 0) continue
      let b = Math.min(o.bevel, o.depth * 0.45)
      g =
        o.depth > 0
          ? new T.ExtrudeGeometry(list, {
              depth: Math.max(0.001, o.depth - 2 * b),
              bevelEnabled: b > 0,
              bevelSize: b,
              bevelThickness: b,
              bevelSegments: 3,
              steps: o.twist ? 6 : 1,
            })
          : new T.ShapeGeometry(list)
      if (distort) g = refine(g)
      g.translate(0, 0, z - (o.depth / 2 - b))
      if (signature) records.push({ template: g.clone(), alpha, z })
    }
    if (distort) deform(c, o, t, g, m)
    let opacity = (alpha * o.opacity) / 100
    let mat = o.three
      ? new T.MeshStandardMaterial({
          color: o.color,
          metalness: o.metal / 100,
          roughness: Math.max(0.04, o.rough / 100),
          emissive: o.color,
          emissiveIntensity: o.glow * 0.01,
        })
      : new T.MeshBasicMaterial({ color: o.color })
    Object.assign(mat, { side: T.DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 })
    let mesh = new T.Mesh(g, mat)
    mesh.castShadow = o.cast
    mesh.receiveShadow = o.receive
    mesh.userData.layer = l
    group.add(mesh)
  }
  if (!cached && signature && records.length) {
    if (meshCache.size > 80) meshCache.delete(meshCache.keys().next().value)
    meshCache.set(l.id, { signature, records })
  }
  group.updateMatrixWorld()
  return group
}
export function surface(group, random) {
  let meshes = group.children.filter((x) => x.isMesh)
  if (!meshes.length) return
  let index = Math.floor(random() * meshes.length),
    mesh = meshes[index],
    g = mesh.geometry,
    pos = g.attributes.position
  if (pos.count < 3) return
  let n = Math.floor((random() * (g.index?.count || pos.count)) / 3) * 3
  let [a, b, c] = [0, 1, 2].map((i) =>
    new V().fromBufferAttribute(pos, g.index ? g.index.getX(n + i) : n + i).applyMatrix4(mesh.matrixWorld),
  )
  let u = Math.sqrt(random()),
    v = random()
  return {
    index,
    indices: [0, 1, 2].map((i) => (g.index ? g.index.getX(n + i) : n + i)),
    weights: [1 - u, u * (1 - v), u * v],
    p: a
      .clone()
      .multiplyScalar(1 - u)
      .addScaledVector(b, u * (1 - v))
      .addScaledVector(c, u * v),
    normal: T.Triangle.getNormal(a, b, c, new V()),
  }
}
