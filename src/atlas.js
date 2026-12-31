import { boxes } from './house.js'

export const width = 2048,
  pad = 4
export const baked = ['ceil', 'cast', 'screed', 'floor', 'wall', 'rough', 'wet', 'tile', 'cover']
export const faces = []
boxes.forEach(({ bounds, mat }, id) => {
  const density = baked.includes(mat) ? 32 : 0
  for (let i = 0; i < 6; i++) {
    const axis = i >> 1,
      u = (axis + 1) % 3,
      v = (axis + 2) % 3
    faces.push({
      bounds,
      mat,
      id,
      axis,
      u,
      v,
      sign: i % 2 ? 1 : -1,
      w: Math.ceil((bounds[u + 3] - bounds[u]) * density),
      h: Math.ceil((bounds[v + 3] - bounds[v]) * density),
      x: 0,
      y: 0,
    })
  }
})
let x = 0,
  y = 0,
  row = 0
for (const f of faces.filter((f) => f.w).sort((a, b) => b.h - a.h)) {
  if (x + f.w + pad * 2 > width) {
    x = 0
    y += row
    row = 0
  }
  f.x = x + pad
  f.y = y + pad
  row = Math.max(row, f.h + 2 * pad)
  x += f.w + pad * 2
}
export const height = y + row
