import { describe, expect, it } from 'vitest'
import {
  foundationCells,
  joistBearingShelves,
  plinthCells,
  plinthHeight,
  thresholdRects,
  JOIST_BOTTOM,
  foundationPiles,
  foundationStrips,
  FOUNDATION_BOTTOM,
  FOUNDATION_TOP,
  PILE_BOTTOM,
  PILE_RADIUS,
} from './foundationGeometry'

describe('foundation', () => {
  it('has the specified levels, strip widths and transverse connection', () => {
    expect(FOUNDATION_BOTTOM).toBe(-1.2)
    expect(FOUNDATION_TOP).toBe(-0.45)
    expect(PILE_BOTTOM).toBe(-2.2)
    for (const width of [0.3, 0.4]) {
      const strips = foundationStrips(width)
      expect(strips).toHaveLength(8)
      for (const r of strips)
        expect(Math.min(r.x[1] - r.x[0], r.z[1] - r.z[0])).toBeCloseTo(width)
      expect(strips[2].x[1]).toBeCloseTo(9.89 + width / 2)
      expect(strips[0].x).toEqual([
        Number((0.15 - width / 2).toFixed(6)),
        Number((14.15 + width / 2).toFixed(6)),
      ])
      expect(strips[4].x).toEqual([
        Number((9.89 - width / 2).toFixed(6)),
        Number((14.15 + width / 2).toFixed(6)),
      ])
      const cross = strips[7]
      expect(cross.x[1]).toBeGreaterThan(9.89)
    }
  })
  it('partitions strips without overlapping cells or filling rooms', () => {
    for (const width of [0.3, 0.4]) {
      const cells = foundationCells(width)
      for (let i = 0; i < cells.length; i++)
        for (let j = i + 1; j < cells.length; j++) {
          const a = cells[i].rect,
            b = cells[j].rect
          expect(
            Math.min(a.x[1], b.x[1]) - Math.max(a.x[0], b.x[0]) <= 0 ||
              Math.min(a.z[1], b.z[1]) - Math.max(a.z[0], b.z[0]) <= 0,
          ).toBe(true)
        }
      expect(
        cells.some(
          ({ rect: r }) => r.x[0] < 2 && r.x[1] > 2 && r.z[0] < 2 && r.z[1] > 2,
        ),
      ).toBe(false)
    }
  })
  it('supports both ends of every joist field without overlapping plinth cells', () => {
    const shelves = joistBearingShelves()
    expect(shelves).toHaveLength(8)
    expect(JOIST_BOTTOM).toBeCloseTo(-0.2)
    for (const r of shelves) {
      const x = (r.x[0] + r.x[1]) / 2, z = (r.z[0] + r.z[1]) / 2
      expect(plinthHeight(x, z)).toBeCloseTo(JOIST_BOTTOM)
    }
    const cells = plinthCells()
    for (let i = 0; i < cells.length; i++)
      for (const { rect: b } of cells.slice(i + 1)) {
        const a = cells[i].rect
        expect(Math.min(a.x[1], b.x[1]) <= Math.max(a.x[0], b.x[0]) ||
          Math.min(a.z[1], b.z[1]) <= Math.max(a.z[0], b.z[0])).toBe(true)
      }
  })
  it('lowers masonry precisely beneath door thresholds', () => {
    const doors = thresholdRects()
    expect(doors).toHaveLength(5)
    const cells = plinthCells()
    for (const door of doors) {
      const x = (door.x[0] + door.x[1]) / 2, z = (door.z[0] + door.z[1]) / 2
      expect(plinthHeight(x, z)).toBeCloseTo(-0.02)
      for (const { rect } of cells) {
        const intersects = Math.min(rect.x[1], door.x[1]) > Math.max(rect.x[0], door.x[0]) &&
          Math.min(rect.z[1], door.z[1]) > Math.max(rect.z[0], door.z[0])
        if (intersects) {
          expect(rect.x[0]).toBeGreaterThanOrEqual(door.x[0])
          expect(rect.x[1]).toBeLessThanOrEqual(door.x[1])
          expect(rect.z[0]).toBeGreaterThanOrEqual(door.z[0])
          expect(rect.z[1]).toBeLessThanOrEqual(door.z[1])
        }
      }
    }
  })
  it('places separate piles below strips', () => {
    const points = foundationPiles(),
      strips = foundationStrips(0.4)
    expect(points.length).toBeGreaterThan(20)
    points.forEach(([x, z], i) => {
      expect(
        strips.some(
          (r) =>
            x - PILE_RADIUS >= r.x[0] &&
            x + PILE_RADIUS <= r.x[1] &&
            z - PILE_RADIUS >= r.z[0] &&
            z + PILE_RADIUS <= r.z[1],
        ),
      ).toBe(true)
      for (const [a, b] of points.slice(i + 1))
        expect(Math.hypot(x - a, z - b)).toBeGreaterThanOrEqual(2 * PILE_RADIUS)
    })
  })
})
