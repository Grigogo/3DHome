import { HOUSE_GEOMETRY, type Rect } from '../house/geometry'
import { MODEL, floorTop, materials } from '../house/model'
export const FOUNDATION_BOTTOM = -1.2,
  FOUNDATION_TOP = -0.45,
  PILE_BOTTOM = -2.2,
  PILE_RADIUS = 0.15
const walls = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8'].map(
  (id) => HOUSE_GEOMETRY.walls.find((w) => w.id === id)!,
)
const round = (v: number) => Number(v.toFixed(6))
export function foundationStrips(width: number): Rect[] {
  return walls.map((w) => {
    const horizontal = w.x[1] - w.x[0] > w.z[1] - w.z[0],
      cx = (w.x[0] + w.x[1]) / 2,
      cz = (w.z[0] + w.z[1]) / 2
    return horizontal
      ? {
          x: [
            round(Math.max(0.15, w.x[0] - 0.15) - width / 2),
            round(
              (w.id === 'C3' || w.id === 'C8'
                ? 9.89
                : Math.min(14.15, w.x[1] + 0.15)) +
                width / 2,
            ),
          ],
          z: [round(cz - width / 2), round(cz + width / 2)],
        }
      : {
          x: [round(cx - width / 2), round(cx + width / 2)],
          z: [
            round(Math.max(0.15, w.z[0] - 0.15) - width / 2),
            round(Math.min(8.08, w.z[1] + 0.15) + width / 2),
          ],
        }
  })
}
export function foundationCells(width: number, additions: Rect[] = [], boundaries: Rect[] = []) {
  const strips = [...foundationStrips(width), ...additions],
    divisions = [...strips, ...boundaries],
    xs = [...new Set(divisions.flatMap((r) => [...r.x]))].sort((a, b) => a - b),
    zs = [...new Set(divisions.flatMap((r) => [...r.z]))].sort((a, b) => a - b)
  const occupied = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= xs.length - 1 || j >= zs.length - 1) return false
    const x = (xs[i] + xs[i + 1]) / 2,
      z = (zs[j] + zs[j + 1]) / 2
    return strips.some(
      (r) => x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1],
    )
  }
  const cells: { rect: Rect; edges: boolean[] }[] = []
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < zs.length - 1; j++)
      if (occupied(i, j))
        cells.push({
          rect: { x: [xs[i], xs[i + 1]], z: [zs[j], zs[j + 1]] },
          edges: [
            !occupied(i - 1, j),
            !occupied(i + 1, j),
            !occupied(i, j - 1),
            !occupied(i, j + 1),
          ],
        })
  return cells
}

export const floorFields = (() => {
  const room = (id: string) => MODEL.rooms.find((r) => r.id === id)!
  const bedroom = room('bedroom'), kitchen = room('kitchen')
  return [
    { x: bedroom.x, z: bedroom.z, cross: false },
    { x: bedroom.x, z: room('children').z, cross: false },
    { x: kitchen.x, z: [bedroom.z[0], kitchen.z[1]] as [number, number], cross: false },
    { x: [room('cold').x[0], room('boiler').x[1]] as [number, number], z: room('cold').z, cross: true },
  ]
})()
export function joistBearingShelves(): Rect[] {
  const depth = (0.4 - 0.3) / 2
  return floorFields.flatMap<Rect>(({ x, z, cross }) => cross
    ? [{ x: [x[0], round(x[0] + depth)], z }, { x: [round(x[1] - depth), x[1]], z }]
    : [{ x, z: [z[0], round(z[0] + depth)] }, { x, z: [round(z[1] - depth), z[1]] }]) as Rect[]
}
export const JOIST_BOTTOM = floorTop('joist') - materials.joist.thickness
export function thresholdRects(): Rect[] {
  return MODEL.openings.filter((o) => ['D1', 'D2', 'D3', 'D4', 'D5'].includes(o.id)).map((o) => {
    const wall = MODEL.walls.find((w) => w.id === o.wallId)!
    return { x: o.axis === 'x' ? o.span : wall.x, z: o.axis === 'z' ? o.span : wall.z }
  })
}
export function plinthHeight(x: number, z: number): number {
  const contains = (r: Rect) => x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1]
  const inStrip = foundationStrips(0.3).some(contains)
  const inShelf = joistBearingShelves().some(contains)
  if (!inStrip && !inShelf) return FOUNDATION_TOP
  if (inStrip && thresholdRects().some(contains)) return -materials.plywood.thickness
  if (inStrip)
    return HOUSE_GEOMETRY.walls.slice(0, 8).some(contains) ? HOUSE_GEOMETRY.levels.plinthTop : JOIST_BOTTOM
  return JOIST_BOTTOM
}
export function plinthCells() {
  return foundationCells(0.3, joistBearingShelves(), [...HOUSE_GEOMETRY.walls.slice(0, 8), ...thresholdRects()])
}

export function foundationPiles(): [number, number][] {
  const points: [number, number][] = []
  const strips = foundationStrips(0.4)
  for (const [index, w] of walls.entries()) {
    const horizontal = w.x[1] - w.x[0] > w.z[1] - w.z[0],
      extent = horizontal ? strips[index].x : strips[index].z,
      range = [extent[0] + 0.2, extent[1] - 0.2],
      fixed = horizontal ? (w.z[0] + w.z[1]) / 2 : (w.x[0] + w.x[1]) / 2,
      count = Math.ceil((range[1] - range[0]) / 2)
    for (let i = 0; i <= count; i++) {
      const v = round(range[0] + ((range[1] - range[0]) * i) / count),
        p: [number, number] = horizontal ? [v, fixed] : [fixed, v]
      if (points.every(([x, z]) => Math.hypot(x - p[0], z - p[1]) >= 0.31))
        points.push(p)
    }
  }
  return points
}
