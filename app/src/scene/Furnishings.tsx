import { rise, type Floors } from '../house/finishes'
import type { Item } from '../catalog'

function Shape({item}: {item: Item}) {
  const {kind,color} = item
  const box = (x:number,y:number,z:number,w:number,h:number,d:number,c=color) =>
    <mesh castShadow receiveShadow position={[x,y,z]}>
      <boxGeometry args={[w,h,d]} />
      <meshStandardMaterial color={c} />
    </mesh>
  if (kind==='table'||kind==='chair') {
    const chair = kind==='chair', h = chair?.46:.91, t=chair?.1:.065
    return <>
      {box(0,h+.045,0,1,.09,1)}
      {chair && box(0,.775,-.445,1,.45,.11)}
      {[-.41,.41].flatMap(x=>[-.41,.41].map(z=>
        <group key={x+','+z}>{box(x,h/2,z,t,h,t,'#674936')}</group>))}
    </>
  }
  if (kind==='bed') return <>
    {box(0,.18,0,1,.36,1)}
    {box(0,.68,-.47,1,.64,.06)}
    {box(0,.47,.03,.98,.22,.94,'#e1ded3')}
    {box(0,.63,-.29,.85,.1,.2,'#fffaf1')}
    {box(0,.6,.17,.99,.06,.65)}
  </>
  if (kind==='sofa') return <>
    {box(0,.23,0,1,.46,1)}
    {box(0,.73,-.39,1,.54,.22)}
    {box(-.45,.59,.11,.1,.26,.78)}
    {box(.45,.59,.11,.1,.26,.78)}
  </>
  return <>
    {box(0,.5,-.025,1,1,.95)}
    {kind==='washer' ? <mesh position={[0,.44,.475]} rotation-x={Math.PI/2}>
      <cylinderGeometry args={[.32,.32,.05,32]}/>
      <meshStandardMaterial color="#34474d"/>
    </mesh> : <>
      {box(0,.5,.459,1,1,.018)}
      {kind==='fridge'?box(0,.34,.47,1,.013,.004,'#454749'):box(0,.5,.47,.012,1,.004,'#454749')}
      {box(kind==='fridge'?-.4:.04,.54,.484,.035,.23,.032,'#545954')}
    </>}
  </>
}

export function Furnishings({items,floors}: {items: Item[]; floors:Floors}) {
  return items.map(i=><group key={i.id} position={[i.x,rise(floors,i.x,i.z),i.z]} rotation-y={-i.angle*Math.PI/180}
    scale={[i.width,i.height,i.depth]}><Shape item={i}/></group>)
}
