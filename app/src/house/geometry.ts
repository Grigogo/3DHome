/** Immutable, metre-based snapshot of index.html; see docs/legacy-baseline.md. */
export type Range = readonly [number, number]
export type Point = readonly [number, number]
export interface Rect {
  readonly x: Range
  readonly z: Range
}
export interface Room extends Rect {
  readonly id: string
  readonly name: string
  readonly area: number
  readonly floor: string
}
export interface Wall extends Rect {
  readonly id: string
  readonly y: Range
}
export interface Opening {
  readonly id: string
  readonly wallId: string
  readonly kind: 'window' | 'door' | 'passage'
  readonly axis: 'x' | 'z'
  readonly span: Range
  readonly center: number
  readonly y: Range
}
export interface Door {
  readonly index: number
  readonly openingId: string
  readonly name: string
  readonly hinge: Point
  readonly length: number
  readonly closed: Point
  readonly open: Point
  readonly exterior: boolean
  readonly pair?: number
}
const rect = (x1: number, x2: number, z1: number, z2: number): Rect => ({
  x: [x1, x2],
  z: [z1, z2],
})
const roomRows: [
  string,
  string,
  number,
  string,
  number,
  number,
  number,
  number,
][] = [
  ['kitchen', 'Кухня-гостиная', 17.76, 'oak', 5.18, 9.74, 4.05, 7.93],
  ['children', 'Детская', 18.55, 'oakLight', 0.3, 4.88, 3.87, 7.93],
  ['bedroom', 'Спальня', 14.95, 'oak', 0.3, 4.88, 0.3, 3.57],
  ['corridor', 'Коридор', 7.8, 'tile', 5.18, 9.74, 2.17, 3.87],
  ['wardrobe', 'Гардероб', 2.4, 'oakLight', 8.22, 9.74, 0.3, 1.87],
  ['bath', 'Ванная', 4.51, 'tileBath', 5.18, 8.04, 0.3, 1.87],
  ['boiler', 'Котельная-мастерская', 10.81, 'concrete', 12.03, 14, 0.3, 5.77],
  ['cold', 'Полухолодный коридор', 9.23, 'tileDark', 10.04, 11.73, 0.3, 5.77],
]
const rooms: readonly Room[] = roomRows.map(
  ([id, name, area, floor, x1, x2, z1, z2]) => ({
    id,
    name,
    area,
    floor,
    ...rect(x1, x2, z1, z2),
  }),
)
const walls: readonly Wall[] = [
  [0, 14.3, 0, 0.3],
  [0, 0.3, 0.3, 7.93],
  [0, 10.04, 7.93, 8.23],
  [9.74, 10.04, 0.3, 7.93],
  [10.04, 14.3, 5.77, 6.07],
  [14, 14.3, 0.3, 5.77],
  [4.88, 5.18, 0.3, 7.93],
  [0.3, 4.88, 3.57, 3.87],
  [5.18, 9.74, 1.87, 2.17],
  [8.04, 8.22, 0.3, 1.87],
  [5.18, 9.74, 3.87, 4.05],
  [11.73, 12.03, 0.3, 5.77],
].map(([x1, x2, z1, z2], i) => ({
  id: `C${i + 1}`,
  ...rect(x1, x2, z1, z2),
  y: [0, 2.95],
}))
const opening = (
  id: string,
  wallId: string,
  kind: Opening['kind'],
  axis: Opening['axis'],
  a: number,
  b: number,
  center: number,
): Opening => ({
  id,
  wallId,
  kind,
  axis,
  span: [a, b],
  center,
  y: kind === 'window' ? [0.96, 2.46] : [0, kind === 'passage' ? 2.2 : 2.1],
})
const openings: readonly Opening[] = [
  opening('O1', 'C1', 'window', 'x', 1.97, 3.22, 0.15),
  opening('O2', 'C1', 'window', 'x', 6.62, 7.18, 0.15),
  opening('D1', 'C1', 'door', 'x', 10.55, 11.55, 0.15),
  opening('O3', 'C2', 'window', 'z', 5.77, 6.91, 0.15),
  opening('O4', 'C3', 'window', 'x', 1.96, 3.21, 8.08),
  opening('O5', 'C3', 'window', 'x', 6.84, 8.09, 8.08),
  opening('D2', 'C4', 'door', 'z', 2.67, 3.67, 9.89),
  opening('D3', 'C5', 'door', 'x', 10.55, 11.55, 5.92),
  opening('O6', 'C6', 'window', 'z', 1, 2.17, 14.15),
  opening('O7', 'C6', 'window', 'z', 3.92, 5.09, 14.15),
  opening('D4', 'C7', 'door', 'z', 2.41, 3.29, 5.03),
  opening('D5', 'C7', 'door', 'z', 4.45, 5.75, 5.03),
  opening('D6', 'C9', 'door', 'x', 6.95, 7.65, 2.02),
  opening('D7', 'C9', 'door', 'x', 8.45, 9.15, 2.02),
  opening('P1', 'C11', 'passage', 'x', 5.38, 6.98, 3.96),
  opening('D8', 'C12', 'door', 'z', 2.57, 3.5, 11.88),
]
const doors: readonly Door[] = [
  {
    index: 0,
    openingId: 'D1',
    name: 'Дверь во двор (восток)',
    hinge: [10.55, 0.15],
    length: 1,
    closed: [1, 0],
    open: [0, -1],
    exterior: true,
  },
  {
    index: 1,
    openingId: 'D3',
    name: 'Входная дверь (запад)',
    hinge: [10.55, 5.92],
    length: 1,
    closed: [1, 0],
    open: [0, 1],
    exterior: true,
  },
  {
    index: 2,
    openingId: 'D8',
    name: 'Дверь в котельную',
    hinge: [11.88, 2.57],
    length: 0.93,
    closed: [0, 1],
    open: [-1, 0],
    exterior: false,
  },
  {
    index: 3,
    openingId: 'D2',
    name: 'Дверь в тёплую часть дома',
    hinge: [9.89, 2.67],
    length: 1,
    closed: [0, 1],
    open: [1, 0],
    exterior: false,
  },
  {
    index: 4,
    openingId: 'D5',
    name: 'Двустворчатая дверь в детскую',
    hinge: [5.03, 4.45],
    length: 0.65,
    closed: [0, 1],
    open: [1, 0],
    exterior: false,
    pair: 5,
  },
  {
    index: 5,
    openingId: 'D5',
    name: 'Двустворчатая дверь в детскую',
    hinge: [5.03, 5.75],
    length: 0.65,
    closed: [0, -1],
    open: [1, 0],
    exterior: false,
    pair: 4,
  },
  {
    index: 6,
    openingId: 'D4',
    name: 'Дверь в спальню',
    hinge: [5.03, 3.29],
    length: 0.88,
    closed: [0, -1],
    open: [1, 0],
    exterior: false,
  },
  {
    index: 7,
    openingId: 'D6',
    name: 'Дверь в ванную',
    hinge: [7.65, 2.02],
    length: 0.7,
    closed: [-1, 0],
    open: [0, 1],
    exterior: false,
  },
  {
    index: 8,
    openingId: 'D7',
    name: 'Дверь в гардероб',
    hinge: [9.15, 2.02],
    length: 0.7,
    closed: [-1, 0],
    open: [0, 1],
    exterior: false,
  },
]
/** Freeze nested data at runtime as well as in TypeScript. */
type DeepReadonly<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T
function deepFreeze<T>(value: T): DeepReadonly<T> {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(deepFreeze)
    Object.freeze(value)
  }
  return value as DeepReadonly<T>
}
export const HOUSE_GEOMETRY = deepFreeze({
  version: 'legacy-2477a20',
  source: 'index.html; docs/legacy-baseline.md',
  rooms,
  walls,
  openings,
  doors,
  foot: [rect(0, 14.3, 0, 6.07), rect(0, 10.04, 6.07, 8.23)] as readonly Rect[],
  perimeter: [
    [0, 0],
    [14.3, 0],
    [14.3, 6.07],
    [10.04, 6.07],
    [10.04, 8.23],
    [0, 8.23],
  ] as readonly Point[],
  levels: {
    ground: -0.5,
    floor: 0,
    floorTexture: 0.002,
    ceiling: 2.95,
    attic: 3.07,
    lvY: 3.17,
    plinthTop: -0.005,
    plinthOverhang: 0.04,
  },
  stairs: [
    {
      id: 'east',
      openingId: 'D1',
      x: [10.5, 11.6],
      z0: 0,
      direction: -1,
      steps: [
        { z: [-0.23, 0], top: -0.125 },
        { z: [-0.46, -0.23], top: -0.25 },
        { z: [-0.69, -0.46], top: -0.375 },
      ],
    },
    {
      id: 'west',
      openingId: 'D3',
      x: [10.5, 11.6],
      z0: 6.07,
      direction: 1,
      steps: [
        { z: [6.07, 6.3], top: -0.125 },
        { z: [6.3, 6.53], top: -0.25 },
        { z: [6.53, 6.76], top: -0.375 },
      ],
    },
  ],
  window: {
    frameWidth: 0.06,
    frameDepth: 0.09,
    glassThickness: 0.02,
    mullionThreshold: 0.8,
    mullionWidth: 0.05,
    sillY: [0.92, 0.96],
    sillOverhang: 0.05,
  },
  doorModel: {
    height: 2.05,
    thickness: 0.04,
    widthReduction: 0.02,
    handleHeight: 1,
    jambWidth: 0.05,
  },
} as const)
/** Owner clarification, not measured stair geometry. */
export const OWNER_D3_CORRECTION = deepFreeze({
  source: 'docs/legacy-baseline.md:122',
  openingId: 'D3',
  xMin: 10.04,
  zEnd: 8.23,
  projection: 2.16,
  unknown: [
    'right edge',
    'landing',
    'number and size of steps',
    'heights',
  ] as const,
} as const)
export function svgToWorld(u: number, v: number): Point {
  return [(u - 58) / 100, (v - 60) / 100]
}
export function worldToSvg(x: number, z: number): Point {
  return [100 * x + 58, 100 * z + 60]
}
/** F uses upper-left and size, returned as its world-space center. */
export function svgRectToWorld(
  u: number,
  v: number,
  width: number,
  depth: number,
): Point {
  return svgToWorld(u + width / 2, v + depth / 2)
}
export function pointInFoot(x: number, z: number): boolean {
  return HOUSE_GEOMETRY.foot.some(
    (r) => x >= r.x[0] && x <= r.x[1] && z >= r.z[0] && z <= r.z[1],
  )
}
export function legacyFloorY(x: number, z: number): number {
  if (pointInFoot(x, z)) return 0
  for (const s of HOUSE_GEOMETRY.stairs) {
    const t = (z - s.z0) * s.direction
    if (x >= s.x[0] && x <= s.x[1] && t >= 0 && t <= 0.7)
      return -Math.min(0.5, (t / 0.7) * 0.5)
  }
  return -0.5
}

/** Clockwise on the x/z plan, radians around the 3D y axis. */
export function planDegreesToYaw(degrees: number) {
  return (-degrees * Math.PI) / 180
}

// Привязки владельца. Профиль ступеней оставляем по прежней модели.
const [oldEast, oldWest] = HOUSE_GEOMETRY.stairs
const { xMin, zEnd } = OWNER_D3_CORRECTION
const metres = (v: number) => Number(v.toFixed(6))
const rightEdge = metres(oldWest.x[1] + 0.5)
const shift = zEnd - oldWest.steps[oldWest.steps.length - 1].z[1]
const west = {
  ...oldWest,
  x: [xMin, rightEdge],
  status: 'preliminary',
  steps: [
    {
      z: [oldWest.z0, metres(oldWest.z0 + shift)],
      top: HOUSE_GEOMETRY.levels.floor,
    },
    ...oldWest.steps.map(({ z, top }) => ({
      z: [metres(z[0] + shift), metres(z[1] + shift)] as Range,
      top,
    })),
  ],
} as const

// Заднюю площадку той же ширины центрируем по дворовому проёму.
const yardOpening = HOUSE_GEOMETRY.openings.find((o) => o.id === oldEast.openingId)!
const center = (yardOpening.span[0] + yardOpening.span[1]) / 2
const halfWidth = (rightEdge - xMin) / 2
const reflect = (z: number) => metres(oldEast.z0 - (z - oldWest.z0))
const east = {
  ...oldEast,
  x: [metres(center - halfWidth), metres(center + halfWidth)],
  status: 'preliminary',
  steps: west.steps.map(({ z, top }) => ({
    z: [reflect(z[1]), reflect(z[0])] as Range,
    top,
  })),
} as const

export const MODEL_STAIRS = deepFreeze([east, west] as const)

// Каждый ряд — один контур без наложения боковых и прямых ступеней.
export function treadOutline(
  stair: (typeof MODEL_STAIRS)[number],
  index: number,
): Point[] {
  const [left, right] = stair.x
  const [back, front] = stair.steps[index].z
  if (index === 0)
    return [
      [left, back],
      [right, back],
      [right, front],
      [left, front],
    ]
  if (stair.id === 'east') {
    const start = stair.steps[0].z[0]
    const inner = start - front,
      outer = start - back
    const li = metres(left - inner),
      ri = metres(right + inner)
    const lo = metres(left - outer),
      ro = metres(right + outer)
    return [
      [lo, back],
      [ro, back],
      [ro, stair.z0],
      [ri, stair.z0],
      [ri, front],
      [li, front],
      [li, stair.z0],
      [lo, stair.z0],
    ]
  }
  const edge = (z: number) => metres(right + z - stair.steps[0].z[1])
  return [
    [left, back],
    [edge(back), back],
    [edge(back), stair.z0],
    [edge(front), stair.z0],
    [edge(front), front],
    [left, front],
  ]
}
