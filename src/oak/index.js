import { studio } from './model.js'
import { architecture } from './architecture.js'
import { living } from './living.js'
import { dining } from './dining.js'
import { utility } from './utility.js'

import { bedrooms } from './bedrooms.js'
import { circulation } from './circulation.js'
import { baths } from './baths.js'
export function oak() {
  const s = studio()
  for (const create of [architecture, living, dining, utility, bedrooms, circulation, baths])
    create(s)
  return s.parts
}
