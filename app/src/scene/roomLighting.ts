import { lightPath, portalShader } from './lightPaths'
import { MODEL } from '../house/model'
import { useFrame } from '@react-three/fiber'
import {useContacts} from './baked'
import { contactShader } from './contact'
import type { Visibility } from '../house/visibility'
import { useLayoutEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { Color, Mesh, MeshStandardMaterial } from 'three'
import { roomSources } from './lampSources'

const decimal = (value: number) => value.toFixed(5)
// Fixed openings, dynamic switches and door uniforms.
const beams = roomSources
  .map((room, i) => {
    const path = lightPath(room)
    const lines = room.fixtures
      .map((f) => {
        const tint = new Color(f.color).toArray().map(decimal).join(',')
        return f.sources
          .map(
            (s) => `
   {
     vec3 source=vec3(${decimal(s.x)},${decimal(s.y)},${decimal(s.z)});
     float pass=local?1.:0.;
     if(!local){${path.routes}}
     vec3 d=source-homePos;
     float dist2=max(dot(d,d),0.001);
     vec3 dir=d*inversesqrt(dist2);
     float beam=smoothstep(${f.k === 'spot' ? '0.39,0.9' : '0.03,0.72'},dir.y);
     homeLight+=pass*vec3(${tint})*(${decimal(s.flux * 0.0075)}*beam*max(0.0,dot(homeNormal,dir))/(dist2+0.12));
     homeLight+=pass*vec3(${tint})*(${decimal(s.flux * 0.00035)}*max(0.0,-homeNormal.y)/(dist2+0.28));
   }`,
          )
          .join('')
      })
      .join('')
    return `if(homeOn[${i}]>0.5){bool local=${path.local};${lines}}`
  })
  .join('\n')
const lighting = `
vec3 homePos=cameraPosition+geometryPosition*mat3(viewMatrix);
if(homePos.y>=-0.51 && homePos.y<=2.951){
 vec3 homeNormal=geometryNormal*mat3(viewMatrix);
 vec3 homeLight=vec3(0.);
 ${beams}
 reflectedLight.directDiffuse+=homeLight*material.diffuseColor*RECIPROCAL_PI;
}`

export function useRoomLighting(lit: string[], visibility: Visibility, doors: readonly boolean[]) {
  const gates = useMemo(() => ({value: new Float32Array(MODEL.doors.length)}), [])
  const map=useContacts()
  const contact = useMemo(() => ({ value: map }), [map])
  const layers = useMemo(() => ({ value: new Float32Array(4) }), [])

  const { scene, invalidate } = useThree()
  const state = useMemo(
    () => ({ value: new Float32Array(roomSources.length) }),
    [],
  )
  useFrame((_, dt) => {
    doors.forEach((open,i) => {
      const target = Number(open || !visibility.doors)
      const delta = target - gates.value[i]
      if (Math.abs(delta)<.001) gates.value[i]=target
      else {
        gates.value[i] += delta*(1-Math.exp(-7*Math.min(dt,.06)))
        invalidate()
      }
    })
  })
  const installed = useMemo(() => new WeakSet<MeshStandardMaterial>(), [])
  useLayoutEffect(() => {
    layers.value.set([
      Number(visibility.blocks || visibility.finish || visibility.putty),
      Number(visibility.plywood || visibility.board),
      Number(visibility.strip),
      Number(visibility.stairs),
    ])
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
        shader.uniforms.homeDoor = gates
        shader.uniforms.homeContact = contact
        shader.uniforms.homeLayers = layers
        const marker = '#include <lights_fragment_begin>'
        shader.fragmentShader =
          `${portalShader}
          uniform float homeDoor[${MODEL.doors.length}];
          uniform sampler2D homeContact; uniform vec4 homeLayers; uniform float homeOn[${roomSources.length}];\n` +
          shader.fragmentShader
            .replace(marker, marker + '\n' + lighting)
            .replace(
              '#include <lights_fragment_end>',
              '#include <lights_fragment_end>\n' + contactShader,
            )
      }
      m.customProgramCacheKey = () => 'house-lamps-v2'
      m.needsUpdate = true
    })
    invalidate()
  })
}
