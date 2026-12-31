// Optional enclosure on the OUTER lip of the southern kerb. All dimensions
// are estimates in metres. Keep the steel guard, its anchors and the beam.
export const railLine = 9.625
export const glazingLine = 9.696
export const glazingEdges = [0.1, 2.3225, 3.41125, 6.6775, 7.76625, 8.9]
export function isBalconyRail({ mat, bounds }) {
  return (mat === 'rail' || mat === 'bolt') && Math.abs(bounds[2] - railLine) < 0.05
}

export function enclosure() {
  const parts = []
  let action
  const profile = (mat, x, X, y, Y, z = glazingLine, depth = 0.052) =>
    parts.push({ mat, action, bounds: [x, y, z - depth / 2, X, Y, z + depth / 2] })
  const bottom = 0.095,
    top = 2.315
  const left = glazingEdges[0],
    right = glazingEdges.at(-1)
  const sill = bottom + 0.058,
    head = top - 0.052
  profile('frame', left, right, bottom, sill)
  profile('frame', left, right, head, top)
  const jambs = glazingEdges.map((x, i) => {
    const a = i === 0 ? x : i === glazingEdges.length - 1 ? x - 0.05 : x - 0.028
    const b = i === 0 ? x + 0.05 : i === glazingEdges.length - 1 ? x : x + 0.028
    profile('frame', a, b, sill, head)
    return [a, b]
  })
  // The glazing bead and rubber seal sit inside each clear opening.
  function rim(material, a, b, y, Y, w, z, depth) {
    profile(material, a, b, y, y + w, z, depth)
    profile(material, a, b, Y - w, Y, z, depth)
    for (const x of [a, b - w]) profile(material, x, x + w, y + w, Y - w, z, depth)
  }
  function pane(a, b, y, Y) {
    rim('seal', a, b, y, Y, 0.009, glazingLine, 0.033)
    profile('glass', a + 0.009, b - 0.009, y + 0.009, Y - 0.009, glazingLine, 0.018)
  }
  for (let i = 0; i < jambs.length - 1; i++) {
    const a = jambs[i][1],
      b = jambs[i + 1][0]
    if (i !== 1 && i !== 3) {
      pane(a, b, sill, head)
      continue
    }
    // Two upper ventilation sashes flank the uninterrupted central view.
    // Hide their fixed lower transoms behind the existing handrail.
    pane(a, b, sill, 1.151)
    profile('frame', a, b, 1.151, 1.205)
    rim('seal', a, b, 1.205, head, 0.005, 9.691, 0.039)
    action = i === 1 ? 'west' : 'east'
    rim('sash', a + 0.005, b - 0.005, 1.21, head - 0.005, 0.041, 9.688, 0.062)
    pane(a + 0.046, b - 0.046, 1.251, head - 0.046)
    const handle = i === 1 ? b - 0.026 : a + 0.026
    const hinge = i === 1 ? a + 0.003 : b - 0.003
    profile('seal', handle - 0.015, handle + 0.015, 1.494, 1.57, 9.651, 0.012)
    profile('frame', handle - 0.01, handle + 0.01, 1.525, 1.547, 9.623, 0.044)
    profile('sash', handle - 0.011, handle + 0.011, 1.41, 1.547, 9.595, 0.017)
    for (const y of [1.31, 2.068])
      profile('frame', hinge - 0.013, hinge + 0.013, y, y + 0.087, 9.653, 0.032)
    action = undefined
  }
  return parts
}
