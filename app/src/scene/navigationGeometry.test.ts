import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  blockedByDoors,
  blockedByWalls,
  groundHeight,
  moveWalking,
} from './navigationGeometry'

describe('walking collision', () => {
  it('blocks walls and windows while leaving the arch open', () => {
    expect(blockedByWalls(7.4, 3.96)).toBe(true)
    expect(blockedByWalls(6.18, 3.96)).toBe(false)
    expect(blockedByWalls(7.4, 8.08)).toBe(true)
  })
  it('uses substeps so a large movement cannot tunnel through a wall', () => {
    const point = moveWalking(7.4, 5, 0, -3, blockedByWalls)
    expect(point.z).toBeGreaterThan(4.05)
  })
  it('uses the actual rotated door leaf', () => {
    const scene = new THREE.Scene()
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.04))
    leaf.name = 'door-leaf'
    leaf.position.set(2, 1, 2)
    scene.add(leaf)
    expect(blockedByDoors(2.4, 2, scene)).toBe(true)
    leaf.rotation.y = Math.PI / 2
    expect(blockedByDoors(2.4, 2, scene)).toBe(false)
    expect(blockedByDoors(2, 2.4, scene)).toBe(true)
  })
  it('uses floor, steps and ground elevations', () => {
    expect(groundHeight(7, 5)).toBe(0)
    expect(groundHeight(11, -1)).toBe(0)
    expect(groundHeight(11, -1.55)).toBe(-0.125)
    expect(groundHeight(20, 20)).toBe(-0.5)
  })
})
