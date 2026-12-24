// Periodic, deterministic wood maps. The fibres run horizontally (along X).
export function wood(w, h, plywood = false) {
  const rgb = new Uint8Array(w * h * 3);
  const height = new Float32Array(w * h);
  const tau = Math.PI * 2;
  const fract = n => n - Math.floor(n);
  const hash = (x, y, seed) => fract(Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123);
  const noise = (x, y, nx, ny, seed) => {
    x *= nx; y *= ny;
    const ix = Math.floor(x), iy = Math.floor(y);
    let fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const x0 = ((ix % nx) + nx) % nx, x1 = (x0 + 1) % nx;
    const y0 = ((iy % ny) + ny) % ny, y1 = (y0 + 1) % ny;
    const a = hash(x0, y0, seed), b = hash(x1, y0, seed);
    const c = hash(x0, y1, seed), d = hash(x1, y1, seed);
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  };
  const knots = plywood
    ? [[.22, .23, .038, .035], [.72, .69, .027, .026], [.88, .12, .018, .019]]
    : [[.21, .28, .042, .042], [.68, .68, .031, .032], [.89, .13, .018, .020]];
  for (let j = 0; j < h; j++) {
    const y = j / h;
    for (let i = 0; i < w; i++) {
      const x = i / w;
      const broad = noise(x, y, 3, 5, 1) - .5;
      const medium = noise(x, y, 7, 18, 2) - .5;
      const fine = noise(x, y, 18, 75, 3) - .5;
      // Periodic displacement keeps growth bands continuous at every edge.
      let warp = .018 * broad + .004 * medium + .003 * Math.sin(tau * (x * 2 + y));
      let knotTone = 0, knotRidge = 0;
      for (const [kx, ky, rx, ry] of knots) {
        let dx = x - kx, dy = y - ky;
        dx -= Math.round(dx); dy -= Math.round(dy);
        const r2 = (dx / rx) ** 2 + (dy / ry) ** 2;
        const influence = Math.exp(-r2 * .32);
        warp += Math.sign(dy || 1) * ry * .46 * influence;
        const core = Math.exp(-r2 * 3.4);
        const ring = Math.exp(-r2 * .85) * (.5 + .5 * Math.cos(Math.sqrt(r2) * 17));
        knotTone += core * .46 + ring * .12;
        knotRidge += ring * .08 + core * .05;
      }
      const bands = plywood ? 15 : 22;
      const phase = tau * (bands * (y + warp) + .11 * broad);
      const wave = .5 + .5 * Math.sin(phase);
      const latewood = Math.pow(wave, plywood ? 6 : 9);
      const secondary = .5 + .5 * Math.sin(phase * 2 + medium * 2);
      const fibers = noise(x, y, 13, 145, 4);
      const micro = hash(i, j, 8);
      const grain = latewood * (plywood ? .16 : .22) + secondary * .025 + knotTone;
      const variation = broad * .13 + medium * .055 + fine * .025 + (fibers - .5) * .035 + (micro - .5) * .018;
      const base = plywood ? [220, 185, 137] : [224, 193, 148];
      const n = j * w + i, p = n * 3;
      rgb[p] = Math.max(0, Math.min(255, base[0] + variation * 100 - grain * 76));
      rgb[p + 1] = Math.max(0, Math.min(255, base[1] + variation * 90 - grain * 84));
      rgb[p + 2] = Math.max(0, Math.min(255, base[2] + variation * 72 - grain * 78));
      height[n] = Math.max(0, Math.min(1, .56 - latewood * .16 - knotRidge + medium * .06 + (fibers - .5) * .045 + (micro - .5) * .012));
    }
  }
  return { rgb, height };
}
