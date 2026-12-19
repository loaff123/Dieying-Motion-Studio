import { V, T, rng, at, active, world, by, feed, clamp, errors } from './core.js'
import { build, surface, fieldSampler, paths, contours } from './geometry.js'
const memo = new Map(),
  fps = 30,
  dt = 1 / fps
export function invalidate() {
  memo.clear()
}
function priorPoint(now, prev, index, indices, weights) {
  let mesh = prev?.children[index],
    current = now.children[index]
  if (
    !mesh ||
    !current ||
    mesh.geometry.attributes.position.count !== current.geometry.attributes.position.count
  )
    return
  let p = new V()
  for (let i = 0; i < 3; i++)
    p.addScaledVector(
      new V().fromBufferAttribute(mesh.geometry.attributes.position, indices[i]),
      weights[i],
    )
  return p.applyMatrix4(mesh.matrixWorld)
}
function simulate(c, l, t) {
  let frame = Math.max(0, Math.floor((t - l.start) * fps + 1e-6)),
    cache = memo.get(l)
  if (!cache) {
    cache = { frames: [], pool: [], balance: 0, random: rng(l.seed) }
    memo.set(l, cache)
  }
  let { pool, frames, random } = cache
  for (let j = frames.length; j <= frame; j++) {
    let time = l.start + j / fps,
      a = at(c, l, time),
      origin = new V().applyMatrix4(world(c, l, time)),
      fields = c.layers
        .filter((f) => f.type === 'field' && active(f, time) && (!f.particleId || f.particleId === l.id))
        .map((f) => fieldSampler(c, f, time))
    let target = feed(c, l, '碰撞'),
      wall = target && pool.length && active(target, time) ? build(c, target, time) : null
    let shift = wall ? world(c, target, time).multiply(world(c, target, time - dt).invert()) : null
    let extra = []
    for (let i = pool.length - 1; i >= 0; i--) {
      let q = pool[i],
        { p, v } = q
      q.age += dt
      if (q.age >= q.life) {
        pool.splice(i, 1)
        continue
      }
      v.multiplyScalar(Math.exp(-a.drag * dt)).addScaledVector(new V(...a.force), dt)
      v.y -= a.gravity * dt
      v.addScaledVector(origin.clone().sub(p).normalize(), a.pull * dt)
      for (let f of fields) v.addScaledVector(f(p), dt * 9)
      let next = p.clone().addScaledVector(v, dt)
      if (wall) {
        let prev = p.clone().applyMatrix4(shift),
          delta = next.clone().sub(prev),
          len = delta.length()
        if (len > 0.001) {
          let hit = new T.Raycaster(prev, delta.normalize(), 0.0001, len).intersectObject(wall)[0]
          if (hit) {
            let normal = hit.face.normal
              .clone()
              .applyNormalMatrix(new T.Matrix3().getNormalMatrix(hit.object.matrixWorld))
            if (normal.dot(delta) > 0) normal.negate()
            let { a: ia, b: ib, c: ic } = hit.face
            let last =
              hit.barycoord &&
              priorPoint(
                wall,
                cache.wall,
                wall.children.indexOf(hit.object),
                [ia, ib, ic],
                hit.barycoord.toArray(),
              )
            let motion = (last ? hit.point.clone().sub(last) : prev.sub(p)).multiplyScalar(fps)
            v.sub(motion)
            let vn = normal.multiplyScalar(v.dot(normal))
            v.sub(vn)
              .multiplyScalar(1 - a.friction / 100)
              .addScaledVector(vn, -a.bounce / 100)
              .add(motion)
            next.copy(hit.point).addScaledVector(v.clone().normalize(), 0.6)
            q.hit = true
            if (!q.child)
              for (let n = 0; n < a.secondary; n++)
                extra.push({
                  p: next.clone(),
                  v: v
                    .clone()
                    .multiplyScalar(random())
                    .add(new V(random() - 0.5, random(), random() - 0.5).multiplyScalar(130)),
                  age: 0,
                  life: a.life * 0.38,
                  history: [],
                  child: true,
                  hit: true,
                })
          }
        }
      }
      p.copy(next)
    }
    cache.wall = wall
    pool.push(...extra)
    let primary = feed(c, l, '发射'),
      wired = c.nodes.some((n) => n.layer === l.id && n.kind === '发射')
    let sources = [
      ...(wired && !primary ? [] : [primary]),
      ...a.emitters.map((id) => by(c, id)).filter(Boolean),
    ]
    cache.balance += Math.max(0, a.rate * dt)
    let total = Math.min(900, Math.floor(cache.balance))
    cache.balance -= total
    for (let src of sources) {
      let id = src?.id
      if (!total || pool.length > 5000) {
        cache.sources = {}
        break
      }
      let group = src && a.kind === '表面' ? build(c, src, time) : null
      if (!wired && a.source && !src) errors.add('找不到发射源')
      let parts = src && a.kind === '曲线' ? paths(c, src, time).flatMap((b) => contours(b.path).out) : []
      let motion = src ? world(c, src, time).multiply(world(c, src, time - dt).invert()) : null
      for (let k = 0; k < total; k++) {
        let best,
          p = origin.clone(),
          dir = new V(0, 1, 0)
        if (group) {
          for (let tries = 0; tries < (a.radius > 0 ? 18 : 1); tries++) {
            let pick = surface(group, random)
            if (pick && (!best || pick.p.distanceTo(origin) < best.p.distanceTo(origin))) best = pick
            if (best && best.p.distanceTo(origin) < a.radius) break
          }
          if (!best) continue
          p = best.p
          dir = best.normal
        } else if (parts.length) {
          let pt = parts[Math.floor(random() * parts.length)].it
          let xy = pt.getPointAt(pt.length * random())
          if (xy) p.set(xy.x, xy.y, 0).applyMatrix4(world(c, src, time))
        } else if (src) p.set(0, 0, 0).applyMatrix4(world(c, src, time))
        let jitter = new V(random() - 0.5, random() - 0.45, random() - 0.38).normalize()
        let v = dir
          .lerp(jitter, a.spread / 100)
          .normalize()
          .multiplyScalar(a.speed * (0.38 + random() * 0.97))
        let last = best && priorPoint(group, cache.sources?.[id], best.index, best.indices, best.weights)
        if (last) v.addScaledVector(p.clone().sub(last), fps * 0.35)
        else if (motion) v.addScaledVector(p.clone().applyMatrix4(motion).sub(p), fps * 0.35)
        pool.push({ p, v, age: 0, life: a.life * (0.75 + random() * 0.5), history: [] })
      }
      if (group) {
        cache.sources ??= {}
        cache.sources[id] = group
      }
    }
    frames.push(
      pool.map((q) => {
        q.history.unshift(q.p.clone())
        q.history.length = Math.min(q.history.length, 1 + Math.floor(a.trail))
        return { path: q.history.slice(), v: q.v.clone(), f: q.age / q.life, hit: q.hit }
      }),
    )
  }
  return [frames[frame], t - l.start - frame * dt]
}
export function particles(c, l, t) {
  let [data, fraction] = simulate(c, l, t),
    a = at(c, l, t)
  let verts = [],
    cols = [],
    start = new T.Color(a.color),
    end = new T.Color(a.finalColor),
    bounce = new T.Color(a.hitColor)
  for (let { path, f, hit, v } of data) {
    let p = path[0].clone().addScaledVector(v, fraction),
      r = (a.size * (1 - f) + a.finalSize * f) * 0.5,
      color = (hit ? bounce : start).clone().lerp(end, f)
    let point = (x, y, z, u) => {
      verts.push(x, y, z)
      cols.push(color.r, color.g, color.b, ((1 - f) * u * a.opacity) / 100)
    }
    let { x, y, z } = p
    point(x - r, y, z, 1)
    point(x, y + r, z, 1)
    point(x + r, y, z, 1)
    point(x - r, y, z, 1)
    point(x, y - r, z, 1)
    point(x + r, y, z, 1)
    for (let i = 1; i < path.length; i++) {
      let q = path[i],
        d = p.clone().sub(q),
        u = 1 - i / path.length,
        s = (a.trailWidth * u * 0.5) / Math.max(0.01, Math.hypot(d.x, d.y)),
        dx = d.y * s,
        dy = -d.x * s
      for (let [b, k] of [
        [p, 1],
        [q, 1],
        [q, -1],
        [p, 1],
        [p, -1],
        [q, -1],
      ])
        point(b.x + k * dx, b.y + k * dy, b.z, u)
      p = q
    }
  }
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(cols, 4))
  let mesh = new T.Mesh(
    g,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  mesh.userData.layer = l
  mesh.renderOrder = 10
  mesh.frustumCulled = false
  return mesh
}
