import { social } from '../minimal/social.js'
import { studio } from './model.js'
import { architecture } from './architecture.js'
import { living } from './living.js'
import { dining } from './dining.js'
import { utility } from './utility.js'

import { bedrooms } from './bedrooms.js'
import { circulation } from './circulation.js'
import { baths } from './baths.js'
export function interior(scheme) {
  const s = studio()
  s.minimal = scheme === 'minimal'
  const publicRooms = s.minimal ? [social] : [living, dining]
  for (const create of [architecture, ...publicRooms, utility, bedrooms, circulation, baths])
    create(s)
  return s.parts
}
