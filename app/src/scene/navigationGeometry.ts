import { size, type Item } from '../catalog'
import { MODEL } from '../house/model'
import { MODEL_STAIRS, pointInFoot, treadOutline } from '../house/geometry'
import * as THREE from 'three'

export const EYE_HEIGHT = 1.65
export const BODY_RADIUS = 0.18

type Rect = { x: readonly [number, number]; z: readonly [number, number] }
const wallSolids: Rect[] = MODEL.walls.flatMap((wall) => {
  const holes = MODEL.openings.filter(
    (o) => o.wallId === wall.id && o.kind !== 'window',
  )
  const axis =
    holes[0]?.axis ??
    (wall.x[1] - wall.x[0] > wall.z[1] - wall.z[0] ? 'x' : 'z')
  let start = wall[axis][0]
  const result: Rect[] = []
  for (const hole of [...holes].sort((a, b) => a.span[0] - b.span[0])) {
    if (hole.span[0] > start)
      result.push({
        ...wall,
        [axis]: [start, hole.span[0] + MODEL.doorModel.jambWidth],
      })
    start = Math.max(start, hole.span[1] - MODEL.doorModel.jambWidth)
  }
  if (start < wall[axis][1])
    result.push({ ...wall, [axis]: [start, wall[axis][1]] })
  return result
})

function circleRect(x: number, z: number, rect: Rect, radius: number) {
  const dx = x - Math.max(rect.x[0], Math.min(x, rect.x[1]))
  const dz = z - Math.max(rect.z[0], Math.min(z, rect.z[1]))
  return dx * dx + dz * dz < radius * radius
}

export function furnitureCollision(items: readonly Item[]) {
  const bounds = items.map((item): Rect => {
    const [w, d] = size(item)
    return {
      x: [item.x - w / 2, item.x + w / 2],
      z: [item.z - d / 2, item.z + d / 2],
    }
  })
  return (x: number, z: number) => bounds.some(rect => circleRect(x, z, rect, BODY_RADIUS))
}

// A new layout can cover the starting point or the current camera.
export function freePosition(x: number, z: number, blocked: (x: number, z: number) => boolean) {
  if (!blocked(x, z)) return { x, z }
  for (let step = 1; step <= 80; step++) {
    for (let i = 0; i < 32; i++) {
      const angle = i * Math.PI / 16
      const nx = x + Math.cos(angle) * step * .1
      const nz = z + Math.sin(angle) * step * .1
      if (!blocked(nx, nz)) return { x: nx, z: nz }
    }
  }
  return { x: -1, z: 4 }
}

export function blockedByWalls(x: number, z: number, radius = BODY_RADIUS) {
  return wallSolids.some((wall) => circleRect(x, z, wall, radius))
}

export function blockedByDoors(
  x: number,
  z: number,
  scene: THREE.Scene,
  radius = BODY_RADIUS,
) {
  let blocked = false
  scene.traverse((object) => {
    if (
      blocked ||
      object.name !== 'door-leaf' ||
      !(object instanceof THREE.Mesh)
    )
      return
    const geometry = object.geometry
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    if (!geometry.boundingBox) return
    const p = object.worldToLocal(new THREE.Vector3(x, EYE_HEIGHT, z))
    const scale = object.getWorldScale(new THREE.Vector3())
    const box = geometry.boundingBox
    const dx = Math.max(box.min.x - p.x, 0, p.x - box.max.x) * Math.abs(scale.x)
    const dz = Math.max(box.min.z - p.z, 0, p.z - box.max.z) * Math.abs(scale.z)
    if (dx * dx + dz * dz < radius * radius) blocked = true
  })
  return blocked
}

function inPolygon(
  x: number,
  z: number,
  points: readonly (readonly [number, number])[],
) {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, zi] = points[i],
      [xj, zj] = points[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi)
      inside = !inside
  }
  return inside
}

export function groundHeight(x: number, z: number) {
  if (pointInFoot(x, z)) return MODEL.levels.floor
  for (const stair of MODEL_STAIRS) {
    for (let i = 0; i < stair.steps.length; i++) {
      if (inPolygon(x, z, treadOutline(stair, i))) return stair.steps[i].top
    }
  }
  return MODEL.levels.ground
}

export function moveWalking(
  x: number,
  z: number,
  dx: number,
  dz: number,
  blocked: (x: number, z: number) => boolean,
) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.05))
  for (let i = 0; i < steps; i++) {
    const nx = x + dx / steps,
      nz = z + dz / steps
    if (!blocked(nx, nz)) {
      x = nx
      z = nz
    } else {
      if (!blocked(nx, z)) x = nx
      if (!blocked(x, nz)) z = nz
    }
  }
  return { x, z }
}
