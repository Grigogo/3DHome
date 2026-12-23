import { it, expect } from 'vitest'
import { MODEL } from './model'
import { lamps, switches } from './lights.json'
it('для всех комнат перенесены выключатели и общее освещение', () => {
  for (const r of MODEL.rooms) {
    expect(switches.some((s) => s.room === r.id)).toBe(true)
    const points = lamps.filter((l) => l.room === r.id)
    expect(points.length).toBeGreaterThan(0)
    for (const l of points) {
      expect(
        l.x >= r.x[0] && l.x <= r.x[1] && l.z >= r.z[0] && l.z <= r.z[1],
      ).toBe(true)
    }
  }
})

import { fixtures, roomSources } from '../scene/lampSources'
it('ставит источники на рассеиватели и сохраняет поток каждой лампы', () => {
  expect(roomSources.flatMap((r) => r.fixtures)).toHaveLength(lamps.length)
  for (const lamp of fixtures) {
    expect(lamp.sources.reduce((flux, s) => flux + s.flux, 0)).toBeCloseTo(
      lamp.lm,
    )
    for (const point of lamp.sources) {
      expect(point.y).toBeCloseTo(lamp.y - lamp.depth)
      expect(point.z).toBe(lamp.z)
      expect(Math.abs(point.x - lamp.x)).toBeLessThanOrEqual(
        (lamp.len ?? 0) / 2,
      )
    }
  }
})
