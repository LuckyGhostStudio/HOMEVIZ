// World AABBs are suitable for maps. For a swinging leaf use the actual
// oriented rectangle, so the empty corners remain walkable during a drag.
export function leafFrame(a, t) {
  const angle = a.turn * t * Math.PI * 0.5
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const [x, z] = a.pivot
  const dx = a.point[0] - x,
    dz = a.point[2] - z
  return {
    x: x + dx * c + dz * s,
    z: z - dx * s + dz * c,
    c,
    s,
    w: a.size[0] * 0.5,
    h: a.size[2] * 0.5,
  }
}
export function nearest(f, x, z) {
  const X = x - f.x,
    Z = z - f.z
  const u = Math.min(f.w, Math.max(-f.w, X * f.c - Z * f.s))
  const v = Math.min(f.h, Math.max(-f.h, X * f.s + Z * f.c))
  return [f.x + u * f.c + v * f.s, f.z - u * f.s + v * f.c]
}
export function clearance(f, x, z) {
  const [a, b] = nearest(f, x, z)
  return Math.hypot(x - a, z - b)
}
