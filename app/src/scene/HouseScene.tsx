import { FinishFloor } from './FinishFloor'
import { emptyFloors, thickness, type Floors } from '../house/finishes'
import { Furnishings } from './Furnishings'
import type { Item } from '../catalog'
import {useSurface} from './baked'
import { Canvas, useThree, useLoader } from '@react-three/fiber'
import { useLayoutEffect, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { MODEL_STAIRS, treadOutline, type Door } from '../house/geometry'

import { Walls } from './Walls'
import { Openings } from './Openings'
import {
  MODEL as HOUSE_GEOMETRY,
  type Mode,
  type FloorLayer,
  type View,
} from '../house/model'
import { FOUNDATION_TOP } from './foundationGeometry'
import { Foundation } from './Foundation'
import { Floor } from './Floor'
import { Roof } from './Roof'
import type { Visibility } from '../house/visibility'

import { Navigation } from './Navigation'
import { Lighting, type LightProps } from './Lighting'
import Daylight from './Daylight'
const noFurniture: Item[] = []
interface Props extends LightProps {
  floors: Floors
  inspect: string
  furniture: Item[]
  evening: boolean
  cameraMode: Mode
  prompt: (text: string) => void
  doors: readonly boolean[]
  toggleDoor: (door: Door) => void
  cut: boolean
  visibility: Visibility
  fineShadows: boolean
  focus: View
  mode: Mode
  top: FloorLayer
  selected: string
  choose: (id: string) => void
  resetKey: number
  zoom: number
}

// The textures are generated locally, so the model does not depend on external assets.
function Lawn() {
  const [map, normalMap] = useLoader(THREE.TextureLoader, ['diff','nor_gl'].map(
    kind => import.meta.env.BASE_URL + 'environment/grass_ground_' + kind + '_1k.jpg',
  ))
  map.colorSpace = THREE.SRGBColorSpace
  for (const texture of [map, normalMap]) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(48, 48)
    texture.anisotropy = 8
  }
  // Fade into the photographic horizon. Vary the tint at metre scale
  // so the repeating 2.5 m scan does not form a grid in the distance.
  const terrain = useMemo(() => {
    const geo = new THREE.PlaneGeometry(120, 120, 128, 128)
    const pos = geo.attributes.position
    const colors = new THREE.BufferAttribute(new Float32Array(pos.count * 4), 4)
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i)
      const patch = Math.sin(x * .7 + Math.sin(y)) * Math.cos(y * .83) +
        .55 * Math.sin(x * 1.9 - y * 1.2) + .6 * Math.cos(x * .25 + y * .3)
      const alpha = 1 - THREE.MathUtils.smoothstep(Math.hypot(x, y), 17, 56)
      colors.setXYZW(i, .54 + patch * .1, .82 + patch * .09, .55 + patch * .06, alpha)
    }
    geo.setAttribute('color', colors)
    return geo
  }, [])
  useEffect(() => () => terrain.dispose(), [terrain])
  return <>
    <primitive object={terrain} attach="geometry" />
    <meshStandardMaterial map={map} normalMap={normalMap} vertexColors transparent
      normalScale={[.55,.55]} roughness={1} fog={false} />
  </>
}
function CameraControls({
  inspect,
  resetKey,
  zoom,
  focus,
  mode,
}: Pick<Props, 'inspect' | 'resetKey' | 'zoom' | 'focus' | 'mode'>) {
  const { camera, gl, invalidate, size } = useThree()
  const controls = useMemo(() => new OrbitControls(camera), [camera])
  const previousZoom = useRef(zoom || 1)
  useEffect(() => {
    controls.connect(gl.domElement)
    controls.enableDamping = false
    controls.enablePan = false
    controls.minPolarAngle = 0.12
    controls.maxPolarAngle = Math.PI / 2.25
    controls.minDistance = 0.85
    controls.maxDistance = 60
    const onChange = () => invalidate()
    controls.addEventListener('change', onChange)
    return () => {
      controls.removeEventListener('change', onChange)
      controls.dispose()
    }
  }, [controls, invalidate, gl])
  useEffect(() => {
    const perspective = camera as THREE.PerspectiveCamera
    perspective.fov = focus === 'arch' ? 46 : 38
    perspective.updateProjectionMatrix()
    const aspect = Math.max(size.width / Math.max(size.height, 1), 0.1)
    const verticalFov = THREE.MathUtils.degToRad(perspective.fov)
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * aspect)
    const fit = (v: number, h: number) =>
      Math.max(v / Math.tan(verticalFov / 2), h / Math.tan(horizontalFov / 2))
    const direction = new THREE.Vector3()
    let distance: number
    controls.maxPolarAngle = focus === 'soffit' ? 2.35 : Math.PI / 2 - 0.02
    controls.enablePan = true
    const room = HOUSE_GEOMETRY.rooms.find(r=>r.id===inspect)
    if(room) {
      controls.target.set((room.x[0]+room.x[1])/2,0,(room.z[0]+room.z[1])/2)
      direction.set(.085,1,.16)
      distance = Math.min(2.55, fit((room.z[1]-room.z[0])*.48,(room.x[1]-room.x[0])*.53))
    } else if (focus === 'arch') {
      controls.target.set(6.18, 1.25, 3.96)
      direction.set(0.025, 0.015, 1)
      distance = Math.min(3.78, fit(1.51, 1.26))
    } else if (focus === 'detail') {
      controls.target.set(8.64, 1.68, 8.23)
      direction.set(0.19, 0.09, 1)
      distance = fit(0.76, 1)
    } else if (focus === 'soffit') {
      controls.target.set(10.18, 2.94, 8.41)
      direction.set(0.52, -0.85, 1)
      distance = fit(0.56, 0.91)
    } else if (focus === 'porch') {
      controls.target.set(11.415, 0.65, 7.15)
      direction.set(0.48, 0.55, 1)
      distance = fit(2.55, 2.42)
    } else if (focus === 'yard') {
      controls.target.set(11.05, 0.65, -1.08)
      direction.set(-0.36, 0.55, -1)
      distance = fit(2.55, 2.6)
    } else if (focus === 'base') {
      controls.target.set(9.52, -0.24, 8.23)
      direction.set(0.45, 0.23, 1)
      distance = fit(0.63, 1.04)
    } else if (mode === 'house') {
      controls.target.set(7.15, 1.76, 3.74)
      direction.set(0.57, 0.145, 1)
      distance = fit(6.0, 10.4)
    } else if (mode === 'foundation' || mode === 'floor') {
      controls.target.set(7.15, mode === 'foundation' ? -0.95 : 0, 4)
      direction.set(0.41, mode === 'foundation' ? 0.62 : 1.12, 1)
      distance = fit(7.05, 10.3)
    } else {
      controls.target.set(7.15, 0.95, 3.4)
      direction.set(0.48, 1.18, 1)
      distance = fit(8.9, 10.9)
    }
    camera.position
      .copy(controls.target)
      .add(
        direction.normalize().multiplyScalar(distance / previousZoom.current),
      )
    controls.update()
    invalidate()
  }, [
    camera,
    controls,
    resetKey,
    inspect,
    focus,
    mode,
    size.width,
    size.height,
    invalidate,
  ])
  useEffect(() => {
    const next = Math.max(zoom || 1, 0.2)
    const offset = camera.position
      .clone()
      .sub(controls.target)
      .multiplyScalar(previousZoom.current / next)
    camera.position.copy(controls.target).add(offset)
    previousZoom.current = next
    controls.update()
    invalidate()
  }, [camera, controls, zoom, invalidate])
  return null
}
function selectionBorder(w: number, d: number) {
  const frame = new THREE.Shape()
  const edge = (path: THREE.Path, x: number, y: number) => {
    path.moveTo(-x, -y)
    path.lineTo(x, -y)
    path.lineTo(x, y)
    path.lineTo(-x, y)
    path.closePath()
  }
  edge(frame, w / 2, d / 2)
  const hole = new THREE.Path()
  edge(hole, w / 2 - 0.045, d / 2 - 0.045)
  frame.holes.push(hole)
  return frame
}
function Model({
  floors,
  furniture,
  evening,
  navigation,
  lit,
  toggleLight,
  trackRoom,
  mode,
  top,
  doors,
  toggleDoor,
  selected,
  choose,
  cut,
  visibility,
  fineShadows,
}: Omit<Props, 'inspect' | 'cameraMode' | 'prompt' | 'focus' | 'zoom' | 'resetKey'>) {
  const { gl, invalidate } = useThree()
  const showRoof = visibility.roof
  const ceiling = visibility.ceiling
  const resolution = Math.min(
    fineShadows ? 4096 : 2048,
    gl.capabilities.maxTextureSize,
  )
  // Солнце неподвижно. Перерисовываем карту только при изменениях
  // геометрии или качества. Двери обновляют её сами при движении.
  useLayoutEffect(() => {
    gl.shadowMap.needsUpdate = true
    invalidate()
  }, [gl, invalidate, floors, furniture, cut, visibility, resolution, mode, top, evening])

  return (
    <>
      <Daylight evening={evening} resolution={resolution} />
      {visibility.ground && (
        <mesh
          renderOrder={-1}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[
            7.15,
            mode === 'foundation' ? -2.24 : HOUSE_GEOMETRY.levels.ground,
            4.1,
          ]}
          receiveShadow
        >
          <Lawn />
        </mesh>
      )}
      <Foundation
        brick={visibility.brick}
        strip={visibility.strip}
        piles={visibility.piles}
      />
      <Floor visible={visibility} />
       {HOUSE_GEOMETRY.rooms.map(room=>{
        const finish=floors[room.id]
        return finish && <FinishFloor key={room.id} room={room} finish={finish}/>
      })}
      <Furnishings items={furniture} floors={floors} />
      {navigation === 'orbit' &&
        visibility.plywood &&
        mode !== 'floor' &&
        mode !== 'foundation' &&
        !showRoof &&
        !ceiling &&
        HOUSE_GEOMETRY.rooms.map((room) => {
          const w = room.x[1] - room.x[0],
            d = room.z[1] - room.z[0]
          const active = selected === room.id
          return (
            <group
              key={room.id}
              position={[
                (room.x[0] + room.x[1]) / 2,
                HOUSE_GEOMETRY.levels.floor + thickness(floors[room.id]),
                (room.z[0] + room.z[1]) / 2,
              ]}
            >
              <mesh
                rotation={[-Math.PI / 2, 0, 0]}
                onClick={(e) => {
                  e.stopPropagation()
                  if (e.delta < 5) choose(room.id)
                }}
              >
                <planeGeometry args={[w, d]} />
                <meshBasicMaterial colorWrite={false} depthWrite={false} />
              </mesh>
              {active && (
                <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <shapeGeometry args={[selectionBorder(w, d)]} />
                  <meshBasicMaterial color="#ca4c22" toneMapped={false} />
                </mesh>
              )}
            </group>
          )
        })}
      {visibility.stairs && <Stairs />}
      <Walls cut={cut} visible={visibility} />
      <Openings
        cut={cut}
        open={doors}
        toggle={toggleDoor}
        windows={visibility.windows}
        doors={visibility.doors}
      />
      <Lighting
        doors={doors}
        navigation={navigation}
        lit={lit}
        toggleLight={toggleLight}
        trackRoom={trackRoom}
        cut={cut}
        ceiling={ceiling}
        visibility={visibility}
      />
      <Roof roofVisible={visibility.roof} soffitVisible={visibility.soffit} />
      {ceiling &&
        HOUSE_GEOMETRY.rooms.map(({ x, z }, index) => (
          <mesh
            key={'ceiling' + index}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[
              (x[0] + x[1]) / 2,
              HOUSE_GEOMETRY.levels.ceiling,
              (z[0] + z[1]) / 2,
            ]}
            castShadow
            onClick={(event) => event.stopPropagation()}
          >
            <planeGeometry args={[x[1] - x[0], z[1] - z[0]]} />
            <meshStandardMaterial
              side={THREE.DoubleSide}
              color="#eceae3"
              roughness={0.92}
            />
          </mesh>
        ))}
    </>
  )
}
function Stairs() {
  const treads = useMemo(
    () =>
      MODEL_STAIRS.flatMap((stair) =>
        stair.steps.flatMap((step, i) => {
          const section = (bottom: number, top: number, recess: number) => {
            const points = treadOutline(stair, i).map(([x, z]) => {
              // У ленты есть выступ по 50 мм. Выборка нужна только внизу.
              if (stair.id === 'west' && x === stair.x[0]) x += recess
              if (z === stair.z0) z += stair.direction * recess
              return new THREE.Vector2(x, -z)
            })
            const bevel = recess ? 0 : 0.004
            const geo = new THREE.ExtrudeGeometry(new THREE.Shape(points), {
              depth: top - bottom - bevel * 2,
              bevelEnabled: !!bevel,
              bevelThickness: bevel,
              bevelSize: bevel,
              bevelOffset: -bevel,
              bevelSegments: 1,
            })
            geo.rotateX(-Math.PI / 2)
            geo.translate(0, bottom + bevel, 0)
            return geo
          }
          return [
            section(HOUSE_GEOMETRY.levels.ground, FOUNDATION_TOP, 0.05),
            section(FOUNDATION_TOP, step.top, 0),
          ]
        }),
      ),
    [],
  )
  const cement=useSurface('concrete')
  return (
    <>
      {treads.map((geometry, i) => (
        <mesh key={i} geometry={geometry} receiveShadow castShadow>
          <meshStandardMaterial {...cement} roughness={1} />
        </mesh>
      ))}
    </>
  )
}
const shadowOptions = { type: THREE.PCFShadowMap, autoUpdate: false }

export default function HouseScene({
  floors, inspect,
  furniture,
  evening,
  cameraMode,
  prompt,
  navigation,
  lit,
  toggleLight,
  trackRoom,
  mode,
  top,
  doors,
  toggleDoor,
  cut,
  visibility,
  fineShadows,
  focus,
  selected,
  choose,
  resetKey,
  zoom,
}: Props) {
  const furnished = (mode === 'house' || mode === 'inside') && visibility.plywood
  const visibleItems = furnished ? furniture : noFurniture
  const visibleFloors = furnished ? floors : emptyFloors
  return (
    <Canvas
      dpr={[1, 1.6]}
      shadows={shadowOptions}
      frameloop="demand"
      camera={{ fov: 38, near: 0.1, far: 150 }}
      aria-label="Интерактивная 3D-модель дома. Перетаскивайте для вращения, используйте прокрутку для масштаба."
      style={{ width: '100%', height: '100%', touchAction: 'none' }}
    >
      {navigation === 'orbit' ? (
        <CameraControls
          inspect={inspect}
          mode={cameraMode}
          focus={focus}
          resetKey={resetKey}
          zoom={zoom}
        />
      ) : (
        <Navigation
          floors={visibleFloors}
          furniture={visibleItems}
          doors={doors}
          lit={lit}
          toggleLight={toggleLight}
          prompt={prompt}
          interact={toggleDoor}
          navigation={navigation}
          resetKey={resetKey}
        />
      )}
      <Model
        floors={visibleFloors}
        furniture={visibleItems}
        evening={evening}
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
      />
    </Canvas>
  )
}
