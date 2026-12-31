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
// Keep the encoding declaration within the first 1024 bytes, including
// when opened from disk with no HTTP charset header.
const insertAt = html.indexOf('<script')
if (insertAt < 0) throw Error('No app script found in dist/index.html')
const tour = `<script>window.HOMEVIZ_TOUR=${JSON.stringify(data)}</script>`
writeFileSync(output, html.slice(0, insertAt) + tour + html.slice(insertAt))
