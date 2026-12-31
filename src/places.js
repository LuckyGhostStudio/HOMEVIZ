// Order matches the stops in the site tour. Heading clockwise from plan north.
export const rooms = [
  ['前厅', 2.36, -0.71, 113, [1.4, -2, 5.4, 0.7]],
  ['玄关', 4.72, 1.93, 192, [3.9, 0.7, 5.4, 3]],
  ['客餐厅', 7.91, 3.99, 224, [1.8, 3, 9, 7.4]],
  ['大阳台', 6.94, 8.4, 259, [0, 7.4, 9, 9.75]],
  ['厨房', 0.87, 5.52, 87, [0, 3.65, 1.8, 7.4]],
  ['北次卧', 10.99, 2.43, 21, [10.5, -0.9, 13.6, 3]],
  ['北次卧 2', 9.86, 2.39, 340, [7.5, 0, 10.5, 3]],
  ['设备平台', 9.61, -0.4, 212, [7.5, -0.9, 10.5, 0]],
  ['过道', 11.59, 3.61, 270, [9, 3, 12.3, 4.2]],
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
  [3.06, -1.02, 1.56, 69, 109],
  [4.73, 2.12, 1.54, 198.4, 197],
  [6, 5.74, 1.6, 114, 214],
  [5.02, 8.57, 1.52, 194.8, 14.3],
  [1.19, 5.22, 1.61, 6, 92],
  [12.08, 1.37, 1.54, 195, 6],
  [8.84, 1.46, 1.5, 14, 7],
  [9.54, -0.47, 1.5, 124, 180],
  [11.78, 3.64, 1.6, 100, 267],
  [10.41, 5.85, 1.5, 222, 174],
  [6.45, 2.16, 1.47, 31, 4],
  [13.55, 5.54, 1.52, 186, 194],
  [14.83, 1.02, 1.57, 110, 349],
]
