import { at, active, rng, clamp } from './core.js'
let ctx,
  master,
  begin,
  offset = 0
export function unlock() {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') ctx.resume()
}
export function elapsed() {
  return ctx.currentTime - begin + offset
}
export function silence() {
  master?.disconnect()
  master = null
}
export function level(c, t) {
  let sum = 0
  for (let l of c.layers)
    if (l.type === 'sound' && active(l, t)) {
      let o = at(c, l, t),
        dt = (t - l.start) % (o.interval || 1e6)
      if (dt < o.decay) sum += o.volume * Math.exp((-dt * 3) / o.decay)
    }
  return clamp(sum, 0, 100)
}
export function startSound(c, t, mute) {
  unlock()
  silence()
  master = ctx.createGain()
  master.gain.value = mute ? 0 : 0.38
  master.connect(ctx.destination)
  offset = t
  begin = ctx.currentTime
  for (let l of c.layers)
    if (l.type === 'sound' && !l.hide) {
      for (
        let s = l.start;
        s < Math.min(l.end, c.end);
        s += l.interval > 0 ? Math.max(0.04, l.interval) : 1e6
      ) {
        let o = at(c, l, s),
          end = Math.min(l.end, s + o.decay, c.end)
        if (end <= Math.max(t, s)) continue
        let delay = Math.max(0, t - s),
          on = begin + Math.max(0, s - t),
          off = begin + end - t
        const voice = (ratio, amp, dur, kind = 'sine') => {
          let stop = Math.min(off, begin + s - t + dur)
          if (stop <= on) return
          let node,
            g = ctx.createGain()
          if (kind === 'noise') {
            node = ctx.createBufferSource()
            let buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate),
              a = buffer.getChannelData(0),
              r = rng(384)
            for (let i = 0; i < a.length; i++) a[i] = r() * 2 - 1
            node.buffer = buffer
            node.loop = true
            let f = ctx.createBiquadFilter()
            f.type = 'bandpass'
            f.frequency.value = o.pitch * ratio
            node.connect(f)
            f.connect(g)
          } else {
            node = ctx.createOscillator()
            node.type = kind
            node.frequency.value = o.pitch * ratio
            node.connect(g)
            if (o.kind === '锻击' && ratio === 1) node.frequency.exponentialRampToValueAtTime(44, on + 0.14)
          }
          g.connect(master)
          g.gain.setValueAtTime(0, on)
          g.gain.linearRampToValueAtTime(
            ((amp * o.volume) / 100) * Math.exp((-5 * delay) / dur),
            Math.min(stop, on + (o.kind === '气流' ? dur * 0.8 : 0.008)),
          )
          g.gain.exponentialRampToValueAtTime(0.00001, stop)
          node.start(on)
          node.stop(stop)
        }
        if (o.kind === '气流') voice(1, 1.6, o.decay, 'noise')
        else if (o.kind === '锻击') {
          voice(1, 1, 0.8)
          voice(18, 1.8, 0.35, 'noise')
          for (let n of [2.1, 5.71, 8.03, 11.6]) voice(n, 0.28, o.decay)
        } else if (o.kind === '弦音') {
          voice(1, 0.74, o.decay, 'triangle')
          voice(1.005, 0.58, o.decay)
          voice(1.5, 0.31, o.decay)
        } else {
          voice(1, 0.85, o.decay)
          voice(2.02, 0.4, o.decay)
        }
      }
    }
}
