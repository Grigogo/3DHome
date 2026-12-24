import { expect, it } from 'vitest'
import { MODEL } from './model'
import { layout, systems, thickness, type Kind } from './finishes'

it('замыкает швы без дополнительной высоты и без выхода за комнату',()=>{
  for(const room of MODEL.rooms){
    const tile={kind:'tile' as const,step:3,color:'#ffffff'}
    const parts=layout(room,tile)
    const area=(room.x[1]-room.x[0])*(room.z[1]-room.z[0])
    expect(parts.filter(p=>p.layer!=='base').reduce((sum,p)=>sum+p.w*p.d,0)).toBeCloseTo(area,7)
    expect(thickness(tile)).toBe(thickness({...tile,step:2}))
    expect(layout(room,{...tile,step:2}).some(p=>p.layer==='joint')).toBe(false)
    for(const kind of Object.keys(systems) as Kind[]){
      const f={...tile,kind,step:systems[kind].steps.length}
      expect(layout(room,f).every(p=>p.x>=room.x[0] && p.z>=room.z[0] &&
        p.x+p.w<=room.x[1]+1e-7 && p.z+p.d<=room.z[1]+1e-7 &&
        p.w>0 && p.d>0 && p.h>0 && p.y+p.h<=thickness(f)+1e-7)).toBe(true)
    }
  }
})
