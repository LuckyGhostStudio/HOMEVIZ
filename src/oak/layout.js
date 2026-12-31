import { coffee, sideTable } from '../minimal/tables.js'

// [min x, min z, max x, max z] in surveyed metres. Physical envelopes
// double as footprints on both maps; rugs and wall art are walkable.
// The interactive scene supplies updated bounds for these components.
const moving = new WeakSet()
function movable(rect) {
  moving.add(rect)
  return rect
}
const shared = [
  movable([4.046, -0.46, 4.11, 0.56]), // front door and entry storage
  [5.07, 0.62, 5.26, 0.74],
  [4, 0.84, 4.406, 1.657],
  [4, 1.68, 4.349, 2.804],
  [5.25, 0.97, 5.32, 2.735],
  [3.65, 7.006, 4.364, 7.244],
  [6.546, 7.006, 7.286, 7.244],
  [1.956, 3.1, 3.911, 3.556],
  [0.1, 3.8, 0.752, 7.31], // kitchen
  [0.1, 7.744, 0.808, 9.399],
  [2.02, 7.715, 2.421, 8.118],
  [2.59, 7.66, 2.863, 7.956],
  [12.955, 1.932, 13.422, 2.314],
  [11.81, 2.423, 13.51, 2.917],
  movable([10.63, 2.04, 10.72, 2.86]),
  [7.7, 0.798, 8.846, 2.912], // single room
  [8.735, 2.506, 9.115, 2.903],
  [9.91, 0.7, 10.392, 2.055],
  [9.434, 1.266, 9.864, 1.677],
  movable([10.3, 2.05, 10.37, 2.88]),
  [9.911, -0.64, 10.397, 0.27], // equipment platform
  [9.121, 4.947, 10.006, 6.96], // study
  [11.719, 4.356, 12.22, 4.912],
  [11.719, 6.44, 12.22, 6.99],
  [11.519, 4.875, 12.22, 6.462],
  [10.736, 5.433, 11.382, 6.023],
  movable([10.219, 4.315, 11.182, 4.376]),
  [5.49, 1.95, 5.957, 2.787], // shared bath
  [6.71, 1.87, 7.4, 2.3],
  [5.48, 1.59, 6.193, 1.639],
  [5.48, 0.8, 5.71, 1.081],
  movable([5.553, 2.859, 6.369, 2.899]),
  [13.59, 4.565, 15.8, 6.47], // main suite
  [15.246, 4.04, 15.7, 4.44],
  [15.246, 6.575, 15.7, 6.975],
  [12.38, 4.876, 12.724, 6.27],
  [13.68, 1.7, 14.15, 2.925],
  [15.2, 1.76, 15.8, 3.49],
  movable([12.44, 3.12, 13.284, 3.2]),
  movable([14.965, 1.702, 15.789, 1.746]),
  [15.325, 0.63, 15.786, 1.49], // ensuite
  [14.691, 0.12, 15.107, 0.807],
  [14.469, 0.114, 14.515, 0.764],
]
const oak = [
  ...shared,
  [5.406, 4.39, 6.413, 6.918], // sofa
  movable([6.848, 5.112, 7.586, 5.848]),
  movable([7.135, 5.883, 7.567, 6.323]),
  [8.392, 4.15, 8.9, 7.25],
  [7.732, 6.766, 8.098, 7.126],
  [6.475, 6.74, 6.765, 7.034],
  [3.003, 4.53, 3.849, 6.138],
  ...[2.77, 4.084].flatMap((x) =>
    [4.953, 5.715].map((z) => movable([x - 0.246, z - 0.226, x + 0.246, z + 0.226])),
  ),
  [6.71, 7.762, 7.443, 8.477],
  [7.855, 8.204, 8.62, 8.917],
  [7.196, 8.576, 7.665, 9.038],
  [8.387, 7.677, 8.789, 8.08],
  [8.36, 9.017, 8.77, 9.427],
  [11.34, 0.468, 13.51, 1.935], // guest room
]
const minimal = [
  ...shared,
  [5.37, 4.265, 6.4, 6.935], // modules and two arms
  movable([
    coffee.x - coffee.width / 2,
    coffee.z - coffee.length / 2,
    coffee.x + coffee.width / 2,
    coffee.z + coffee.length / 2,
  ]),
  [
    sideTable.x - sideTable.radius,
    sideTable.z - sideTable.radius,
    sideTable.x + sideTable.radius,
    sideTable.z + sideTable.radius,
  ],
  [8.401, 4.14, 8.9, 7.273],
  [7.714, 6.74, 8.13, 7.164],
  [6.452, 6.766, 6.74, 7.054],
  [2.99, 4.525, 3.862, 6.143],
  ...[2.811, 4.041].flatMap((x) =>
    [4.972, 5.696].map((z) => movable([x - 0.277, z - 0.246, x + 0.277, z + 0.246])),
  ),
  [8.055, 7.797, 8.812, 9.41], // outdoor bench
  [7.156, 8.291, 7.77, 8.905],
  [7.39, 7.641, 7.816, 8.067],
  [11.34, 0.466, 13.51, 1.759], // smaller guest mattress
]
export const footprints = { oak, minimal }
export const fixedFootprints = Object.fromEntries(
  Object.entries(footprints).map(([key, rects]) => [
    key,
    rects.filter((rect) => !moving.has(rect)),
  ]),
)
export const viewpoints = {
  0: { x: 2.264, z: -1.176, yaw: 115, pitch: -7 },
  1: { x: 4.84, z: 0.972, yaw: 190, pitch: -9 },
  2: { x: 8.15, z: 3.51, yaw: 222, pitch: -11 },
  3: { x: 4.163, z: 8.982, yaw: 84, pitch: -8 },
  4: { x: 1.313, z: 4.093, yaw: 191, pitch: -15 },
  5: { x: 11.028, z: 2.589, yaw: 42, pitch: -11 },
  6: { x: 9.55, z: 2.648, yaw: 324, pitch: -15 },
  7: { x: 8.151, z: -0.189, yaw: 92, pitch: -10 },
  8: { x: 9.36, z: 3.59, yaw: 89, pitch: -9 },
  9: { x: 9.73, z: 4.589, yaw: 146, pitch: -10 },
  10: { x: 6.67, z: 2.71, yaw: 320, pitch: -18 },
  11: { x: 12.91, z: 3.765, yaw: 141, pitch: -11 },
  12: { x: 14.406, z: 1.3, yaw: 37, pitch: -22 },
}
