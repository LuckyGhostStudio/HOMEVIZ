import { glazingEdges, glazingLine } from './balcony.js'
import { obstacles } from './motion.js'
import { platformZ, bareOpening, kitchenWindow, bathWindow, bays } from './windows.js'
import { walls } from './house.js'
import { rooms, mainPassage } from './places.js'

function rect([x, z, X, Z], attr = '') {
  return `<rect x="${x}" y="${z}" width="${X - x}" height="${Z - z}" ${attr}/>`
}

function chain(start, offset, values, vertical = false) {
  let str = ''
  for (const n of values) {
    const c = start + n / 2
    str += `<path d="M${start} ${offset - 0.13}v.26m0-.13h${n}m0-.13v.26" stroke="#ffffff80" stroke-width=".018"/>
      <text x="${c}" y="${offset - 0.12}" text-anchor="middle" font-size=".302" fill="#fffd">${Math.round(n * 1000)}</text>`
    start += n
  }
  return vertical ? '<g transform="rotate(90)">' + str + '</g>' : str
}

export function plan(id, full = false, scheme = null, mode = 'open') {
  const labels = [
    [3.5, -0.57],
    [4.65, 1.87],
    [5.35, 5.3],
    [4.5, 8.6],
    [0.87, 5.56],
    [12.05, 1.37],
    [9.01, 1.72],
    [9, -0.15],
    [10.64, 3.64],
    [10.7, 5.96],
    [6.45, 1.98],
    [14.13, 5.28],
    [14.73, 0.73],
  ]
  let names = ''
  const inner = rooms
    .map((r) => {
      let [x, z] = labels[r.id]
      const angle = [1, 4].includes(r.id) ? 90 : 0
      const attr = full ? `data-id="${r.id}" tabindex="0" role="button" aria-label="${r.name}"` : ''
      if (full)
        names += `<text transform="translate(${x} ${z}) rotate(${angle})" text-anchor="middle" dominant-baseline="central" fill="white" stroke="#2d241aaa" stroke-width=".068" paint-order="stroke" font-size="${r.id === 7 ? 0.32 : 0.385}">${r.name}</text>`
      return `<g ${attr} class="room ${r.id === id ? 'selected' : ''}">
      ${rect(r.bounds)}${r.id === 11 ? rect(mainPassage) : ''}
    </g>`
    })
    .join('')
  const windows = [
    [7.4, ...kitchenWindow],
    [0.7, ...bathWindow],
    ...bays.map(({ north, a, b }) => [north ? -0.8 : 8.2, a, b]),
  ]
    .map(([z, a, b]) => 'M' + a + ' ' + z + 'H' + b)
    .join(' ')
  const dimensions = full
    ? chain(1.4, -2.45, [4, 2.1, 3, 3.1, 2.3]) +
      chain(0, 10.55, [1.8, 7.2, 3.3, 3.6]) +
      chain(-1.9, -17.25, [1.1, 0.8, 3, 4.4, 0.8, 1.45], true)
    : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" class="plan" viewBox="${full ? '-1.35 -3.15 19.3 14.1' : '-.4 -2.28 16.8 12.35'}">
    ${inner}
    <g pointer-events="none">
      ${rect([1.8, 0.7, 3.9, 3], 'fill="#ffffff13"')}
      <path d="M2.02 .99l1.65 1.78m0-1.78L2.02 2.77" stroke="#ffffff70" stroke-width=".06"/>
      <g fill="#faf8f5">${walls.map(({ bounds: [x, , z, X, , Z] }) => rect([x, z, X, Z])).join('')}</g>
      <path d="M1.5 -1.89H5.3V.69M7.5 -.78h3 ${scheme && mode === 'clear' ? '' : 'M0 9.62H9'}" fill="none" stroke="#fff" stroke-width=".105"/>
      ${
        scheme && mode !== 'open'
          ? `<path d="M.1 ${glazingLine}H8.9" stroke="#b9d7e4" stroke-width=".14"/>
      <path d="${glazingEdges.map((x) => 'M' + x + ' 9.57v.24').join(' ')}" stroke="#2c3438" stroke-width=".064"/>`
          : ''
      }
      <path d="${windows}" stroke="#b9d7e4" stroke-width=".13"/>
      <path d="M${bareOpening[0]} ${platformZ}H${bareOpening[1]}" ${scheme ? 'stroke="#b9d7e4" stroke-width=".13"' : 'stroke="#fff" stroke-dasharray=".1 .07" stroke-width=".07"'}/>
      <path d="M9 7.4h6.9M10.54 0H15.9" stroke="#fff9" stroke-width=".054"/>
      ${dimensions}
      ${
        scheme
          ? '<g fill="#ffdbad44" stroke="#ffe5beac" stroke-width=".038">' +
            obstacles(scheme)
              .map((r) => rect(r, 'rx=".063"'))
              .join('') +
            '</g>'
          : ''
      }
      ${names}
      <g class="locator">
        <path d="M0 0l-1.55 -2.3Q0 -3.4 1.55 -2.3Z" fill="#ff914c" opacity=".47"/>
        <circle r=".415" fill="#ff8640" stroke="#fff" stroke-width=".155"/>
      </g>
    </g>
  </svg>`
}
