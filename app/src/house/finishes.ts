import { MODEL } from './model'

// Illustrative dimensions only. No installation specification is implied.
export const systems = {
  tile: { name:'Плитка', length:.6, width:.3, gap:.003, color:'#c8bbae', steps:[
    ['Плиточный клей',4,'Показываем место клеевого слоя. Совместимость с основанием не проверена.'],
    ['Плитка',9,'Каждая плитка отдельная. По краям видны подрезки, между плитками остаются швы.'],
    ['Затирка',0,'Заполняем промежутки между плитками. Высота пола не меняется.'],
  ] },
  laminate: { name:'Ламинат', length:1.28, width:.19, gap:.001, color:'#c18c59', steps:[
    ['Подложка',2,'Условный отдельный слой. Некоторые панели уже имеют встроенную подложку.'],
    ['Планки',8,'Отдельные планки со смещением стыков. Геометрия замков не моделируется.'],
  ] },
  wood: { name:'Доска', length:2.4, width:.15, gap:.001, color:'#b88454', steps:[
    ['Чистовые доски',18,'Показываем раскладку досок. Способ крепления пока не задан.'],
  ] },
  linoleum: { name:'Линолеум', length:6, width:3, gap:0, color:'#92a59c', steps:[
    ['Полотна',3,'Показываем полотна в объёме. Способ фиксации и обработка стыков не выбраны.'],
  ] },
} as const
export type Kind = keyof typeof systems
export type Finish = {kind:Kind; step:number; color:string}
export type Floors = Partial<Record<string,Finish>>
export type Room = typeof MODEL.rooms[number]
export const emptyFloors: Floors = {}
export function validFloors(value:unknown): value is Floors {
  return !!value && typeof value==='object' && !Array.isArray(value) &&
    Object.entries(value).every(([key,f])=>MODEL.rooms.some(r=>r.id===key) &&
      f && typeof f==='object' && Object.keys(f).length===3 &&
      typeof f.kind==='string' && Object.hasOwn(systems,f.kind) &&
      Number.isInteger(f.step) && f.step>=0 && f.step<=systems[f.kind as Kind].steps.length &&
      typeof f.color==='string' && /^#[0-9a-f]{6}$/i.test(f.color))
}
export function thickness(f?:Finish) {
  return f ? systems[f.kind].steps.slice(0,f.step).reduce((sum,s)=>sum+s[1],0)/1000 : 0
}
export type Piece = { x:number; z:number; w:number; d:number; y:number; h:number; layer:'base'|'face'|'joint' }
export function layout(room:Room,f:Finish):Piece[] {
  const parts:Piece[]=[]
  if (!f.step) return parts
  const spec=systems[f.kind]
  const [left,right]=room.x, [start,end]=room.z
  const base=spec.steps.length>1 ? spec.steps[0][1]/1000 : 0
  if(base) parts.push({x:left,z:start,w:right-left,d:end-start,y:0,h:base,layer:'base'})
  const h=thickness(f)-base
  if(h<.00001) return parts
  const grout=f.kind==='tile' && f.step===3
  const gap=spec.gap
  const pitch=spec.length+gap
  const joint=(x:number,z:number,w:number,d:number)=>{
    if(grout && w>1e-7 && d>1e-7) parts.push({x,z,w,d,y:base,h:h-.0006,layer:'joint'})
  }
  for(let row=0;;row++){
    const z=start+row*(spec.width+gap)
    if(z>=end-1e-7) break
    const d=Math.min(end-z,spec.width)
    joint(left,z+d,right-left,Math.min(gap,end-z-d))
    const shift=f.kind==='wood'||f.kind==='laminate' ? pitch*(row%3)/3 : 0
    for(let a=left-shift;a<right-1e-7;a+=pitch){
      const x=Math.max(left,a), w=Math.min(right,a+spec.length)-x
      if(w>1e-7) parts.push({x,z,w,d,y:base,h,layer:'face'})
      joint(x+w,z,Math.min(gap,right-x-w),d)
    }
  }
  return parts
}
export function rise(floors:Floors,x:number,z:number) {
  const room=MODEL.rooms.find(r=>x>=r.x[0] && x<=r.x[1] && z>=r.z[0] && z<=r.z[1])
  return room?thickness(floors[room.id]):0
}
