import { useRef, useState, type PointerEvent } from 'react'
import { catalog, fits, maxItems, overlaps, roomAt, statuses, type Item, type Kind } from './catalog'
import { MODEL } from './house/model'

export function useFurniture(room: string, choose: (id:string)=>void) {
  const [items, set] = useState<Item[]>([])
  const [id, select] = useState('')
  const [snap, toggle] = useState(true)
  const [kind, pick] = useState<Kind>('table')
  const past = useRef<Item[][]>([]), future = useRef<Item[][]>([])
  const current = items.find(i => i.id === id)
  function focus(i?: Item) {
    select(i?.id ?? '')
    const r = i && roomAt(i)
    if (r) choose(r.id)
  }
  function commit(next: Item[], before = items) {
    past.current = [...past.current.slice(-39),before]
    future.current = []
    set(next)
  }
  function history(back: boolean) {
    const [from,to] = back ? [past,future] : [future,past]
    const next = from.current.pop()
    if (!next) return
    to.current.push(items)
    set(next)
    focus(next.find(i => i.id === id))
  }
  function update(change: Partial<Item>) {
    if (!current) return
    const next = {...current,...change}
    commit(items.map(i => i.id === id ? next : i))
    focus(next)
  }
  function add(copy?: Item) {
    if (items.length >= maxItems) return
    const r = MODEL.rooms.find(r => r.id === room)!
    const [,width,depth,height,color] = catalog[kind]
    const item: Item = {
      kind,width,depth,height,color,angle:0,status:'Планируется',...copy,
      id: crypto.getRandomValues(new Uint32Array(4)).join("-"),
      x: copy ? Math.min(15,copy.x+.2) : (r.x[0]+r.x[1])/2,
      z: copy ? Math.min(15,copy.z+.2) : (r.z[0]+r.z[1])/2,
    }
    commit([...items,item])
    focus(item)
  }
  function reset(next: Item[]) {
    past.current = []
    future.current = []
    set(next)
    select('')
  }
  return {items,current,focus,add,update,kind,pick,snap,toggle,reset,set,commit,history,
    undo:!!past.current.length,redo:!!future.current.length}
}

type Editor = ReturnType<typeof useFurniture>
function point(e: PointerEvent<SVGGElement>) {
  const inverse = e.currentTarget.ownerSVGElement!.getScreenCTM()!.inverse()
  const p = new DOMPoint(e.clientX,e.clientY).matrixTransform(inverse)
  return {x:p.x/100,z:p.y/100}
}
export function Symbols({editor:f}: {editor:Editor}) {
  const drag = useRef<{start:ReturnType<typeof point>, before:Item[], item:Item, pointer:number} | undefined>(undefined)
  return f.items.map(i => {
    const active = f.current === i
    const w = i.width*100, d = i.depth*100
    const bad = !fits(i) || overlaps(i,f.items)
    return <g key={i.id} data-item={i.id} style={{cursor:'move'}}
      transform={`translate(${i.x*100} ${i.z*100}) rotate(${i.angle})`}
      onPointerDown={e => {
        if (e.button !== 0 || drag.current) return
        e.stopPropagation()
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = {start:point(e),before:f.items,item:i,pointer:e.pointerId}
        f.focus(i)
      }}
      onPointerMove={e => {
        const a = drag.current
        if (!a || a.pointer !== e.pointerId || a.item.id !== i.id) return
        const p = point(e)
        const n = f.snap ? 20 : 1000
        const round = (v:number) => Math.min(15,Math.max(-2,Math.round(v*n)/n))
        const next = {...i,x:round(a.item.x+p.x-a.start.x),z:round(a.item.z+p.z-a.start.z)}
        f.set(a.before.map(j => j.id === i.id ? next : j))
      }}
      onPointerUp={e => {
        const a = drag.current
        if (!a || a.pointer !== e.pointerId) return
        drag.current = undefined
        if (a.item.x !== i.x || a.item.z !== i.z) f.commit(f.items,a.before)
        f.focus(i)
      }}
      onLostPointerCapture={e => {
        if (drag.current?.pointer === e.pointerId) {
          f.set(drag.current.before)
          drag.current = undefined
        }
      }}>
      <rect x={-w/2} y={-d/2} width={w} height={d} rx={3} fill={i.color}
        stroke={bad?'#ba2230':active?'#ed480c':'#364743'} strokeWidth={active?4:2}/>
      <path d="M-6 0L0 6L6 0" transform={`translate(0 ${d/2-9})`} fill="none" stroke="#fff" strokeWidth={2}/>
      <text fontSize={Math.min(15,w/catalog[i.kind][0].length*1.5,d*.38)} fill="white"
        stroke="#27342f" strokeWidth="2" paintOrder="stroke" y="3">{catalog[i.kind][0]}</text>
    </g>
  })
}

export function Panel({editor:f, room, show}: {editor:Editor, room:string, show:()=>void}) {
  const i = f.current
  const full = f.items.length >= maxItems
  return <section className="furn">
    <h2>Мебель · {f.items.length}</h2>
    <div><select aria-label="Тип мебели" value={f.kind} onChange={e=>f.pick(e.target.value as Kind)}>
      {Object.entries(catalog).map(([k,[name]])=><option key={k} value={k}>{name}</option>)}
    </select><button disabled={full} onClick={()=>f.add()}>Добавить</button></div>
    <small>{full?'Достигнут лимит предметов':room}</small>
    {!!f.items.length && <>
      <select aria-label="Выбранный предмет" value={i?.id ?? ''} onChange={e=>f.focus(f.items.find(j=>j.id===e.target.value))}>
        <option value="">Выберите предмет</option>
        {f.items.map((j,n)=><option key={j.id} value={j.id}>{n+1}. {catalog[j.kind][0]} · {roomAt(j)?.name ?? 'Вне комнаты'}</option>)}
      </select>
      <label><input type="checkbox" checked={f.snap} onChange={()=>f.toggle(!f.snap)}/> Привязка 5 см</label>
    </>}
    {i && <>
      <button onClick={show}>Показать в 3D</button>
      <div className="furn-size">{(['width','depth','height'] as const).map((key,n)=>
        <label key={key}>{['Ширина','Глубина','Высота'][n]}, см
          <input key={i.id+i[key]} type="number" min={10} max={key==='height'?295:500} step="any"
            defaultValue={+(i[key]*100).toFixed(3)}
            onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}
            onBlur={e=>{
              const t=e.target
              if(t.value && t.validity.valid && t.valueAsNumber/100 !== i[key]) f.update({[key]:t.valueAsNumber/100})
              else t.value=String(+(i[key]*100).toFixed(3))
            }}/>
        </label>)}</div>
      <div><input type="color" aria-label="Цвет мебели" value={i.color} onChange={e=>f.update({color:e.target.value})}/>
        <select aria-label="Статус мебели" value={i.status} onChange={e=>f.update({status:e.target.value as Item['status']})}>
          {statuses.map(s=><option key={s}>{s}</option>)}
        </select></div>
      {(!fits(i)||overlaps(i,f.items)) && <strong role="status">{!fits(i)?'Выходит за границы комнаты':'Пересечение с мебелью'}</strong>}
      <div><button onClick={()=>f.update({angle:(i.angle+90)%360})}>Повернуть · {i.angle}°</button>
        <button disabled={full} onClick={()=>f.add(i)}>Копия</button>
        <button onClick={()=>{f.commit(f.items.filter(j=>j!==i));f.focus()}}>Удалить</button></div>
    </>}
    {(f.undo||f.redo) && <div><button disabled={!f.undo} onClick={()=>f.history(true)}>Отменить</button>
      <button disabled={!f.redo} onClick={()=>f.history(false)}>Повторить</button></div>}
  </section>
}
