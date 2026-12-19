import { T, V, rad, world, at, active, errors, clamp, by } from './core.js'
import { build } from './geometry.js'
import { particles } from './particles.js'
import { studio, finish } from './surfaces.js'
export const canvas = document.querySelector('#screen'),
  renderer = new T.WebGLRenderer({ canvas, alpha: true, preserveDrawingBuffer: true, antialias: true })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
const env = studio(),
  quad = new T.Mesh(new T.PlaneGeometry(2, 2)),
  ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
const shader = new T.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  transparent: false,
  uniforms: {},
  vertexShader: `
varying vec2 v;
void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `
varying vec2 v;
uniform sampler2D src,other,depth;
uniform int mode,blend;
uniform vec4 arg;
uniform vec2 px;
uniform vec3 tint;
vec4 over(vec4 a,vec4 b){
 vec3 x=a.rgb/max(.00001,a.a),y=b.rgb/max(.00001,b.a),z=x;
 if(blend==1)z=x+y;
 if(blend==2)z=x+y-x*y;
 if(blend==3)z=x*y;
 if(blend==4)z=mix(2.*x*y,1.-2.*(1.-x)*(1.-y),step(.5,y));
 return vec4(a.rgb*(1.-b.a)+b.rgb*(1.-a.a)+a.a*b.a*z,a.a+b.a-a.a*b.a);
}
vec4 blur(vec2 stepSize){
 vec4 s=vec4(0.);float sum=0.;
 for(int i=-8;i<=8;i++){
 float x=float(i),w=exp(-x*x*.06125);
 vec2 q=v+stepSize*x*.25;sum+=w;
 if(all(greaterThanEqual(q,vec2(0.)))&&all(lessThanEqual(q,vec2(1.))))s+=texture2D(src,q)*w;
 }
 return s/sum;
}
void main(){
 vec4 a=texture2D(src,v),b=texture2D(other,v),o=a;
 if(mode==1)o=over(a,b);
 if(mode==2)o=blur(arg.xy*px);
 if(mode==3)o=vec4(a.rgb+b.rgb*arg.x,max(a.a,b.a*min(1.,arg.x)));
 if(mode==4){ float f=texture2D(other,v-arg.xy*px).a*arg.z; o=over(a,vec4(tint*f,f)); }
 if(mode==5){
 vec3 k=vec3(.57735),c=a.rgb*cos(arg.x)+cross(k,a.rgb)*sin(arg.x)+k*dot(k,a.rgb)*(1.-cos(arg.x));
 o.rgb=max(vec3(0.),mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,arg.y)*arg.z);
 }
 if(mode==6){float m=arg.x>0.?dot(b.rgb,vec3(.2126,.7152,.0722)):b.a;if(arg.y>0.)m=1.-m;o=a*m;}
 if(mode==7)o=mix(b,a,arg.x);
 if(mode==8){
 float d=texture2D(depth,v).r,dist=arg.x*arg.y/(arg.y-d*(arg.y-arg.x));
 float radius=min(16.,arg.w*abs(dist-arg.z)/max(dist,.1));
 if(radius>.35){for(int i=1;i<17;i++){float f=float(i);o+=texture2D(src,v+vec2(cos(f*2.4),sin(f*2.4))*px*sqrt(f/16.)*radius);}o/=17.;}
 }
 if(mode==9){vec3 x=max(vec3(0.),a.rgb/max(a.a,.0001));x=mix(x,1.-.28*exp(-(x-.72)/.28),step(.72,x));o=vec4(sRGBTransferOETF(vec4(x,1.)).rgb*a.a,a.a);}
 if(mode==10)o=a*arg.x;
 if(mode==11)o=mix(b,a,texture2D(depth,v).a*arg.x);
 if(mode==12)o=max(vec4(0.),a-vec4(arg.x,arg.x,arg.x,0.))*smoothstep(arg.x,arg.x+.3,max(a.r,max(a.g,a.b)));
 gl_FragColor=o;
}`,
})
quad.material = shader
const free = [],
  used = new Set(),
  garbage = []
let W, H
function alloc(scene = false) {
  let i = free.findIndex((x) => !!x.depthTexture === scene),
    r =
      i < 0
        ? new T.WebGLRenderTarget(W, H, {
            type: T.HalfFloatType,
            depthBuffer: scene,
            depthTexture: scene ? new T.DepthTexture(W, H) : null,
            samples: scene ? 4 : 0,
          })
        : free.splice(i, 1)[0]
  used.add(r)
  renderer.setRenderTarget(r)
  renderer.clear()
  return r
}
function drop(...rr) {
  for (let r of rr) if (used.delete(r)) free.push(r)
}
function pass(mode, a, b = a, args = [], blend = 0, col = '#000000', depth = null) {
  const dst = mode === 9 ? null : alloc()
  let u = {
    src: a.texture || a,
    other: b.texture || b,
    depth: depth || a.texture || a,
    mode,
    px: [1 / W, 1 / H],
    arg: [...args, 0, 0, 0, 0].slice(0, 4),
    blend,
    tint: new T.Color(col),
  }
  for (let key in u) shader.uniforms[key] = { value: u[key] }
  shader.uniformsNeedUpdate = true
  renderer.setRenderTarget(dst)
  renderer.render(quad, ortho)
  return dst
}
function blur(a, r) {
  let current = a
  for (let size of r > 6 ? [2.6, r * 0.38, r * 0.86] : [r]) {
    let x = pass(2, current, current, [size, 0]),
      y = pass(2, x, x, [0, size])
    drop(x)
    if (current !== a) drop(current)
    current = y
  }
  return current
}
export let hits = [],
  camera,
  flat
export function cameras(c, t) {
  let l = c.layers.find((x) => x.type === 'camera' && active(x, t)),
    o = l ? at(c, l, t) : null
  let cam = new T.PerspectiveCamera(o?.fov || 36, c.w / c.h, 1, 30000)
  cam.position.copy(
    l ? new V(...o.anchor).applyMatrix4(world(c, l, t)) : new V(0, 0, c.h / 2 / Math.tan(18 * rad)),
  )
  cam.lookAt(new V(...(o?.target || [])))
  cam.updateMatrixWorld()
  let f = new T.OrthographicCamera(-c.w / 2, c.w / 2, c.h / 2, -c.h / 2, 1, 30000)
  f.position.z = 10000
  f.updateMatrixWorld()
  return { cam, f, o }
}
const materialPool = new Map()
function reuseMaterial(obj, l) {
  for (let [index, mesh] of obj.children.entries()) {
    let a = mesh.material
    if (!a?.isMeshStandardMaterial || l.stroke) continue
    let key = l.id + ':' + l.texture + ':' + a.transparent + ':' + index
    let b = materialPool.get(key)
    if (!b) {
      materialPool.set(key, a)
      a.userData.keep = true
    } else {
      b.color.copy(a.color)
      b.emissive.copy(a.emissive)
      for (let p of ['metalness', 'roughness', 'opacity', 'bumpScale', 'emissiveIntensity']) b[p] = a[p]
      mesh.material = b
    }
  }
  if (materialPool.size > 100) {
    let k = materialPool.keys().next().value
    materialPool.get(k).dispose()
    materialPool.delete(k)
  }
}
function scenePass(c, layers, t, ct, record, pre) {
  let scene = new T.Scene(),
    three = layers[0].three,
    cam = three ? ct.cam : ct.f
  if (three) {
    scene.environment = env
    scene.environmentIntensity = 1.19
    let lights = c.layers.filter((x) => x.type === 'light' && active(x, t))
    if (!lights.length) {
      let sun = new T.DirectionalLight(0xffefd9, 2)
      sun.position.set(-350, 550, 650)
      scene.add(sun)
    }
    for (let l of lights) {
      let o = at(c, l, t),
        light =
          o.kind === '平行光'
            ? new T.DirectionalLight(o.color, o.power)
            : new T.PointLight(o.color, o.power * 90000)
      light.position.copy(new V(...o.anchor).applyMatrix4(world(c, l, t)))
      if (light.target) {
        light.target.position.set(...o.target)
        scene.add(light.target)
      }
      light.castShadow = o.cast
      Object.assign(
        light.shadow.camera,
        light.target
          ? { left: -c.w * 0.66, right: c.w * 0.66, top: c.h, bottom: -c.h, far: 12000 }
          : { far: 12000 },
      )
      light.shadow.camera.updateProjectionMatrix()
      light.shadow.mapSize.set(1024, 1024)
      light.shadow.bias = -0.00025
      light.shadow.normalBias = 1.7
      scene.add(light)
    }
  }
  let list = []
  for (let l of layers) {
    let time = l.blur ? t : ct.t,
      o = at(c, l, time)
    if (o.opacity <= 0) continue
    let obj
    if (o.type === 'pre') {
      let tex = pre(l, time)
      if (!tex) continue
      let g = new T.PlaneGeometry(tex.w, tex.h),
        m = new T.MeshBasicMaterial({
          map: tex.image.texture,
          transparent: true,
          side: T.DoubleSide,
          depthWrite: false,
        })
      m.blending = T.CustomBlending
      m.blendSrc = T.OneFactor
      m.blendDst = T.OneMinusSrcAlphaFactor
      m.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace(
          '#include <map_fragment>',
          '#include <map_fragment>\ndiffuseColor *= ' + (o.opacity / 100).toFixed(6) + ';',
        )
      }
      obj = new T.Mesh(g, m)
      obj.matrixAutoUpdate = false
      obj.matrix.copy(world(c, l, time))
      obj.userData.layer = l
      obj.userData.tex = tex.image
    } else if (o.type === 'particles') obj = particles(c, l, time)
    else {
      obj = build(c, l, time)
      finish(obj, o)
      reuseMaterial(obj, o)
    }
    scene.add(obj)
    list.push(obj)
  }
  let a = alloc(true)
  renderer.render(scene, cam)
  if (record) hits.unshift({ cam, list })
  garbage.push(scene)
  if (three && ct.o?.aperture) {
    let y = pass(8, a, a, [cam.near, cam.far, ct.o.focus, ct.o.aperture], 0, undefined, a.depthTexture)
    drop(a)
    a = y
  }
  return a
}
export function opaqueAt(target, uv) {
  const pixel = new Uint16Array(4)
  renderer.readRenderTargetPixels(
    target,
    clamp(Math.floor(uv.x * W), 0, W - 1),
    clamp(Math.floor(uv.y * H), 0, H - 1),
    1,
    1,
    pixel,
  )
  return T.DataUtils.fromHalfFloat(pixel[3]) > 0.005
}
function mask(c, l, t, cam) {
  let o = at(c, l, t),
    m = document.createElement('canvas')
  m.width = W
  m.height = H
  let ctx = m.getContext('2d'),
    tr = world(c, l, t)
  for (let [i, b] of o.masks.entries()) {
    let pts = o[b.id],
      f = o[b.id + 'soft']
    ctx.filter = 'blur(' + Math.max(0, (f * W) / c.w) + 'px)'
    ctx.fillStyle = 'white'
    ctx.beginPath()
    if (b.invert) ctx.rect(0, 0, W, H)
    for (let [x, y] of pts) {
      let p = new V(x, y, 0).applyMatrix4(tr).project(cam)
      ctx.lineTo(((1 + p.x) * W) / 2, ((1 - p.y) * H) / 2)
    }
    ctx.closePath()
    ctx.fill('evenodd')
  }
  let map = new T.CanvasTexture(m)
  garbage.push(map)
  return map
}
function effects(c, l, t, image, cam, below) {
  let o = at(c, l, t),
    a = image
  for (let f of l.fx) {
    let n = o[f.id],
      r = (n * W) / c.w,
      b
    if (f.kind === '高斯模糊') b = blur(a, r)
    if (f.kind === '发光') {
      let hot = pass(12, a, a, [o[f.id + 'threshold']]),
        light = blur(hot, r)
      b = pass(3, a, light, [o[f.id + 'power'] / 100])
      drop(hot, light)
    }
    if (f.kind === '投影') {
      let shade = blur(a, r),
        d = o[f.id + 'move']
      b = pass(
        4,
        a,
        shade,
        [(d[0] * W) / c.w, (d[1] * H) / c.h, o[f.id + 'power'] / 100],
        0,
        o[f.id + 'color'],
      )
      drop(shade)
    }
    if (f.kind === '色相饱和度')
      b = pass(5, a, a, [n * rad, o[f.id + 'sat'] / 100, o[f.id + 'light'] / 100])
    if (b) {
      if (a !== below) drop(a)
      a = b
    }
  }
  let m = l.masks.length && mask(c, l, t, cam)
  if (m || below) {
    let b = below ? pass(m ? 11 : 7, a, below, [o.opacity / 100], 0, undefined, m || null) : pass(6, a, m)
    if (a !== below) drop(a)
    a = b
  }
  return a
}
function compose(project, c, t, record, stack = []) {
  let ct = { ...cameras(c, t), t }
  if (record) {
    camera = ct.cam
    flat = ct.f
  }
  const retained = []
  function pre(l, s) {
    let sub = project.comps.find((x) => x.id === l.ref)
    if (!sub || [...stack, c].includes(sub)) {
      errors.add('预合成循环或引用失效')
      return
    }
    let local = l.k.remap || l.e.remap ? at(c, l, s).remap : s - l.start
    let image = compose(project, sub, clamp(local, 0, sub.d - 0.000001), false, [...stack, c])
    retained.push(image)
    return { ...sub, image }
  }
  let result = alloc(),
    batch = []
  function flush() {
    if (!batch.length) return
    let l = batch[0],
      adjust = l.type === 'adjust',
      a = result
    if (!adjust) {
      let N = c.blur && batch.some((b) => b.blur) && c.shutter ? 6 : 1
      for (let i = 0; i < N; i++) {
        let s = N === 1 ? t : t + (c.phase + (c.shutter * (i + 0.5)) / N) / 360 / c.fps
        let b = scenePass(c, batch, s, ct, record && (N === 1 || i === 3), pre)
        if (!i) a = b
        else {
          let sum = pass(7, b, a, [1 / (i + 1)])
          drop(a, b)
          a = sum
        }
      }
    }
    a = effects(c, l, t, a, l.three ? ct.cam : ct.f, adjust ? result : null)
    if (l.matte) {
      let m = by(c, l.matte)
      if (m && ['shape', 'text', 'solid', 'pre'].includes(m.type)) {
        let b = effects(c, m, t, scenePass(c, [m], t, ct, false, pre), m.three ? ct.cam : ct.f)
        let masked = pass(6, a, b, [+l.matteMode.includes('亮度'), +l.matteMode.includes('反转')])
        drop(a, b)
        a = masked
      } else errors.add('遮罩失效')
    }
    let out = adjust
      ? a
      : pass(1, a, result, [], ['正常', '相加', '滤色', '正片叠底', '叠加'].indexOf(l.blend))
    drop(result)
    if (!adjust) drop(a)
    result = out
    batch = []
  }
  for (let l of c.layers.slice().reverse()) {
    if (!active(l, t) || ['camera', 'null', 'sound', 'light', 'field'].includes(l.type)) continue
    let solo = !l.three || l.fx.length || l.masks.length || l.matte || l.blend !== '正常'
    if (solo) flush()
    batch.push(l)
    if (solo) flush()
  }
  flush()
  drop(...retained)
  return result
}
export function render(project, c, t) {
  hits = []
  errors.clear()
  let size = canvas.getBoundingClientRect(),
    w = Math.max(2, Math.round(size.width * devicePixelRatio)),
    h = Math.max(2, Math.round(size.height * devicePixelRatio))
  if (w !== W || h !== H) {
    W = w
    H = h
    renderer.setSize(W, H, false)
    free.splice(0).forEach((r) => r.dispose())
  }
  try {
    let a = compose(project, c, t, true)
    pass(9, a)
  } finally {
    drop(...used)
    for (let o of garbage.splice(0)) {
      if (o.isTexture) o.dispose()
      else
        o.traverse((x) => {
          x.geometry?.dispose()
          if (!x.material?.userData.keep) x.material?.dispose()
          x.shadow?.dispose()
        })
    }
  }
}
