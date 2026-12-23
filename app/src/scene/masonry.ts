import * as THREE from 'three'

// Иллюстративная фактура, не спецификация кладки. 8 кирпичей по ширине
// и 8 рядов на бесшовный фрагмент. Карта рельефа не меняет габариты.
export function masonry() {
  const w = 2048,
    h = 640
  const rgb = new Uint8Array(w * h * 4)
  const heights = new Uint8Array(w * h)
  let seed = 719
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
  const tones = Array.from({ length: 64 }, () => [
    random() * 22 - 11,
    random() * 8,
  ])
  // Периодический шум разных масштабов для пятнистости и неровности кромок.
  function field(step: number) {
    const cols = w / step,
      rows = h / step
    const lattice = Float32Array.from(
      { length: cols * rows },
      () => random() - 0.5,
    )
    return (x: number, y: number) => {
      const a = Math.floor(x / step),
        b = Math.floor(y / step)
      const i = (a + 1) % cols,
        j = (b + 1) % rows
      const fx = x / step - a,
        fy = y / step - b
      return (
        (1 - fy) *
          ((1 - fx) * lattice[b * cols + a] + fx * lattice[b * cols + i]) +
        fy * ((1 - fx) * lattice[j * cols + a] + fx * lattice[j * cols + i])
      )
    }
  }
  const fine = field(4),
    patch = field(16),
    broad = field(64)
  for (let y = 0; y < h; y++) {
    const row = Math.floor(y / 80)
    for (let x = 0; x < w; x++) {
      const offset = (x + (row % 2) * 128) % w
      const u = offset % 256,
        v = y % 80
      const i = y * w + x
      const [tone, warmth] = tones[row * 8 + Math.floor(offset / 256)]
      const grain = (random() - 0.5) * 17 + (random() - 0.5) * 12
      const pore = random() < 0.023 ? random() * 55 : 0
      const noise = fine(x, y) * 18 + patch(x, y) * 15 + broad(x, y) * 17
      const dist =
        noise * 0.14 +
        Math.min(u, 255 - u, v, 79 - v) +
        random() * 1.8 -
        (random() < 0.04 ? random() * 4 : 0)
      const blend = Math.max(0, Math.min(1, (dist - 4) / 3))
      const bevel = Math.max(0, 1 - Math.abs(dist - 8) / 4)
      const face =
        221 + tone + grain + noise - pore + bevel * (v > 40 ? 16 : -12)
      const contact = 1 - 0.32 * Math.exp(-y / 34)
      const mortar =
        151 + noise + grain * 1.7 + random() * 14 - (v > 40 ? 39 : 5)
      const shade = contact * (mortar * (1 - blend) + face * blend)
      rgb[i * 4] = Math.min(255, shade + 3)
      rgb[i * 4 + 1] = Math.min(255, shade)
      rgb[i * 4 + 2] = Math.min(255, shade - 3 - warmth)
      rgb[i * 4 + 3] = 255
      heights[i] = Math.max(
        0,
        Math.min(
          255,
          30 +
            Math.min(1, Math.max(0, (dist - 3) / 6)) * 185 +
            grain * 0.6 +
            noise * 0.6 -
            pore * 0.45,
        ),
      )
    }
  }
  const map = new THREE.DataTexture(rgb, w, h)
  map.colorSpace = THREE.SRGBColorSpace
  const bumpMap = new THREE.DataTexture(heights, w, h, THREE.RedFormat)
  for (const texture of [map, bumpMap]) {
    texture.repeat.x = 0.5
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.ClampToEdgeWrapping
    texture.magFilter = THREE.LinearFilter
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.generateMipmaps = true
    texture.anisotropy = 8
    texture.needsUpdate = true
  }
  return { map, bumpMap }
}
