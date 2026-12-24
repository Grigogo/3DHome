import { useEffect, useMemo } from 'react'
import {useSurface} from './baked'
import { MODEL as HOUSE_GEOMETRY } from '../house/model'
import { buildWalls } from './wallGeometry'
import type { Visibility } from '../house/visibility'

export function Walls({ cut, visible }: { cut: boolean; visible: Visibility }) {
  const block=useSurface('arbolite'),cement=useSurface('concrete'),pine=useSurface('pine')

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
          <meshStandardMaterial {...cement} color="#fffefa" roughness={1} normalScale={[.45,.45]} />
        </mesh>
      )}
      {visible.blocks && (
        <mesh geometry={walls.blocks} castShadow receiveShadow>
          <meshStandardMaterial
            {...block} normalScale={[.88,.88]} roughness={1}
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
          <meshStandardMaterial {...pine} color="#d7b78b" roughness={1} />
        </mesh>
      )}
    </group>
  )
}
