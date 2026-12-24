import { partition, partitionWidth, layerOffsets } from '../house/model'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { HOUSE_GEOMETRY, type Opening, type Wall } from '../house/geometry'

/** Nominal dimensions in metres, including the specified finished partition width. */
export const WALL_CONSTRUCTION = {
  block: { length: 0.5, thickness: 0.3, height: 0.2 },
  mortar: 0.01,
  plaster: 0.01,
  putty: 0.002,
  partition: {
    finished: partitionWidth,
    board: partition.sheet,
    finish: partition.finish,
  },
  arch: { width: 1.6, top: 2.5, radius: 0.8 },
} as const

type Axis = 'x' | 'z'
type Box = { x: readonly [number, number]; z: readonly [number, number] }
const EPS = 1e-6

function axisOf(wall: Wall, openings: readonly Opening[]): Axis {
  return (
    openings.find((o) => o.wallId === wall.id)?.axis ??
    (wall.x[1] - wall.x[0] >= wall.z[1] - wall.z[0] ? 'x' : 'z')
  )
}

/** Shape includes the door openings in its outer contour and windows as holes. */
export function wallShape(
  wall: Wall,
  openings: readonly Opening[],
  top: number,
  axis: Axis,
): THREE.Shape {
  const lo = wall[axis][0],
    hi = wall[axis][1],
    bottom = wall.y[0]
  const shape = new THREE.Shape()
  const relevant = openings.filter(
    (o) =>
      o.wallId === wall.id && o.span[1] > lo && o.span[0] < hi && o.y[0] < top,
  )
  const doors = relevant
    .filter((o) => o.y[0] <= bottom + EPS)
    .sort((a, b) => a.span[0] - b.span[0])
  shape.moveTo(lo, bottom)
  for (const o of doors) {
    const a = Math.max(lo, o.span[0]),
      b = Math.min(hi, o.span[1])
    if (b <= a) continue
    shape.lineTo(a, bottom)
    if (o.id === 'P1') {
      const radius = (o.span[1] - o.span[0]) / 2
      const center = (o.span[0] + o.span[1]) / 2
      const spring = o.y[1] - radius
      const arcY = (x: number) =>
        spring + Math.sqrt(Math.max(0, radius * radius - (x - center) ** 2))
      shape.lineTo(a, Math.min(top, arcY(a)))
      // Follow the curved edge, clipping against the cutaway plane.
      const steps = 64
      for (let i = 1; i <= steps; i++) {
        const x = a + ((b - a) * i) / steps
        shape.lineTo(x, Math.min(top, arcY(x)))
      }
    } else {
      shape.lineTo(a, Math.min(top, o.y[1]))
      shape.lineTo(b, Math.min(top, o.y[1]))
    }
    shape.lineTo(b, bottom)
  }
  shape.lineTo(hi, bottom)
  shape.lineTo(hi, top)
  for (const o of relevant
    .filter((o) => o.y[0] > bottom + EPS && o.y[1] >= top - EPS)
    .sort((a, b) => b.span[0] - a.span[0])) {
    const a = Math.max(lo, o.span[0]),
      b = Math.min(hi, o.span[1])
    shape.lineTo(b, top)
    shape.lineTo(b, o.y[0])
    shape.lineTo(a, o.y[0])
    shape.lineTo(a, top)
  }
  shape.lineTo(lo, top)
  shape.closePath()
  for (const o of relevant.filter((o) => o.y[0] > bottom + EPS)) {
    const a = Math.max(lo, o.span[0]),
      b = Math.min(hi, o.span[1])
    const high = Math.min(top, o.y[1])
    if (high <= o.y[0] || b <= a) continue
    // Windows reaching the cut plane are represented by an open notch.
    if (high >= top - EPS) continue
    const hole = new THREE.Path()
    hole.moveTo(a, o.y[0])
    hole.lineTo(a, high)
    hole.lineTo(b, high)
    hole.lineTo(b, o.y[0])
    hole.closePath()
    shape.holes.push(hole)
  }
  return shape
}

function extrude(
  shape: THREE.Shape,
  axis: Axis,
  start: number,
  end: number,
): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: end - start,
    bevelEnabled: false,
    curveSegments: 64,
  })
  if (axis === 'x') geo.translate(0, 0, start)
  else {
    geo.rotateY(-Math.PI / 2)
    geo.translate(end, 0, 0)
  }
  return geo
}
const unitBox = new THREE.BoxGeometry().toNonIndexed()
function mapWallUV(geo: THREE.BufferGeometry, offset: number) {
  const p = geo.getAttribute('position'),
    n = geo.getAttribute('normal'),
    uv = geo.getAttribute('uv')
  for (let i = 0; i < p.count; i++) {
    // Coordinates are anchored to the world, including edges and opening reveals.
    const nx = Math.abs(n.getX(i)),
      ny = Math.abs(n.getY(i))
    const u = nx > 0.7 ? p.getZ(i) : p.getX(i)
    const v = ny > 0.7 ? p.getZ(i) : p.getY(i)
    uv.setXY(i, u / 1.54 + offset, v / 0.77 + offset * 5)
  }
}
function combine(items: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (!items.length) return new THREE.BufferGeometry()
  const result = mergeGeometries(items)
  items.forEach((g) => g.dispose())
  return result
}
function contains(foot: readonly Box[], x: number, z: number): boolean {
  return foot.some((r) => x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1])
}
export function buildWalls(
  walls: readonly Wall[],
  sourceOpenings: readonly Opening[],
  foot: readonly Box[],
  cut: boolean,
) {
  // Рама опирается на подоконник. Освобождаем весь его объём во всех слоях.
  const openings = sourceOpenings.map(
    (o): Opening =>
      o.kind === 'window'
        ? {
            ...o,
            y: [
              o.y[0] -
                (HOUSE_GEOMETRY.window.sillY[1] -
                  HOUSE_GEOMETRY.window.sillY[0]),
              o.y[1],
            ],
          }
        : o,
  )
  const masonry: THREE.BufferGeometry[] = [],
    putty: THREE.BufferGeometry[] = [],
    sheets: THREE.BufferGeometry[] = [],
    blocks: THREE.BufferGeometry[] = [],
    finish: THREE.BufferGeometry[] = [],
    frame: THREE.BufferGeometry[] = []
  for (const wall of walls) {
    const axis = axisOf(wall, openings),
      cross = axis === 'x' ? 'z' : 'x'
    const top = Math.min(wall.y[1], cut ? 1.2 : wall.y[1])
    if (top <= wall.y[0]) continue
    const [start, end] = wall[cross]
    const drywall = wall.id === 'C12'
    const layers = layerOffsets(
      (drywall
        ? [partition.sheet, partition.finish]
        : [WALL_CONSTRUCTION.plaster, WALL_CONSTRUCTION.putty]
      ).map((thickness) => ({ thickness })),
    )
    const thickness = layers[1].end
    const coreStart = drywall ? start + thickness : start,
      coreEnd = drywall ? end - thickness : end
    // Разбиваем грань у примыкающих стен. Облицовка вдоль X доходит
    // до угла, вдоль Z упирается в её лицевую поверхность.
    function lining(high: boolean) {
      const plane = high ? end + 0.001 : start - 0.001
      const covers = (r: Box) => r[cross][0] < plane && plane < r[cross][1]
      const neighbors = walls.filter((w) => w !== wall && covers(w))
      const [lo, hi] = wall[axis]
      const breaks = [
        lo,
        hi,
        ...[...neighbors, ...foot]
          .flatMap((r) => r[axis])
          .filter((v) => lo < v && v < hi),
      ].sort((a, b) => a - b)
      const spans: [number, number][] = []
      for (let i = 1; i < breaks.length; i++) {
        const a = breaks[i - 1],
          b = breaks[i],
          mid = (a + b) / 2
        if (b - a < EPS) continue
        const inside =
          axis === 'x' ? contains(foot, mid, plane) : contains(foot, plane, mid)
        if (
          !inside ||
          neighbors.some((w) => w[axis][0] < mid && mid < w[axis][1])
        )
          continue
        const prev = spans.at(-1)
        if (prev && prev[1] === a) prev[1] = b
        else spans.push([a, b])
      }
      const clearance =
        axis === 'z' ? WALL_CONSTRUCTION.plaster + WALL_CONSTRUCTION.putty : 0
      for (const [a, b] of spans) {
        const from = neighbors.some((w) => w[axis][1] === a) ? a + clearance : a
        const to = neighbors.some((w) => w[axis][0] === b) ? b - clearance : b
        if (to <= from) continue
        const profile = wallShape(
          { ...wall, [axis]: [from, to] },
          openings,
          top,
          axis,
        )
        layers.forEach((layer, i) => {
          const target = i ? putty : drywall ? sheets : finish
          target.push(
            extrude(
              profile,
              axis,
              high ? coreEnd + layer.start : coreStart - layer.end,
              high ? coreEnd + layer.end : coreStart - layer.start,
            ),
          )
        })
      }
    }
    const arch = openings.find((o) => o.wallId === wall.id && o.id === 'P1')
    if (arch) {
      const [left, right] = arch.span,
        radius = (right - left) / 2,
        spring = arch.y[1] - radius
      layers.forEach((layer, index) => {
        const target = index ? putty : finish
        const profile = (inset: number) => {
          const r = radius - inset
          const points = [new THREE.Vector2(left + inset, 0)]
          if (top <= spring)
            points.push(
              new THREE.Vector2(left + inset, top),
              new THREE.Vector2(right - inset, top),
            )
          else
            for (let j = 0; j <= 64; j++) {
              const dx = r * (j / 32 - 1)
              points.push(
                new THREE.Vector2(
                  left + radius + dx,
                  spring + Math.sqrt(Math.max(0, r * r - dx * dx)),
                ),
              )
            }
          points.push(new THREE.Vector2(right - inset, 0))
          return points
        }
        const outer = profile(layer.start),
          inner = profile(layer.end)
        const strips =
          top <= spring
            ? [
                [0, 2],
                [2, 4],
              ]
            : [[0, outer.length]]
        for (const [a, b] of strips) {
          const ring = new THREE.Shape([
            ...outer.slice(a, b),
            ...inner.slice(a, b).reverse(),
          ])
          target.push(extrude(ring, axis, start - layer.end, end + layer.end))
        }
      })
    }
    lining(false)
    lining(true)
    if (wall.id !== 'C12') {
      // Швы занимают только промежутки между блоками. При скрытии блоков
      // через них видно помещение, а не сплошную подложку.
      const bottom = HOUSE_GEOMETRY.walls
        .slice(0, 8)
        .some((w) => w.id === wall.id)
        ? HOUSE_GEOMETRY.levels.plinthTop
        : wall.y[0]
      const [a0, b0] = wall[axis]
      const relevant = openings.filter((o) => o.wallId === wall.id)
      const { block, mortar } = WALL_CONSTRUCTION
      const pitch = block.length + mortar
      function run(
        left: number,
        right: number,
        y0: number,
        y1: number,
        joint: boolean,
      ) {
        const a = Math.max(a0, left),
          b = Math.min(b0, right)
        if (b - a < EPS || y1 - y0 < EPS) return
        const cuts = [a, b]
        for (const o of relevant) {
          if (o.span[0] > a && o.span[0] < b) cuts.push(o.span[0])
          if (o.span[1] > a && o.span[1] < b) cuts.push(o.span[1])
          if (
            o.id === 'P1' &&
            y0 < o.y[1] &&
            y1 > o.y[1] - (o.span[1] - o.span[0]) / 2
          ) {
            const from = Math.max(a, o.span[0]),
              to = Math.min(b, o.span[1])
            for (let x = from + 0.0125; x < to; x += 0.0125) cuts.push(x)
          }
        }
        cuts.sort((x, y) => x - y)
        for (let i = 0; i < cuts.length - 1; i++) {
          const l = cuts[i],
            r = cuts[i + 1],
            center = (l + r) / 2
          if (r - l < EPS) continue
          const opening = relevant.find(
            (o) => center > o.span[0] && center < o.span[1],
          )
          let portions: [number, number][] = [[y0, y1]]
          if (opening) {
            if (opening.id === 'P1') {
              const radius = (opening.span[1] - opening.span[0]) / 2,
                middle = (opening.span[0] + opening.span[1]) / 2
              const x = Math.max(l, Math.min(middle, r))
              const low = Math.max(
                y0,
                opening.y[1] -
                  radius +
                  Math.sqrt(Math.max(0, radius * radius - (x - middle) ** 2)),
              )
              portions = low < y1 ? [[low, y1]] : []
            } else {
              portions = []
              // Постельный шов под первым рядом прерывается в дверях.
              if (opening.kind === 'window' && y0 < opening.y[0])
                portions.push([y0, Math.min(y1, opening.y[0])])
              if (y1 > opening.y[1])
                portions.push([Math.max(y0, opening.y[1]), y1])
            }
          }
          for (const [low, high] of portions) {
            if (high <= low) continue
            const inset = joint ? 0.004 : 0
            const depth = coreEnd - coreStart - 2 * inset
            const piece = unitBox.clone()
            piece.scale(
              axis === 'x' ? r - l : depth,
              high - low,
              axis === 'x' ? depth : r - l,
            )
            const mid = (coreStart + coreEnd) / 2
            piece.translate(
              axis === 'x' ? center : mid,
              (high + low) / 2,
              axis === 'x' ? mid : center,
            )
            mapWallUV(piece, joint ? 0 : Math.sin(left * 139 + y0 * 47) * 0.48)
            const target = joint ? masonry : blocks
            target.push(piece)
          }
        }
      }
      if (bottom < wall.y[0]) run(a0, b0, bottom, wall.y[0], true)
      for (let row = 0; ; row++) {
        const y = wall.y[0] + row * (block.height + mortar)
        if (y >= top - EPS) break
        const edge = Math.min(top, y + block.height)
        const offset = row % 2 ? pitch / 2 : 0
        for (
          let x = Math.floor((a0 - offset) / pitch) * pitch + offset;
          x < b0;
          x += pitch
        ) {
          run(x, x + block.length, y, edge, false)
          run(x + block.length, x + pitch, y, edge, true)
        }
        run(a0, b0, edge, Math.min(top, edge + mortar), true)
      }
    } else {
      const relevant = openings.filter((o) => o.wallId === wall.id)
      const studWidth = 0.05
      const addStud = (a: number, b: number, y0: number, y1: number) => {
        if (b <= a || y1 <= y0) return
        const geo = new THREE.BoxGeometry(
          axis === 'x' ? b - a : coreEnd - coreStart,
          y1 - y0,
          axis === 'x' ? coreEnd - coreStart : b - a,
        )
        geo.translate(
          axis === 'x' ? (a + b) / 2 : (coreStart + coreEnd) / 2,
          (y0 + y1) / 2,
          axis === 'x' ? (coreStart + coreEnd) / 2 : (a + b) / 2,
        )
        frame.push(geo)
      }
      const [a, b] = wall[axis]
      for (let p = a; p < b; p += 0.6) {
        const q = Math.min(p + studWidth, b)
        const obstruction = relevant.find((o) => o.span[0] < q && o.span[1] > p)
        if (obstruction) addStud(p, q, Math.min(top, obstruction.y[1]), top)
        else addStud(p, q, wall.y[0], top)
      }
      for (const o of relevant) {
        addStud(Math.max(a, o.span[0] - studWidth), o.span[0], wall.y[0], top)
        addStud(o.span[1], Math.min(b, o.span[1] + studWidth), wall.y[0], top)
        addStud(
          o.span[0],
          o.span[1],
          Math.min(top, o.y[1]),
          Math.min(top, o.y[1] + studWidth),
        )
      }
      addStud(a, b, Math.max(wall.y[0], top - studWidth), top)
    }
  }
  return {
    masonry: combine(masonry),
    blocks: combine(blocks),
    finish: combine(finish),
    putty: combine(putty),
    drywall: combine(sheets),
    frame: combine(frame),
  }
}
