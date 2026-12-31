import { PI } from './model.js'
import { joinery } from './joinery.js'
import { details } from './details.js'

export function baths(s) {
  const { at, section, box, rod, oval, panel, tube, turn } = s
  const { floor, ceiling, light, side, end, casing } = joinery(s)
  const { pot, sprig, faucet } = details(s)
  const low = -0.016,
    top = 2.395
  function bathWall(x, a, b, sign, m = 'bathTile') {
    side(x, a, b, sign, top, low, m, false)
  }
  function tile(z, a, b, sign, m = 'bathTile') {
    end(z, a, b, sign, top, low, m, false)
  }

  function vanity(x, z, a, w) {
    at(x, 0, z, a, () => {
      box('honey', 0.221, 0.478, 0, 0.424, 0.415, w, 0.006, 7)
      ;[0.376, 0.579].forEach((y, i) =>
        s.part('vanity' + Math.floor(x) + '-' + i, () => {
          box(s.minimal ? 'walnut' : 'oak', 0.431, y, 0, 0.026, 0.192, w - 0.009, 0.006, 9)
          s.drawer(0.418, y - 0.073, 0, 1, w - 0.061, 0.264, 0.117)
        }),
      )
      box('light', 0.315, 0.265, 0, 0.017, 0.009, w - 0.038)
      box('stone', 0.238, 0.711, 0, 0.462, 0.044, w + 0.014, 0.006, 13)
      // Rim, curved inner bowl and waste, all separate from the stone top.
      if (s.minimal) {
        box('ceramic', 0.276, 0.754, 0, 0.347, 0.047, 0.486, 0.02, 9)
        for (const i of [-1, 1]) {
          box('ceramic', 0.276 + 0.164 * i, 0.788, 0, 0.021, 0.089, 0.486, 0.009, 9)
          box('ceramic', 0.276, 0.788, 0.233 * i, 0.314, 0.089, 0.021, 0.009, 9)
        }
        rod('steel', [0.275, 0.778, 0], [0.275, 0.781, 0], 0.022)
      } else {
        const basin = [
          [0, 0],
          [0.105, 0],
          [0.142, 0.043],
          [0.163, 0.118],
          [0.164, 0.131],
          [0.154, 0.138],
          [0.146, 0.128],
          [0.123, 0.066],
          [0.086, 0.033],
          [0.046, 0.022],
          [0, 0.022],
        ]
        turn('ceramic', 0.286, 0.733, 0, basin, 40)
        rod('steel', [0.286, 0.754, 0], [0.286, 0.76, 0], 0.024, 0.024, 24)
      }
      faucet(0.075, 0.732, 0)
      box('brass', 0.027, 1.556, 0, 0.045, 0.959, w - 0.094, 0.021, 7)
      panel('mirror', 0.053, 1.555, 0, w - 0.118, 0.932, 'x+', 3)
      if (s.minimal) {
        box('light', 0.057, 1.953, 0, 0.017, 0.017, w - 0.189, 0.004)
        box('graphite', 0.042, 1.129, 0, 0.092, 0.023, w - 0.067, 0.005)
      } else
        for (const j of [-1, 1])
          box('light', 0.049, 1.554, j * (w / 2 - 0.073), 0.019, 0.886, 0.015, 0.004)
      const bottle = w * (s.minimal ? 0.396 : 0.327)
      s.item('洗手液', 'object', () => {
        rod('jade', [0.206, 0.735, bottle], [0.206, 0.891, bottle], 0.042, 0.04, 24)
        rod('brass', [0.206, 0.883, bottle], [0.206, 0.911, bottle], 0.026)
        box('brass', 0.221, 0.916, bottle, 0.072, 0.014, 0.018, 0.006)
      })
      pot('stone', 0.172, 0.736, -bottle, 0.061, 0.13, 1)
      sprig(0.172, 0.85, -bottle, 0.231, 0.084, 4)
    })
  }
  function wc(x, z, a) {
    at(x, 0, z, a, () => {
      box('ceramic', 0.111, 0.382, 0, 0.186, 0.738, 0.382, 0.052, 9)
      box('pearl', 0.111, 0.755, 0, 0.189, 0.033, 0.388, 0.013, 6)
      rod('steel', [0.111, 0.772, 0], [0.111, 0.779, 0], 0.039, 0.039, 24)
      box('pearl', 0.272, 0.209, 0, 0.396, 0.441, 0.323, 0.086, 6)
      oval('ceramic', 0.398, 0.297, 0, 0.562, 0.256, 0.401, [0, 0, 0], 30)
      box('ceramic', 0.394, 0.397, 0, 0.478, 0.078, 0.391, 0.038, 7)
      for (const y of [0.456, 0.482]) oval('pearl', 0.411, y, 0, 0.478, 0.047, 0.371, [0, 0, 0], 32)
      for (const q of [-0.093, 0.093]) rod('steel', [0.211, 0.434, q], [0.211, 0.47, q], 0.019)
    })
  }
  function shower(x, z, yaw) {
    at(x, 0, z, yaw, () => {
      for (const y of [0.991, 1.956]) rod('brass', [0, y, 0], [0.108, y, 0], 0.024)
      tube(
        'graphite',
        [
          [0.105, 0.972, 0],
          [0.105, 1.926, 0],
          [0.119, 2.127, 0],
          [0.411, 2.136, 0],
          [0.434, 2.082, 0],
        ],
        0.014,
        27,
      )
      rod('graphite', [0.43, 2.059, 0], [0.43, 2.085, 0], 0.137, 0.131, 40)
      rod('steel', [0.43, 2.055, 0], [0.43, 2.06, 0], 0.118, 0.118, 36)
      rod('graphite', [0.106, 0.963, -0.146], [0.106, 0.963, 0.145], 0.029, 0.029, 24)
      rod('brass', [0.106, 0.963, -0.098], [0.106, 0.963, -0.086], 0.031)
      tube(
        'steel',
        [
          [0.103, 0.934, 0.092],
          [0.116, 0.481, 0.153],
          [0.173, 0.584, 0.267],
          [0.137, 1.422, 0.179],
        ],
        0.009,
        25,
      )
      rod('graphite', [0.137, 1.422, 0.179], [0.176, 1.689, 0.179], 0.021)
      rod('steel', [0.166, 1.677, 0.179], [0.189, 1.677, 0.179], 0.05, 0.053, 24)
      box('graphite', 0.32, -0.011, 0, 0.105, 0.009, 0.548, 0.003)
      for (let i = 0; i < 13; i++)
        box('steel', 0.32, -0.005, -0.246 + i * 0.041, 0.086, 0.004, 0.012)
    })
  }
  function screen(x, z, yaw, w) {
    at(x, 0, z, yaw, () => {
      panel('splash', 0, 1.032, 0, w, 2.083, 'x+', 2)
      for (const t of [-1, 1]) box('graphite', 0, 1.036, (t * w) / 2, 0.026, 2.1, 0.025, 0.004, 4)
      box('graphite', 0, 2.075, 0, 0.029, 0.025, w)
      box('stone', 0, 0.001, 0, 0.065, 0.034, w + 0.031, 0.006)
      box('brass', 0.02, 1.121, -w * 0.39, 0.034, 0.318, 0.019, 0.006)
    })
  }
  function rail(x, z, a, h = 1.382) {
    at(x, 0, z, a, () => {
      for (const i of [-1, 1]) rod('brass', [0, h, i * 0.212], [0.092, h, i * 0.212], 0.013)
      rod('brass', [0.088, h, -0.231], [0.088, h, 0.231], 0.013)
      for (const j of [-1, 1])
        box(j < 0 ? 'sage' : 'flax', 0.09, h - 0.213, 0.095 * j, 0.068, 0.472, 0.179, 0.03, 9)
    })
  }
  function niche(x, z, a) {
    at(x, 0, z, a, () => {
      box('graphite', 0.076, 1.173, 0, 0.166, 0.022, 0.373, 0.006)
      for (let i = -1; i <= 1; i++) {
        const y = i ? 1.353 : 1.41
        rod(
          i ? 'stone' : 'jade',
          [0.083, 1.186, i * 0.093],
          [0.083, y, i * 0.093],
          0.037,
          0.034,
          16,
        )
        rod('brass', [0.083, y, i * 0.093], [0.083, y + 0.03, i * 0.093], 0.022)
      }
    })
  }
  section('70 • 公卫 / 干湿分区')
  floor(5.473, 0.799, 7.41, 3, low, 'slate')
  ceiling(5.475, 0.798, 7.407, 2.924, top)
  bathWall(5.48, 0.8, 2.92, 1, 'kitkat')
  bathWall(7.4, 0.8, 2.92, -1)
  tile(0.8, 5.48, 6.43, 1)
  tile(0.8, 7.08, 7.4, 1)
  end(0.8, 6.43, 7.08, 1, 1.44, low, 'bathTile')
  end(0.8, 6.43, 7.08, 1, top, 2.32, 'bathTile')
  tile(2.92, 5.48, 6.39, -1)
  tile(2.92, 7.19, 7.4, -1)
  box('bathTile', 5.59, 1.193, 0.938, 0.221, 2.41, 0.285, 0, 8)
  light(6.391, 1.24, top, 0.084)
  light(6.331, 2.413, top, 0.071)
  // The living-room casing covers the other side of the existing opening.
  box('stone', 6.79, -0.006, 3, 0.807, 0.017, 0.17)
  s.part('bathDoor', () => {
    box('oak', 5.961, 1.145, 2.878, 0.816, 2.298, 0.038, 0.006, 5)
    box('brass', 6.285, 1.094, 2.832, 0.022, 0.204, 0.033, 0.005)
  })
  shower(6.01, 0.805, -PI / 2)
  niche(5.494, 1.304, 0)
  screen(5.836, 1.615, PI / 2, 0.69)
  wc(7.385, 2.086, PI)
  rail(7.387, 2.635, PI)
  vanity(5.49, 2.367, 0, 0.818)

  section('71 • 主卫 / 台盆和淋浴')
  floor(13.675, 0.1, 15.8, 1.603, low, 'slate')
  ceiling(13.673, 0.1, 15.799, 1.538, top)
  bathWall(13.68, 0.1, 1.53, 1, 'kitkat')
  bathWall(15.8, 0.1, 1.53, -1)
  tile(1.53, 13.68, 14.2, -1)
  tile(1.53, 15.04, 15.8, -1)
  // A high masonry ledge spans the full north wall in the as-built survey.
  end(0.102, 13.68, 15.8, 1, 0.892, low, 'bathTile')
  end(0.102, 13.68, 15.8, 1, top, 2.351, 'bathTile')
  side(13.68, -0.7, 0.1, 1, 2.36, 0.89, 'kitkat')
  side(15.8, -0.7, 0.1, -1, 2.36, 0.89, 'bathTile')
  end(-0.7, 13.68, 14.18, 1, 2.36, 0.89, 'bathTile')
  end(-0.7, 15.1, 15.8, 1, 2.36, 0.89, 'bathTile')
  ceiling(13.68, -0.7, 15.8, 0.1, 2.35)
  box('stone', 14.739, 0.911, -0.282, 2.111, 0.037, 0.836, 0.006, 11)
  casing(14.2, 15.04, 1.6, 2.32, 0.18)
  box('bathTile', 15.585, 1.643, -0.526, 0.342, 1.418, 0.339, 0, 5)
  s.part('suiteDoor', () => {
    box('oak', 15.377, 1.148, 1.724, 0.824, 2.271, 0.044, 0.006, 6)
    box('brass', 15.028, 1.098, 1.749, 0.026, 0.245, 0.024, 0.004)
  })
  box('oak', 14.987, 2.311, 1.717, 1.614, 0.056, 0.086, 0.005)
  light(14.102, 0.801, top, 0.072)
  light(15.249, 0.785, top, 0.072)
  wc(14.899, 0.125, -PI / 2)
  shower(13.689, 0.71, 0)
  screen(14.492, 0.436, 0, 0.642)
  vanity(15.789, 1.064, PI, 0.844)
  niche(13.688, 1.212, 0)
  rail(15.794, 0.394, PI)
  pot('sand', 15.25, 0.93, -0.161, 0.093, 0.173, 1)
  sprig(15.25, 1.073, -0.161, 0.359, 0.128, 5)
}
