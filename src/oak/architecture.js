import { tau, sin } from './model.js'

// Thin interior faces sit inside the surveyed rooms. The original shell remains
// intact behind them, including all beams, service pipes, windows and thresholds.
export function architecture({ part, section, panel, box, rod, drape, minimal }) {
  section('01 • 客餐厅 / 墙顶地')
  panel(minimal ? 'tile' : 'plank', 5.4, 0.003, 5.2, 7.2, 4.4, 'y+', 38)
  panel('chalk', 5.4, 2.705, 5.2, 7, 4.2, 'y-', 20)
  function east(x, a, b, dir, lo = 0, hi = 2.71, m = 'chalk') {
    const t = dir * 0.005
    panel(m, x + t, (lo + hi) / 2, (a + b) / 2, b - a, hi - lo, dir > 0 ? 'x+' : 'x-', 19)
    if (lo === 0) box('sand', x + t * 2, 0.043, (a + b) / 2, 0.02, 0.085, b - a)
  }
  function south(z, a, b, dir, lo = 0, hi = 2.71, m = 'chalk') {
    const t = dir * 0.005
    panel(m, (a + b) / 2, (lo + hi) / 2, z + t, b - a, hi - lo, dir > 0 ? 'z+' : 'z-', 19)
    if (lo === 0) box('sand', (a + b) / 2, 0.043, z + t * 2, b - a, 0.085, 0.02)
  }
  south(3.1, 1.9, 4, 1)
  south(3.08, 5.32, 6.39, 1)
  south(3.08, 7.19, 8.91, 1)
  south(3.08, 6.39, 7.19, 1, 2.32)
  east(1.9, 3.1, 4.445, 1)
  east(1.9, 6.535, 7.3, 1)
  east(1.9, 4.445, 6.535, 1, 2.32)
  east(8.9, 4.12, 7.3, -1)
  south(7.3, 1.9, 3.96, -1)
  south(7.3, 6.96, 8.9, -1)
  south(7.3, 3.96, 6.96, -1, 2.28)
  box('chalk', 8.204, 2.535, 3.114, 1.418, 0.286, 0.054, 0, 9)
  box('chalk', 8.906, 2.52, 3.632, 0.066, 0.251, 1.003, 0, 8)
  // Timber linings and switches at the openings.
  for (const [a, b, z, h] of [
    [4, 5.32, 3, 2.42],
    [6.39, 7.19, 3, 2.32],
    [3.96, 6.96, 7.4, 2.28],
  ]) {
    for (const x of [a, b]) box('ash', x, h / 2, z, 0.042, h, 0.23, 0.003, 4)
    box('ash', (a + b) / 2, h - 0.014, z, b - a, 0.03, 0.23, 0.003, 4)
  }
  for (const z of [4.445, 6.535]) box('ash', 1.8, 1.16, z, 0.235, 2.32, 0.035, 0.004)
  box('ash', 1.8, 2.31, 5.49, 0.235, 0.035, 2.1)
  for (const x of [5.54, 6.22, 7.4]) {
    box('ivory', x, 1.26, 3.093, 0.094, 0.094, 0.017, 0.004)
    for (const a of [-0.02, 0.02]) box('chalk', x + a, 1.26, 3.105, 0.037, 0.078, 0.008, 0.003)
  }
  section('02 • 灯槽与风口')
  for (const x of [2.165, 8.635]) {
    box('chalk', x, 2.603, 5.2, 0.526, 0.154, 4.19, 0, 9)
    box('light', x, 2.672, 5.2, 0.536, 0.014, 4.19)
  }
  for (const z of [3.355, 7.045]) {
    box('chalk', 5.4, 2.603, z, 5.946, 0.154, 0.51, 0, 10)
    box('light', 5.4, 2.672, z, 5.945, 0.013, 0.519)
  }
  box('graphite', 6.76, 2.61, 3.612, 2.66, 0.092, 0.012)
  for (let j = 0; j < 4; j++) box('sand', 6.76, 2.575 + 0.021 * j, 3.621, 2.66, 0.006, 0.014)
  for (const x of [5.97, 6.78, 7.56]) box('sand', x, 2.61, 3.623, 0.009, 0.092, 0.014)
  function lamp(x, y, z) {
    rod('graphite', [x, y - 0.005, z], [x, y, z], 0.053, 0.057, 24)
    rod('bulb', [x, y - 0.006, z], [x, y - 0.005, z], 0.035, 0.037, 24)
  }
  for (const x of [2.18, 8.62]) for (const z of [3.79, 4.72, 6.68]) lamp(x, 2.526, z)
  for (const z of [3.36, 7.05]) for (const x of [3.08, 4.76, 6.17, 7.58]) lamp(x, 2.526, z)
  section('03 • 阳台帘')
  box('sand', 5.46, 2.51, 7.115, 3.61, 0.026, 0.08)
  for (const [center, w, f, m] of [
    [3.87, 0.4, 4, 'flax'],
    [4.18, 0.32, 4, 'curtain'],
    [6.74, 0.32, 4, 'curtain'],
    [7.07, 0.42, 4, 'flax'],
  ]) {
    part((m === 'flax' ? 'shade' : 'sheer') + (center < 5 ? 'L' : 'R'), () =>
      drape(m, 12 * f, 26, (u, v) => {
        const a = tau * (f * u + 0.022 * sin(v * 8 + u * 9))
        return [
          center + (u - 0.5) * (w + 0.065 * v) + 0.012 * sin(a + 0.7),
          2.508 - v * (2.477 - 0.009 * sin(a)),
          7.1 +
            0.052 * (1 + v * 0.4) * sin(a) +
            0.015 * sin(u * 21 + v * 6) +
            (m === 'flax' ? -0.041 : 0.071),
        ]
      }),
    )
  }
  section('04 • 厨房 / 瓷砖')
  panel('terrazzo', 0.95, 0.004, 5.555, 1.7, 3.51, 'y+', 28)
  panel('chalk', 0.9, 2.43, 5.555, 1.6, 3.51, 'y-', 14)
  east(0.1, 3.8, 7.31, 1, 0, 2.43, 'stone')
  south(3.8, 0.1, 1.7, 1, 0, 2.43, 'stone')
  east(1.7, 3.8, 4.445, -1, 0, 2.43, 'stone')
  east(1.7, 6.535, 7.31, -1, 0, 2.43, 'stone')
  east(1.7, 4.445, 6.535, -1, 2.32, 2.43)
  for (const z of [4.26, 5.5, 6.73]) lamp(1.055, 2.43, z)
  for (const [a, b, lo, hi] of [
    [0.1, 0.62, 0, 2.43],
    [1.49, 1.7, 0, 2.43],
    [0.62, 1.49, 0, 0.91],
    [0.62, 1.49, 2.2, 2.43],
  ])
    south(7.31, a, b, -1, lo, hi, 'stone')
  section('05 • 阳台 / 瓷砖')
  panel('terrazzo', 4.5, -0.042, 8.57, 8.82, 2.32, 'y+', 32)
  for (const [x, w] of [
    [0.89, 1.58],
    [5.4, 7],
  ])
    panel('chalk', x, 2.729, 8.5, w, 2.01, 'y-', 12)
  east(0.1, 7.49, 9.61, 1, -0.044, 2.735)
  east(8.9, 7.49, 9.61, -1, -0.044, 2.735)
  for (const [a, b, lo, hi] of [
    [0.1, 0.62, -0.045, 2.73],
    [1.49, 1.8, -0.045, 2.73],
    [0.62, 1.49, -0.045, 0.91],
    [0.62, 1.49, 2.2, 2.73],
  ])
    south(7.49, a, b, 1, lo, hi)
  south(7.5, 1.8, 3.96, 1, -0.045)
  south(7.5, 6.96, 8.9, 1, -0.045)
  south(7.5, 3.96, 6.96, 1, 2.28)
  box('chalk', 1.79, 2.61, 8.496, 0.235, 0.273, 1.995, 0, 7)
  box('chalk', 4.5, 2.54, 9.62, 8.81, 0.45, 0.275, 0, 8)
  for (const x of [1, 3.18, 5.45, 7.81]) lamp(x, 2.729, 8.5)
}
