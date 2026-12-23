import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { App } from './App'
import { HOUSE_GEOMETRY, MODEL_STAIRS, treadOutline } from './house/geometry'

it('открывает 2D со всеми комнатами и выделенной кухней', () => {
  const html = renderToStaticMarkup(<App />)
  for (const room of HOUSE_GEOMETRY.rooms) expect(html).toContain(room.name)
  expect(html.match(/data-selected="true"/g)).toHaveLength(1)
  expect(html).toContain('17,6928 м²')
  expect(html).toContain('data-porch="D3"')
  expect(html).not.toContain('Уточнение крыльца')
})
it('сохраняет исходные данные и совмещает переднее крыльцо со стеной и фасадом', () => {
  const [east, west] = MODEL_STAIRS
  expect(HOUSE_GEOMETRY.stairs[0].x).toEqual([10.5, 11.6])
  expect(HOUSE_GEOMETRY.stairs[0].steps).toEqual([
    { z: [-0.23, 0], top: -0.125 },
    { z: [-0.46, -0.23], top: -0.25 },
    { z: [-0.69, -0.46], top: -0.375 },
  ])
  expect(east.x).toEqual([10.02, 12.08])
  expect(west.x).toEqual([10.04, 12.1])
  const [wing, main] = HOUSE_GEOMETRY.foot
  expect(west.x[0]).toBe(main.x[1])
  expect(west.steps[0].z[0]).toBe(wing.z[1])
  expect(west.steps[west.steps.length - 1].z[1]).toBe(main.z[1])
  west.steps.forEach((step, i) => {
    expect(step.z[1]).toBeGreaterThan(step.z[0])
    if (i) {
      expect(west.steps[i - 1].z[1]).toBe(step.z[0])
      expect(west.steps[i - 1].top).toBeGreaterThan(step.top)
    }
  })
  expect(HOUSE_GEOMETRY.stairs[1].steps[2].z[1]).toBe(6.76)
})

it('строит заднюю площадку по центру двери и три П-образные ступени до стены', () => {
  const east = MODEL_STAIRS[0]
  expect((east.x[0] + east.x[1]) / 2).toBeCloseTo(11.05, 6)
  expect(east.steps).toHaveLength(4)
  expect(east.steps[0].z).toEqual([-1.47, 0])
  expect(east.steps[3].z[0]).toBeCloseTo(-2.16, 6)
  expect(treadOutline(east, 0)).toHaveLength(4)

  for (const i of [1, 2, 3]) {
    const points = treadOutline(east, i)
    const innerLeft = Number((east.x[0] - (i - 1) * 0.23).toFixed(6))
    const innerRight = Number((east.x[1] + (i - 1) * 0.23).toFixed(6))
    const outerLeft = Number((east.x[0] - i * 0.23).toFixed(6))
    const outerRight = Number((east.x[1] + i * 0.23).toFixed(6))
    const innerZ = Number((-1.47 - (i - 1) * 0.23).toFixed(6))
    const outerZ = Number((-1.47 - i * 0.23).toFixed(6))
    expect(points).toHaveLength(8)
    for (const point of [
      [innerLeft, innerZ], [innerRight, innerZ],
      [innerLeft, 0], [innerRight, 0],
      [outerLeft, 0], [outerRight, 0],
      [outerLeft, outerZ], [outerRight, outerZ],
    ]) expect(points).toContainEqual(point)
    expect(east.steps[i].top).toBeLessThan(east.steps[i - 1].top)
  }
})

it('каждая ступень непрерывно огибает угол справа до стены входа', () => {
  const west = MODEL_STAIRS[1]
  for (const i of [1, 2, 3]) {
    const points = treadOutline(west, i)
    expect(points).toHaveLength(6)
    const [start, inside, rightBack, outerBack, corner, end] = points
    expect(start[0]).toEqual(west.x[0])
    expect(end[0]).toEqual(west.x[0])
    expect(rightBack[1]).toEqual(west.z0)
    expect(outerBack[1]).toEqual(west.z0)
    expect(corner[0] - inside[0]).toBeCloseTo(end[1] - start[1], 6)
    const previous = treadOutline(west, i - 1)
    expect(inside).toEqual(previous[previous.length - 2])
  }
})
