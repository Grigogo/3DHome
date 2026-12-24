import { useLoader, useThree } from '@react-three/fiber'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

const vertexShader = `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    // Remove camera translation, while retaining its rotation and projection.
    vec4 clip = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0);
    gl_Position = clip.xyww;
  }
`

const fragmentShader = `
  #include <common>
  varying vec3 vDirection;
  uniform sampler2D panorama;
  uniform vec3 tint;
  void main() {
    vec2 uv = equirectUv(normalize(vDirection));
    gl_FragColor = vec4(texture2D(panorama, uv).rgb * tint, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

/** Static sky and sunlight; the owner invalidates the shadow map on scene changes. */
export default function Daylight({
  evening,
  resolution,
}: {
  evening: boolean
  resolution: number
}) {
  const light = useRef<THREE.DirectionalLight>(null)
  const target = useMemo(() => {
    const object = new THREE.Object3D()
    object.position.set(7.15, 0, 3)
    return object
  }, [])
  const sunOffset = useMemo(
    () => new THREE.Vector3(evening ? 10 : -18, evening ? 6 : 28, 24),
    [evening],
  )
  const panorama = useLoader(HDRLoader, import.meta.env.BASE_URL + 'environment/meadow.hdr')
  panorama.mapping = THREE.EquirectangularReflectionMapping
  const scene = useThree(state => state.scene)
  useLayoutEffect(() => {
    scene.environmentIntensity = evening ? .18 : .52
  }, [scene, evening])
  const uniforms = useMemo(() => ({
    panorama: { value: panorama },
    tint: { value: evening ? new THREE.Vector3(.52,.29,.21) : new THREE.Vector3(.88,.91,.95) },
  }), [evening, panorama])

  // Three.js does not resize an existing shadow render target when mapSize changes.
  useLayoutEffect(() => {
    const shadow = light.current?.shadow
    if (
      shadow?.map &&
      (shadow.map.width !== resolution || shadow.map.height !== resolution)
    ) {
      shadow.map.dispose()
      shadow.map = null
    }
  }, [resolution])

  return (
    <>
      <primitive object={panorama} attach="environment" />
      <fog attach="fog" args={[evening ? '#f4bea0' : '#dcecf2', 35, 105]} />
      <mesh raycast={() => null} frustumCulled={false} renderOrder={1000}>
        <sphereGeometry args={[1, 32, 16]} />
        <shaderMaterial
          side={THREE.BackSide}
          depthWrite={false}
          fog={false}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          uniforms={uniforms}
        />
      </mesh>
      <hemisphereLight
        args={[
          evening ? '#a5c5f0' : '#e5f2ff',
          evening ? '#b49c8b' : '#d0b89d',
          evening ? 0.32 : 0.48,
        ]}
      />
      <primitive object={target} />
      <directionalLight
        ref={light}
        target={target}
        position={[7.15 + sunOffset.x, sunOffset.y, 3 + sunOffset.z]}
        color={evening ? '#ffd0a1' : '#fff7eb'}
        intensity={evening ? 2.1 : 3.1}
        castShadow
        shadow-mapSize={[resolution, resolution]}
        shadow-radius={resolution >= 4096 ? 3 : 1.5}
        shadow-camera-near={1}
        shadow-camera-far={75}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-bias={-0.000015}
        shadow-normalBias={0.0006}
      />
    </>
  )
}
