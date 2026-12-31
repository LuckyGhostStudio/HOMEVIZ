import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const notices = ['three', 'lucide', '@dimforge/rapier3d-compat']
  .map((pkg) => pkg + '\n' + readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'))
  .concat(
    'Microsoft Rocketbox Male_Adult_08 (adapted)\n' +
      readFileSync('src/assets/visitor/LICENSE.md', 'utf8'),
  )
  .join('\n')

export default defineConfig({
  base: './',
  plugins: [
    process.env.HOMEVIZ_ONLINE ? null : viteSingleFile(),
    {
      name: 'offline-licenses',
      transformIndexHtml(html) {
        return html.replace('</body>', '<!--\n' + notices + '\n-->\n</body>')
      },
    },
  ],
  build: { target: 'es2022', copyPublicDir: !!process.env.HOMEVIZ_ONLINE },
})
