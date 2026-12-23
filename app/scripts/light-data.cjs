// Снимок только общего света. Исходный скрипт рассчитан на window.
global.window = {}
require('../../house-data.js')
const { SCENES, LIGHTS, POINTS } = window.HOUSE
const lamps = LIGHTS.filter((l) => SCENES[l.sc].gen).map(
  ({ room, x, y, z, k, len, lm, K }) => ({ room, x, y, z, k, len, lm, K }),
)
const switches = POINTS.filter((p) => p.L === 'sw').flatMap(
  ({ keys, x, z, n, h }) => {
    const sc = keys.find((key) => SCENES[key]?.gen)
    return sc ? [{ room: SCENES[sc].room, x, z, n, h }] : []
  },
)
require('node:fs').writeFileSync(
  require('node:path').join(__dirname, '../src/house/lights.json'),
  JSON.stringify({ lamps, switches }) + '\n',
)
