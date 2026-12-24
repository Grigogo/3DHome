import { MODEL } from './house/model'

export const catalog = {
  table: ['Стол', 1.2, .8, .75, '#ba8960'],
  chair: ['Стул', .45, .48, .88, '#627979'],
  bed: ['Кровать', 1.6, 2, .94, '#788b9d'],
  sofa: ['Диван', 2, .9, .85, '#719181'],
  cabinet: ['Шкаф', 1.2, .6, 2.2, '#a48569'],
  fridge: ['Холодильник', .6, .65, 1.9, '#afb9bd'],
  washer: ['Стиральная машина', .6, .6, .85, '#dadeda'],
} as const
export type Kind = keyof typeof catalog
export const statuses = ['Планируется', 'Есть', 'Неизвестно'] as const
export type Item = {
  id: string
  kind: Kind
  x: number
  z: number
  width: number
  depth: number
  height: number
  angle: number
  color: string
  status: typeof statuses[number]
}
export const maxItems = 150
export function size(i: Item) {
  return i.angle % 180 ? [i.depth, i.width] : [i.width, i.depth]
}
export function roomAt({x,z}: Pick<Item,'x'|'z'>) {
  return MODEL.rooms.find(r => x >= r.x[0] && x <= r.x[1] && z >= r.z[0] && z <= r.z[1])
}
export function fits(i: Item) {
  const r = roomAt(i), [w,d] = size(i)
  return !!r && i.x-w/2 >= r.x[0]-1e-8 && i.x+w/2 <= r.x[1]+1e-8 &&
    i.z-d/2 >= r.z[0]-1e-8 && i.z+d/2 <= r.z[1]+1e-8
}
export function overlaps(i: Item, items: Item[]) {
  const [w,d] = size(i)
  return items.some(j => {
    const [a,b] = size(j)
    return j.id !== i.id && Math.abs(j.x-i.x) < (w+a)/2-1e-8 && Math.abs(j.z-i.z) < (d+b)/2-1e-8
  })
}
export function validItems(items: unknown): items is Item[] {
  return Array.isArray(items) && items.length <= maxItems && items.every(i =>
    i && typeof i === 'object' && Object.keys(i).length === 10 &&
    typeof i.id === 'string' && /^[a-z0-9-]{1,64}$/i.test(i.id) &&
    typeof i.kind === 'string' && Object.hasOwn(catalog,i.kind) &&
    typeof i.color === 'string' && /^#[0-9a-f]{6}$/i.test(i.color) &&
    statuses.includes(i.status) && [0,90,180,270].includes(i.angle) &&
    [i.width,i.depth,i.height].every(n => Number.isFinite(n) && n >= .1 && n <= 5) &&
    i.height <= MODEL.levels.ceiling && [i.x,i.z].every(n => Number.isFinite(n) && n >= -2 && n <= 15)
  ) && new Set(items.map(i => i.id)).size === items.length
}
