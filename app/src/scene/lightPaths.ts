import { MODEL } from '../house/model'

type Room = typeof MODEL.rooms[number]
const n = (v:number) => v.toFixed(5)
function inside(r:Room) {
  return 'homeInside(homePos.xz,vec4('+[...r.x,...r.z].map(n).join(',')+'))'
}

// Infer neighbours using wall faces, including the thin D8 partition.
export function paths(room:Room) {
  return MODEL.openings.flatMap(o => {
    const axis = o.axis==='x'?'z':'x'
    const faces = MODEL.walls.find(w=>w.id===o.wallId)![axis]
    const mid = (o.span[0]+o.span[1])/2
    const sides = faces.map((face,i)=>MODEL.rooms.find(r=>
      Math.abs(r[axis][1-i]-face)<.001 && mid>r[o.axis][0] && mid<r[o.axis][1]))
    const side = sides.findIndex(r=>r?.id===room.id)
    if (side<0) return []
    return [{o,axis,mid,near:faces[side],far:faces[1-side],target:sides[1-side]}]
  })
}

export function lightPath(room:Room) {
  const routes = paths(room).map(({o,axis,mid,near,far,target})=>{
    const door = MODEL.doors.findIndex(d=>d.openingId===o.id)
    const gate = door<0?'1.0':'homeDoor['+door+']'
    const p = 'homePos.'+axis
    const sign = far>near?'>=':'<='
    const dest = target?'('+p+(far>near?'<=':'>=')+n(far)+' || '+inside(target)+')':'true'
    const hole = [mid,(o.span[1]-o.span[0])/2,near,far].map(n).join(',')
    const sw = axis==='z'?'xyz':'zyx'
    return 'if('+p+sign+n(near)+' && '+dest+') pass=max(pass,homePortal(homePos.'+
      sw+',source.'+sw+',vec4('+hole+'),vec2('+o.y.map(n).join(',')+'),'+
      (o.kind==='passage')+','+gate+'));'
  })
  return {local:inside(room),routes:routes.join('\n')}
}

// Test both faces of the opening. Penumbra increases beyond the reveal.
export const portalShader = `
bool homeInside(vec2 p,vec4 r){
  return p.x>=r.x-.012 && p.x<=r.y+.012 && p.y>=r.z-.012 && p.y<=r.w+.012;
}
float homeEdge(vec2 q,vec4 hole,vec2 h,bool arch){
  float x=abs(q.x-hole.x);
  float upper=h.y-q.y;
  if(arch) upper=hole.y-length(vec2(x,max(0.,q.y-h.y+hole.y)));
  return min(hole.y-x,min(upper,q.y-h.x+.012));
}
float homePortal(vec3 p,vec3 src,vec4 hole,vec2 h,bool arch,float gate){
  vec2 t=clamp((hole.zw-src.z)/(p.z-src.z),0.,1.);
  vec2 a=mix(src.xy,p.xy,t.x), b=mix(src.xy,p.xy,t.y);
  float edge=min(homeEdge(a,hole,h,arch),homeEdge(b,hole,h,arch));
  float travel=length(p-src)*(1.-t.y);
  float blur=min(.24,.012+.055*travel);
  float opening=mix(1.,gate,smoothstep(-.02,.02,abs(p.z-hole.z)-abs(hole.w-hole.z)*.5));
  return opening*smoothstep(-blur,blur,edge)*(1.-smoothstep(4.,7.,travel));
}
`
