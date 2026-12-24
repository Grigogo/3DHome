import {useSurface} from './baked'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Two equal-pitch hip roofs; their upper envelope forms the valley.
const EAVE = 3.04,
  PITCH = 0.45
const outline: [number, number][] = [
  [-0.6, -0.6],
  [14.9, -0.6],
  [14.9, 6.67],
  [10.64, 6.67],
  [10.64, 8.83],
  [-0.6, 8.83],
]
const wall: [number, number][] = [
  [0, 0],
  [14.3, 0],
  [14.3, 6.07],
  [10.04, 6.07],
  [10.04, 8.23],
  [0, 8.23],
]
export function roofGeometry() {
  // Exact plane intersections. D-I is the valley at the re-entrant corner.
  const points = [
    ...outline,
    [4.115, 4.115],
    [5.925, 4.115],
    [7.005, 3.035],
    [11.265, 3.035],
  ]
  const rise = [0, 0, 0, 0, 0, 0, 4.715, 4.715, 3.635, 3.635]
  const faces = [
    [0, 1, 9, 8, 7, 6],
    [1, 2, 9],
    [2, 3, 8, 9],
    [3, 4, 7, 8],
    [4, 5, 6, 7],
    [5, 0, 6],
  ]
  const p: number[] = [],
    uv: number[] = []
  faces.forEach((face, i) => {
    const contour = face.map((k) => new THREE.Vector2(...points[k]))
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
      for (const j of [a, c, b]) {
        const k = face[j],
          [x, z] = points[k]
        p.push(x, EAVE + PITCH * rise[k], z)
        uv.push(
          (i % 2 ? z : x) / 0.183,
          (rise[k] * Math.hypot(1, PITCH)) / 0.35,
        )
      }
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}
export function soffitGeometry() {
  const boards: THREE.BufferGeometry[] = []
  // Corresponding outline and wall corners define 45° mitres.
  outline.forEach(([x, z], i) => {
    const next = (i + 1) % outline.length
    const [endX, endZ] = outline[next]
    const [wallX, wallZ] = wall[i]
    const [wallEndX, wallEndZ] = wall[next]
    const length = Math.hypot(endX - x, endZ - z)
    const dx = (endX - x) / length,
      dz = (endZ - z) / length
    for (let row = 0; row < 6; row++) {
      const t0 = row / 6,
        t1 = (row + 1) / 6
      const corner = (outer: number, inner: number, t: number) =>
        outer + (inner - outer) * t
      const shape = new THREE.Shape([
        new THREE.Vector2(corner(x, wallX, t0), -corner(z, wallZ, t0)),
        new THREE.Vector2(
          corner(endX, wallEndX, t0),
          -corner(endZ, wallEndZ, t0),
        ),
        new THREE.Vector2(
          corner(endX, wallEndX, t1),
          -corner(endZ, wallEndZ, t1),
        ),
        new THREE.Vector2(corner(x, wallX, t1), -corner(z, wallZ, t1)),
      ])
      const board = new THREE.ExtrudeGeometry(shape, {
        depth: 0.021,
        bevelEnabled: true,
        bevelThickness: 0.002,
        bevelSize: 0.002,
        bevelOffset: -0.002,
        bevelSegments: 1,
      })
      board.rotateX(-Math.PI / 2)
      board.translate(0, 2.927, 0)
      const positions = board.getAttribute('position')
      const colors = new Float32Array(positions.count * 3)
      const uv = board.getAttribute('uv')
      for (let j = 0; j < positions.count; j++) {
        const px = positions.getX(j) - x,
          pz = positions.getZ(j) - z
        const along = px * dx + pz * dz,
          across = -px * dz + pz * dx
        uv.setXY(
          j,
          along / 4.8 + row * 0.373,
          (((row + 3 * i) % 8) + (across - row * 0.1) * 10) / 8,
        )
        const face = Math.abs(board.attributes.normal.getY(j)) > 0.99
        colors.fill(face ? 1 : 0.22, j * 3, j * 3 + 3)
      }
      board.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      boards.push(board)
    }
  })
  const merged = mergeGeometries(boards)!
  boards.forEach((board) => board.dispose())
  return merged
}
function trim(
  a: [number, number, number],
  b: [number, number, number],
  radius: number,
) {
  const start = new THREE.Vector3(...a),
    end = new THREE.Vector3(...b),
    dir = end.clone().sub(start)
  const g = new THREE.CylinderGeometry(radius, radius, dir.length(), 8)
  g.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.normalize(),
    ),
  )
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
  return g
}
export function Roof({
  roofVisible,
  soffitVisible,
}: {
  roofVisible: boolean
  soffitVisible: boolean
}) {
  const roof = useMemo(roofGeometry, []),
    soffit = useMemo(soffitGeometry, [])
  const metal=useSurface('metal'),wood=useSurface('pine')
  const trims = useMemo(() => {
    const segments: [[number, number, number], [number, number, number]][] =
      outline.map(([x, z], i) => {
        const [nx, nz] = outline[(i + 1) % outline.length]
        return [
          [x, EAVE, z],
          [nx, EAVE, nz],
        ]
      })
    segments.push(
      [
        [5.925, 5.162, 4.115],
        [7.005, 4.676, 3.035],
      ],
      [
        [4.115, 5.162, 4.115],
        [5.925, 5.162, 4.115],
      ],
      [
        [10.64, 3.04, 8.83],
        [5.925, 5.162, 4.115],
      ],
      [
        [-0.6, 3.04, 8.83],
        [4.115, 5.162, 4.115],
      ],
      [
        [14.9, 3.04, -0.6],
        [11.265, 4.676, 3.035],
      ],
      [
        [14.9, 3.04, 6.67],
        [11.265, 4.676, 3.035],
      ],
      [
        [11.265, 4.676, 3.035],
        [7.005, 4.676, 3.035],
      ],
      [
        [10.64, 3.04, 6.67],
        [7.005, 4.676, 3.035],
      ],
      [
        [-0.6, 3.04, -0.6],
        [4.115, 5.162, 4.115],
      ],
    )
    return segments.map(([a, b], i) =>
      trim(a, b, i < outline.length ? 0.035 : 0.055),
    )
  }, [])
  useEffect(
    () => () => {
      roof.dispose()
      soffit.dispose()
      trims.forEach((g) => g.dispose())
    },
    [roof, soffit, trims],
  )
  return (
    <group onClick={(event) => event.stopPropagation()}>
      {roofVisible && (
        <mesh geometry={roof} castShadow receiveShadow>
          <meshStandardMaterial
            {...metal}
            metalness={0.25}
            color="#d5bfc4"
            normalScale={[.58,.58]}
            roughness={1}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
      {soffitVisible && (
        <mesh geometry={soffit} castShadow receiveShadow>
          <meshStandardMaterial
            {...wood}
            vertexColors
            emissive="#392612"
            roughness={0.9}
          />
        </mesh>
      )}
      {roofVisible &&
        outline.map(([x, z], i) => {
          const [u, v] = outline[(i + 1) % outline.length]
          return (
            <mesh
              key={'edge' + i}
              position={[(x + u) / 2, 2.992, (z + v) / 2]}
              castShadow
              receiveShadow
            >
              <boxGeometry
                args={[
                  Math.abs(x - u) || 0.025,
                  0.14,
                  Math.abs(z - v) || 0.025,
                ]}
              />
              <meshStandardMaterial color="#762731" roughness={0.57} />
            </mesh>
          )
        })}
      {roofVisible &&
        trims.map((geometry, i) => (
          <mesh key={i} geometry={geometry} castShadow>
            <meshStandardMaterial
              color="#792a32"
              metalness={0.38}
              roughness={0.48}
            />
          </mesh>
        ))}
    </group>
  )
}
