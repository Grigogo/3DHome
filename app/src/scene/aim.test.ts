import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { aim } from './aim'

function setup() {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100)
  const mesh = (z: number, x = 0) => {
    const object = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.5, 0.1),
      new THREE.MeshBasicMaterial(),
    )
    object.position.set(x, 0, z)
    scene.add(object)
    return object
  }
  return { scene, camera, mesh }
}

describe('aim', () => {
  it('finds door zero and inherited light tags at the center', () => {
    const { scene, camera, mesh } = setup()
    const group = new THREE.Group()
    group.userData.light = 'kitchen'
    scene.add(group)
    const light = mesh(-2)
    group.add(light)
    expect(aim(camera, scene)).toEqual({ light: 'kitchen' })
    const door = mesh(-1)
    door.userData.door = 0
    expect(aim(camera, scene)).toEqual({ door: 0 })
  })

  it('respects range, occlusion, and invisible surfaces', () => {
    const { scene, camera, mesh } = setup()
    const target = mesh(-2)
    target.userData.door = 3
    const wall = mesh(-1)
    expect(aim(camera, scene)).toBeNull()
    wall.material.colorWrite = false
    expect(aim(camera, scene)).toEqual({ door: 3 })
    wall.material.colorWrite = true
    wall.visible = false
    expect(aim(camera, scene)).toEqual({ door: 3 })
    target.position.z = -3
    expect(aim(camera, scene)).toBeNull()
  })

  it('does not raycast blockers when there is no candidate under the crosshair', () => {
    const { scene, camera, mesh } = setup()
    const wall = mesh(-1)
    const raycast = vi.spyOn(wall, 'raycast')
    const target = mesh(-2, 3)
    target.userData.light = 'room'
    expect(aim(camera, scene)).toBeNull()
    expect(raycast).not.toHaveBeenCalled()
  })

  it('ignores targets hidden by an ancestor', () => {
    const { scene, camera, mesh } = setup()
    const group = new THREE.Group()
    group.visible = false
    scene.add(group)
    const target = mesh(-1)
    target.userData.door = 1
    group.add(target)
    expect(aim(camera, scene)).toBeNull()
  })
})
