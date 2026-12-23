import { useLayoutEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { Color, Mesh, MeshStandardMaterial } from 'three'
import { roomSources } from './lampSources'

const decimal = (value: number) => value.toFixed(5)
// Direct diffuse lighting in world space. Restrict each beam to its room,
// avoiding 35 scene-wide lights and a shader recompile after every toggle.
const beams = roomSources
  .map((room, i) => {
    const [x, X] = room.x,
      [z, Z] = room.z
    const lines = room.fixtures
      .map((f) => {
        const tint = new Color(f.color).toArray().map(decimal).join(',')
        return f.sources
          .map(
            (s) => `
   {
     vec3 d=vec3(${decimal(s.x)},${decimal(s.y)},${decimal(s.z)})-homePos;
     float dist2=max(dot(d,d),0.001);
     vec3 dir=d*inversesqrt(dist2);
     float beam=smoothstep(${f.k === 'spot' ? '0.39,0.9' : '0.03,0.72'},dir.y);
     homeLight+=vec3(${tint})*(${decimal(s.flux * 0.0075)}*beam*max(0.0,dot(homeNormal,dir))/(dist2+0.12));
     homeLight+=vec3(${tint})*(${decimal(s.flux * 0.00035)}*max(0.0,-homeNormal.y)/(dist2+0.28));
   }`,
          )
          .join('')
      })
      .join('')
    // Include the inner wall faces and the depth of the door reveals.
    return `if(homeOn[${i}]>0.5 && homePos.x>=${decimal(x - 0.155)} && homePos.x<=${decimal(X + 0.155)} && homePos.z>=${decimal(z - 0.155)} && homePos.z<=${decimal(Z + 0.155)}){${lines}}`
  })
  .join('\n')
const lighting = `
vec3 homePos=cameraPosition+geometryPosition*mat3(viewMatrix);
if(homePos.y>=-0.21 && homePos.y<=2.951){
 vec3 homeNormal=geometryNormal*mat3(viewMatrix);
 vec3 homeLight=vec3(0.);
 ${beams}
 reflectedLight.directDiffuse+=homeLight*material.diffuseColor*RECIPROCAL_PI;
}`

export function useRoomLighting(lit: string[]) {
  const { scene, invalidate } = useThree()
  const state = useMemo(
    () => ({ value: new Float32Array(roomSources.length) }),
    [],
  )
  const installed = useMemo(() => new WeakSet<MeshStandardMaterial>(), [])
  useLayoutEffect(() => {
    roomSources.forEach(
      (room, i) => (state.value[i] = Number(lit.includes(room.id))),
    )
    scene.traverse((obj) => {
      if (!(obj instanceof Mesh)) return
      const m = obj.material
      if (!(m instanceof MeshStandardMaterial) || installed.has(m)) return
      installed.add(m)
      m.onBeforeCompile = (shader) => {
        shader.uniforms.homeOn = state
        const marker = '#include <lights_fragment_begin>'
        shader.fragmentShader =
          `uniform float homeOn[${roomSources.length}];\n` +
          shader.fragmentShader.replace(marker, marker + '\n' + lighting)
      }
      m.customProgramCacheKey = () => 'house-lamps-v1'
      m.needsUpdate = true
    })
    invalidate()
  })
}
