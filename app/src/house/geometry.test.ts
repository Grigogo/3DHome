import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  HOUSE_GEOMETRY as h,
  OWNER_D3_CORRECTION as correction,
  svgToWorld,
  worldToSvg,
  svgRectToWorld,
  pointInFoot,
  legacyFloorY,
  planDegreesToYaw,
} from './geometry'

const source = readFileSync(
  new URL('../../../index.html', import.meta.url),
  'utf8',
)
const block = (name: string) =>
  source.match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`))?.[1] ?? ''
const numbers = (s: string) => s.split(',').map(Number)
describe('legacy house snapshot', () => {
  it('matches every room rectangle, area and floor in the source', () => {
    const matches = [
      ...block('ROOMS').matchAll(
        /id: '([^']+)', name: '([^']+)', area: '([^']+)', r: \[([^\]]+)\], floor: '([^']+)'/g,
      ),
    ]
    expect(matches).toHaveLength(8)
    for (const [, id, name, area, raw, floor] of matches) {
      const room = h.rooms.find((r) => r.id === id)!
      const [u, v, u2, v2] = numbers(raw)
      const [x, z] = svgToWorld(u, v)
      const [x2, z2] = svgToWorld(u2, v2)
      expect(room).toMatchObject({
        name,
        area: Number(area.replace(',', '.')),
        floor,
      })
      expect(room.x[0]).toBeCloseTo(x, 6)
      expect(room.x[1]).toBeCloseTo(x2, 6)
      expect(room.z[0]).toBeCloseTo(z, 6)
      expect(room.z[1]).toBeCloseTo(z2, 6)
    }
  })
  it('matches all wall rectangles and openings with the source', () => {
    const lines = block('WALLS')
      .split('\n')
      .filter((s) => s.includes('{ r:'))
    expect(lines).toHaveLength(12)
    let count = 0
    lines.forEach((line, i) => {
      const raw = line.match(/r: \[([^\]]+)\]/)![1]
      const [u, v, u2, v2] = numbers(raw)
      const [x, z] = svgToWorld(u, v)
      const [x2, z2] = svgToWorld(u2, v2)
      const wall = h.walls[i]
      expect(wall.x[0]).toBeCloseTo(x, 6)
      expect(wall.x[1]).toBeCloseTo(x2, 6)
      expect(wall.z[0]).toBeCloseTo(z, 6)
      expect(wall.z[1]).toBeCloseTo(z2, 6)
      const ops = [...line.matchAll(/a: (\d+), b: (\d+), t: '([wda])'/g)]
      const found = h.openings.filter((o) => o.wallId === wall.id)
      expect(found).toHaveLength(ops.length)
      count += ops.length
      ops.forEach((op, j) => {
        const o = found[j]
        expect(o.kind).toBe(
          ({ w: 'window', d: 'door', a: 'passage' } as const)[
            op[3] as 'w' | 'd' | 'a'
          ],
        )
        expect(o.span[0]).toBeCloseTo(
          (Number(op[1]) - (o.axis === 'x' ? 58 : 60)) / 100,
          6,
        )
        expect(o.span[1]).toBeCloseTo(
          (Number(op[2]) - (o.axis === 'x' ? 58 : 60)) / 100,
          6,
        )
        expect(o.center).toBeCloseTo(
          o.axis === 'x' ? (z + z2) / 2 : (x + x2) / 2,
          6,
        )
        expect(o.y).toEqual(
          o.kind === 'window'
            ? [0.96, 2.46]
            : [0, o.kind === 'passage' ? 2.2 : 2.1],
        )
      })
    })
    expect(count).toBe(16)
  })
  it('matches all door hinges, lengths, directions and pairs', () => {
    const lines = block('DOORS')
      .split('\n')
      .filter((s) => s.includes('{ n:'))
    expect(lines).toHaveLength(9)
    lines.forEach((line, i) => {
      const m = line.match(
        /h: \[X\((\d+)\), Z\((\d+)\)\], cd: \[([^\]]+)\], od: \[([^\]]+)\], L: ([\d.]+)/,
      )!
      const d = h.doors[i]
      const p = svgToWorld(+m[1], +m[2])
      expect(d.hinge[0]).toBeCloseTo(p[0], 6)
      expect(d.hinge[1]).toBeCloseTo(p[1], 6)
      expect(d.closed).toEqual(numbers(m[3]))
      expect(d.open).toEqual(numbers(m[4]))
      expect(d.length).toBe(+m[5])
      expect(d.exterior).toBe(line.includes('ext: 1'))
      expect(d.pair).toBe(
        line.includes('pair:')
          ? Number(line.match(/pair: (\d+)/)![1])
          : undefined,
      )
    })
  })
  it('preserves the contour, levels, stair geometry and owner correction separately', () => {
    expect(h.foot).toEqual([
      { x: [0, 14.3], z: [0, 6.07] },
      { x: [0, 10.04], z: [6.07, 8.23] },
    ])
    expect(h.levels).toMatchObject({
      ground: -0.5,
      floor: 0,
      ceiling: 2.95,
      attic: 3.07,
      lvY: 3.17,
      plinthTop: -0.005,
      plinthOverhang: 0.04,
    })
    expect(h.stairs.map((s) => s.steps.map((p) => p.top))).toEqual([
      [-0.125, -0.25, -0.375],
      [-0.125, -0.25, -0.375],
    ])
    expect(h.stairs[1].steps[2].z[1]).toBe(6.76)
    expect(correction).toMatchObject({
      xMin: 10.04,
      zEnd: 8.23,
      projection: 2.16,
    })
    expect(Object.isFrozen(h.rooms[0].x)).toBe(true)
  })
  it('converts coordinates and models legacy movement', () => {
    expect(svgToWorld(58, 60)).toEqual([0, 0])
    expect(worldToSvg(1, 2)).toEqual([158, 260])
    expect(svgRectToWorld(58, 60, 100, 200)).toEqual([0.5, 1])
    expect(pointInFoot(12, 7)).toBe(false)
    expect(pointInFoot(10, 7)).toBe(true)
    expect(legacyFloorY(11, 6.42)).toBeCloseTo(-0.25)
    expect(legacyFloorY(11, 7)).toBe(-0.5)
  })
})

it('сохраняет координаты при обратном пересчёте, включая уступ и участок', () => {
  for (const [x, z] of [...h.perimeter, [-1.337, -2.731], [7.32, 6.3]]) {
    const [a, b] = svgToWorld(...worldToSvg(x, z))
    expect(a).toBeCloseTo(x, 6)
    expect(b).toBeCloseTo(z, 6)
  }
  expect(svgRectToWorld(730, 650, 120, 80)).toEqual([7.32, 6.3])
  expect(correction.zEnd - h.stairs[1].z0).toBeCloseTo(correction.projection, 6)
  expect(correction.xMin).toEqual(h.foot[1].x[1])
})

it('поворачивает переднюю грань от +x по часовой стрелке на плане', () => {
  const expected = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]
  expected.forEach(([x, z], i) => {
    const angle = planDegreesToYaw(i * 90)
    expect(Math.cos(angle)).toBeCloseTo(x, 6)
    expect(-Math.sin(angle)).toBeCloseTo(z, 6)
  })
})
