import { T, rng, clamp } from './core.js'
const maps = new Map()
function texture(w, h, draw) {
  let c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  let map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  return map
}
export function studio() {
  let env = texture(1024, 512, (ctx, w, h) => {
    let g = ctx.createLinearGradient(0, 0, 0, h)
    for (let [t, color] of [
      [0, '#8698a7'],
      [0.19, '#ecf5fa'],
      [0.27, '#4a5c68'],
      [0.48, '#112334'],
      [0.56, '#846458'],
      [0.59, '#151619'],
      [1, '#6c5543'],
    ])
      g.addColorStop(t, color)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    for (let [x, y, a, b, col] of [
      [160, 120, 132, 96, '#fff'],
      [530, 96, 128, 320, '#fbcc8b'],
      [780, 140, 55, 228, '#fff'],
      [340, 134, 46, 200, '#121724'],
      [24, 325, 260, 26, '#ffd39a'],
      [722, 302, 210, 23, '#dfeff8'],
    ]) {
      ctx.fillStyle = col
      ctx.fillRect(x, y, a, b)
    }
  })
  env.mapping = T.EquirectangularReflectionMapping
  return env
}
function noise(ctx, w, h, seed) {
  let r = rng(seed)
  for (let step of [256, 128, 64, 32, 16, 8, 4, 2, 1]) {
    let c = document.createElement('canvas')
    c.width = Math.max(2, w / step)
    c.height = Math.max(2, h / step)
    let g = c.getContext('2d'),
      d = g.createImageData(c.width, c.height)
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i] = d.data[i + 1] = d.data[i + 2] = r() * 255
      d.data[i + 3] = 255
    }
    g.putImageData(d, 0, 0)
    ctx.globalAlpha = step === 1 ? 0.26 : 0.2
    ctx.drawImage(c, 0, 0, w, h)
  }
  ctx.globalAlpha = 1
}
function dial(ctx, w, h) {
  ctx.fillStyle = '#121921'
  ctx.fillRect(0, 0, w, h)
  ctx.save()
  ctx.globalCompositeOperation = 'overlay'
  noise(ctx, w, h, 541)
  noise(ctx, w, h, 67)
  ctx.restore()
  ctx.translate(w / 2, h / 2)
  let r = rng(123),
    halo = ctx.createRadialGradient(0, 0, 55, 0, 0, w * 0.51)
  for (let [t, c] of [
    [0, '#b4502037'],
    [0.35, '#a6532622'],
    [0.65, '#213f4c19'],
    [1, '#020508c9'],
  ])
    halo.addColorStop(t, c)
  ctx.fillStyle = halo
  ctx.fillRect(-w / 2, -h / 2, w, h)
  ctx.strokeStyle = '#efac6199'
  for (let radius of [407, 421, 482, 488, 540, 703]) {
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, Math.PI * 2)
    ctx.lineWidth = radius === 482 ? 2 : 0.8
    ctx.stroke()
  }
  for (let i = 0; i < 240; i++) {
    ctx.rotate((2 * Math.PI) / 240)
    ctx.beginPath()
    ctx.moveTo(0, 428)
    ctx.lineTo(0, i % 10 ? (i % 2 ? 434 : 439) : 469)
    ctx.lineWidth = i % 10 ? 1 : 3
    ctx.stroke()
    if (i % 30 === 0) {
      ctx.beginPath()
      ctx.moveTo(-8, 512)
      ctx.lineTo(0, 496)
      ctx.lineTo(8, 512)
      ctx.lineTo(0, 528)
      ctx.closePath()
      ctx.fillStyle = '#fac788b0'
      ctx.fill()
    }
  }
  // Accents cut into the dial at the four cardinal points.
  ctx.strokeStyle = '#eab36e6b'
  ctx.lineWidth = 1.3
  for (let j = 0; j < 4; j++) {
    ctx.rotate(Math.PI / 2)
    for (let r of [555, 562]) {
      ctx.beginPath()
      ctx.arc(0, 0, r, -0.32, 0.32)
      ctx.stroke()
    }
    for (let i = -5; i <= 5; i++) {
      let a = i * 0.05
      ctx.beginPath()
      ctx.arc(Math.cos(a) * 577, Math.sin(a) * 577, i ? 1.4 : 3, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.moveTo(582, 0)
    ctx.lineTo(659, 0)
    ctx.stroke()
  }
  for (let i = 0; i < 210; i++) {
    let x = (r() - 0.5) * w,
      y = (r() - 0.5) * h,
      s = r() ** 3 * 3.4 + 0.4
    let glow = ctx.createRadialGradient(x, y, 0, x, y, s * 5)
    glow.addColorStop(0, '#f4a34b88')
    glow.addColorStop(1, '#e2691400')
    ctx.fillStyle = glow
    ctx.fillRect(x - 5 * s, y - 5 * s, 10 * s, 10 * s)
    ctx.fillStyle = '#ffcd8bcc'
    ctx.fillRect(x, y, s, s)
  }
  for (let i = 0; i < 3800; i++) {
    let x = (r() - 0.5) * w,
      y = (r() - 0.5) * h,
      s = Math.pow(r(), 8) * 2 + 0.4
    ctx.fillStyle = 'rgba(255,174,89,' + r() * 0.42 + ')'
    ctx.fillRect(x, y, s, s)
  }
}
export function finish(group, o) {
  if (o.texture === '无') return
  let key = o.texture
  if (!maps.has(key)) {
    if (key === '星盘') maps.set(key, texture(2048, 1152, dial))
    else
      maps.set(
        key,
        texture(1024, 1024, (ctx, w, h) => {
          ctx.fillStyle = '#dbdbdb'
          ctx.fillRect(0, 0, w, h)
          ctx.globalCompositeOperation = 'multiply'
          noise(ctx, w, h, 32)
          let r = rng(8634)
          for (let i = 0; i < 2700; i++) {
            let x = r() * w,
              y = r() * h
            ctx.strokeStyle = 'rgba(64,64,64,' + r() * 0.38 + ')'
            ctx.beginPath()
            ctx.moveTo(x, y)
            ctx.lineTo(x + r() * 42, y - r() * 10)
            ctx.stroke()
          }
        }),
      )
  }
  for (let mesh of group.children) {
    let mat = mesh.material,
      g = mesh.geometry,
      pos = g.attributes.position,
      uv = []
    let dial = key === '星盘'
    for (let i = 0; i < pos.count; i++)
      uv.push(pos.getX(i) / (dial ? o.width : 360) + 0.5, pos.getY(i) / (dial ? o.height : 360) + 0.5)
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    let map = maps.get(key)
    map.wrapS = map.wrapT = T.RepeatWrapping
    if (dial || !o.three) mat.map = map
    else {
      mat.bumpMap = map
      mat.bumpScale = o.amount * 0.011
      mat.roughnessMap = map
      mat.roughness *= 3.1
      mat.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n diffuseColor.rgb *= 0.69 + min(0.7,texture2D(roughnessMap,vRoughnessMapUv).g * 1.5);',
        )
      }
    }
  }
}
