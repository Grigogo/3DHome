import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { MODEL as HOUSE_GEOMETRY } from '../house/model'
import { buildWalls } from './wallGeometry'
import type { Visibility } from '../house/visibility'

function arbolite() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 422
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#aaa99f'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  let seed = 91273
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 36000; i++) {
    const x = rand() * 1024,
      y = rand() * 422
    const tone = Math.floor(58 + rand() * 150),
      len = 2 + rand() * 27,
      width = 0.5 + rand() * 5
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rand() * Math.PI)
    ctx.fillStyle = `rgba(${tone + 8},${tone + 4},${tone - 4},${0.38 + rand() * 0.56})`
    ctx.beginPath()
    ctx.moveTo(-len / 2, 0)
    ctx.lineTo(-len * 0.2, -width / 2)
    ctx.lineTo(len / 2, -width * 0.1)
    ctx.lineTo(len * 0.25, width / 2)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 8
  return texture
}

export function Walls({ cut, visible }: { cut: boolean; visible: Visibility }) {
  const texture = useMemo(() => arbolite(), [])

  const walls = useMemo(
    () =>
      buildWalls(
        HOUSE_GEOMETRY.walls,
        HOUSE_GEOMETRY.openings,
        HOUSE_GEOMETRY.foot,
        cut,
      ),
    [cut],
  )
  useEffect(
    () => () => {
      texture.dispose()
    },
    [texture],
  )
  useEffect(
    () => () => {
      walls.masonry.dispose()
      walls.blocks.dispose()
      walls.finish.dispose()
      walls.frame.dispose()
      walls.drywall.dispose()
      walls.putty.dispose()
    },
    [walls],
  )
  return (
    <group onClick={(e) => e.stopPropagation()}>
      {visible.masonry && (
        <mesh geometry={walls.masonry} castShadow receiveShadow>
          <meshStandardMaterial color="#aaa89f" roughness={0.96} />
        </mesh>
      )}
      {visible.blocks && (
        <mesh geometry={walls.blocks} castShadow receiveShadow>
          <meshStandardMaterial
            map={texture}
            bumpMap={texture}
            bumpScale={0.006}
            roughness={0.96}
          />
        </mesh>
      )}
      {visible.finish && (
        <mesh geometry={walls.finish} castShadow receiveShadow>
          <meshStandardMaterial color="#ddd9cf" roughness={0.96} />
        </mesh>
      )}
      {visible.putty && (
        <mesh geometry={walls.putty} castShadow receiveShadow>
          <meshStandardMaterial color="#e8e5dd" roughness={0.96} />
        </mesh>
      )}
      {visible.drywall && (
        <mesh geometry={walls.drywall} castShadow receiveShadow>
          <meshStandardMaterial color="#e5e2d9" roughness={0.96} />
        </mesh>
      )}
      {visible.frame && (
        <mesh geometry={walls.frame} castShadow receiveShadow>
          <meshStandardMaterial color="#b89468" roughness={0.9} />
        </mesh>
      )}
    </group>
  )
}
