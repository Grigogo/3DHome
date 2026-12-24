import { expect, it } from 'vitest'
import { preset } from '../house/visibility'
import { limit, parseProject, serialize, type Variant } from './project'

const a: Variant = {
  floors:{}, project:false, furniture: [], name: 'А', selected: 'kitchen', layers: { dimensions: true, labels: false, grid: true },
  chosen: preset('house'), mode: 'house', top: 'plywood', cut: false,
  evening: false, lit: ['kitchen'], openDoors: ['D5'],
}
it('независимые варианты А → Б → А', () => {
  const b: Variant = { ...a, name: 'Б', chosen: preset('floor', 'board'),
    top: 'board', mode: 'floor', evening: true, openDoors: [], lit: [] }
  const first = serialize(a)
  expect(parseProject(first)).toEqual(a)
  expect(parseProject(serialize(b))).toEqual(b)
  expect(parseProject(first)).toEqual(a)
})
const file = JSON.parse(serialize(a))
it.each(['{', '{}', 'я'.repeat(limit / 2 + 1),
  ...[{version: 4}, {units:'cm'}, {house:'other'}, {format:'Kasiopa'}]
    .map(p => JSON.stringify({...file,...p})),
  ...[{lit:['kitchen','kitchen']}, {openDoors:['D99']}, {chosen:{}}, {mode:'constructor'},
    {cut:0}, {url:'external'}, {selected:'unknown'}, {layers:{...a.layers,grid:1}}]
    .map(p => JSON.stringify({...file,variant:{...a,...p}})),
])('отклоняет несовместимый файл %#', text => {
  expect(() => parseProject(text)).toThrow()
})

it('мигрирует Д7 и отклоняет попытку подменить мебель в старой схеме', () => {
  const v1 = {...file, version:1}
  expect(()=>parseProject(JSON.stringify(v1))).toThrow()
  const variant = {...a} as Partial<Variant>
  delete variant.floors
  delete variant.project
  expect(parseProject(JSON.stringify({...file,version:2,variant}))).toEqual(a)
  delete variant.furniture
  expect(parseProject(JSON.stringify({...v1,variant}))).toEqual(a)
})
it('сохраняет предмет и проверяет габариты, поворот, ссылки и уникальность', () => {
  const item = { id:'1', kind:'table', x:7, z:6, width:1.2, depth:.7, height:.75,
    angle:90, color:'#112233', status:'Есть' } as const
  const variant = {...a, furniture:[item]}
  expect(parseProject(serialize(variant))).toEqual(variant)
  for (const patch of [{angle:41},{width:-1},{z:null},{kind:'other'},{height:4},{color:'url(x)'}])
    expect(()=>parseProject(JSON.stringify({...file,variant:{...a,furniture:[{...item,...patch}]}}))).toThrow()
  expect(()=>serialize({...a,furniture:[item,item]})).toThrow()
})
it('сохраняет проектные полы и проверяет этапы',()=>{
  const variant={...a,project:true,floors:{bath:{kind:'tile' as const,step:3,color:'#ab1267'}}}
  expect(parseProject(serialize(variant))).toEqual(variant)
  expect(()=>serialize({...variant,floors:{bath:{...variant.floors.bath,step:4}}})).toThrow()
})
