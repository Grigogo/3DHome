import { HOUSE_GEOMETRY, type Opening, type Wall } from '../house/geometry'

export interface WallPart {
  wallId: string
  x: readonly [number, number]
  z: readonly [number, number]
  y: readonly [number, number]
}

export function splitWall(
  wall: Wall,
  openings: readonly Opening[],
  top = wall.y[1],
): WallPart[] {
  const relevant = openings.filter((o) => o.wallId === wall.id)
  const axis =
    relevant[0]?.axis ??
    (wall.x[1] - wall.x[0] >= wall.z[1] - wall.z[0] ? 'x' : 'z')
  const span = wall[axis],
    ceiling = Math.min(top, wall.y[1])
  if (ceiling <= wall.y[0]) return []
  const cuts = [span[0], span[1], ...relevant.flatMap((o) => o.span)]
    .filter((n) => n >= span[0] && n <= span[1])
    .sort((a, b) => a - b)
    .filter((n, i, arr) => i === 0 || n !== arr[i - 1])
  const parts: WallPart[] = []
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i],
      b = cuts[i + 1]
    const blocked = relevant
      .filter((o) => o.span[0] < b && o.span[1] > a)
      .map(
        (o) =>
          [Math.max(wall.y[0], o.y[0]), Math.min(ceiling, o.y[1])] as const,
      )
      .filter(([low, high]) => high > low)
      .sort((a, b) => a[0] - b[0])
    let y = wall.y[0]
    const add = (low: number, high: number) => {
      if (high > low)
        parts.push({
          wallId: wall.id,
          x: axis === 'x' ? [a, b] : wall.x,
          z: axis === 'z' ? [a, b] : wall.z,
          y: [low, high],
        })
    }
    for (const [low, high] of blocked) {
      add(y, low)
      y = Math.max(y, high)
    }
    add(y, ceiling)
  }
  return parts
}
export function wallParts(cut: boolean): WallPart[] {
  return HOUSE_GEOMETRY.walls.flatMap((wall) =>
    splitWall(wall, HOUSE_GEOMETRY.openings, cut ? 1.2 : wall.y[1]),
  )
}
