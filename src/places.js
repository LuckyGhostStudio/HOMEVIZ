import { platformZ } from './windows.js'
// Order matches the stops in the site tour. Heading clockwise from plan north.
export const rooms = [
  ['前厅', 2.36, -0.71, 113, [1.4, -2, 5.4, 0.7]],
  ['玄关', 4.72, 1.93, 192, [3.9, 0.7, 5.4, 3]],
  ['客餐厅', 7.91, 3.99, 224, [1.8, 3, 9, 7.4]],
  ['大阳台', 6.94, 8.4, 259, [0, 7.4, 9, 9.75]],
  ['厨房', 0.87, 5.52, 87, [0, 3.65, 1.8, 7.4]],
  ['北次卧', 10.99, 2.43, 21, [10.5, -0.9, 13.6, 3]],
  ['北次卧 2', 9.86, 2.39, 337, [7.5, platformZ, 10.5, 3]],
  ['设备平台', 9.34, -0.27, 208, [7.5, -0.9, 10.5, platformZ]],
  ['过道', 11.02, 3.68, 270, [9, 3, 12.3, 4.2]],
  ['南次卧', 9.68, 4.76, 161, [9, 4.2, 12.3, 8.3]],
  ['公卫', 6.84, 2.56, 345, [5.4, 0.7, 7.5, 3]],
  ['主卧', 12.86, 3.6, 159, [12.3, 3, 16, 8.3]],
  ['主卫', 14.64, 1.25, 2, [13.6, -0.9, 16, 1.6]],
].map(([name, x, z, yaw, bounds], id) => ({ id, name, x, z, yaw, bounds }))
export const mainPassage = [13.6, 1.6, 16, 3]
export function contains([x, z, X, Z], a, b) {
  return x <= a && a <= X && z <= b && b <= Z
}
export function roomAt(x, z) {
  if (contains(mainPassage, x, z)) return rooms[11]
  return rooms.find((r) => contains(r.bounds, x, z))
}

// Estimated tripod x, z, eye above local floor, heading of the front cube face,
// and preferred viewing direction. Indices follow the original panorama tour.
export const surveys = [
  [3.13, -0.63, 1.61, 63.3, 159],
  [4.63, 2.28, 1.5, 196.7, 197],
  [6, 5.74, 1.6, 114, 204],
  [5.02, 8.57, 1.52, 194.8, 14.3],
  [0.98, 5.42, 1.46, 2.7, 94],
  [12.05, 1.3, 1.52, 197.6, 2],
  [8.89, 1.77, 1.51, 8.6, 1],
  [8.77, -0.09, 1.55, 118.7, 174],
  [10.81, 3.7, 1.51, 105.2, 270],
  [10.45, 5.86, 1.46, 227.38, 174],
  [6.5, 2.21, 1.43, 27.3, 12],
  [14.17, 5.38, 1.54, 201.7, 183],
  [14.68, 0.74, 1.52, 116.1, 1],
]

// Two reproducible comparisons per viewpoint. Pitch is positive looking up.
// The first bearing comes from surveys. Both share one tripod, even on mobile.
const checks = [
  ['入户门', -5, '转角护栏', 61, -13],
  ['看阳台', -6, '回望前厅', 10, -4],
  ['阳台开口', -6, '厨房开口', 287, -7],
  ['回望客厅', -7, '护栏近景', 194.8, -30],
  ['看餐厅', -6, '朝南小窗', 183, -4],
  ['三格飘窗', -7, '卧室门洞', 202, -7],
  ['平台洞口', -4, '过道门洞', 149, -6],
  ['回望卧室', -9, '外侧护栏', 356, -23],
  ['看客厅', -7, '看北次卧', 14, -5],
  ['三格飘窗', -5, '对面门洞', 339, -6],
  ['高窗', 8, '排水立管', 313, -17],
  ['三格飘窗', -6, '通往主卫', 11, -6],
  ['窗与立管', 5, '回望主卧', 180, -6],
]
export const inspections = checks.map(([a, p, b, yaw, pitch], id) => [
  { label: a, yaw: surveys[id][4], pitch: p },
  { label: b, yaw, pitch },
])
