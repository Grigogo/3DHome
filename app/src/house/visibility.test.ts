import { describe, expect, it } from 'vitest'
import { floorPreset, layerGroups, preset } from './visibility'

describe('слои модели', () => {
  it('содержат все независимые части без повторов', () => {
    const ids = layerGroups.flatMap((group) => group.layers.map(([id]) => id))
    expect(new Set(ids).size).toBe(19)
    expect(Object.keys(preset('house')).sort()).toEqual([...ids].sort())
  })
  it('режимы задают исходную видимость, включая скрытые проёмы конструкции', () => {
    expect(preset('house')).toMatchObject({
      roof: true,
      soffit: true,
      ceiling: true,
      frame: true,
      drywall: true,
    })
    expect(preset('structure')).toMatchObject({
      roof: false,
      frame: true,
      drywall: false,
      finish: false,
      putty: false,
      windows: false,
      doors: false,
    })
    expect(preset('foundation')).toMatchObject({
      strip: true,
      piles: true,
      joist: false,
      blocks: false,
    })
  })
  it('быстрый выбор пола меняет только его слои', () => {
    const previous = { ...preset('floor'), windows: true }
    expect(floorPreset(previous, 'board')).toMatchObject({
      joist: true,
      board: true,
      plywood: false,
      windows: true,
    })
    expect(floorPreset(previous, 'joist')).toMatchObject({
      joist: true,
      board: false,
      plywood: false,
    })
  })
})
