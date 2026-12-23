import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// Metres. Shared geometries avoid rebuilding the small bevels for every switch.
const shadowGeometry = new RoundedBoxGeometry(0.089, 0.089, 0.009, 4, 0.004)
const plateGeometry = new RoundedBoxGeometry(0.088, 0.088, 0.009, 4, 0.004)
const recessGeometry = new RoundedBoxGeometry(0.071, 0.071, 0.007, 4, 0.003)
const rockerGeometry = new RoundedBoxGeometry(0.068, 0.068, 0.006, 4, 0.0025)
const indicatorGeometry = new RoundedBoxGeometry(
  0.009,
  0.0014,
  0.0003,
  3,
  0.00035,
)

export function WallSwitch({ on }: { on: boolean }) {
  const rocker = useRef<Group>(null)
  const target = on ? -0.045 : 0.045
  const initialAngle = useRef(target)
  const invalidate = useThree((state) => state.invalidate)

  useEffect(() => {
    invalidate()
  }, [on, invalidate])

  useFrame((_, delta) => {
    if (!rocker.current) return
    const current = rocker.current.rotation.x
    if (Math.abs(target - current) < 0.0001) {
      rocker.current.rotation.x = target
      return
    }
    rocker.current.rotation.x =
      current + (target - current) * (1 - Math.exp(-14 * Math.min(delta, 0.05)))
    invalidate()
  })

  return (
    <group>
      {/* A subtle contact edge remains visible even without shadow maps. */}
      <mesh
        geometry={shadowGeometry}
        scale={[1, 1, 0.055]}
        position={[0, -0.0007, 0.0004]}
      >
        <meshBasicMaterial
          color="#3e3932"
          transparent
          opacity={0.13}
          depthWrite={false}
        />
      </mesh>
      <mesh
        geometry={plateGeometry}
        position={[0, 0, 0.005]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#ebe9e2" roughness={0.7} metalness={0} />
      </mesh>
      <mesh
        geometry={recessGeometry}
        scale={[1, 1, 1 / 7]}
        position={[0, 0, 0.0098]}
      >
        <meshStandardMaterial color="#585651" roughness={0.9} />
      </mesh>
      <group
        ref={rocker}
        position={[0, 0, 0.0146]}
        rotation={[initialAngle.current, 0, 0]}
      >
        <mesh geometry={rockerGeometry} castShadow receiveShadow>
          <meshStandardMaterial
            color="#f2f0e9"
            roughness={0.63}
            metalness={0}
          />
        </mesh>
        <mesh geometry={indicatorGeometry} position={[0, -0.025, 0.00312]}>
          <meshStandardMaterial
            color={on ? '#d7d8c9' : '#b9b8b0'}
            emissive={on ? '#ffae56' : '#000000'}
            emissiveIntensity={on ? 1.2 : 0}
            roughness={0.65}
          />
        </mesh>
      </group>
    </group>
  )
}
