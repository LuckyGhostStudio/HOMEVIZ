import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const notices = ['three', 'lucide']
  .map((pkg) => pkg + '\n' + readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'))
  .join('\n')

export default defineConfig({
  base: './',
  plugins: [
    viteSingleFile(),
    {
      name: 'offline-licenses',
      transformIndexHtml(html) {
        return html.replace('</body>', '<!--\n' + notices + '\n-->\n</body>')
      },
    },
  ],
  build: { target: 'es2022' },
})
