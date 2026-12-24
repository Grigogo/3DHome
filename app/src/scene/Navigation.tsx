import { rise, type Floors } from '../house/finishes'
import type { Item } from '../catalog'
import { aim } from './aim'
import { MODEL } from '../house/model'
import type { Door } from '../house/geometry'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import {
  furnitureCollision,
  freePosition,
  blockedByDoors,
  blockedByWalls,
  EYE_HEIGHT,
  groundHeight,
  moveWalking,
} from './navigationGeometry'

type Props = {
  floors: Floors
  furniture: Item[]
  interact: (door: Door) => void
  doors: readonly boolean[]
  lit: string[]
  toggleLight: (id: string) => void
  prompt: (text: string) => void
  navigation: 'fly' | 'walk'
  resetKey: number
}
const keysUsed = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'Space',
  'ShiftLeft',
  'ShiftRight',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
])

export function Navigation({
  floors, furniture,
  navigation,
  resetKey,
  interact,
  doors,
  lit,
  toggleLight,
  prompt,
}: Props) {
  const { camera, gl, invalidate, scene } = useThree()
  const interaction = useRef({ interact, toggleLight })
  interaction.current = { interact, toggleLight }
  const last = useRef('')
  function target() {
    camera.updateMatrixWorld()
    return aim(camera, scene)
  }
  function activate() {
    const hit = target()
    if (!hit) return
    if ('door' in hit) interaction.current.interact(MODEL.doors[hit.door])
    else interaction.current.toggleLight(hit.light)
  }
  const keys = useRef(new Set<string>())
  const occupied = useMemo(() => furnitureCollision(furniture), [furniture])
  useEffect(() => {
    if(navigation==='walk'){
      const {x,z}=camera.position
      camera.position.y=groundHeight(x,z)+rise(floors,x,z)+EYE_HEIGHT
      invalidate()
    }
  },[camera,floors,navigation,invalidate])
  const angles = useRef(new THREE.Euler(0, 0, 0, 'YXZ'))
  const dragging = useRef<{ id: number; x: number; y: number } | null>(null)

  useEffect(() => {
    keys.current.clear()
    if (navigation === 'walk') {
      camera.position.set(6.18, EYE_HEIGHT+rise(floors,6.18,6.4), 6.4)
      camera.lookAt(6.18, EYE_HEIGHT, 3.96)
    }
    angles.current.setFromQuaternion(camera.quaternion, 'YXZ')
    invalidate()
  }, [camera, invalidate, navigation, resetKey])

  useEffect(() => {
    const { x, z } = camera.position
    if (navigation !== 'walk' || !occupied(x, z)) return
    const p = freePosition(x, z, (a, b) =>
      occupied(a, b) || blockedByWalls(a, b) || blockedByDoors(a, b, scene))
    camera.position.set(p.x, groundHeight(p.x, p.z) + rise(floors,p.x,p.z) + EYE_HEIGHT, p.z)
    invalidate()
  }, [camera, invalidate, navigation, occupied, resetKey, scene])

  useEffect(() => {
    const canvas = gl.domElement
    const perspective = camera as THREE.PerspectiveCamera
    const previousFov = perspective.fov,
      previousNear = perspective.near
    perspective.fov = 72
    perspective.near = 0.035
    perspective.updateProjectionMatrix()
    invalidate()
    const down = (e: KeyboardEvent) => {
      if (
        document.querySelector('dialog[open]') ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(
          (e.target as HTMLElement)?.tagName ?? '',
        )
      )
        return
      if (e.code === 'KeyE' && !e.repeat) {
        e.preventDefault()
        activate()
        return
      }
      if (!keysUsed.has(e.code)) return
      e.preventDefault()
      keys.current.add(e.code)
      invalidate()
    }
    const up = (e: KeyboardEvent) => {
      keys.current.delete(e.code)
    }
    const blur = () => {
      keys.current.clear()
      dragging.current = null
    }
    const pointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || document.pointerLockElement === canvas) return
      dragging.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
    }
    function turn(dx: number, dy: number) {
      angles.current.y -= dx * 0.0025
      angles.current.x = THREE.MathUtils.clamp(
        angles.current.x - dy * 0.0025,
        -Math.PI / 2 + 0.02,
        Math.PI / 2 - 0.02,
      )
      camera.quaternion.setFromEuler(angles.current)
      invalidate()
    }
    const pointerMove = (e: PointerEvent) => {
      const p = dragging.current
      if (!p || p.id !== e.pointerId || document.pointerLockElement === canvas)
        return
      turn(e.clientX - p.x, e.clientY - p.y)
      p.x = e.clientX
      p.y = e.clientY
    }
    const mouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement === canvas) turn(e.movementX, e.movementY)
    }
    const click = (e: MouseEvent) => {
      if (document.pointerLockElement !== canvas) return
      e.stopImmediatePropagation()
      activate()
    }
    document.addEventListener('mousemove', mouseMove)
    document.addEventListener('pointerlockchange', blur)
    canvas.addEventListener('click', click, true)
    const pointerUp = (e: PointerEvent) => {
      if (dragging.current?.id === e.pointerId) dragging.current = null
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    canvas.addEventListener('pointerdown', pointerDown)
    window.addEventListener('pointermove', pointerMove)
    window.addEventListener('pointerup', pointerUp)
    window.addEventListener('pointercancel', pointerUp)
    const previousTouchAction = canvas.style.touchAction
    canvas.style.touchAction = 'none'
    return () => {
      document.removeEventListener('mousemove', mouseMove)
      document.removeEventListener('pointerlockchange', blur)
      canvas.removeEventListener('click', click, true)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      canvas.removeEventListener('pointerdown', pointerDown)
      window.removeEventListener('pointermove', pointerMove)
      window.removeEventListener('pointerup', pointerUp)
      window.removeEventListener('pointercancel', pointerUp)
      canvas.style.touchAction = previousTouchAction
      keys.current.clear()
      dragging.current = null
      perspective.fov = previousFov
      perspective.near = previousNear
      perspective.updateProjectionMatrix()
      invalidate()
    }
  }, [camera, gl, invalidate, scene])

  useFrame(() => {
    const hit = target()
    const text = !hit
      ? ''
      : 'door' in hit
        ? doors[hit.door]
          ? 'Закрыть дверь'
          : 'Открыть дверь'
        : lit.includes(hit.light)
          ? 'Выключить свет'
          : 'Включить свет'
    if (last.current !== text) {
      last.current = text
      prompt(text)
    }
  })
  useFrame((_, delta) => {
    const held = keys.current
    const forward =
      Number(held.has('KeyW') || held.has('ArrowUp')) -
      Number(held.has('KeyS') || held.has('ArrowDown'))
    const side =
      Number(held.has('KeyD') || held.has('ArrowRight')) -
      Number(held.has('KeyA') || held.has('ArrowLeft'))
    const vertical =
      navigation === 'fly'
        ? Number(held.has('Space')) -
          Number(held.has('ShiftLeft') || held.has('ShiftRight'))
        : 0
    if (!forward && !side && !vertical) return
    const direction = new THREE.Vector3(side, vertical, -forward).normalize()
    if (navigation === 'fly') {
      direction.y = 0
      direction.applyQuaternion(camera.quaternion)
      direction.y += vertical
      direction.normalize()
    } else
      direction.applyAxisAngle(new THREE.Vector3(0, 1, 0), angles.current.y)
    direction.multiplyScalar(
      (navigation === 'fly'
        ? 4
        : held.has('ShiftLeft') || held.has('ShiftRight')
          ? 3.8
          : 2.2) * Math.min(delta, 0.05),
    )
    if (navigation === 'fly') camera.position.add(direction)
    else {
      const p = moveWalking(
        camera.position.x,
        camera.position.z,
        direction.x,
        direction.z,
        (x, z) => occupied(x, z) || blockedByWalls(x, z) || blockedByDoors(x, z, scene),
      )
      camera.position.set(p.x, groundHeight(p.x, p.z) + rise(floors,p.x,p.z) + EYE_HEIGHT, p.z)
    }
    invalidate()
  })
  return null
}
