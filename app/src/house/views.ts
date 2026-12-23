import type { Mode, View } from './model'

export const modes: Record<Mode, string> = {
  house: 'Дом с крышей',
  inside: 'Внутри дома',
  structure: 'Кладка и каркас',
  floor: 'Устройство пола',
  foundation: 'Фундамент',
}
export const views: Record<View, string> = {
  house: 'Весь дом',
  porch: 'Крыльцо',
  yard: 'Во двор',
  base: 'Цоколь',
  arch: 'Арка',
  detail: 'Кладка',
  soffit: 'Подшивы',
}
export const angles: Record<Mode, View[]> = {
  house: ['house', 'porch', 'yard', 'base', 'detail', 'soffit'],
  inside: ['house', 'arch', 'porch', 'yard'],
  structure: ['house', 'detail', 'arch'],
  floor: ['house'],
  foundation: ['house', 'base'],
}
