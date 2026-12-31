import { coffee, sideTable } from './tables.js'
import { PI, cos, sin, tau } from '../oak/model.js'
import { details } from '../oak/details.js'
import { joinery } from '../oak/joinery.js'

// The long side of the sofa follows the sightline between entry and terrace.
// The lounge and dining ensembles use the same clear circulation spine.
export function social(s) {
  const { box, rod, oval, at, panel, tube, turn, section, drape } = s
  const { plant, books, pot, sprig } = details(s)
  section('10 • 低背模块沙发 / 羊毛地毯')
  box('flax', 6.964, 0.011, 5.582, 2.55, 0.016, 2.967, 0.007, 5)
  panel('rug', 6.964, 0.02, 5.582, 2.544, 2.958, 'y+', 38)
  for (const z of [4.195, 4.223, 6.942, 6.97]) box('taupe', 6.964, 0.021, z, 2.545, 0.002, 0.008)
  at(5.903, 0, 5.6, 0, () => {
    box('graphite', -0.025, 0.079, 0, 0.833, 0.127, 2.366, 0.02, 3)
    for (const k of [-1, 1]) {
      const z = k * 0.616
      box('boucle', 0.01, 0.244, z, 0.963, 0.269, 1.228, 0.081, 11, [0, 0, 0], 0.019)
      box('boucle', 0.008, 0.363, z, 0.966, 0.171, 1.222, 0.073, 13, [0, 0, 0], 0.017)
      for (const y of [0.318, 0.39]) {
        const seam = []
        for (let corner = 0; corner < 4; corner++)
          for (let j = 0; j <= 6; j++) {
            const a = (corner * PI) / 2 + (j * PI) / 12
            seam.push([
              0.008 + (corner === 0 || corner === 3 ? 0.408 : -0.408) + 0.072 * cos(a),
              y,
              z + (corner < 2 ? 0.538 : -0.538) + 0.072 * sin(a),
            ])
          }
        tube('flax', seam, 0.0037, 80, true, 6)
      }
      box('boucle', -0.402, 0.514, z, 0.253, 0.561, 1.226, 0.091, 10, [0, 0, 0.083], 0.015)
      box('boucle', -0.24, 0.619, z, 0.191, 0.433, 1.182, 0.083, 11, [0, 0, 0.26], 0.027)
      box('boucle', -0.034, 0.371, k * 1.235, 0.908, 0.504, 0.202, 0.089, 9, [0, 0, 0], 0.018)
      box(
        k < 0 ? 'ink' : 'taupe',
        -0.014,
        0.632,
        k * 0.901,
        0.169,
        0.413,
        0.397,
        0.069,
        14,
        [k * 0.27, k * 0.13, 0.328],
        0.023,
      )
    }
    box('linen', -0.022, 0.618, -0.526, 0.14, 0.356, 0.356, 0.067, 13, [-0.17, 0.23, 0.24], 0.032)
    oval('sienna', 0.103, 0.545, 0.666, 0.183, 0.173, 0.455, [0, 0.14, 0], 34)
  })
  section('11 • 石材茶几与边几')
  s.part('coffee', () => {
    at(coffee.x, 0, coffee.z, 0, () => {
      box('walnut', 0, 0.129, 0, 0.536, 0.221, 1.064, 0.013, 5)
      box('graphite', 0, 0.243, 0, 0.59, 0.022, 1.144, 0.008)
      box('travertine', 0, 0.302, 0, coffee.width, 0.108, coffee.length, 0.024, 16)
      books(-0.052, 0.358, -0.342, 0.98)
      pot('graphite', 0.023, 0.357, 0.259, 0.147, 0.061, 2)
    })
  })
  // Separate the round side table from the stone top, leaving an 87 mm gap.
  at(sideTable.x, 0, sideTable.z, 0, () => {
    rod('graphite', [0, 0.021, 0], [0, 0.038, 0], 0.176, 0.174, 44)
    rod('graphite', [0, 0.033, 0], [0, 0.466, 0], 0.024, 0.021, 24)
    rod('walnut', [0, 0.453, 0], [0, 0.488, 0], sideTable.radius, sideTable.radius, 56)
    s.item('马克杯', 'cup', () => {
      pot('ivory', -0.003, 0.489, 0.019, 0.057, 0.074)
      tube(
        'ivory',
        [
          [-0.005, 0.541, 0.059],
          [-0.006, 0.55, 0.097],
          [-0.006, 0.507, 0.1],
          [-0.005, 0.507, 0.059],
        ],
        0.006,
      )
    })
  })
  section('12 • 悬浮电视墙')
  // Flush pale mineral facing on a dark recessed backer. Align the shadow
  // joints with the screen and keep the approach from the corridor open.
  box('graphite', 8.841, 1.26, 5.709, 0.082, 2.509, 3.144, 0, 7)
  for (const [z, w] of [
    [4.449, 0.613],
    [5.739, 1.946],
    [7.002, 0.556],
  ]) {
    box('plaster', 8.794, 1.533, z, 0.08, 1.954, w, 0.003, 15)
  }
  box('light', 8.777, 0.537, 5.706, 0.026, 0.016, 3.119)
  box('black', 8.713, 1.381, 5.737, 0.064, 1.026, 1.817, 0.012, 6)
  panel('tv', 8.679, 1.38, 5.737, 1.793, 1.004, 'x-', 19)
  box('walnut', 8.628, 0.345, 5.706, 0.413, 0.22, 3.134, 0.007, 8)
  for (let i = 0; i < 4; i++)
    s.part('drawer' + i, () => {
      const z = 4.534 + i * 0.782
      box('walnut', 8.413, 0.35, z, 0.024, 0.19, 0.775, 0.004, 9)
      s.drawer(8.427, 0.29, z, -1, 0.72, 0.27, 0.115)
    })
  box('light', 8.609, 0.232, 5.716, 0.026, 0.011, 3.055)
  box('graphite', 8.559, 0.493, 5.731, 0.083, 0.074, 1.156, 0.021, 7)
  pot('ivory', 8.562, 0.456, 4.52, 0.099, 0.204, 1)
  sprig(8.56, 0.635, 4.52, 0.51, 0.164, 5)
  plant(7.92, 0.004, 6.952, 1.898, 0.211, 'plaster', 10)
  section('13 • 弧形阅读灯')
  rod('graphite', [6.596, 0.007, 6.91], [6.596, 0.033, 6.91], 0.144, 0.144, 40)
  tube(
    'graphite',
    [
      [6.596, 0.018, 6.91],
      [6.596, 1.1, 6.91],
      [6.574, 1.366, 6.892],
      [6.45, 1.498, 6.82],
      [6.214, 1.508, 6.71],
      [6.13, 1.436, 6.656],
    ],
    0.011,
    38,
  )
  turn(
    'graphite',
    6.13,
    1.32,
    6.656,
    [
      [0.144, 0],
      [0.149, 0.008],
      [0.117, 0.083],
      [0.072, 0.121],
      [0.018, 0.13],
      [0, 0.13],
    ],
    48,
  )
  rod('bulb', [6.13, 1.322, 6.656], [6.13, 1.328, 6.656], 0.142, 0.141, 40)
  section('20 • 椭圆餐桌 / 四把围合餐椅')
  at(3.426, 0, 5.334, 0, () => {
    // Oval pedestal and an undercut quartz top.
    function ellipse(m, y, rx, rz, dy, ratio) {
      drape(m, 64, 2, (u, v) => [
        cos(tau * u) * rx * (1 + (ratio - 1) * v),
        y + dy * v,
        sin(tau * u) * rz * (1 + (ratio - 1) * v),
      ])
    }
    ellipse('graphite', 0.004, 0.249, 0.508, 0.688, 0.74)
    ellipse('black', 0.689, 0.412, 0.782, 0.023, 1.04)
    ellipse('quartz', 0.712, 0.436, 0.809, 0.034, 1)
    drape('quartz', 80, 19, (u, v) => [0.436 * cos(tau * u) * v, 0.746, -0.809 * sin(tau * u) * v])
    drape('black', 48, 4, (u, v) => [0.412 * cos(tau * u) * v, 0.689, 0.782 * sin(tau * u) * v])
    // Face the chair tub towards the table. The curved back is upholstered
    // on both sides with a narrow welt along the top.
    for (const sign of [-1, 1])
      for (const end of [-1, 1]) {
        s.part(`chair${sign > 0 ? 2 + (end > 0) : 0 + (end > 0)}`, () => {
          at(sign * 0.615, 0, end * 0.362, sign < 0 ? 0 : PI, () => {
            for (const a of [-1, 1])
              for (const b of [-1, 1])
                rod(
                  'graphite',
                  [a * 0.191, 0.003, b * 0.186],
                  [a * 0.121, 0.408, b * 0.121],
                  0.011,
                  0.016,
                )
            const trim = sign === end ? 'taupe' : 'dove'
            // Round the rear of the cushion to meet the inside of the curved shell.
            oval(trim, 0.019, 0.444, 0, 0.444, 0.129, 0.447, [0, 0, 0], 32)
            oval('charcoal', 0.019, 0.404, 0, 0.437, 0.055, 0.429, [0, 0, 0], 28)
            const arc = (u, v, r) => {
              const t = (u - 0.5) * 2.535
              return [
                0.012 - (r + 0.052 * v) * cos(t),
                0.44 + v * (0.224 + 0.157 * cos(t)),
                (r + 0.02 * v) * sin(t),
              ]
            }
            drape(trim, 26, 9, (u, v) => arc(1 - u, v, 0.246))
            drape(trim, 26, 9, (u, v) => arc(u, v, 0.203))
            for (const v of [0, 1])
              tube(
                trim,
                Array.from({ length: 21 }, (_, i) => arc(i / 20, v, 0.224)),
                0.022,
                32,
              )
            for (const u of [0, 1]) rod(trim, arc(u, 0, 0.224), arc(u, 1, 0.224), 0.022)
          })
        })
      }
    pot('charcoal', 0.012, 0.747, 0.019, 0.098, 0.209, 1)
    sprig(0.01, 0.922, 0.02, 0.395, 0.207, 5)
    for (const z of [-0.391, 0.391]) {
      pot('ivory', 0.037, 0.747, z, 0.119, 0.041, 2)
      s.item('茶杯', 'cup', () => {
        pot('taupe', 0.175, 0.747, z * 0.701, 0.045, 0.086)
      })
    }
    for (const z of [-0.455, 0.455]) {
      rod('graphite', [0, 1.705, z], [0, 2.703, z], 0.0035)
    }
    box('graphite', 0, 2.682, 0, 0.089, 0.042, 1.005, 0.008)
    box('graphite', 0, 1.704, 0, 0.049, 0.047, 1.425, 0.012, 7)
    box('bulb', 0, 1.678, 0, 0.041, 0.017, 1.391, 0.006, 5)
  })
  section('21 • 嵌入式餐边柜')
  box('walnut', 2.944, 1.258, 3.135, 1.923, 2.508, 0.028, 0, 8)
  for (const y of [0.08, 0.073 + 0.362, 0.783, 1.571, 2.02, 2.497])
    box('walnut', 2.944, y, 3.302, 1.912, 0.024, 0.35)
  for (let i = 0; i <= 4; i++)
    for (const [h, y] of [
      [0.724, 0.435],
      [0.916, 2.032],
    ])
      box('walnut', 1.985 + i * 0.479, y, 3.302, 0.014, h, 0.35)
  for (let i = 0; i < 8; i++)
    rod(
      'ceramic',
      [2.736, 0.455 + i * 0.019, 3.32],
      [2.736, 0.472 + i * 0.019, 3.32],
      0.101,
      0.119,
      30,
    )
  for (let i = 0; i < 3; i++) pot('paper', 2.11 + i * 0.13, 2.033, 3.31, 0.055, 0.137)
  for (let i = 0; i < 4; i++) {
    const x = 2.223 + i * 0.481
    s.part('buffet' + i, () => {
      box('ivory', x, 0.429, 3.504, 0.475, 0.73, 0.041, 0.003, 7)
    })

    s.part('buffet' + (i + 4), () => {
      box('ivory', x, 2.041, 3.494, 0.475, 0.932, 0.05, 0.003, 7)
    })
  }
  box('quartz', 2.944, 0.814, 3.341, 1.934, 0.038, 0.423, 0.003, 12)
  box('walnut', 2.944, 1.209, 3.144, 1.916, 0.769, 0.044, 0, 11)
  for (const x of [1.997, 3.891]) box('ivory', x, 1.197, 3.338, 0.031, 0.79, 0.41)
  box('light', 2.94, 1.568, 3.418, 1.873, 0.016, 0.017)
  box('graphite', 2.41, 1.022, 3.301, 0.348, 0.374, 0.27, 0.023, 5)
  box('black', 2.41, 1.011, 3.446, 0.269, 0.224, 0.024, 0.008)
  for (const y of [0.87, 1.137]) box('steel', 2.41, y, 3.422, 0.324, 0.043, 0.163, 0.009)
  pot('ivory', 2.411, 0.892, 3.472, 0.055, 0.071)
  for (const x of [3.368, 3.544]) pot('stone', x, 0.834, 3.322, 0.074, 0.142)
  section('22 • 餐厅浮雕')
  joinery(s).art(2.865, 1.461, 7.29, PI / 2, 1.235, 1.542, 2)
  // Slim recessed tracks in the two bays of the existing ceiling.
  for (const x of [5.117, 7.938]) {
    box('graphite', x, 2.697, 5.203, 0.036, 0.016, 2.993)
    for (const z of [4.254, 6.181]) box('light', x, 2.685, z, 0.026, 0.011, 0.527)
    for (const z of [4.895, 5.511]) {
      rod('graphite', [x, 2.607, z], [x, 2.69, z], 0.037, 0.037, 20)
      rod('bulb', [x, 2.604, z], [x, 2.607, z], 0.029, 0.029, 20)
    }
  }
}
