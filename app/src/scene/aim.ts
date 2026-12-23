import * as THREE from 'three'

type Target = { door: number } | { light: string }

function targetOf(object: THREE.Object3D): Target | null {
  for (let node: THREE.Object3D | null = object; node; node = node.parent) {
    if (typeof node.userData.door === 'number')
      return { door: node.userData.door }
    if (typeof node.userData.light === 'string')
      return { light: node.userData.light }
  }
  return null
}

function isRendered(hit: THREE.Intersection): boolean {
  const mesh = hit.object as THREE.Mesh
  const material = Array.isArray(mesh.material)
    ? mesh.material[hit.face?.materialIndex ?? 0]
    : mesh.material
  return !!material && material.visible && material.colorWrite
}

export function aim(camera: THREE.Camera, scene: THREE.Scene): Target | null {
  scene.updateMatrixWorld(true)
  camera.updateWorldMatrix(true, false)
  const candidates: THREE.Mesh[] = []
  const meshes: THREE.Mesh[] = []
  scene.traverseVisible((object) => {
    if (!(object instanceof THREE.Mesh)) return
    meshes.push(object)
    if (targetOf(object)) candidates.push(object)
  })
  if (!candidates.length) return null

  const ray = new THREE.Raycaster()
  ray.setFromCamera(new THREE.Vector2(0, 0), camera)
  ray.far = 2.6
  const candidate = ray.intersectObjects(candidates, false).find(isRendered)
  if (!candidate) return null

  // Only test potentially expensive scene geometry after a target is hit.
  ray.far = candidate.distance
  const nearest = ray.intersectObjects(meshes, false).find(isRendered)
  return nearest ? targetOf(nearest.object) : null
}
