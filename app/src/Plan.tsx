import { layout, type Floors } from './house/finishes'
import { MODEL_STAIRS, treadOutline } from './house/geometry'

import { MODEL as home } from './house/model'
export type Room = (typeof home.rooms)[number]
export const fmt = (n: number, digits = 2) =>
  n.toFixed(digits).replace('.', ',')
export const length = ([a, b]: readonly number[]) => b - a
const box = (r: Pick<Room, 'x' | 'z'>) => ({
  x: r.x[0] * 100,
  y: r.z[0] * 100,
  width: length(r.x) * 100,
  height: length(r.z) * 100,
})
function Measure({
  x,
  y,
  span,
  vertical = false,
}: {
  x: number
  y: number
  span: number
  vertical?: boolean
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${vertical ? -90 : 0})`}>
      <path
        d={`M0 -15V15 M0 0H${span} M${span} -15V15 M-6 6l12 -12 M${span - 6} 6l12 -12`}
        stroke="#727975"
        strokeWidth="1.8"
      />
      <text x={span / 2} y={-12} fontSize="23" fill="#485151">
        {fmt(span / 100)} м
      </text>
    </g>
  )
}

type Props = {
  floors?: Floors
  children?: React.ReactNode
  selected: string
  choose: (id: string) => void
  dimensions: boolean
  labels: boolean
}

export function Plan({ floors, children, selected, choose, dimensions, labels }: Props) {
  const [east, west] = home.foot
  const w = east.x[1] * 100,
    d = west.z[1] * 100,
    wing = east.z[1] * 100,
    main = west.x[1] * 100
  return (
    <svg
      className="plan"
      viewBox="-122 -304 1674 1250"
      textAnchor="middle"
      aria-label="План первого этажа, восток сверху"
    >
      <defs>
        <pattern
          id="wood"
          width="150"
          height="48"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 0H150 M0 24H150 M40 0V24 M115 24V48"
            fill="none"
            stroke="#aa926c"
            strokeOpacity=".14"
            strokeWidth="1.4"
          />
        </pattern>
        <pattern id="tile" width="44" height="44" patternUnits="userSpaceOnUse">
          <path
            d="M44 0H0V44"
            fill="none"
            stroke="#929b99"
            strokeOpacity=".24"
            strokeWidth="2"
          />
        </pattern>
      </defs>
      {MODEL_STAIRS.map((stair) => (
        <g key={stair.id} data-porch={stair.openingId}>
          <title>
            {stair.id === 'west'
              ? 'Переднее крыльцо · размеры площадки и ступеней предварительные'
              : 'Крыльцо во двор · размеры предварительные'}
          </title>
          {stair.steps.map((step, i) => (
            <polygon
              key={step.top}
              points={treadOutline(stair, i)
                .map(([x, z]) => [x * 100, z * 100].join(','))
                .join(' ')}
              fill={['#eeeee9', '#e6e6e0', '#dcded9', '#d5d8d3'][i]}
              stroke="#8a938f"
              strokeWidth="1.6"
            />
          ))}
        </g>
      ))}
      {home.rooms.map((r) => {
        const finish=floors?.[r.id]
        const b = box(r),
          wood = r.floor.startsWith('oak')
        return (
          <g
            key={r.id}
            className="room"
            data-selected={r.id === selected}
            onClick={() => choose(r.id)}
          >
            <rect {...b} fill={wood ? '#fbf7ef' : '#f1f3f1'} />
            <rect {...b} fill={wood ? 'url(#wood)' : 'url(#tile)'} />
            {finish && layout(r,finish).map((p,i)=><rect key={i} x={100*p.x} y={100*p.z}
              width={100*p.w} height={100*p.d}
              fill={p.layer==='base'?'#aaa8a2':p.layer==='joint'?'#fff':finish.color}
              stroke={p.layer==='face'?'#5555':'none'} strokeWidth={.5}/>)}
          </g>
        )
      })}
      <g pointerEvents="none">
        {home.walls.map((w) => (
          <rect key={w.id} {...box(w)} fill="#30393c" />
        ))}
        {home.openings.map((o) => {
          const wall = home.walls.find((w) => w.id === o.wallId)!
          const horiz = o.axis === 'x',
            t = length(horiz ? wall.z : wall.x) * 100,
            w = length(o.span) * 100
          return (
            <g
              key={o.id}
              transform={`translate(${(horiz ? o.span[0] : o.center) * 100} ${(horiz ? o.center : o.span[0]) * 100}) rotate(${horiz ? 0 : 90})`}
            >
              <rect
                width={w}
                height={t + 0.4}
                y={-t / 2 - 0.2}
                fill="#fffcf6"
              />
              {o.kind === 'window' && (
                <g stroke="#496c7c" strokeWidth={2}>
                  <rect width={w} height={16} y={-8} fill="#d5e8ed" />
                  <path d={`M0 0H${w}${w > 80 ? ` M${w / 2} -8v16` : ''}`} />
                </g>
              )}
            </g>
          )
        })}
        {home.doors.map((d) => {
          const [a, b] = d.closed,
            [c, e] = d.open,
            s = d.length * 100
          return (
            <g
              key={d.index}
              transform={`translate(${d.hinge[0] * 100} ${d.hinge[1] * 100})`}
              fill="none"
            >
              <path
                d={`M${a * s} ${b * s} A${s} ${s} 0 0 ${a * e - b * c > 0 ? 1 : 0} ${c * s} ${e * s}`}
                stroke="#828784"
                strokeWidth="1.8"
              />
              <path
                d={`M0 0L${c * s} ${e * s}`}
                stroke="#485454"
                strokeWidth="4"
              />
            </g>
          )
        })}
        {labels &&
          home.rooms.map((r) => {
            const b = box(r),
              narrow = b.width < 220
            const lines =
              r.id === 'cold'
                ? ['Полухолодный', 'коридор']
                : r.id === 'boiler'
                  ? ['Котельная']
                  : [r.name]
            return (
              <g
                key={r.id}
                transform={`translate(${b.x + b.width / 2} ${b.y + b.height / 2 - (r.id === 'cold' ? 124 : r.id === 'corridor' ? -13 : 0)})`}
                fontSize={narrow ? 19 : 24}
                fill="#202b2f"
              >
                {lines.map((line, i) => (
                  <text key={line} fontWeight="750" y={i * 26 - 4}>
                    {line}
                  </text>
                ))}
                <text
                  fontWeight="600"
                  fill="#505b59"
                  fontSize={narrow ? 19 : 22}
                  y={lines.length * 26 + 1}
                >
                  {fmt(r.area)} м²
                </text>
              </g>
            )
          })}
        {dimensions && (
          <>
            <Measure x={0} y={-249} span={w} />
            <Measure x={-60} y={d} span={d} vertical />
            <Measure x={0} y={886} span={main} />
            <Measure x={1515} y={wing} span={wing} vertical />
            <Measure x={w} y={d} span={d - wing} vertical />
          </>
        )}
      </g>
      {children}
    </svg>
  )
}
