import {
  HOUSE_GEOMETRY as original,
  type Room,
  type Wall,
  type Range,
} from './geometry'

// Все размеры в метрах. Старый снимок сохраняется без изменений.
export const partition = {
  frame: 0.096,
  sheet: 0.0125,
  finish: 0.002,
  status: 'предварительно',
} as const
export const partitionWidth =
  partition.frame + 2 * (partition.sheet + partition.finish)
const center = original.openings.find((o) => o.id === 'D8')!.center
const bounds: Range = Object.freeze([
  center - partitionWidth / 2,
  center + partitionWidth / 2,
])
const rooms = original.rooms.map((r): Room => {
  if (r.id === 'cold') return { ...r, x: [r.x[0], bounds[0]] }
  if (r.id === 'boiler') return { ...r, x: [bounds[1], r.x[1]] }
  return r
})
const walls = original.walls.map(
  (w): Wall => (w.id === 'C12' ? { ...w, x: bounds } : w),
)
const openings = original.openings.map((o) =>
  o.id === 'P1' ? { ...o, y: [o.y[0], o.y[1] + 0.3] as Range } : o,
)
export const MODEL = Object.freeze({
  ...original,
  openings: Object.freeze(openings),
  rooms: Object.freeze(rooms),
  walls: Object.freeze(walls),
})

export const materials = {
  joist: { name: 'Лаги', thickness: 0.15, width: 0.15 },
  board: { name: 'Шпунтованная доска', thickness: 0.03 },
  plywood: { name: 'Фанера', thickness: 0.02 },
} as const
export const floorLayers = ['joist', 'board', 'plywood'] as const
export type FloorLayer = (typeof floorLayers)[number]
export const thickness = (layers: readonly { thickness: number }[]) =>
  layers.reduce((sum, layer) => sum + layer.thickness, 0)
export const floorDepth = thickness(Object.values(materials))
export function floorTop(id: FloorLayer) {
  return -thickness(
    floorLayers.slice(floorLayers.indexOf(id) + 1).map((key) => materials[key]),
  )
}
// Будущая отделка отсчитывается от существующей грани по наружной нормали.
export function layerOffsets(layers: readonly { thickness: number }[]) {
  let offset = 0
  return layers.map((layer) => {
    if (!Number.isFinite(layer.thickness) || layer.thickness < 0)
      throw new Error('Недопустимая толщина')
    const start = offset
    offset += layer.thickness
    return { start, end: offset }
  })
}
export type Mode = 'house' | 'inside' | 'structure' | 'floor' | 'foundation'
export type View =
  | 'house'
  | 'porch'
  | 'yard'
  | 'base'
  | 'arch'
  | 'detail'
  | 'soffit'
