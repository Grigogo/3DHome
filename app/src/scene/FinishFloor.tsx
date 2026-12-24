import { useEffect, useMemo } from 'react'
import { BoxGeometry, BufferAttribute } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { layout, type Finish, type Piece, type Room } from '../house/finishes'
import { useSurface } from './baked'

function batch(parts: Piece[]) {
  const boxes=parts.map(({x,z,w,d,y,h,layer},i)=>{
    const box=new BoxGeometry(w,h,d)
    const {position:p,uv}=box.attributes
    const shade=layer==='face'? .94+.06*Math.sin(i*39.73):1
    box.setAttribute('color',new BufferAttribute(new Float32Array(p.count*3).fill(shade),3))
    for(let j=0;j<p.count;j++)
      uv.setXY(j,p.getX(j)/1.8+i*.381,(p.getZ(j)+p.getY(j))/.72+i*.179)
    box.translate(x+w/2,y+h/2,z+d/2)
    return box
  })
  const merged=mergeGeometries(boxes)
  boxes.forEach(b=>b.dispose())
  return merged
}

export function FinishFloor({room,finish}:{room:Room;finish:Finish}) {
  const {kind,color,step}=finish
  const wood=useSurface('pine')
  const mineral=useSurface('concrete')
  const groups=useMemo(()=>{
    const pieces=layout(room,{kind,step,color:''})
    return (['base','face','joint'] as const).flatMap(layer=>{
      const parts=pieces.filter(p=>p.layer===layer)
      return parts.length?[{layer,geometry:batch(parts)}]:[]
    })
  },[room,kind,step])
  useEffect(()=>()=>groups.forEach(g=>g.geometry.dispose()),[groups])
  return groups.map(({layer,geometry})=>{
    const face=layer==='face'
    const timber=face && (kind==='wood'||kind==='laminate')
    const tint=face?color:layer==='joint'?'#f4eee3':kind==='tile'?'#77726a':'#99b5b2'
    return <mesh key={layer} geometry={geometry} receiveShadow castShadow>
      <meshStandardMaterial {...(timber?wood:face?{normalMap:mineral.normalMap}:mineral)}
        vertexColors color={tint} roughness={face?.55:.95}
        normalScale={face?[.18,.18]:[.65,.65]}/>
    </mesh>
  })
}
