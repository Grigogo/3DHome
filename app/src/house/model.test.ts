import { expect, it } from 'vitest'
import { HOUSE_GEOMETRY } from './geometry'
import {
  MODEL,
  floorDepth,
  floorTop,
  layerOffsets,
  partitionWidth,
} from './model'
it('сохраняет ось Д8, исходные данные и смежные границы', () => {
  const wall = MODEL.walls.find((w) => w.id === 'C12')!
  expect(wall.x[1] - wall.x[0]).toBeCloseTo(partitionWidth, 6)
  expect((wall.x[1] + wall.x[0]) / 2).toBeCloseTo(11.88, 6)
  expect(MODEL.rooms.find((r) => r.id === 'cold')!.x[1]).toEqual(wall.x[0])
  expect(MODEL.rooms.find((r) => r.id === 'boiler')!.x[0]).toEqual(wall.x[1])
  expect(HOUSE_GEOMETRY.walls[11].x).toEqual([11.73, 12.03])
  MODEL.openings.forEach((o, i) => {
    const old = HOUSE_GEOMETRY.openings[i]
    expect(o).toEqual(o.id === 'P1' ? { ...old, y: [0, 2.5] } : old)
    if (o.id === 'P1') expect(old.y[1]).toBe(2.2)
  })
})
it('пол от нулевой отметки вниз и независимые наружные слои', () => {
  expect(floorDepth).toBeCloseTo(0.2, 6)
  expect(floorTop('joist')).toBeCloseTo(-0.05, 6)
  expect(floorTop('board')).toBeCloseTo(-0.02, 6)
  expect(floorTop('plywood')).toBeCloseTo(0, 6)
  expect(
    layerOffsets([{ thickness: 0.1 }, { thickness: 0.02 }])[1].end,
  ).toBeCloseTo(0.12)
  expect(() => layerOffsets([{ thickness: -0.05 }])).toThrow()
})
