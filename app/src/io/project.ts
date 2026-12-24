import { validFloors, type Floors } from '../house/finishes'
import { validItems, type Item } from '../catalog'
import { MODEL, floorLayers, type FloorLayer, type Mode } from '../house/model'
import { modes } from '../house/views'
import { preset, type Visibility } from '../house/visibility'

export const limit = 128 * 1024
const header = { format: '3DHome', version: 3, house: 'home-d5.2', units: 'm' }
const roomIds = MODEL.rooms.map(r => r.id)
const doorIds = MODEL.doors.map(d => d.openingId)
const plan = { dimensions: true, labels: true, grid: true }

export type Variant = {
  floors: Floors
  project: boolean
  furniture: Item[]
  name: string
  selected: string
  layers: typeof plan
  chosen: Visibility
  mode: Mode
  top: FloorLayer
  cut: boolean
  evening: boolean
  lit: string[]
  openDoors: string[]
}

function requireValid(ok: unknown, message = 'Неверные данные проекта.'): asserts ok {
  if (!ok) throw new Error(message)
}

function exact(value: unknown, template: object): asserts value is Record<string, unknown> {
  requireValid(value && typeof value === 'object' && !Array.isArray(value))
  requireValid(Object.keys(value).length === Object.keys(template).length &&
    Object.keys(template).every(k => Object.hasOwn(value, k)),
    'Неполный файл или неподдерживаемые поля проекта.')
}

function flags(value: unknown, template: object) {
  exact(value, template)
  requireValid(Object.values(value).every(v => typeof v === 'boolean'))
}

function ids(value: unknown, allowed: readonly string[]) {
  requireValid(Array.isArray(value) && value.length <= allowed.length &&
    new Set(value).size === value.length && value.every(id => allowed.includes(id)),
    'Неизвестные или повторяющиеся комнаты или двери.')
}

export function parseProject(text: string): Variant {
  requireValid(new TextEncoder().encode(text).length <= limit, 'Файл больше 128 КБ.')
  let file: unknown
  try { file = JSON.parse(text) }
  catch { throw new Error('Не удалось прочитать JSON. Проверьте файл.') }
  requireValid(file && typeof file === 'object' && Reflect.get(file, 'format') === header.format,
    'Ожидается проект «Мой дом 3D». Файлы Kasiopa не поддерживаются.')
  exact(file, { ...header, variant: null })
  requireValid(file.version === 1 || file.version === 2 || file.version === header.version, 'Версия файла не поддерживается.')
  requireValid(file.house === header.house && file.units === header.units,
    'Другая версия дома или единицы измерения.')
  const raw = file.variant
  requireValid(raw && typeof raw === 'object' && !Array.isArray(raw))
  if (file.version === 1) requireValid(!Object.hasOwn(raw,'furniture'))
  if (file.version !== 3) requireValid(!Object.hasOwn(raw,'floors') && !Object.hasOwn(raw,'project'))
  const v: unknown = file.version===3 ? raw : { ...raw, floors:{}, project:false,
    ...(file.version===1 ? {furniture:[]} : {}) }
  exact(v, {
    floors:{}, project:false, furniture: [], name: '', selected: '', layers: plan, chosen: preset('house'), mode: '', top: '',
    cut: false, evening: false, lit: [], openDoors: [],
  } satisfies Record<keyof Variant, unknown>)
  requireValid(typeof v.name === 'string' && v.name.trim() && v.name.length <= 80 &&
    !/[\x00-\x1f]/.test(v.name), 'Укажите название до 80 символов.')
  requireValid(roomIds.some(id => id === v.selected) &&
    typeof v.mode === 'string' && Object.hasOwn(modes, v.mode) &&
    floorLayers.some(id => id === v.top) &&
    typeof v.cut === 'boolean' && typeof v.evening === 'boolean')
  requireValid(validFloors(v.floors) && typeof v.project==="boolean","Некорректное покрытие пола.")
  requireValid(validItems(v.furniture), "Проверьте мебель, размеры и идентификаторы.")
  flags(v.layers, plan)
  flags(v.chosen, preset('house'))
  ids(v.lit, roomIds)
  ids(v.openDoors, doorIds)
  return v as Variant
}

export function serialize(variant: Variant) {
  const json = JSON.stringify({ ...header, variant }, null, 2)
  parseProject(json)
  return json
}
