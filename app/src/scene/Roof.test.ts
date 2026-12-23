import { expect, it } from 'vitest'
import { Vector3 } from 'three'
import { roofGeometry, soffitGeometry } from './Roof'
it('covers both wings with six consistent pitched faces', () => {
  const roof = roofGeometry(),
    p = roof.attributes.position
  const at = (i: number) => new Vector3().fromBufferAttribute(p, i)
  let area = 0
  for (let i = 0; i < p.count; i += 3) {
    const n = at(i + 1)
      .sub(at(i))
      .cross(at(i + 2).sub(at(i)))
    expect(n.y).toBeGreaterThan(0)
    expect(Math.hypot(n.x, n.z) / n.y).toBeCloseTo(0.45, 5)
    area += n.y / 2
  }
  expect(area).toBeCloseTo(15.5 * 7.27 + 11.24 * 2.16, 4)
  roof.dispose()
})

it('builds separate 25 mm boards with mitred ends in one geometry', () => {
  const soffit = soffitGeometry()
  const p = soffit.attributes.position
  // Six planks on each of six eaves, each extruded as a closed prism.
  expect(p.count).toBe(36 * 84)
  soffit.computeBoundingBox()
  expect(soffit.boundingBox!.max.y - soffit.boundingBox!.min.y).toBeCloseTo(
    0.025,
    5,
  )
  const vertices = Array.from({ length: p.count }, (_, i) => [
    p.getX(i),
    p.getZ(i),
  ])
  // The outer corner is cut back equally in both directions at 45°.
  expect(
    vertices.some(
      ([x, z]) => Math.abs(x + 0.6) < 1e-5 && Math.abs(z + 0.6) < 1e-5,
    ),
  ).toBe(true)
  expect(
    vertices.some(
      ([x, z]) => Math.abs(x + 0.5) < 1e-5 && Math.abs(z + 0.5) < 1e-5,
    ),
  ).toBe(true)
  soffit.dispose()
})
