import { PI, tau, sin, cos } from './model.js'
export function details(s) {
  const { box, turn, rod, tube, at, drape, random, oval } = s
  function books(x, y, z, k = 1) {
    at(x, y, z, 0.08, () => {
      for (let i = 0; i < 3; i++) {
        const cover = ['umber', 'book', 'ivory'][i]
        const volume = () =>
          at(0, 0.032 * k * i, 0, [0.04, -0.08, 0.11][i], () => {
            for (const h of [0.002, 0.03]) box(cover, 0, h * k, 0, 0.263 * k, 0.004 * k, 0.192 * k)
            box(cover, 0, 0.016 * k, -0.094 * k, 0.263 * k, 0.028 * k, 0.005 * k)
            box('paper', 0, 0.016 * k, 0, 0.257 * k, 0.026 * k, 0.182 * k)
            for (let j = 0; j < 3; j++)
              box(
                'graphite',
                -0.044 * k,
                0.0323 * k,
                (j * 0.01 - 0.041) * k,
                (0.12 - j * 0.026) * k,
                0.0005,
                0.005 * k,
              )
          })
        if (i === 2) s.item('画册', 'book', volume)
        else volume()
      }
    })
  }
  function pot(m, x, y, z, r, h, style = 0) {
    const profiles = [
      [
        [0, 0],
        [0.75, 0],
        [0.83, 0.04],
        [0.98, 0.91],
        [1, 0.965],
        [0.99, 1],
        [0.87, 1],
        [0.85, 0.93],
        [0.77, 0.18],
        [0, 0.18],
      ],
      [
        [0, 0],
        [0.51, 0],
        [0.56, 0.03],
        [0.89, 0.19],
        [1, 0.39],
        [0.95, 0.54],
        [0.75, 0.71],
        [0.39, 0.85],
        [0.36, 0.99],
        [0.34, 1],
        [0.25, 1],
        [0.27, 0.85],
        [0.68, 0.35],
        [0, 0.31],
      ],
      [
        [0, 0],
        [0.38, 0],
        [0.39, 0.045],
        [0.74, 0.34],
        [0.91, 0.63],
        [1, 0.97],
        [0.96, 1],
        [0.86, 0.8],
        [0.51, 0.42],
        [0, 0.32],
      ],
    ]
    turn(
      m,
      x,
      y,
      z,
      profiles[style].map(([a, b]) => [a * r, b * h]),
      36,
    )
  }
  function sprig(x, y, z, h, w, count) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.399,
        length = h * (0.56 + random() * 0.44),
        dx = cos(a) * w,
        dz = sin(a) * w
      const p = (t) => [
        x + dx * t * (0.38 + t * 0.62),
        y + length * t,
        z + dz * t * (0.38 + t * 0.62),
      ]
      tube('walnut', [p(0), p(0.4), p(1)], h * 0.006, 7)
      for (let j = 0; j < 9; j++) {
        const u = 0.32 + 0.11 * j,
          b = a + (j % 2 ? -1 : 1) * 1.25
        oval(j % 3 ? 'jade' : 'leaf', ...p(u), 0.115 * h, 0.036 * h, 0.016 * h, [0.12, b, 0.45], 8)
      }
    }
  }
  function plant(x, y, z, h, r = 0.22, color = 'stone', stems = 7) {
    const base = r * 1.69
    pot(color, x, y, z, r, base)
    rod('umber', [x, y + base * 0.85, z], [x, y + base * 0.91, z], r * 0.91, r * 0.91, 28)
    at(x, y + base * 0.88, z, random() * PI, () => {
      const H = h - base
      for (let i = 0; i < stems; i++) {
        const a = i * 2.399,
          t = i / stems,
          d = Math.min(H * (0.13 + t * 0.38), 0.267) + 0.02
        const Y = H * (1 - 0.64 * t + 0.07 * random()),
          bend = random() * 0.4
        const p = (f) => [
          cos(a + f * bend) * d * f ** 1.65,
          Y * f,
          sin(a + f * bend) * d * f ** 1.65,
        ]
        tube(
          'walnut',
          [[cos(a) * r * 0.33, 0, sin(a) * r * 0.33], p(0.46), p(0.73), p(1)],
          0.005 + H * 0.002,
          9,
          false,
          5,
        )
        for (let j = 0; j < 9; j++) {
          const b = a + j * 2.4,
            u = 0.43 + 0.07 * j,
            [X, B, Z] = p(u)
          const l = Math.min(H * 0.36, 0.276) * (0.63 + 0.37 * random()),
            rise = j / 9
          at(X, B, Z, b, () => {
            drape(['jade', 'leaf', 'olive', 'jade'][Math.floor(random() * 4)], 2, 6, (f, g) => {
              const width = sin(PI * g) ** 0.72
              return [
                l * g * (1 - 0.36 * rise),
                l * (g * (0.56 + rise * 0.55) - g * g * 0.83 + width * (f === 0.5 ? 0.07 : 0)),
                (f - 0.5) * width * l * 0.6,
              ]
            })
          })
        }
      }
    })
  }
  function faucet(x, y, z) {
    tube(
      'steel',
      [
        [x, y, z],
        [x, y + 0.29, z],
        [x + 0.032, y + 0.336, z],
        [x + 0.154, y + 0.336, z],
        [x + 0.197, y + 0.3, z],
        [x + 0.197, y + 0.241, z],
      ],
      0.012,
      27,
    )
    rod('steel', [x, y, z], [x, y + 0.125, z], 0.023)
    rod('steel', [x, y + 0.085, z], [x, y + 0.085, z + 0.047], 0.017)
    rod('steel', [x, y + 0.073, z + 0.044], [x + 0.037, y + 0.16, z + 0.044], 0.006)
  }
  return { plant, pot, books, sprig, faucet }
}
