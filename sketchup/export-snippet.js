/* Вставляется в копию index.html перед setMode(...): выгружает сцену для SketchUp.
   Координаты: three.js (x, y-вверх, z) -> SketchUp (x, -z, y), метры. */
if (location.hash === '#export') {
  DOORS.forEach(d => { d.a = d.oa; d.g.rotation.y = d.a; }); // двери открыты — чтобы ходить
  scene.updateMatrixWorld(true);
  const info = new Map(); // top-level object -> {t: тег, n: имя, k: ключ группы}
  const set = (o, t, n, k) => o && info.set(o, { t, n, k: k || null });
  furnList.forEach(g => set(g, 'furn', g.userData.name));
  radList.forEach(g => set(g, 'rad', g.userData.name));
  HD.POINTS.forEach(e => set(e.obj, e.L, `${e.id} · ${HD.kindName(e)}${e.g && GRP[e.g] ? ' · ' + e.g : ''}`));
  HD.LIGHTS.forEach(l => set(l.obj, 'light', `${l.id} · ${HD.kindName(l)}${l.g ? ' · ' + l.g : ''}`));
  ROUTES.boxes.forEach(b => set(b.obj, 'box', `${b.id} · распаечная коробка ${b.g}`));
  [...HD.PW, 'lvr'].forEach(L => LAYER[L].objs.forEach(m => set(m, L, `${m.userData.line} · ${GRP[m.userData.line].n}`, 'w:' + m.userData.line)));
  DOORS.forEach(d => set(d.g, 'doors', d.n));
  ceilings.forEach(m => set(m, 'ceil', 'Потолок', 'ceil'));
  [ground, path].forEach(m => set(m, 'site', 'Участок', 'site'));
  const cutSet = new Set(cutList);

  const mats = [], matIdx = new Map(), texs = {};
  function matOf(m) {
    let key = m.uuid; if (matIdx.has(key)) return matIdx.get(key);
    const r = { c: '#' + m.color.getHexString() };
    if (m.transparent && m.opacity < 1) r.a = +m.opacity.toFixed(2);
    if (m.map && m.map.image && m.map.image.toDataURL) {
      const im = m.map.image; let id = im.__id;
      if (!id) { id = im.__id = 'tex' + Object.keys(texs).length; texs[id] = im.toDataURL('image/png'); }
      r.tex = id; r.ts = m.map.userData.size || 1;
      // похожие материалы с одной текстурой — один материал SketchUp
      key = 'tex:' + id; if (matIdx.has(key)) { matIdx.set(m.uuid, matIdx.get(key)); return matIdx.get(key); }
    } else {
      key = r.c + (r.a || '') + (m.emissive && m.emissiveIntensity > .5 ? 'e' : '');
      if (m.emissive && m.emissiveIntensity > .5 && m.emissive.getHex()) r.e = 1;
      if (matIdx.has(key)) { matIdx.set(m.uuid, matIdx.get(key)); return matIdx.get(key); }
    }
    mats.push(r); matIdx.set(key, mats.length - 1); matIdx.set(m.uuid, mats.length - 1); return mats.length - 1;
  }

  const groups = new Map(); // ключ -> {n, t, p: {mat: [polys]}}
  const R4 = v => Math.round(v * 10000) / 10000;
  const v = new THREE.Vector3(), nA = new THREE.Vector3(), nB = new THREE.Vector3(), tA = new THREE.Triangle(), tB = new THREE.Triangle();
  function addMesh(mesh, g) {
    const geo = mesh.geometry, pos = geo.attributes.position, idx = geo.index;
    const W = (i) => { v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld); return [R4(v.x), R4(-v.z), R4(v.y)]; };
    const ranges = geo.groups.length ? geo.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
    for (const rg of ranges) {
      const m = Array.isArray(mesh.material) ? mesh.material[rg.materialIndex] : mesh.material;
      const mi = matOf(m), list = (g.p[mi] = g.p[mi] || []);
      const I = k => idx ? idx.getX(k) : k;
      for (let k = rg.start; k < rg.start + rg.count; k += 3) {
        const a = I(k), b = I(k + 1), c = I(k + 2);
        // пара треугольников (a,b,d)(b,c,d) в одной плоскости -> четырёхугольник
        if (idx && k + 5 < rg.start + rg.count) {
          const a2 = I(k + 3), b2 = I(k + 4), c2 = I(k + 5);
          if (b === a2 && c === c2) {
            tA.setFromAttributeAndIndices(pos, a, b, c); tB.setFromAttributeAndIndices(pos, a2, b2, c2);
            tA.getNormal(nA); tB.getNormal(nB);
            if (nA.dot(nB) > .99999) { list.push([...W(a), ...W(b), ...W(b2), ...W(c)]); k += 3; continue; }
          }
        }
        tA.setFromAttributeAndIndices(pos, a, b, c); if (tA.getArea() < 1e-9) continue;
        list.push([...W(a), ...W(b), ...W(c)]);
      }
    }
  }
  function group(key, t, n) { if (!groups.has(key)) groups.set(key, { n, t, p: {} }); return groups.get(key); }
  let auto = 0;
  scene.children.forEach(top => {
    if (top.isLight || top.isSprite || top.isCamera) return;
    let inf = info.get(top);
    if (!inf) {
      const m = top.isMesh ? top : null;
      if (m && Array.isArray(m.material)) inf = { t: 'walls', n: 'Стены', k: 'walls' };
      else if (m && cutSet.has(m)) inf = { t: 'win', n: 'Окна, подоконники и откосы', k: 'win' };
      else if (m && m.material.map && m.geometry.type === 'PlaneGeometry') {
        const r = ROOMS.find(r => Math.abs(r.cx - m.position.x) < .01 && Math.abs(r.cz - m.position.z) < .01);
        inf = { t: 'floor', n: 'Пол · ' + (r ? r.name : ''), k: null };
      } else if (m && m.position.y < 0 && m.geometry.type === 'BoxGeometry') inf = { t: 'base', n: 'Цоколь и крыльцо', k: 'base' };
      else if (m && ['CylinderGeometry', 'IcosahedronGeometry'].includes(m.geometry.type)) inf = { t: 'site', n: 'Участок', k: 'site' };
      else inf = { t: 'misc', n: top.userData.name || 'Прочее', k: null };
    }
    const g = group(inf.k || 'o' + (auto++), inf.t, inf.n);
    top.traverse(o => { if (o.isMesh && !o.isSprite) addMesh(o, g); });
  });

  const out = {
    tags: [...HD.LAYERS.map(l => ({ id: l.id, n: l.n, c: l.c })),
      { id: 'walls', n: 'Стены', c: '#eee8de' }, { id: 'win', n: 'Окна', c: '#bfe3f0' }, { id: 'doors', n: 'Двери', c: '#c49a6c' },
      { id: 'floor', n: 'Полы', c: '#c49a6c' }, { id: 'ceil', n: 'Потолок', c: '#f7f6f2' }, { id: 'base', n: 'Цоколь и крыльцо', c: '#8d918e' },
      { id: 'site', n: 'Участок', c: '#7f9a6c' }, { id: 'misc', n: 'Прочее', c: '#999999' }],
    mats, texs,
    groups: [...groups.values()].filter(g => Object.keys(g.p).length),
    rooms: ROOMS.map(r => ({ id: r.id, n: r.name, x: r.cx, y: -r.cz, a: r.area })),
    pts: [...HD.POINTS, ...HD.LIGHTS, ...ROUTES.boxes].map(e => ({ id: e.id, L: e.L, x: R4(e.x), y: R4(-e.z), z: R4(e.k === 'jb' ? e.h : e.n === 'c' ? Math.min(e.y || H, H) : e.n === 'r' ? 4.6 : (e.h ?? e.y)) })),
  };
  const s = document.createElement('script'); s.type = 'application/json'; s.id = 'EXPORT'; s.textContent = JSON.stringify(out); document.body.appendChild(s);
}
