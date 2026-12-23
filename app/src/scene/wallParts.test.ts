import { describe, expect, it } from 'vitest'
import { HOUSE_GEOMETRY } from '../house/geometry'
import { wallParts } from './wallParts'

describe('wall solids', () => {
  for (const cut of [false, true]) {
    it(`preserves wall volume and openings with cut=${cut}`, () => {
      const parts = wallParts(cut)
      for (const wall of HOUSE_GEOMETRY.walls) {
        const solids = parts.filter((part) => part.wallId === wall.id)
        const top = cut ? 1.2 : wall.y[1]
        expect(solids.length).toBeGreaterThan(0)
        let volume = 0
        for (const part of solids) {
          expect(part.y[0]).toBeGreaterThanOrEqual(wall.y[0])
          expect(part.y[1]).toBeLessThanOrEqual(top)
          volume +=
            (part.x[1] - part.x[0]) *
            (part.z[1] - part.z[0]) *
            (part.y[1] - part.y[0])
          for (const opening of HOUSE_GEOMETRY.openings.filter(
            (o) => o.wallId === wall.id,
          )) {
            const span = part[opening.axis]
            const overlap =
              Math.min(span[1], opening.span[1]) -
              Math.max(span[0], opening.span[0])
            const vertical =
              Math.min(part.y[1], opening.y[1]) -
              Math.max(part.y[0], opening.y[0])
            expect(overlap <= 1e-9 || vertical <= 1e-9).toBe(true)
          }
        }
        const area = (wall.x[1] - wall.x[0]) * (wall.z[1] - wall.z[0])
        const removed = HOUSE_GEOMETRY.openings
          .filter((o) => o.wallId === wall.id)
          .reduce(
            (sum, o) =>
              sum +
              (o.span[1] - o.span[0]) *
                (o.axis === 'x'
                  ? wall.z[1] - wall.z[0]
                  : wall.x[1] - wall.x[0]) *
                Math.max(0, Math.min(top, o.y[1]) - o.y[0]),
            0,
          )
        expect(volume).toBeCloseTo(area * top - removed, 8)
      }
      expect(new Set(parts.map((part) => part.wallId)).size).toBe(12)
    })
  }
})
