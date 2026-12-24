import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {useSurface} from './baked'
import {
  foundationCells,
  foundationPiles,
  plinthCells,
  plinthHeight,
  FOUNDATION_BOTTOM,
  FOUNDATION_TOP,
  PILE_BOTTOM,
  PILE_RADIUS,
} from './foundationGeometry'

function strips(
  width: number,
  bottom: number,
  top: number,
  surface: 'all' | 'sides' | 'top' = 'all',
) {
  const positions: number[] = [],
    uvs: number[] = [],
    normals: number[] = []
  const face = (
    points: number[][],
    normal: number[],
    coordinates: number[][],
  ) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      positions.push(...points[i])
      normals.push(...normal)
      uvs.push(...coordinates[i])
    }
  }
  const cells = top === 0 ? plinthCells() : foundationCells(width)
  const height = (x: number, z: number) => {
    if (top === 0) return plinthHeight(x, z)
    return cells.some(({ rect: r }) => x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1]) ? top : bottom
  }
  for (const { rect } of cells) {
    const [x, X] = rect.x,
      [z, Z] = rect.z
    const midx = (x + X) / 2,
      midz = (z + Z) / 2,
      localTop = height(midx, midz),
      eps = 0.000001
    const adjacent = [
      height(x - eps, midz),
      height(X + eps, midz),
      height(midx, z - eps),
      height(midx, Z + eps),
    ]
    const xy = (a: number, b: number) => [a, (b - bottom) / 0.6],
      plan = (a: number, b: number) => [a, b]
    if (surface !== 'sides')
      face(
        [
          [x, localTop, z],
          [x, localTop, Z],
          [X, localTop, Z],
          [X, localTop, z],
        ],
        [0, 1, 0],
        [plan(x, z), plan(x, Z), plan(X, Z), plan(X, z)],
      )
    if (surface === 'top') continue
    if (top !== 0)
      face(
        [
          [x, bottom, z],
          [X, bottom, z],
          [X, bottom, Z],
          [x, bottom, Z],
        ],
        [0, -1, 0],
        [plan(x, z), plan(X, z), plan(X, Z), plan(x, Z)],
      )
    if (adjacent[0] < localTop)
      face(
        [
          [x, adjacent[0], z],
          [x, adjacent[0], Z],
          [x, localTop, Z],
          [x, localTop, z],
        ],
        [-1, 0, 0],
        [
          xy(z, adjacent[0]),
          xy(Z, adjacent[0]),
          xy(Z, localTop),
          xy(z, localTop),
        ],
      )
    if (adjacent[1] < localTop)
      face(
        [
          [X, adjacent[1], Z],
          [X, adjacent[1], z],
          [X, localTop, z],
          [X, localTop, Z],
        ],
        [1, 0, 0],
        [
          xy(Z, adjacent[1]),
          xy(z, adjacent[1]),
          xy(z, localTop),
          xy(Z, localTop),
        ],
      )
    if (adjacent[2] < localTop)
      face(
        [
          [X, adjacent[2], z],
          [x, adjacent[2], z],
          [x, localTop, z],
          [X, localTop, z],
        ],
        [0, 0, -1],
        [
          xy(X, adjacent[2]),
          xy(x, adjacent[2]),
          xy(x, localTop),
          xy(X, localTop),
        ],
      )
    if (adjacent[3] < localTop)
      face(
        [
          [x, adjacent[3], Z],
          [X, adjacent[3], Z],
          [X, localTop, Z],
          [x, localTop, Z],
        ],
        [0, 0, 1],
        [
          xy(x, adjacent[3]),
          xy(X, adjacent[3]),
          xy(X, localTop),
          xy(x, localTop),
        ],
      )
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.computeBoundingSphere()
  return g
}
export function Foundation({
  brick,
  strip,
  piles,
}: {
  brick: boolean
  strip: boolean
  piles: boolean
}) {
  const concreteMap=useSurface('concrete'),brickMap=useSurface('brick')
  const resources = useMemo(() => {
    const concrete = strips(0.4, FOUNDATION_BOTTOM, FOUNDATION_TOP),
      plinth = strips(0.3, FOUNDATION_TOP, 0, 'sides'),
      plinthTop = strips(0.3, FOUNDATION_TOP, 0, 'top')
    const parts = foundationPiles().map(([x, z]) => {
      const g = new THREE.CylinderGeometry(
        PILE_RADIUS,
        PILE_RADIUS,
        FOUNDATION_BOTTOM - PILE_BOTTOM,
        12,
        1,
        true,
      )
      g.translate(x, (FOUNDATION_BOTTOM + PILE_BOTTOM) / 2, z)
      return g
    })
    const piles = mergeGeometries(parts)
    parts.forEach((g) => g.dispose())
    return {
      concrete,
      plinth,
      plinthTop,
      piles,
    }
  }, [])
  useEffect(
    () => () => {
      resources.concrete.dispose()
      resources.plinth.dispose()
      resources.plinthTop.dispose()
      resources.piles.dispose()
    },
    [resources],
  )
  return (
    <group>
      <mesh
        visible={strip}
        geometry={resources.concrete}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial {...concreteMap} roughness={1} />
      </mesh>
      <mesh visible={piles} geometry={resources.piles} castShadow receiveShadow>
        <meshStandardMaterial {...concreteMap} roughness={1} />
      </mesh>
      <mesh
        visible={brick}
        geometry={resources.plinthTop}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial {...concreteMap} roughness={1} />
      </mesh>
      <mesh
        visible={brick}
        geometry={resources.plinth}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          {...brickMap} roughness={1}
        />
      </mesh>
    </group>
  )
}
