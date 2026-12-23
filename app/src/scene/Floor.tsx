import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  floorLayers,
  floorTop,
  materials,
  type FloorLayer,
} from '../house/model'
import { floorFields, thresholdRects } from './foundationGeometry'

function pieces(id: FloorLayer) {
  const boxes: THREE.BoxGeometry[] = []
  const height = materials[id].thickness
  function add(
    x: number,
    z: number,
    w: number,
    d: number,
    alongZ: boolean,
    h = height as number,
    drop = 0,
  ) {
    const g = new THREE.BoxGeometry(w, h, d)
    const uv = g.attributes.uv,
      pos = g.attributes.position
    const seed = boxes.length * 0.371
    for (let n = 0; n < pos.count; n++) {
      const u = alongZ ? pos.getZ(n) : pos.getX(n),
        v = alongZ ? pos.getX(n) : pos.getZ(n)
      uv.setXY(
        n,
        u / (id === 'board' ? 6 : 1.9) + seed,
        (v + pos.getY(n)) / 0.82 + seed * 0.72,
      )
    }
    g.translate(x + w / 2, floorTop(id) - h / 2 - drop, z + d / 2)
    const shade =
      id === 'board'
        ? 0.8 + 0.19 * (0.5 + 0.5 * Math.sin(Math.floor(boxes.length / 3) * 73))
        : 1
    const colors = new Float32Array(pos.count * 3).fill(shade)
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    boxes.push(g)
  }
  for (const {
    x: [x, end],
    z: [z, back],
    cross,
  } of floorFields) {
    const width = end - x,
      depth = back - z
    if (id === 'joist') {
      const b = materials.joist.width
      const span = (cross ? depth : width) - b
      const count = Math.ceil(span / 0.6)
      for (let i = 0; i <= count; i++) {
        const offset = (i * span) / count
        if (cross) add(x, z + offset, width, b, false)
        else add(x + offset, z, b, depth, true)
      }
    } else if (id === 'board') {
      const span = cross ? width : depth
      const count = Math.ceil(span / 0.14)
      const pitch = span / count
      for (let i = 0; i < count; i++) {
        const strip = (
          offset: number,
          size: number,
          h: number,
          drop: number,
        ) => {
          if (cross) add(x + i * pitch + offset, z, size, depth, true, h, drop)
          else add(x, z + i * pitch + offset, width, size, false, h, drop)
        }
        // Conditional 8 mm tongue, centered within the 30 mm section.
        strip(0, pitch - 0.001, 0.01, 0)
        strip(
          i === 0 ? 0 : 0.008,
          pitch - (i === 0 ? 0 : 0.008) + (i === count - 1 ? -0.001 : 0.008),
          0.01,
          0.01,
        )
        strip(0, pitch - 0.001, 0.01, 0.02)
      }
    } else {
      for (let j = 0; j < depth; j += 1.525) {
        for (let i = j % 3.05 === 0 ? 0 : -0.7625; i < width; i += 1.525) {
          const start = Math.max(i, 0)
          add(
            x + start,
            z + j,
            Math.min(i + 1.525, width) - start - 0.0015,
            Math.min(1.525, depth - j) - 0.0015,
            false,
          )
        }
      }
    }
  }
  // Верх порогов на уровне фанеры.
  if (id === 'plywood')
    for (const {
      x: [x0, x1],
      z: [z0, z1],
    } of thresholdRects()) {
      add(x0, z0, x1 - x0, z1 - z0, false)
    }
  const merged = mergeGeometries(boxes)
  boxes.forEach((box) => box.dispose())
  return merged
}

function timber(id: FloorLayer) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle =
    id === 'plywood' ? '#dbbd92' : id === 'board' ? '#d3a370' : '#b98859'
  ctx.fillRect(0, 0, 1024, 512)
  let seed = 73
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  for (let i = 0; i < 820; i++) {
    const v = rand() * 512
    ctx.lineWidth = 0.3 + rand() * 1.6
    ctx.strokeStyle =
      rand() > 0.4 ? 'rgba(99,50,19,.11)' : 'rgba(255,240,188,.23)'
    ctx.beginPath()
    for (let u = 0; u <= 1024; u += 4) {
      const a = (u * Math.PI) / 512
      const y =
        v +
        Math.sin(a * 2 + v * 0.027) * 6 +
        Math.sin(a * 4 + v * 0.039) * 2 +
        Math.sin(a + v * 0.012) * 9 +
        rand() * 0.7
      ctx.lineTo(u, y)
    }
    ctx.stroke()
  }
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}
function Layer({ id }: { id: FloorLayer }) {
  const geometry = useMemo(() => pieces(id), [id])
  const map = useMemo(() => timber(id), [id])
  useEffect(
    () => () => {
      geometry.dispose()
      map.dispose()
    },
    [geometry, map],
  )
  return (
    <mesh geometry={geometry} receiveShadow castShadow>
      <meshStandardMaterial map={map} vertexColors roughness={0.87} />
    </mesh>
  )
}
export function Floor({ visible }: { visible: Record<FloorLayer, boolean> }) {
  return (
    <>
      {floorLayers
        .filter((id) => visible[id])
        .map((id) => (
          <Layer key={id} id={id} />
        ))}
    </>
  )
}
