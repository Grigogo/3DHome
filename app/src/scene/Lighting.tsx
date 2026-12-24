import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { MODEL } from '../house/model'
import { WallSwitch } from './WallSwitch'
import { Fixture } from './Fixture'
import { fixtures } from './lampSources'
import { useRoomLighting } from './roomLighting'
import type { Visibility } from '../house/visibility'
import { switches } from '../house/lights.json'

export type LightProps = {
  lit: string[]
  toggleLight: (id: string) => void
  trackRoom: (id: string) => void
  navigation: 'orbit' | 'fly' | 'walk'
}

export function Lighting({
  doors,
  lit,
  toggleLight,
  trackRoom,
  navigation,
  ceiling,
  cut,
  visibility,
}: LightProps & { doors: readonly boolean[]; ceiling: boolean; cut: boolean; visibility: Visibility }) {
  const showWalls = visibility.blocks || visibility.putty || visibility.finish
  useRoomLighting(lit, visibility, doors)
  const last = useRef('')
  useFrame(({ camera }) => {
    if (navigation === 'orbit') {
      last.current = ''
      return
    }
    const { x, y, z } = camera.position
    const room =
      y >= 0 && y < MODEL.levels.ceiling
        ? MODEL.rooms.find(
            (r) => x >= r.x[0] && x <= r.x[1] && z >= r.z[0] && z <= r.z[1],
          )
        : undefined
    const next = room?.id ?? ''
    if (last.current !== next) {
      last.current = next
      trackRoom(next)
    }
  })
  return (
    <>
      {(showWalls || visibility.drywall) &&
        switches.map(({ room, x, z, n, h }, i) => {
          const dx = n === '+x' ? 1 : n === '-x' ? -1 : 0,
            dz = n === '+z' ? 1 : n === '-z' ? -1 : 0
          // Перегородка котельной стала тоньше, ось выключателя следует грани.
          if (room === 'boiler')
            x = MODEL.walls.find((w) => w.id === 'C12')!.x[0]
          const offset =
            room === 'boiler'
              ? visibility.putty
                ? 0
                : -0.002
              : visibility.putty
                ? 0.012
                : visibility.finish
                  ? 0.01
                  : 0
          if (
            room === 'boiler'
              ? !visibility.drywall && !visibility.putty
              : !showWalls
          )
            return null
          return (
            <group
              key={i}
              userData={{ light: room }}
              position={[x + dx * offset, h, z + dz * offset]}
              rotation={[0, Math.atan2(dx, dz), 0]}
              onClick={(event) => {
                event.stopPropagation()
                if (event.delta < 5) toggleLight(room)
              }}
            >
              <WallSwitch on={lit.includes(room)} />
            </group>
          )
        })}
      {fixtures.map((lamp, i) => {
        const { x, y, z, room } = lamp
        const on = lit.includes(room)
        if (!on && (!ceiling || cut)) return null
        return (
          <group
            key={i}
            userData={{ light: room }}
            position={[x, y, z]}
            onClick={(event) => {
              event.stopPropagation()
              if (event.delta < 5) toggleLight(room)
            }}
          >
            <Fixture lamp={lamp} on={on} />
          </group>
        )
      })}
    </>
  )
}
