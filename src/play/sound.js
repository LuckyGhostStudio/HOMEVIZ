// Short, non-musical contact and motor sounds. One shared noise buffer and
// one room response, with world-space emitters (Web Audio coordinates match Three).
export function soundscape() {
  let ctx,
    bus,
    room,
    noise,
    muted = false,
    lastRoom,
    steps = 0,
    previous,
    paused = false
  const loops = new Map()
  try {
    muted = localStorage.getItem('homeviz.muted') === 'true'
  } catch {}
  function gain() {
    if (ctx)
      bus.gain.setTargetAtTime(muted || paused || document.hidden ? 0 : 0.44, ctx.currentTime, 0.03)
  }
  function wake() {
    if (muted || !window.AudioContext) return
    if (!ctx) {
      ctx = new AudioContext()
      bus = ctx.createGain()
      bus.connect(ctx.destination)
      gain()
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      // A few early reflections. Delay lines feed a single wet bus.
      room = ctx.createGain()
      for (const delay of [0.017, 0.031, 0.055, 0.087]) {
        const path = ctx.createDelay(0.1)
        path.delayTime.value = delay
        room.connect(path).connect(bus)
      }
      room.gain.value = 0.044
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  }
  function source(point, hz, volume, seconds, resonance = 1, delay = 0) {
    if (!ctx || muted || paused) return
    const at = ctx.currentTime + delay
    const n = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      env = ctx.createGain()
    n.buffer = noise
    n.loop = true
    filter.type = 'bandpass'
    filter.Q.value = resonance
    filter.frequency.value = hz
    const pan = ctx.createPanner()
    pan.panningModel = 'equalpower'
    pan.distanceModel = 'inverse'
    pan.refDistance = 0.8
    pan.rolloffFactor = 1.6
    pan.setPosition(...point)
    env.gain.value = 0
    env.gain.setTargetAtTime(volume, at, seconds ? 0.003 : 0.075)
    n.connect(filter).connect(env).connect(pan)
    pan.connect(bus)
    pan.connect(room)
    n.start(at, Math.random())
    const stop = (when) => {
      env.gain.setTargetAtTime(0, when, seconds ? seconds * 0.18 : 0.045)
      n.stop(when + (seconds || 0.25))
    }
    if (seconds) stop(at + seconds * 0.12)
    return () => stop(ctx.currentTime)
  }
  function cue(kind, p, weight = 1) {
    if (!ctx || paused || muted || !p) return
    const effect = (hz, v, t, q, d) =>
      source(p, hz * (0.97 + Math.random() * 0.06), weight * v, t, q, d)
    if (kind === 'step' || kind === 'rug') {
      effect(107, 1.28, 0.17, 0.9)
      effect(kind === 'rug' ? 490 : 1570, kind === 'rug' ? 0.16 : 0.245, 0.118, 0.5, 0.023)
    } else if (kind === 'door') {
      effect(541, 0.52, 0.12, 1.6)
      effect(2270, 0.19, 0.065, 2, 0.05)
      effect(195, 0.48, 0.28, 2, 0.24)
    } else if (kind === 'slide') {
      effect(327, 0.27, 0.52, 0.55)
      effect(158, 0.45, 0.12, 1, 0.32)
    } else if (kind === 'cup' || kind === 'bowl' || kind === 'can') {
      effect(2350, 0.73, 0.235, 39)
      effect(975, 0.27, 0.095, 11)
    } else if (kind === 'cloth') {
      effect(938, 0.26, 0.51, 0.35)
    } else if (kind === 'thud') {
      effect(190, 0.7, 0.146, 0.98)
      effect(670, 0.14, 0.075, 1.3)
    } else {
      effect(1615, 0.27, 0.062, 2)
      effect(612, 0.33, 0.082, 1.44, 0.034)
    }
  }
  function silence() {
    for (const off of loops.values()) off()
    loops.clear()
    previous = null
  }
  function update(camera, life, id, walking, air) {
    if (!ctx || paused || muted) return
    const p = camera.position,
      l = ctx.listener
    l.setPosition(p.x, p.y, p.z)
    const m = camera.matrixWorld.elements
    l.setOrientation(-m[8], -m[9], -m[10], m[4], m[5], m[6])
    if (lastRoom !== id) {
      lastRoom = id
      room.gain.setTargetAtTime(
        [10, 12].includes(id) ? 0.115 : [0, 3, 7].includes(id) ? 0.009 : 0.039,
        ctx.currentTime,
        0.13,
      )
    }
    const d = previous ? Math.hypot(p.x - previous.x, p.z - previous.z) : 0
    if (walking && d < 0.45 && !air) steps += d
    if (steps > 0.705 || (previous?.air && !air && walking)) {
      cue([5, 6, 9, 11].includes(id) ? 'rug' : 'step', [p.x, 0.05, p.z], steps > 0.705 ? 0.7 : 1)
      steps = 0
    }
    previous = { x: p.x, z: p.z, air }
    function loop(key, on, at, hz, vol) {
      if (on && !loops.has(key)) loops.set(key, source(at, hz, vol, 0, 0.62))
      if (!on && loops.has(key)) {
        loops.get(key)()
        loops.delete(key)
      }
    }
    for (const a of life.actions) {
      if (a.stream) loop(a.id, life.value(a.id) > 0.4, a.point, 1780, 0.105)
    }
    loop('fan', life.value('fan') > 0.1, [9.91, 0.37, -0.2], 173, 0.168)
    loop('cold', life.value('fridge') > 0.1, [0.49, 1.28, 4.17], 101, 0.122)
    loop(
      'wind',
      id === 3 || life.value('east') > 0.1 || life.value('west') > 0.1,
      [5.4, 1.3, 9.65],
      364,
      0.094,
    )
    loop('hob', life.value('hob') > 0.5, [0.51, 0.94, 5.04], 631, 0.053)
  }
  document.addEventListener('visibilitychange', gain)
  window.addEventListener('pointerdown', wake, { passive: true })
  window.addEventListener('keydown', wake)
  return {
    update,
    cue,
    silence,
    get enabled() {
      return !muted
    },
    pause(state) {
      paused = state
      if (state) silence()
      gain()
    },
    toggle() {
      muted = !muted
      if (muted) silence()
      else wake()
      gain()
      try {
        localStorage.setItem('homeviz.muted', String(muted))
      } catch {}
    },
  }
}
