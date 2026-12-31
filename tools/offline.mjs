// In an offline copy, store the panoramas as inert text blocks. Only read
// the selected station. Online builds fetch individual WebPs instead.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
const path = 'dist/index.html'
const blocks = readdirSync('public/tour')
  .filter((f) => f.endsWith('.webp'))
  .map((f) => {
    const data = readFileSync('public/tour/' + f, 'base64')
    return (
      '<script type="application/octet-stream" id="pano-' +
      f.slice(0, -5) +
      '">' +
      data +
      '</script>'
    )
  })
writeFileSync(
  path,
  readFileSync(path, 'utf8').replace('</body>', () => blocks.join('\n') + '</body>'),
)
