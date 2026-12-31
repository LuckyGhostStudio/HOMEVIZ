import { PI, sin, cos } from '../oak/model.js'
import { details } from '../oak/details.js'

// Small-scale plaster reliefs. Building the curved edges in 3D lets the
// actual lights model their contact shadows in the browser and in Cycles.
export function relief(s, x, y, z, yaw, w, h, variant) {
  const { at, box, panel, rod, tube } = s
  at(x, y, z, yaw, () => {
    box('graphite', 0.021, 0, 0, 0.034, h, w, 0.002, 5)
    box('paper', 0.037, 0, 0, 0.012, h - 0.025, w - 0.025, 0, 8)
    panel('plaster', 0.044, 0, 0, w * 0.926, h * 0.941, 'x+', 18)
    const size = Math.min(w, h)
    if (variant === 2) {
      box('taupe', 0.052, -0.174 * h, -0.135 * w, 0.014, 0.446 * h, 0.511 * w, 0, 9)
      box('ink', 0.057, 0.154 * h, 0.157 * w, 0.02, 0.452 * h, 0.345 * w, 0, 11)
      rod(
        'sienna',
        [0.059, 0.152 * h, -0.148 * w],
        [0.073, 0.152 * h, -0.148 * w],
        size * 0.153,
        size * 0.153,
        60,
      )
      for (let i = 0; i < 6; i++) {
        const r = (0.072 + 0.021 * i) * size
        tube(
          'paper',
          Array.from({ length: 25 }, (_, k) => {
            const a = (k * PI) / 24
            return [0.071, 0.008 * h + r * sin(a), w * 0.119 + r * cos(a)]
          }),
          0.006 * size,
          27,
        )
        for (const dir of [-1, 1])
          rod(
            'paper',
            [0.071, 0.008 * h, w * 0.119 + dir * r],
            [0.071, -0.26 * h, w * 0.119 + dir * r],
            0.006 * size,
          )
      }
    } else {
      const flip = variant === 0 ? -1 : 1
      rod(
        variant ? 'taupe' : 'ink',
        [0.045, 0.092 * h, 0.099 * w * flip],
        [0.058, 0.092 * h, 0.099 * w * flip],
        0.253 * size,
        0.253 * size,
        64,
      )
      box('plaster', 0.062, -0.152 * h, 0, 0.017, 0.326 * h, 0.8 * w, 0, 9)
      for (let j = 0; j < 7; j++) {
        const r = (0.126 + j * 0.028) * size
        tube(
          j === 0 ? 'graphite' : 'paper',
          Array.from({ length: 34 }, (_, k) => {
            const a = (k * PI) / 33
            return [0.078, 0.025 * h - r * sin(a), flip * (r * cos(a) - 0.061 * w)]
          }),
          size * 0.008,
          32,
        )
      }
      box('graphite', 0.082, 0.036 * h, -0.16 * w * flip, 0.005, 0.67 * h, 0.009 * size)
    }
  })
}

export function headboard(s) {
  const { box, rod } = s
  box('walnut', 15.77, 1.308, 5.355, 0.048, 2.613, 3.46, 0, 10)
  for (const [z, w] of [
    [4.039, 0.812],
    [5.51, 2.112],
    [6.826, 0.502],
  ]) {
    box('plaster', 15.737, 1.934, z, 0.028, 1.369, w, 0.004, 13)
  }
  box('light', 15.708, 1.227, 5.36, 0.016, 0.012, 3.415)
  for (let i = 0; i < 5; i++)
    box('taupe', 15.739, 0.611, 4.009 + i * 0.675, 0.067, 1.195, 0.668, 0.016, 8)
  // A sculptural eclipse sconce, centred over the bed.
  rod('light', [15.694, 1.876, 5.515], [15.717, 1.876, 5.515], 0.296, 0.296, 80)
  rod('plaster', [15.675, 1.886, 5.515], [15.695, 1.886, 5.515], 0.291, 0.291, 80)
  rod('charcoal', [15.654, 1.823, 5.58], [15.679, 1.823, 5.58], 0.222, 0.222, 80)
}

export function terrace(s) {
  const { section, box, rod } = s
  const { plant, books } = details(s)
  section('41 • 阳台双人长椅 / 圆几')
  // Loose teak-look outdoor bench rather than a projection beyond the guard.
  for (const z of [8.018, 9.19])
    for (const x of [8.201, 8.673]) rod('graphite', [x, -0.041, z], [x, 0.284, z], 0.022)
  box('walnut', 8.422, 0.272, 8.604, 0.718, 0.088, 1.608, 0.018, 7)
  for (const z of [8.206, 9.002]) {
    box('boucle', 8.397, 0.392, z, 0.677, 0.165, 0.789, 0.069, 9, [0, 0, 0], 0.021)
    box('dove', 8.706, 0.602, z, 0.176, 0.619, 0.789, 0.073, 9, [0, 0, -0.132], 0.014)
  }
  for (const z of [7.817, 9.39]) box('graphite', 8.43, 0.447, z, 0.712, 0.346, 0.039, 0.013, 6)
  box('ink', 8.511, 0.649, 8.084, 0.16, 0.394, 0.389, 0.072, 12, [0.29, -0.21, -0.14], 0.028)
  box('sienna', 8.543, 0.629, 9.136, 0.141, 0.314, 0.411, 0.066, 13, [-0.32, 0.13, -0.17], 0.026)
  rod('graphite', [7.463, -0.042, 8.598], [7.463, -0.014, 8.598], 0.218, 0.216, 48)
  rod('graphite', [7.463, -0.014, 8.598], [7.463, 0.421, 8.598], 0.046, 0.031, 24)
  rod('travertine', [7.463, 0.421, 8.598], [7.463, 0.461, 8.598], 0.305, 0.307, 56)
  books(7.464, 0.463, 8.604, 0.768)
  plant(7.603, -0.041, 7.854, 1.647, 0.213, 'charcoal', 8)
  plant(2.224, -0.041, 7.918, 1.75, 0.201, 'charcoal', 8)
  plant(2.722, -0.041, 7.804, 0.634, 0.144, 'plaster', 5)
}
