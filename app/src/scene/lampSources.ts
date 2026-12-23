import { MODEL } from '../house/model'
import { lamps } from '../house/lights.json'

// One shared definition for the visible diffuser and its emitting plane.
export const fixtures = lamps.map((l) => {
  const depth =
    l.k === 'deco'
      ? 0.082
      : l.k === 'ceil'
        ? 0.068
        : l.k === 'lin'
          ? 0.052
          : 0.058
  const radius = l.k === 'deco' ? 0.3 : l.k === 'ceil' ? 0.145 : 0.073
  const color = l.K >= 4000 ? '#fff2df' : l.K <= 2700 ? '#ffcf91' : '#ffdfae'
  const samples = l.k === 'lin' ? 5 : 1
  const sources = Array.from({ length: samples }, (_, i) => ({
    x: l.x + ((i + 0.5) / samples - 0.5) * (l.len ?? 0),
    y: l.y - depth,
    z: l.z,
    flux: l.lm / samples,
  }))
  return { ...l, depth, radius, color, sources }
})
export const roomSources = MODEL.rooms.map((r) => ({
  ...r,
  fixtures: fixtures.filter((f) => f.room === r.id),
}))
