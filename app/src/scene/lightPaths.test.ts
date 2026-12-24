import { expect, it } from 'vitest'
import { MODEL } from '../house/model'
import { paths } from './lightPaths'

it('связывает каждую внутреннюю дверь и арку с обеими комнатами', () => {
  const links = MODEL.rooms.flatMap(room =>
    paths(room).map(path => ({ ...path, from: room.id })))
  for (const o of MODEL.openings) {
    const sides = links.filter(link => link.o.id === o.id)
    const outside = o.kind === 'window' || ['D1','D3'].includes(o.id)
    expect(sides, o.id).toHaveLength(outside ? 1 : 2)
    expect(sides[0].target?.id).toBe(sides[1]?.from)
    if (!outside) expect(sides[1].target?.id).toBe(sides[0].from)
  }
  expect(links.find(l => l.from === 'kitchen' && l.o.id === 'P1')?.target?.id).toBe('corridor')
})
