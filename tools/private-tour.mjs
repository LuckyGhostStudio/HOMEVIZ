// Build an offline copy with your own rectilinear 90° cube faces.
// The public build and source tree do not contain any site photography.
import { readFileSync, writeFileSync } from 'node:fs'
import { rooms } from '../src/places.js'
import { join } from 'node:path'
const [directory, output] = process.argv.slice(2)
if (!directory || !output)
  throw Error('Usage: node tools/private-tour.mjs /path/to/tour /path/to/local.html')
const data = rooms.map(({ id }) =>
  Array.from('frblud', (side) => {
    const bytes = readFileSync(join(directory, String(id), side + '.jpg'))
    return 'data:image/jpeg;base64,' + bytes.toString('base64')
  }),
)
const html = readFileSync('dist/index.html', 'utf8')
writeFileSync(
  output,
  html.replace(
    '<head>',
    () => '<head><script>window.HOMEVIZ_TOUR=' + JSON.stringify(data) + '</script>',
  ),
)
