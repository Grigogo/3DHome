import type { Mode, FloorLayer } from './model'

export const layerGroups = [
  {
    name: 'Крыша и потолок',
    layers: [
      ['roof', 'Кровля'],
      ['soffit', 'Подшивка'],
      ['ceiling', 'Потолок'],
    ],
  },
  {
    name: 'Стены',
    layers: [
      ['blocks', 'Блоки'],
      ['masonry', 'Раствор'],
      ['frame', 'Каркас'],
      ['drywall', 'ГКЛ'],
      ['finish', 'Штукатурка'],
      ['putty', 'Шпаклёвка'],
    ],
  },
  {
    name: 'Проёмы',
    layers: [
      ['windows', 'Окна'],
      ['doors', 'Двери'],
    ],
  },
  {
    name: 'Пол',
    layers: [
      ['joist', 'Лаги'],
      ['board', 'Доски'],
      ['plywood', 'Фанера'],
    ],
  },
  {
    name: 'Основание и участок',
    layers: [
      ['brick', 'Кирпич'],
      ['strip', 'Лента'],
      ['piles', 'Сваи'],
      ['ground', 'Земля'],
      ['stairs', 'Крыльца'],
    ],
  },
] as const
export type LayerId = (typeof layerGroups)[number]['layers'][number][0]
export type Visibility = Record<LayerId, boolean>
const ids = layerGroups.flatMap((group) => group.layers.map(([id]) => id))
export function preset(mode: Mode, top: FloorLayer = 'plywood'): Visibility {
  const result = Object.fromEntries(ids.map((id) => [id, true])) as Visibility
  result.roof = result.soffit = result.ceiling = mode === 'house'
  result.frame = true
  if (mode === 'structure') result.windows = result.doors = false
  result.drywall = result.finish = result.putty = mode !== 'structure'
  if (mode === 'foundation' || mode === 'floor') {
    for (const id of [
      'blocks',
      'masonry',
      'frame',
      'drywall',
      'finish',
      'putty',
      'windows',
      'doors',
      'stairs',
    ] as const)
      result[id] = false
  }
  if (mode === 'foundation')
    result.joist = result.board = result.plywood = false
  if (mode === 'floor') {
    result.board = top !== 'joist'
    result.plywood = top === 'plywood'
  }
  return result
}
export function floorPreset(current: Visibility, top: FloorLayer): Visibility {
  return {
    ...current,
    joist: true,
    board: top !== 'joist',
    plywood: top === 'plywood',
  }
}
