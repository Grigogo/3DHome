import { fixtures } from './lampSources'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
const bar = new RoundedBoxGeometry(1, 1, 1, 2, 0.09)
export function Fixture({
  lamp: f,
  on,
}: {
  lamp: (typeof fixtures)[number]
  on: boolean
}) {
  const { depth: h, radius: r } = f
  const diffuser = (
    <meshStandardMaterial
      color="#e5e2d8"
      emissive={f.color}
      emissiveIntensity={on ? 3.6 : 0}
      roughness={0.42}
    />
  )
  const housing = (
    <meshStandardMaterial color="#edece6" roughness={0.38} metalness={0.1} />
  )
  if (f.k === 'lin')
    return (
      <>
        <mesh
          geometry={bar}
          scale={[f.len!, h - 0.012, 0.115]}
          position={[0, -(h - 0.012) / 2, 0]}
        >
          {housing}
        </mesh>
        <mesh
          geometry={bar}
          scale={[f.len! - 0.02, 0.014, 0.098]}
          position={[0, -h + 0.007, 0]}
        >
          {diffuser}
        </mesh>
      </>
    )
  return (
    <>
      <mesh position={[0, -0.005, 0]}>
        <cylinderGeometry args={[r * 0.92, r * 0.95, 0.01, 40]} />
        <meshStandardMaterial color="#56534e" />
      </mesh>
      <mesh position={[0, -h / 2, 0]}>
        <cylinderGeometry args={[r, r, h - 0.012, 48]} />
        {housing}
      </mesh>
      <mesh position={[0, -h + 0.006, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[r - 0.006, 0.006, 8, 48]} />
        {housing}
      </mesh>
      <mesh position={[0, -h + 0.004, 0]}>
        <cylinderGeometry args={[r - 0.01, r - 0.012, 0.008, 48]} />
        {diffuser}
      </mesh>
    </>
  )
}
