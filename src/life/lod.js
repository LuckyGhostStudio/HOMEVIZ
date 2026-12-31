import { Uint16BufferAttribute, Uint32BufferAttribute } from 'three'

// Preserve UV seams, hard normals and baked colours. Far meshes share the
// vertex buffer, skipping alternate meridians of round profiles and cloth.
// All box corners, caps, joins and the last sample in each row are retained.
export function farIndex(parts) {
  let offset = 0
  const result = []
  for (const g of parts) {
    const { type, parameters: p } = g
    let columns, rows
    if (type === 'CylinderGeometry') {
      columns = p.radialSegments
      rows = p.heightSegments
    } else if (type === 'PlaneGeometry' || type === 'SphereGeometry') {
      columns = p.widthSegments
      rows = p.heightSegments
    } else if (type === 'TubeGeometry') {
      rows = p.tubularSegments
      columns = p.radialSegments
    } else if (type === 'LatheGeometry') {
      rows = p.segments
      columns = p.points.length - 1
    }
    const index = g.index.array,
      n = g.attributes.position.count
    const lattice = columns >= 6 || rows >= 10
    if (!lattice) {
      for (let i = 0; i < index.length; i++) result.push(offset + index[i])
    } else {
      const stride = columns + 1
      const xStep = columns >= 6 && type !== 'LatheGeometry' ? 2 : 1
      const yStep = rows >= 10 ? 2 : 1
      const limit = stride * (rows + 1)
      // Merge a pair of rows/columns onto the previous original vertex.
      const remap = new Uint32Array(n)
      for (let i = 0; i < n; i++) {
        const x = i % stride,
          y = Math.floor(i / stride)
        remap[i] =
          offset +
          i -
          (i >= limit ? 0 : (x < columns ? x % xStep : 0) + (y < rows ? y % yStep : 0) * stride)
      }
      for (let i = 0; i < index.length; i += 3) {
        const a = remap[index[i]],
          b = remap[index[i + 1]],
          c = remap[index[i + 2]]
        if (a !== b && b !== c && a !== c) result.push(a, b, c)
      }
    }
    offset += n
  }
  const Attribute = offset > 65535 ? Uint32BufferAttribute : Uint16BufferAttribute
  return new Attribute(result, 1)
}
