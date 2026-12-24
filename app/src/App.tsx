import { FinishPanel } from './FinishPanel'
import { emptyFloors, type Floors } from './house/finishes'
import { useFurniture, Panel, Symbols } from './Furniture'
import { Files } from './io/Files'
import { useEffect, useMemo, lazy, Suspense, useRef, useState } from 'react'
import {
  Sun,
  Sunset,
  Orbit,
  Plane,
  PersonStanding,
  Lightbulb,
  Armchair,
  Bath,
  Box,
  Map,
  BedDouble,
  Blocks,
  ChevronDown,
  CookingPot,
  DoorOpen,
  Download,
  Grid2x2,
  Eye,
  EyeOff,
  RotateCcw,
  Heater,
  Layers,
  Maximize,
  Minus,
  Plus,
  Ruler,
  Shirt,
  Footprints,
  Scan,
  Type,
  X,
} from 'lucide-react'
import type { Door } from './house/geometry'
import {
  MODEL as home,
  type Mode,
  type View,
  type FloorLayer,
  floorLayers,
  materials,
} from './house/model'
import { angles, views, modes } from './house/views'
import { Plan, fmt, length } from './Plan'
import { SceneBoundary } from './SceneBoundary'
import {
  floorPreset,
  layerGroups,
  preset,
  type LayerId,
} from './house/visibility'
const HouseScene = lazy(() => import('./scene/HouseScene'))

const icons: Record<string, typeof Armchair> = {
  kitchen: CookingPot,
  children: Blocks,
  bedroom: BedDouble,
  corridor: Footprints,
  wardrobe: Shirt,
  bath: Bath,
  cold: DoorOpen,
  boiler: Heater,
}
const tools = [
  ['dimensions', 'Размеры', Ruler],
  ['labels', 'Подписи', Type],
  ['grid', 'Сетка', Grid2x2],
] as const
export function App() {
  const planRef = useRef<HTMLDivElement>(null)
  function exportPlan() {
    const svg = planRef
      .current!.querySelector('svg.plan')!
      .cloneNode(true) as SVGSVGElement
    svg.setAttribute('font-family', 'Manrope, Arial, sans-serif')
    svg.setAttribute('width', '1674')
    svg.setAttribute('height', '1250')
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg)], {
        type: 'image/svg+xml',
      }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = 'План первого этажа.svg'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 10000)
  }
  const [selected, choose] = useState('kitchen')
  const [floors,setFloors] = useState<Floors>({})
  const [project,setProject] = useState(false)
  const [inspect,setInspect] = useState('')
  const activeFloors = project ? floors : emptyFloors
  const furniture = useFurniture(selected, choose)
  function selectRoom(id: string) { furniture.focus(); choose(id) }
  const [layers, setLayers] = useState({
    dimensions: true,
    labels: true,
    grid: true,
  })
  const [open, setOpen] = useState(false)
  const [navigation, setNavigation] = useState<'orbit' | 'fly' | 'walk'>(
    'orbit',
  )
  const viewRef = useRef<HTMLDivElement>(null)
  const [locked, setLocked] = useState(false)
  const [action, setAction] = useState('')
  function captureMouse() {
    const canvas = viewRef.current?.querySelector('canvas')
    if (!canvas) return
    canvas.tabIndex = -1
    canvas.focus({ preventScroll: true })
    if (!canvas.requestPointerLock) return
    try {
      canvas.requestPointerLock()?.catch(() => setLocked(false))
    } catch {
      setLocked(false)
    }
  }
  useEffect(() => {
    const sync = () =>
      setLocked(
        !!document.pointerLockElement &&
          document.pointerLockElement ===
            viewRef.current?.querySelector('canvas'),
      )
    document.addEventListener('pointerlockchange', sync)
    sync()
    return () => document.removeEventListener('pointerlockchange', sync)
  }, [])
  const [evening, setEvening] = useState(false)
  const [lit, setLit] = useState<string[]>([])
  const [location, trackRoom] = useState('')
  const activeRoom = navigation === 'orbit' ? selected : location
  function toggleLight(id: string) {
    if (id)
      setLit((prev) =>
        prev.includes(id) ? prev.filter((key) => key !== id) : [...prev, id],
      )
  }
  useEffect(() => {
    if (!model) return
    const key = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]") || e.repeat || e.ctrlKey || e.altKey || e.metaKey || open) return
      if (e.code === 'Escape' && document.pointerLockElement)
        document.exitPointerLock()
      if (e.code === 'KeyL' && activeRoom) toggleLight(activeRoom)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const [doors, setDoors] = useState(() => home.doors.map(() => false))
  function toggleDoor(door: Door) {
    setDoors((previous) =>
      previous.map((value, i) =>
        i === door.index || i === door.pair ? !previous[door.index] : value,
      ),
    )
  }
  const [cut, setCut] = useState(false)
  const [chosen, setVisibility] = useState(() => preset('house'))
  const visibility = useMemo(
    () =>
      cut ? { ...chosen, roof: false, soffit: false, ceiling: false } : chosen,
    [chosen, cut],
  )
  function toggleLayers(ids: LayerId[], enabled: boolean) {
    if (
      enabled &&
      ids.some((id) => id === 'roof' || id === 'soffit' || id === 'ceiling')
    )
      setCut(false)
    setVisibility((current) => {
      const next = { ...current }
      ids.forEach((id) => {
        next[id] = enabled
      })
      return next
    })
  }
  const [fineShadows, setFineShadows] = useState(
    () =>
      typeof window !== 'undefined' &&
      !window.matchMedia?.('(pointer: coarse)').matches,
  )
  const [model, setModel] = useState(false)
  const [focus, setFocus] = useState<View>('house')
  const [mode, setMode] = useState<Mode>('house')
  const [top, setTop] = useState<FloorLayer>('plywood')
  // Менять ракурс только по прямой команде, независимо от набора слоёв.
  const [cameraMode, setCameraMode] = useState<Mode>('house')
  function showMode(next: Mode) {
    setMode(next)
    setCut(false)
    setVisibility(preset(next, top))
    setOpen(false)
  }
  function frame(view: typeof focus) {
    if (view === 'arch') {
      setCut(false)
    }
    setNavigation('orbit')
    setCameraMode(mode)
    setInspect('')
    setFocus(view)
    setSceneZoom(1)
    reset((k) => k + 1)
  }
  const [resetKey, reset] = useState(0)
  const [planZoom, setPlanZoom] = useState(1)
  const [sceneZoom, setSceneZoom] = useState(1)
  const zoom = model ? sceneZoom : planZoom
  function switchView(is3d: boolean) {
    setOpen(false)
    setNavigation('orbit')
    setModel(is3d)
  }
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number; started: boolean } | null>(null)
  const r = home.rooms.find((room) => room.id === selected)!
  const width = length(r.x),
    depth = length(r.z)
  function fit() {
    if (model) {
      frame('house')
      return
    }
    setPlanZoom(1)
    setPan({ x: 0, y: 0 })
  }
  function scale(step: number) {
    const next = Math.max(0.75, Math.min(3, zoom + step))
    if (model) return setSceneZoom(next)
    setPan({ x: (pan.x * next) / zoom, y: (pan.y * next) / zoom })
    setPlanZoom(next)
  }
  return (
    <div
      className="shell"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
    >
      <header>
        <div className="brand">
          <svg
            width="34"
            height="34"
            viewBox="0 0 36 36"
            fill="none"
            aria-hidden="true"
          >
            <rect width="36" height="36" rx="10" fill="#c54a24" />
            <path
              d="M8 28V15L18 7l10 8v13H16V17l6-5M16 22h12"
              stroke="white"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
          </svg>
          Мой дом 3D
        </div>
        <h1>Первый этаж</h1>
        <div className="view-switch" role="group" aria-label="Вид дома">
          <button aria-pressed={!model} onClick={() => switchView(false)}>
            <Map />
            2D<span>План</span>
          </button>
          <button aria-pressed={model} onClick={() => switchView(true)}>
            <Box />
            3D<span>Модель</span>
          </button>
        </div>
        <div
          className="actions"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && open) {
              setOpen(false)
              event.currentTarget.querySelector('button')?.focus()
            }
          }}
        >
          <button
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            aria-label="Слои"
          >
            <Layers /> <span>Слои</span>
            <ChevronDown size={15} />
          </button>
          {open && (
            <div className="menu">
              <div>
                {model ? 'Слои модели' : 'Слои плана'}
                <button aria-label="Закрыть" onClick={() => setOpen(false)}>
                  <X />
                </button>
              </div>
              {model ? (
                <>
                  <label>
                    <Layers /> Срез стен
                    <input
                      type="checkbox"
                      checked={cut}
                      onChange={(e) => setCut(e.target.checked)}
                    />
                  </label>
                  <button
                    className="layer-reset"
                    onClick={() => {
                      setCut(false)
                      setVisibility(preset(mode, top))
                    }}
                  >
                    <RotateCcw />
                    Сбросить к виду
                  </button>
                  {layerGroups.map((group) => {
                    const count = group.layers.filter(
                      ([id]) => visibility[id],
                    ).length
                    const all = count === group.layers.length
                    const action =
                      (all ? 'Скрыть' : 'Показать') +
                      ' группу «' +
                      group.name +
                      '»'
                    return (
                      <section className="layer-row" key={group.name}>
                        <button
                          className="group-eye"
                          aria-label={action}
                          title={action}
                          onClick={() =>
                            toggleLayers(
                              group.layers.map(([id]) => id),
                              !all,
                            )
                          }
                        >
                          {count ? <Eye /> : <EyeOff />}
                        </button>
                        <details className="layer-group">
                          <summary>
                            {group.name}
                            <span>
                              {count} / {group.layers.length}
                            </span>
                          </summary>
                          {group.name === 'Стены' && (
                            <button
                              className="layer-reset"
                              onClick={() =>
                                toggleLayers(
                                  ['finish', 'putty'],
                                  !(visibility.finish || visibility.putty),
                                )
                              }
                            >
                              {visibility.finish || visibility.putty
                                ? 'Снять отделку'
                                : 'Вернуть отделку'}
                            </button>
                          )}
                          {group.layers.map(([id, label]) => (
                            <label key={id}>
                              {label}
                              <input
                                type="checkbox"
                                checked={visibility[id]}
                                onChange={() =>
                                  toggleLayers([id], !visibility[id])
                                }
                              />
                            </label>
                          ))}
                        </details>
                      </section>
                    )
                  })}
                  <label>
                    <Grid2x2 />
                    Чёткие тени
                    <input
                      type="checkbox"
                      checked={fineShadows}
                      onChange={(e) => setFineShadows(e.target.checked)}
                    />
                  </label>
                </>
              ) : (
                tools.map(([key, label, Icon]) => (
                  <label key={key}>
                    <Icon />
                    {label}
                    <input
                      type="checkbox"
                      checked={layers[key]}
                      onChange={() =>
                        setLayers({ ...layers, [key]: !layers[key] })
                      }
                    />
                  </label>
                ))
              )}
            </div>
          )}
          <Files
            onOpen={() => setOpen(false)}
            current={{
              floors, project, furniture: furniture.items, selected, layers, chosen, mode, top, cut, evening, lit,
              openDoors: [...new Set(home.doors.filter(d => doors[d.index]).map(d => d.openingId))],
            }}
            apply={v => {
              setFloors(v.floors)
              setProject(v.project)
              furniture.reset(v.furniture)
              choose(v.selected)
              setLayers(v.layers)
              setVisibility(v.chosen)
              setMode(v.mode)
              setTop(v.top)
              setCut(v.cut)
              setEvening(v.evening)
              setLit(v.lit)
              setDoors(home.doors.map(d => v.openDoors.includes(d.openingId)))
            }}
          />
          <button
            className="export"
            onClick={exportPlan}
            aria-label="Скачать план в SVG"
            title="Скачать план первого этажа"
          >
            <Download />
            <span>Скачать SVG</span>
          </button>
        </div>
      </header>
      <main>
        <section
          aria-label={model ? 'Модель дома' : 'Чертёж'}
          className={'canvas' + (!model && layers.grid ? ' grid' : '')}
          onPointerDown={() => setOpen(false)}
        >
          {model ? (
            <div className="mode-picker">
              <Layers />
              <select
                aria-label="Вид конструкции"
                value={mode}
                onChange={(e) => showMode(e.target.value as Mode)}
              >
                {Object.entries(modes).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </div>
          ) : (
            <div className="floor">
              <Layers />1 этаж
            </div>
          )}
          {model && (
            <div className="model-view" ref={viewRef}>
              <SceneBoundary back={() => switchView(false)}>
                <Suspense
                  fallback={
                    <div className="notice" role="status">
                      Загружаем модель…
                    </div>
                  }
                >
                  <HouseScene
                    floors={activeFloors}
                    inspect={inspect}
                    furniture={furniture.items}
                    evening={evening}
                    cameraMode={cameraMode}
                    prompt={setAction}
                    navigation={navigation}
                    lit={lit}
                    toggleLight={toggleLight}
                    trackRoom={trackRoom}
                    mode={mode}
                    top={top}
                    doors={doors}
                    toggleDoor={toggleDoor}
                    cut={cut}
                    visibility={visibility}
                    fineShadows={fineShadows}
                    selected={selected}
                    choose={choose}
                    focus={focus}
                    resetKey={resetKey}
                    zoom={sceneZoom}
                  />
                </Suspense>
              </SceneBoundary>
              {navigation !== 'orbit' ? (
                <>
                  <div className="travel-help">
                    {locked ? (
                      'WASD · E действие · Esc курсор'
                    ) : (
                      <button onClick={captureMouse}>Управлять мышью</button>
                    )}
                  </div>
                  <div className="aim-dot" aria-hidden="true" />
                  {action && (
                    <div className="aim-action" role="status">
                      <kbd>E</kbd>
                      {action}
                    </div>
                  )}
                </>
              ) : mode === 'floor' ? (
                <div
                  className="hint"
                  role="group"
                  aria-label="Верхний слой пола"
                >
                  {floorLayers.map((id) => (
                    <button
                      key={id}
                      aria-pressed={
                        visibility.joist &&
                        visibility.board === (id !== 'joist') &&
                        visibility.plywood === (id === 'plywood')
                      }
                      onClick={() => {
                        setTop(id)
                        setVisibility((current) => floorPreset(current, id))
                      }}
                    >
                      {materials[id].name}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="hint" role="group" aria-label="Ракурсы">
                  {angles[mode].map((id) => (
                    <button
                      key={id}
                      aria-pressed={cameraMode === mode && focus === id}
                      onClick={() => frame(id)}
                    >
                      {views[id]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <div hidden={model} ref={planRef}>
            <div className="compass" aria-label="Север слева, восток вверху">
              <b>С</b>
              <svg width="36" height="36" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="17" fill="white" stroke="#c5cac9" />
                <path d="M4 18l15-5v10Z" fill="#c54a24" />
                <path d="M32 18l-13-5v10Z" fill="#555f62" />
              </svg>
            </div>
            <div
              className="viewport"
              onPointerDown={(e) => {
                if (e.button !== 0) return
                drag.current = {
                  x: e.clientX - pan.x,
                  y: e.clientY - pan.y,
                  started: false,
                }
              }}
              onPointerMove={(e) => {
                const d = drag.current
                if (!d || !e.buttons) return
                const x = e.clientX - d.x,
                  y = e.clientY - d.y
                if (!d.started && Math.hypot(x - pan.x, y - pan.y) < 5) return
                d.started = true
                e.currentTarget.setPointerCapture(e.pointerId)
                setPan({ x, y })
              }}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
              onPointerLeave={() => {
                if (!drag.current?.started) drag.current = null
              }}
            >
              <div
                style={{
                  transform: `translate(${pan.x}px,${pan.y}px) scale(${zoom})`,
                }}
              >
                <Plan floors={activeFloors} {...layers} selected={selected} choose={selectRoom}><Symbols editor={furniture} /></Plan>
              </div>
            </div>
          </div>
          {model && (
            <div className="travel" role="group" aria-label="Камера">
              {(
                [
                  ['orbit', 'Обзор', Orbit],
                  ['fly', 'Полёт', Plane],
                  ['walk', 'Прогулка', PersonStanding],
                ] as const
              ).map(([id, name, Icon]) => (
                <button
                  key={id}
                  aria-pressed={navigation === id}
                  onClick={() => {
                    if (id === 'walk' && navigation !== 'walk') {
                      showMode('house')
                      trackRoom('kitchen')
                    }
                    if (navigation === 'orbit') setAction('')
                    setNavigation(id)
                    if (id !== 'orbit') captureMouse()
                  }}
                >
                  <Icon />
                  {name}
                </button>
              ))}
            </div>
          )}
          {model && navigation !== 'orbit' ? (
            <div className="room-light">
              {activeRoom ? (
                <button
                  aria-pressed={lit.includes(activeRoom)}
                  onClick={() => toggleLight(activeRoom)}
                  title="Переключить свет (L)"
                >
                  <Lightbulb />
                  {home.rooms.find((r) => r.id === activeRoom)?.name} · L
                </button>
              ) : (
                <span>Вне комнаты</span>
              )}
            </div>
          ) : (
            <div className="zoom">
              <button
                disabled={zoom <= 0.75}
                aria-label="Уменьшить"
                onClick={() => scale(-0.25)}
              >
                <Minus />
              </button>
              {!model && <output>{zoom * 100}%</output>}
              <button
                disabled={zoom >= 3}
                aria-label="Увеличить"
                onClick={() => scale(0.25)}
              >
                <Plus />
              </button>
              <button
                aria-label="Показать дом целиком"
                title="Показать дом целиком"
                onClick={fit}
              >
                <Maximize />
              </button>
            </div>
          )}
        </section>
        <aside>
          {model && mode==='inside' && <FinishPanel room={r} finish={floors[selected]}
            project={project} toggle={setProject}
            inspect={()=>{frame('house');setInspect(selected)}}
            change={finish=>{
              const next={...floors}
              if(finish) next[selected]=finish
              else delete next[selected]
              setFloors(next)
              setProject(true)
              setVisibility(v=>({...v,plywood:true}))
            }}/>}
          {!model && <Panel editor={furniture} room={r.name} show={() => {
            showMode('inside')
            switchView(true)
            frame('house')
            setCameraMode('inside')
          }} />}
          {model && (
            <div role="group" aria-label="Время суток" className="daytime">
              <button aria-pressed={!evening} onClick={() => setEvening(false)}>
                <Sun />
                День
              </button>
              <button aria-pressed={evening} onClick={() => setEvening(true)}>
                <Sunset />
                Вечер
              </button>
            </div>
          )}
          {model && (
            <details className="lighting-panel" open={navigation !== 'orbit'}>
              <summary>
                <Lightbulb />
                Свет{' '}
                <small>
                  {lit.length} / {home.rooms.length}
                </small>
              </summary>
              {home.rooms.map((room) => (
                <button
                  key={room.id}
                  aria-pressed={lit.includes(room.id)}
                  onClick={() => toggleLight(room.id)}
                >
                  <Lightbulb />
                  {room.name}
                </button>
              ))}
              <button onClick={() => setLit([])} disabled={!lit.length}>
                Погасить всё
              </button>
            </details>
          )}
          {model && (
            <section className="construction">
              {navigation !== 'orbit' ? (
                <>
                  <h2>
                    {navigation === 'walk' ? 'Прогулка' : 'Свободный полёт'}
                  </h2>
                  <p>
                    WASD — движение, мышь — осмотр. Наведитесь на дверь или
                    выключатель и нажмите E. L — свет в комнате.{' '}
                    {navigation === 'fly'
                      ? 'Пробел — вверх, Shift — вниз.'
                      : 'Shift — ускорение.'}{' '}
                    Esc — освободить курсор. Если захват недоступен, тяните
                    мышью.
                  </p>
                </>
              ) : (
                <>
                  <h2>{modes[mode]}</h2>
                  {mode === 'house' && (
                    <p>
                      Вальмовая крыша и свесы показаны предварительно. Для
                      осмотра комнат выберите «Внутри дома».
                    </p>
                  )}
                  {mode === 'inside' && (
                    <p>
                      Гипсовая штукатурка и шпаклёвка. Толщина перегородки
                      котельной принята 125 мм.{' '}
                      {cut
                        ? 'Срез на 1,20 м.'
                        : 'Нажмите на дверь, чтобы открыть её.'}
                    </p>
                  )}
                  {mode === 'structure' && (
                    <p>
                      Арболит 500 × 300 × 200 мм на растворе. В котельной
                      показан деревянный каркас без ГКЛ. Раскладка условная.
                    </p>
                  )}
                  {mode === 'foundation' && (
                    <p>
                      Лента 400 мм, заглубление 700 мм. Сваи ещё на 1 м ниже.
                      Положение свай и контуры предварительные.
                    </p>
                  )}
                  {mode === 'floor' && (
                    <p>
                      Лаги 150 × 150 мм, шпунтованная доска 30 мм, фанера 20 мм.
                      Раскладка и опирание лаг на цоколь показаны условно.
                    </p>
                  )}
                </>
              )}
            </section>
          )}
          {(!model || mode === 'inside' || mode === 'structure') && (
            <>
              <div className="rooms">
                <h2>
                  Помещения <small>{home.rooms.length}</small>
                </h2>
                {home.rooms.map((room) => {
                  const Icon = icons[room.id] ?? Armchair
                  return (
                    <button
                      key={room.id}
                      aria-pressed={selected === room.id}
                      onClick={() => selectRoom(room.id)}
                    >
                      <Icon />
                      {room.name}
                      <span>{fmt(room.area)} м²</span>
                    </button>
                  )
                })}
              </div>
              <section className="details" aria-live="polite">
                <div className="caption">
                  <Scan />
                  {model ? 'Выбрано в модели' : 'Выбрано на плане'}
                </div>
                <h2>{r.name}</h2>
                <dl>
                  <dt>Размеры</dt>
                  <dd>
                    {fmt(width)} × {fmt(depth)} м
                  </dd>
                  <dt>Высота</dt>
                  <dd>{fmt(home.levels.ceiling)} м</dd>
                  <dt>Площадь по плану</dt>
                  <dd>{fmt(r.area)} м²</dd>
                  <dt>По границам</dt>
                  <dd>{fmt(width * depth, 4)} м²</dd>
                </dl>
              </section>
            </>
          )}
          {model &&
            (mode === 'house' || mode === 'floor' || mode === 'foundation') && (
              <div className="rooms mode-list">
                <h2>Осмотр дома</h2>
                {Object.entries(modes).map(([id, name]) => (
                  <button
                    key={id}
                    aria-pressed={mode === id}
                    onClick={() => showMode(id as Mode)}
                  >
                    <Layers />
                    {name}
                  </button>
                ))}
              </div>
            )}
        </aside>
      </main>
    </div>
  )
}
