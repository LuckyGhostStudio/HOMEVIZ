// Render the station selector with the same framing as the 360° scene.
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { stops, hasBalcony } from '../src/life/tour.js'
mkdirSync('src/assets/stops', { recursive: true })
for (const style of ['minimal', 'oak']) {
  for (const [id, { yaw, pitch }] of stops.entries()) {
    for (const suffix of hasBalcony(id) ? ['', '-alt'] : ['']) {
      const name = style + '-' + id + suffix
      const angle = yaw > 180 ? yaw - 360 : yaw
      execFileSync('ffmpeg', [
        '-loglevel',
        'error',
        '-y',
        '-i',
        'public/tour/' + name + '.webp',
        '-vf',
        'v360=e:flat:w=308:h=220:h_fov=94:v_fov=72:yaw=' + angle + ':pitch=' + pitch,
        '-frames:v',
        '1',
        '-quality',
        '81',
        'src/assets/stops/' + name + '.webp',
      ])
    }
  }
}
