import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import type { Group } from 'three'
import { MODEL as HOUSE_GEOMETRY } from '../house/model'
import { type Door, type Opening } from '../house/geometry'

const CUT_HEIGHT = 1.2
const { window: win, doorModel } = HOUSE_GEOMETRY

type PartProps = {
  opening: Opening
  along: number
  y: number
  width: number
  height: number
  depth: number
  color: string
  glass?: boolean
  cut: boolean
}

function Part({
  opening,
  along,
  y,
  width,
  height,
  depth,
  color,
  glass,
  cut,
}: PartProps) {
  const bottom = y - height / 2
  const top = Math.min(y + height / 2, cut ? CUT_HEIGHT : Infinity)
  if (top <= bottom) return null
  const horizontal = opening.axis === 'x'
  return (
    <mesh
      position={
        horizontal
          ? [along, (bottom + top) / 2, opening.center]
          : [opening.center, (bottom + top) / 2, along]
      }
      onClick={glass ? undefined : (e) => e.stopPropagation()}
      castShadow={!glass}
      receiveShadow
    >
      <boxGeometry
        args={
          horizontal
            ? [width, top - bottom, depth]
            : [depth, top - bottom, width]
        }
      />
      <meshStandardMaterial
        color={color}
        transparent={glass}
        opacity={glass ? 0.36 : 1}
        envMapIntensity={glass ? 0.55 : undefined}
        roughness={glass ? 0.05 : 1}
        metalness={glass ? 0.55 : 0}
        depthWrite={!glass}
      />
    </mesh>
  )
}

function Window({ opening, cut }: { opening: Opening; cut: boolean }) {
  const [a, b] = opening.span
  const [bottom, top] = opening.y
  const mid = (a + b) / 2,
    length = b - a,
    height = top - bottom,
    y = (bottom + top) / 2
  const wall = HOUSE_GEOMETRY.walls.find((item) => item.id === opening.wallId)!
  const wallDepth =
    opening.axis === 'x' ? wall.z[1] - wall.z[0] : wall.x[1] - wall.x[0]
  const part = (
    along: number,
    yy: number,
    width: number,
    h: number,
    depth: number,
    color: string,
    glass = false,
  ) => (
    <Part
      opening={opening}
      along={along}
      y={yy}
      width={width}
      height={h}
      depth={depth}
      color={color}
      glass={glass}
      cut={cut}
    />
  )
  return (
    <group>
      {part(mid, y, length, height, win.glassThickness, '#bfe3f0', true)}
      {part(
        mid,
        bottom + win.frameWidth / 2,
        length,
        win.frameWidth,
        win.frameDepth,
        '#fbfbf8',
      )}
      {part(
        mid,
        top - win.frameWidth / 2,
        length,
        win.frameWidth,
        win.frameDepth,
        '#fbfbf8',
      )}
      {part(
        a + win.frameWidth / 2,
        y,
        win.frameWidth,
        height - 2 * win.frameWidth,
        win.frameDepth,
        '#fbfbf8',
      )}
      {part(
        b - win.frameWidth / 2,
        y,
        win.frameWidth,
        height - 2 * win.frameWidth,
        win.frameDepth,
        '#fbfbf8',
      )}
      {length > win.mullionThreshold &&
        part(
          mid,
          y,
          win.mullionWidth,
          height - 2 * win.frameWidth,
          win.frameDepth,
          '#fbfbf8',
        )}
      {part(
        mid,
        (win.sillY[0] + win.sillY[1]) / 2,
        length,
        win.sillY[1] - win.sillY[0],
        wallDepth + 2 * win.sillOverhang,
        '#e7e2d8',
      )}
    </group>
  )
}

function DoorFrame({ opening, cut }: { opening: Opening; cut: boolean }) {
  const [a, b] = opening.span
  const [bottom, top] = opening.y
  const wall = HOUSE_GEOMETRY.walls.find((item) => item.id === opening.wallId)!
  const depth =
    (opening.axis === 'x' ? wall.z[1] - wall.z[0] : wall.x[1] - wall.x[0]) +
    0.02
  const frame = (along: number, y: number, width: number, height: number) => (
    <Part
      opening={opening}
      along={along}
      y={y}
      width={width}
      height={height}
      depth={depth}
      color="#f7f5f0"
      cut={cut}
    />
  )
  return (
    <group>
      {frame(
        a + doorModel.jambWidth / 2,
        (bottom + top) / 2,
        doorModel.jambWidth,
        top - bottom,
      )}
      {frame(
        b - doorModel.jambWidth / 2,
        (bottom + top) / 2,
        doorModel.jambWidth,
        top - bottom,
      )}
      {frame(
        (a + b) / 2,
        top - doorModel.jambWidth / 2,
        b - a,
        doorModel.jambWidth,
      )}
    </group>
  )
}

function DoorLeaf({
  door,
  open,
  cut,
  toggle,
}: {
  door: Door
  open: boolean
  cut: boolean
  toggle: () => void
}) {
  const angle = ([x, z]: readonly [number, number]) => Math.atan2(-z, x)
  const closed = angle(door.closed)
  const difference = angle(door.open) - closed
  const opened = closed + Math.atan2(Math.sin(difference), Math.cos(difference))
  const target = open ? opened : closed
  const group = useRef<Group>(null)
  const initial = useRef(target)
  const { invalidate, gl } = useThree()
  useFrame((_, delta) => {
    if (!group.current) return
    const current = group.current.rotation.y
    if (Math.abs(target - current) < 0.0001) {
      if (current !== target) {
        group.current.rotation.y = target
        gl.shadowMap.needsUpdate = true
      }
      return
    }
    group.current.rotation.y =
      current + (target - current) * (1 - Math.exp(-7 * Math.min(delta, 0.06)))
    gl.shadowMap.needsUpdate = true
    invalidate()
  })
  const height = cut ? Math.min(CUT_HEIGHT, doorModel.height) : doorModel.height
  return (
    <group
      ref={group}
      position={[door.hinge[0], 0, door.hinge[1]]}
      rotation={[0, initial.current, 0]}
      userData={{ name: door.name, door: door.index }}
      onClick={(event) => {
        event.stopPropagation()
        if (event.delta > 5) return
        toggle()
        invalidate()
      }}
    >
      <mesh
        name="door-leaf"
        position={[door.length / 2, height / 2, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            door.length - doorModel.widthReduction,
            height,
            doorModel.thickness,
          ]}
        />
        <meshStandardMaterial color={door.exterior ? '#6b4a33' : '#efe9df'} />
      </mesh>
      {doorModel.handleHeight + 0.025 / 2 <= height && (
        <mesh
          position={[door.length - 0.1, doorModel.handleHeight, 0]}
          castShadow
        >
          <boxGeometry args={[0.12, 0.025, 0.1]} />
          <meshStandardMaterial
            color="#8d949a"
            metalness={0.6}
            roughness={0.3}
          />
        </mesh>
      )}
    </group>
  )
}

export function Openings({
  cut,
  open,
  toggle,
  windows,
  doors,
}: {
  windows: boolean
  doors: boolean
  cut: boolean
  open: readonly boolean[]
  toggle: (door: Door) => void
}) {
  return (
    <group>
      {windows &&
        HOUSE_GEOMETRY.openings
          .filter((opening) => opening.kind === 'window')
          .map((opening) => (
            <Window key={opening.id} opening={opening} cut={cut} />
          ))}
      {doors &&
        HOUSE_GEOMETRY.openings
          .filter((opening) => opening.kind === 'door')
          .map((opening) => (
            <DoorFrame key={opening.id} opening={opening} cut={cut} />
          ))}
      {doors &&
        HOUSE_GEOMETRY.doors.map((door) => (
          <DoorLeaf
            key={door.index}
            door={door}
            open={open[door.index]}
            cut={cut}
            toggle={() => toggle(door)}
          />
        ))}
    </group>
  )
}
