import { describe, expect, it } from 'vitest'
import type { Opening, Wall } from '../house/geometry'
import { buildWalls, WALL_CONSTRUCTION, wallShape } from './wallGeometry'

const wall: Wall = { id: 'C11', x: [0, 4], z: [0, 0.3], y: [0, 2.95] }
const arch: Opening = {
  id: 'P1',
  wallId: 'C11',
  kind: 'passage',
  axis: 'x',
  span: [1, 2.6],
  center: 0.15,
  y: [0, 2.2],
}

describe('wall construction', () => {
  it('uses agreed construction dimensions', () => {
    expect(WALL_CONSTRUCTION.block).toEqual({
      length: 0.5,
      thickness: 0.3,
      height: 0.2,
    })
    expect(WALL_CONSTRUCTION.mortar).toBe(0.01)
    expect(WALL_CONSTRUCTION.partition.finished).toBe(0.125)
  })
  it('traces a semicircular opening with a 2.2 m apex', () => {
    const points = wallShape(wall, [arch], 2.95, 'x').getPoints()
    expect(
      points.some(
        (p) => Math.abs(p.x - 1.8) < 1e-6 && Math.abs(p.y - 2.2) < 1e-6,
      ),
    ).toBe(true)
    expect(
      points.some(
        (p) => Math.abs(p.x - 1) < 1e-6 && Math.abs(p.y - 1.4) < 1e-6,
      ),
    ).toBe(true)
  })
  it('builds masonry, physical blocks, and finish', () => {
    const result = buildWalls(
      [wall],
      [arch],
      [{ x: [0, 4], z: [-2, 2] }],
      false,
    )
    expect(result.masonry.getAttribute('position').count).toBeGreaterThan(0)
    expect(result.blocks.getAttribute('position').count).toBeGreaterThan(0)
    expect(result.finish.getAttribute('position').count).toBeGreaterThan(0)
    Object.values(result).forEach((g) => g.dispose())
  })
})

import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { MODEL } from '../house/model'

it('leaves the sill recess free and keeps mortar confined to joints', () => {
  const wall = MODEL.walls[0]
  const geometry = buildWalls([wall], MODEL.openings, MODEL.foot, false)
  const material = new MeshBasicMaterial({ side: DoubleSide })
  function hits(key: keyof typeof geometry, x: number, y: number) {
    const ray = new Raycaster(
      new Vector3(x, y, -0.2),
      new Vector3(0, 0, 1),
      0,
      1,
    )
    return ray.intersectObject(new Mesh(geometry[key], material)).length
  }
  for (const key of ['blocks', 'masonry', 'finish', 'putty'] as const)
    expect(hits(key, 2.33, 0.94)).toBe(0)
  expect(hits('blocks', 2.33, 0.91)).toBeGreaterThan(0)
  expect(hits('masonry', 2.33, 0.91)).toBe(0)
  expect(hits('masonry', 2.33, 0.835)).toBeGreaterThan(0)
  expect(hits('blocks', 2.33, 0.835)).toBe(0)
  Object.values(geometry).forEach((g) => g.dispose())
  material.dispose()
})
it('terminates interior coats at a perpendicular wall', () => {
  const geometry = buildWalls(
    [MODEL.walls[0], MODEL.walls[6]],
    MODEL.openings,
    MODEL.foot,
    false,
  )
  const material = new MeshBasicMaterial({ side: DoubleSide })
  for (const key of ['finish', 'putty'] as const) {
    const ray = new Raycaster(
      new Vector3(5.03, 1, -0.2),
      new Vector3(0, 0, 1),
      0,
      1,
    )
    expect(ray.intersectObject(new Mesh(geometry[key], material))).toHaveLength(
      0,
    )
  }
  Object.values(geometry).forEach((g) => g.dispose())
  material.dispose()
})

it('keeps the bedding joint out of all five plywood thresholds', () => {
  const material = new MeshBasicMaterial({ side: DoubleSide })
  const doors = MODEL.openings.filter((o) => /^D[1-5]$/.test(o.id))
  expect(doors).toHaveLength(5)
  for (const door of doors) {
    const bearing = MODEL.walls.find((w) => w.id === door.wallId)!
    const geometry = buildWalls([bearing], [door], MODEL.foot, false)
    const bed = new Mesh(geometry.masonry, material)
    const hits = (along: number) => {
      const [x, z] =
        door.axis === 'x' ? [along, door.center] : [door.center, along]
      return new Raycaster(
        new Vector3(x, 0.01, z),
        new Vector3(0, -1, 0),
        0,
        0.03,
      ).intersectObject(bed)
    }
    const [a, b] = door.span
    for (const x of [a + 0.001, (a + b) / 2, b - 0.001])
      expect(hits(x)).toHaveLength(0)
    expect(hits(a - 0.02).length).toBeGreaterThan(0)
    Object.values(geometry).forEach((g) => g.dispose())
  }
  material.dispose()
})
