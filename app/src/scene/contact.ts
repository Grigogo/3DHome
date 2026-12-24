import { DataTexture, LinearFilter } from 'three'
import { MODEL } from '../house/model'
import { MODEL_STAIRS, type Rect } from '../house/geometry'

// Static plan distances in four channels. The shader selects only visible
// surfaces and the direction perpendicular to the face being shaded.
const width = 640,
  height = 480,
  scale = 32
export function contactMap() {
  const data = new Uint8Array(width * height * 4)
  function stamp(
    { x: [left, right], z: [front, back] }: Rect,
    channel: number,
    reach: number,
  ) {
    for (
      let j = Math.floor((front + 4 - reach) * scale);
      j < Math.ceil((back + 4 + reach) * scale);
      j++
    ) {
      const z = (j + 0.5) / scale - 4
      for (
        let i = Math.floor((left + 2 - reach) * scale);
        i < Math.ceil((right + 2 + reach) * scale);
        i++
      ) {
        const x = (i + 0.5) / scale - 2
        const distance = Math.hypot(
          Math.max(left - x, x - right, 0),
          Math.max(front - z, z - back, 0),
        )
        const k = 4 * (j * width + i) + channel
        data[k] = Math.max(
          data[k],
          Math.round(255 * Math.max(0, 1 - distance / reach) ** 2),
        )
      }
    }
  }
  for (const w of MODEL.walls) {
    const axis = w.x[1] - w.x[0] > w.z[1] - w.z[0] ? 'x' : 'z'
    const spans = MODEL.openings
      .filter((o) => o.wallId === w.id && o.kind !== 'window')
      .map((o) => o.span)
      .sort((a, b) => a[0] - b[0])
    let a = w[axis][0]
    for (const [b, next] of [...spans, [w[axis][1], 0]]) {
      stamp({ ...w, [axis]: [a, b] }, axis === 'x' ? 0 : 1, 0.42)
      a = next
    }
  }
  MODEL.foot.forEach((r) => stamp(r, 2, 0.75))
  for (const s of MODEL_STAIRS) {
    const depth = Math.abs(s.steps.at(-1)!.z[s.id === 'east' ? 0 : 1] - s.z0)
    const extra = depth - (s.steps[0].z[1] - s.steps[0].z[0])
    stamp(
      {
        x: [s.x[0] - (s.id === 'east' ? extra : 0), s.x[1] + extra],
        z: [
          s.z0 + Math.min(0, s.direction * depth),
          s.z0 + Math.max(0, s.direction * depth),
        ],
      },
      3,
      0.42,
    )
  }
  const map = new DataTexture(data, width, height)
  map.minFilter = map.magFilter = LinearFilter
  map.needsUpdate = true
  return map
}

export const contactShader = `
if(homePos.y>=-0.51 && homePos.y<=2.96){
 vec4 proximity=texture2D(homeContact,(homePos.xz+vec2(2.,4.))/vec2(20.,15.));
 proximity.a=clamp(2.*(1.-proximity.a),0.,1.);
 vec3 faceDir=abs(geometryNormal*mat3(viewMatrix));
 float shade=0.;
 if(homePos.y<-.48 && faceDir.y>.9){
   shade=.54*max(proximity.b*homeLayers.z,proximity.a*homeLayers.w);
 }else if(homePos.y>=-.055){
   float corner=max(proximity.r*faceDir.x,proximity.g*faceDir.z);
   float base=(1.-smoothstep(0.,.32,abs(homePos.y)))*homeLayers.y;
   float edge=max(proximity.r,proximity.g)*faceDir.y;
   shade=homeLayers.x*(.25*corner+.32*max(base*(1.-faceDir.y),edge*base));
 }
 reflectedLight.indirectDiffuse*=1.-shade;
 reflectedLight.directDiffuse*=1.-.27*shade;
}`
