// Temporary LAN access to one self-contained build. The page listing QR
// codes is only served on loopback. No third-party QR service or directory root.
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { once } from 'node:events'
import qrcode from 'qrcode-generator'

const html = readFileSync(new URL('../dist/index.html', import.meta.url))
const addresses = Object.values(networkInterfaces())
  .flat()
  .filter(
    ({ family, internal, address }) =>
      !internal && family === 'IPv4' && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(address),
  )
if (!addresses.length) {
  console.error('未找到局域网地址。请将电脑和手机连接到同一个家庭网络后重试。')
  process.exit(1)
}

async function serve(address, path, content) {
  const server = createServer((request, response) => {
    if (request.headers.host !== host || request.url !== path || request.method !== 'GET') {
      response.writeHead(404).end()
      return
    }
    response.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
    })
    response.end(content)
  })
  server.listen(0, address)
  await once(server, 'listening')
  const host = address + ':' + server.address().port
  return 'http://' + host + path
}

const cards = []
for (const { address } of addresses) {
  try {
    const url = await serve(address, '/' + randomBytes(16).toString('base64url'), html)
    const code = qrcode(0, 'M')
    code.addData(url)
    code.make()
    cards.push(`<section>${code.createSvgTag(7)}<p>${address}</p></section>`)
  } catch (error) {
    console.error(address, error.message)
  }
}
if (!cards.length) process.exit(1)
const guide = `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<title>HOMEVIZ · 手机访问</title>
<style>
body{font:16px/1.65 system-ui,sans-serif;text-align:center;background:#222528;color:#f7f6f3;padding:6vh 4vw}
b{letter-spacing:.18em;color:#ffab76}p{margin:0 auto;max-width:38em}
section{display:inline-block;margin:2em 1em;border-radius:20px;background:white;padding:12px;color:#202223}
small{color:#c9c9cb}svg{display:block}
</style><b>HOMEVIZ</b><h1>用手机相机扫码漫游</h1>
<p>电脑和手机连入同一个可信 Wi-Fi，在 Safari 或 Chrome 中打开。若有多个二维码，请选择电脑 Wi-Fi 对应的地址，或依次尝试。</p>
<div>${cards.join('')}</div>
<small>仅供可信局域网使用。请勿转发二维码。在终端按 Ctrl+C 停止分享。</small></html>`
const local = await serve('127.0.0.1', '/', guide)
console.log('在这台电脑上打开以下地址，手机扫码访问。使用完按 Ctrl+C 停止。')
console.log(local)
