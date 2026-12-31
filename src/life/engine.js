import { hidden } from './occlusion.js'
import * as T from 'three'
import { catalog } from './catalog.js'
import { transform, target, canSweep, rect } from './motion.js'
import { ground, liveLayout, clear, setLayout } from '../motion.js'
import { roomAt } from '../places.js'
import { effects } from './effects.js'

export const periods = ['晴昼', '黄昏', '夜间', '清晨', '阴天', '观影']
export function home(view, pos, notify, refresh) {
  let scheme,
    mode,
    actions = [],
    values = {},
    goals = {},
    objects,
    fx,
    seat,
    prior
  let sun = 1,
    dusk = 0,
    period = 0,
    changed = true,
    needsProbe = false,
    clock = 0
  const bulbs = Array(13).fill(1)
  const u = view.uniforms
  const ray = new T.Raycaster(),
    point = new T.Vector3()
  const current = () => roomAt(pos.x, pos.z)?.id
  const enabled = (a) => !a.sash || mode !== 'open'
  function fixtures() {
    liveLayout(
      scheme,
      actions.filter((a) => a.block && enabled(a)).map((a) => rect(a, values[a.id])),
    )
  }
  function stand() {
    if (!seat) return
    Object.assign(pos, prior)
    seat = prior = null
    if (!clear(pos.x, pos.z, pos.scheme)) setLayout(pos, pos.scheme)
    refresh()
  }
  function setup(next, balcony, reset = false) {
    mode = balcony
    if (scheme !== next || reset) {
      stand()
      fx?.dispose()
      fx = null
      liveLayout(scheme, null)
      scheme = next
      actions = scheme ? catalog(scheme) : []
      if (scheme) fx = effects(view.scene, actions)
      values = Object.fromEntries(actions.map((a) => [a.id, a.initial || 0]))
      goals = { ...values }
      if (!reset && period === 5) {
        values.tv = goals.tv = values.shade = goals.shade = 1
        values.pendant = goals.pendant = values.reading = goals.reading = 0
      }
      if (reset) {
        period = 0
        sun = 1
        dusk = 0
        bulbs.fill(1)
        u.warmth.value = 0.5
      }
    }
    const byId = new Map(actions.map((a) => [a.id, a]))
    objects = view.targets
      .filter((m) => m.userData.action)
      .map((mesh) => {
        const key = mesh.userData.action
        const a = byId.get(key) ?? byId.get(key.slice(0, -1))
        return { mesh, key, a }
      })
    changed = true
    update(0)
    if (scheme && mode !== 'open') view.reflect()
    needsProbe = false
    if (scheme && !seat && !clear(pos.x, pos.z, scheme)) setLayout(pos, scheme)
  }
  function label(a) {
    if (a.seat) return seat === a ? '起身' : '坐在' + a.name
    return (a.verb || ['打开', '关闭'])[goals[a.id] ? 1 : 0] + a.name
  }
  function run(a) {
    if (!a || !enabled(a)) return
    if (a.seat) {
      if (seat === a) return stand()
      if (a.requires && values[a.requires] < 0.999) return notify('先拉开对应的餐椅')
      stand()
      seat = a
      prior = { ...pos, level: ground(pos.x, pos.z, scheme) }
      const [x, z, angle] = a.seat
      Object.assign(pos, {
        x,
        z,
        heading: (angle * Math.PI) / 180,
        pitch: -0.107,
        level: ground(x, z, scheme),
      })
      refresh()
      return
    }
    if (seat?.requires === a.id) return notify('请先起身')
    const end = goals[a.id] >= 0.5 ? 0 : 1
    if (a.block && !canSweep(a, values[a.id], end, pos))
      return notify('这里需要开合空间，后退一步再试')
    goals[a.id] = end
    changed = true
    refresh()
  }
  function move(dt) {
    let busy = false,
      moved = false
    for (const a of actions) {
      const k = a.id,
        t = values[k],
        end = goals[k]
      if (t === end) continue
      const inc = dt / (a.curtain ? 1.04 : a.block ? 0.48 : 0.22)
      const next = t < end ? Math.min(end, t + inc) : Math.max(end, t - inc)
      if (a.block && !canSweep(a, t, next, pos)) {
        goals[k] = t < end ? 0 : 1
        notify('已避让，移开后再操作')
        continue
      }
      values[k] = next
      moved = true
      busy ||= next !== end
    }
    if (changed || moved) {
      for (const { mesh, key, a } of objects) {
        if (!a) continue
        mesh.matrixAutoUpdate = false
        mesh.matrix.copy(transform(a, values[a.id], key.slice(-1)))
        mesh.matrixWorldNeedsUpdate = true
      }
      fixtures()
      needsProbe = true
    }
    return busy || moved
  }
  function update(dt) {
    if (!scheme) return false
    clock += dt
    const active = move(dt)
    const dest = [1, 0.34, 0, 0.635, 0.48, 0][period],
      twilight = [0, 1, 0, 0.37, 0, 0][period]
    const step = (a, b) => a + T.MathUtils.clamp(b - a, -dt * 1.63, dt * 1.63)
    const shifting = sun !== dest || dusk !== twilight
    sun = step(sun, dest)
    dusk = step(dusk, twilight)
    if (changed || active || shifting) {
      changed = false
      u.daylight.value = sun
      u.sunset.value = dusk
      u.tableMove.value = values.coffee
      for (let i = 0; i < 4; i++) {
        const chair = actions.find((a) => a.id === 'chair' + i)
        const fraction = values[chair.id]
        u.seats.value.setComponent(i, (Math.abs(chair.delta[0]) * fraction) / 0.45)
        u.chairDrift?.value.setComponent(i, chair.delta[2] * fraction)
      }
      u.accent.value.set(values.tv, values.reading, values.pendant, values.strip)
      u.computer.value = values.pc
      u.hob.value = values.hob
      bulbs.forEach((on, id) => {
        const cover =
          {
            2: 0.91 * values.shade + 0.35 * values.sheer,
            5: 0.91 * values.shade10,
            6: 0.87 * values.blind,
            9: 0.91 * values.shade9,
            11: 0.91 * values.shade12,
          }[id] || 0
        u.circuits.value[id].set(Math.max(0.044, 1 - cover), on)
      })
      needsProbe = true
      fx.update(clock, values, current())
      return true
    }
    if (needsProbe) {
      needsProbe = false
      if (mode !== 'open' && [2, 3].includes(current())) view.reflect()
      refresh(true)
      return true
    }
    return fx.update(clock, values, current())
  }
  function pick(x, y) {
    if (!scheme) return
    ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, view.camera)
    let chosen,
      nearest = 3.35
    const room = current()
    for (const a of actions) {
      if (!a.point || !enabled(a) || seat === a) continue
      if (room !== a.room && !a.id.toLowerCase().includes('door') && !(room === 3 && a.curtain))
        continue
      for (const side of a.curtain ? ['L', 'R'] : ['']) {
        const bounds = target(a, values[a.id], side)
        if (!ray.ray.intersectBox(bounds, point) || hidden(view.camera.position, bounds)) continue
        const d = point.distanceTo(view.camera.position)
        if (d > nearest || d < 0.045) continue
        chosen = a
        nearest = d
      }
    }
    if (chosen?.id.startsWith('chair') && values[chosen.id] === 1 && !seat)
      return actions.find((a) => a.requires === chosen.id)
    return chosen
  }
  function local() {
    const room = current()
    return actions.filter(
      (a) =>
        enabled(a) &&
        (a.room === room ||
          (room === 8 && ['door128', 'door106', 'door103', 'studioDoor'].includes(a.id)) ||
          (room === 11 && a.id === 'suiteDoor') ||
          (room === 1 && a.id === 'door40') ||
          (room === 2 && a.id === 'bathDoor')),
    )
  }
  return {
    setup,
    get actions() {
      return actions
    },
    enabled,
    value: (id) => values[id] ?? 0,
    goal: (id) => goals[id] ?? 0,
    // Direct manipulation shares the collision preflight and map updates
    // with automated motion. Leave the mechanism where the user let go.
    drag(a, fraction) {
      if (!enabled(a) || seat?.requires === a.id) return false
      const end = T.MathUtils.clamp(fraction, 0, 1)
      if (a.block && !canSweep(a, values[a.id], end, pos)) return false
      goals[a.id] = values[a.id] = end
      changed = true
      refresh()
      return true
    },
    // Allow sideways movement as the seat clears the table. Each chair
    // keeps its own bay, so pushing back never crosses a neighbouring leg.
    moveChair(a, dx, dz) {
      if (!a.id.startsWith('chair') || seat?.requires === a.id) return false
      const i = Number(a.id.at(-1)),
        side = i < 2 ? -1 : 1
      const x = side * T.MathUtils.clamp(side * dx, 0, 0.77)
      const fraction = Math.min(1, Math.abs(x) / 0.45)
      const z = T.MathUtils.clamp(
        dz,
        (i % 2 ? -0.055 : -0.68) * fraction,
        (i % 2 ? 0.68 : 0.055) * fraction,
      )
      const start = values[a.id]
      const oldX = a.delta[0] * start,
        oldZ = a.delta[2] * start
      const path = {
        point: [a.point[0] + oldX, a.point[1], a.point[2] + oldZ],
        size: a.size,
        delta: [x - oldX, 0, z - oldZ],
      }
      if (!canSweep(path, 0, 1, pos)) return false
      a.delta = fraction ? [x / fraction, 0, z / fraction] : [side * 0.45, 0, 0]
      const dine = actions.find((item) => item.requires === a.id)
      dine.seat[0] = a.point[0] + a.delta[0]
      dine.seat[1] = a.point[2] + a.delta[2]
      goals[a.id] = values[a.id] = fraction
      changed = true
      refresh()
      return true
    },
    switchLight(id) {
      bulbs[id] = bulbs[id] ? 0 : 1
      changed = true
      refresh()
    },
    stand,
    run,
    pick,
    update,
    label,
    local,
    get seat() {
      return seat
    },
    get period() {
      return period
    },
    get lights() {
      return bulbs[current()]
    },
    isOn: (a) => (a.seat ? seat === a : goals[a.id] === 1),
    get warmth() {
      return u.warmth.value
    },
    tint(t) {
      u.warmth.value = t
      changed = true
      refresh()
    },
    dim(v) {
      bulbs[current()] = v
      changed = true
      refresh()
    },
    choose(i) {
      if (i === 5 || period === 5) {
        const movie = i === 5
        goals.tv = Number(movie)
        bulbs[2] = goals.reading = goals.pendant = Number(!movie)
        goals.strip = 1
        goals.shade = Number(movie)
      }
      period = i
      changed = true
      refresh()
    },
    lamp() {
      bulbs[current()] = bulbs[current()] ? 0 : 1
      changed = true
      refresh()
    },
    reset() {
      setup(scheme, mode, true)
      refresh()
    },
  }
}
