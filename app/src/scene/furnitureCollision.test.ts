import { expect, it } from 'vitest'
import { furnitureCollision, freePosition, moveWalking } from './navigationGeometry'
import type { Item } from '../catalog'

const table: Item = { id:'1', kind:'table', x:6.18, z:6.4, width:1.2,
  depth:.8, height:.75, angle:0, color:'#aa9977', status:'Есть' }

it('не проходит через стол и скользит вдоль края', () => {
  const blocked = furnitureCollision([table])
  const p = moveWalking(6, 7.5, .3, -3, blocked)
  expect(p.z).toBeGreaterThanOrEqual(6.98 - 1e-8)
  expect(p.x).toBeCloseTo(6.3)
  expect(blocked(p.x,p.z)).toBe(false)
})
it('учитывает поворот, скрытие и занятую точку старта', () => {
  const rotated = furnitureCollision([{...table,angle:90}])
  expect(rotated(6.18,7.1)).toBe(true)
  expect(furnitureCollision([table])(6.18,7.1)).toBe(false)
  const p = freePosition(table.x,table.z,rotated)
  expect(rotated(p.x,p.z)).toBe(false)
  expect(furnitureCollision([])(table.x,table.z)).toBe(false)
})
