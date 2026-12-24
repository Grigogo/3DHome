import { expect, it } from 'vitest'
import { contactMap } from './contact'
it('контактные тени учитывают арку, входы и отдельные контуры дома и ступеней', () => {
  const map = contactMap()
  const at = (x: number, z: number, channel: number) =>
    map.image.data![
      4 *
        (Math.floor((z + 4) * 32) * map.image.width +
          Math.floor((x + 2) * 32)) +
        channel
    ]
  expect(at(6.18, 3.96, 0)).toBe(0)
  expect(at(7.5, 3.96, 0)).toBe(255)
  expect(at(11, 5.92, 0)).toBe(0)
  expect(at(11, 0.15, 0)).toBe(0)
  expect(at(8, 8.25, 2)).toBeGreaterThan(at(8, 8.6, 2))
  expect(at(11, 8.25, 3)).toBeGreaterThan(150)
  expect(at(11, 8.25, 2)).toBe(0)
  expect(at(11, -2.17, 3)).toBeGreaterThan(150)
  map.dispose()
})
