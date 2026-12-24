import { systems, thickness, type Finish, type Kind, type Room } from './house/finishes'

export function FinishPanel({room,finish,change,project,toggle,inspect}:{
  room:Room;finish?:Finish;change:(f?:Finish)=>void;project:boolean
  toggle:(value:boolean)=>void;inspect:()=>void
}) {
  const spec=finish && systems[finish.kind]
  const step=finish?.step??0
  const current=spec?.steps[step-1]
  return <section className="finish-panel">
    <h2>Пол · {room.name}</h2>
    <div className="floor-pair">
      <button aria-pressed={!project} onClick={()=>toggle(false)}>Сейчас</button>
      <button aria-pressed={project} onClick={()=>toggle(true)}>Проект</button>
    </div>
    <select aria-label="Покрытие пола" value={finish?.kind??''} onChange={e=>{
      const kind=e.target.value as Kind
      change(kind?{kind,step:1,color:systems[kind].color}:undefined)
    }}>
      <option value="">Без нового покрытия</option>
      {Object.entries(systems).map(([id,s])=><option key={id} value={id}>{s.name}</option>)}
    </select>
    {finish && spec && project && <>
      <div className="floor-pair">
        <button onClick={inspect}>Приблизить пол</button>
        <input type="color" aria-label="Цвет покрытия" value={finish.color} onChange={e=>change({...finish,color:e.target.value})}/>
      </div>
      <strong>Этап {step} из {spec.steps.length} · +{Math.round(thickness(finish)*1000)} мм</strong>
      <div className="floor-section" aria-label="Условный разрез пола" role="img">
        {step>0 && spec.steps.length>1 && <div style={{height:spec.steps[0][1]*3,background:finish.kind==='tile'?'#80786e':'#89abaa'}}/>}
        {step>=(spec.steps.length>1?2:1) && <div style={{height:(spec.steps[1] ?? spec.steps[0])[1]*3,
          display:'flex',gap:finish.kind==='tile'?5:1,background:step===3?'#f5efe3':'#625b52'}}>
          {[0,1,2].map(k=><div key={k} style={{flex:1,background:finish.color,
            boxShadow:'inset 0 2px #ffffff50, inset 0 -2px #0002',borderRadius:'2px 2px 0 0'}}/>)}
        </div>}
      </div>
      {['Основание',...spec.steps.map(([name,mm])=>name+(mm?' · '+mm+' мм':''))].map((label,i)=>
        <button key={i} className="floor-stage" aria-pressed={i===step} onClick={()=>change({...finish,step:i})}>
          <b>{i<step?'✓':i}</b>{label}
        </button>)}
      <p>{current?.[2]??'Исходный уровень пола. Состав подготовки основания не подтверждён.'}</p>
      <div className="floor-pair">
        <button disabled={!step} onClick={()=>change({...finish,step:step-1})}>Назад</button>
        <button disabled={step===spec.steps.length} onClick={()=>change({...finish,step:step+1})}>Дальше</button>
      </div>
      <small>Макет, не инструкция по монтажу. Толщины условные. Подготовка основания и гидроизоляция требуют проверки.</small>
    </>}
    {!project && <p>Показана исходная модель. Выбор покрытия откроет проект.</p>}
  </section>
}
