// Конвертер: house-data.js + стены/проёмы из index.html -> план формата kasiopa-home-plans (1 м = 50 px)
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
global.window = {}; require(path.join(ROOT, 'house-data.js')); const HD = window.HOUSE;
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const WALLS = eval(html.match(/const WALLS = (\[[\s\S]*?\n\]);/)[1]);
const S = 50, r2 = v => Math.round(v * 10) / 10, X = p => (p - 58) / 100, Z = p => (p - 60) / 100;
const els = []; let id = 1; const add = e => { e.id = id++; els.push(e); return e; };

// участок (условный контейнер, чтобы уличные точки были внутри зоны)
add({ type: 'garden', x: -100, y: -100, w: 14.3 * S + 200, h: 8.23 * S + 200, label: 'Участок (условно)', notes: 'Верх плана — восток, низ — запад, лево — север, право — юг' });
// помещения
HD.ROOMS.forEach(r => add({ type: 'room', x: r2(r.x1 * S), y: r2(r.z1 * S), w: r2((r.x2 - r.x1) * S), h: r2((r.z2 - r.z1) * S), label: r.name,
  notes: `${r.area} м². Норма освещённости ${r.E} лк (${r.En}). Стены — арболит; потолок деревянный, H=2,95 м` }));
// проёмы
WALLS.forEach(w => {
  const [a1, b1, a2, b2] = w.r, horiz = (a2 - a1) >= (b2 - b1);
  (w.op || []).forEach(o => {
    const len = (o.b - o.a) / 100 * S, type = o.t === 'd' ? 'door' : o.t === 'a' ? 'opening' : (o.b - o.a > 90 ? 'window2' : 'window');
    if (horiz) add({ type, x: r2(X(o.a) * S), y: r2(Z((b1 + b2) / 2) * S - 6), w: r2(len), h: 12, rot: 0 });
    else { const cx = X((a1 + a2) / 2) * S, cz = (Z(o.a) + Z(o.b)) / 2 * S; add({ type, x: r2(cx - len / 2), y: r2(cz - 6), w: r2(len), h: 12, rot: 90 }); }
  });
});
// типы
const ROT = { '+z': 0, '-z': 180, '+x': 270, '-x': 90 };
const G = HD.GROUP, gnote = g => G[g] ? (G[g].t === 'lv' ? `${g}: ${G[g].n}` : `${g}: ${G[g].a}, ${G[g].rcd}, кабель ${G[g].cab} — ${G[g].n}`) : '';
const POWER = g => g && G[g] && !['lv'].includes(G[g].t);
function mapPoint(p) {
  const k = p.k, g = p.g;
  const sockLbl = { o1: 'Розетка', o2: 'Розетка ×2', o3: 'Блок 3 розеток', ousb: 'Розетка+USB', ow: 'Розетка IP44', oe: 'Розетка IP54', op: 'Розетка 16–20 А' };
  if (k === 'op' && g === 'Q7') return ['oven', 'Духовой шкаф'];
  if (k === 'o1' && g === 'Q8') return ['dishwasher', 'Посудомойка'];
  if (k === 'ow' && g === 'Q9') return ['washer', 'Стиральная'];
  if (k === 'o1' && g === 'Q17') return ['washer', 'Сушильная'];
  if (k === 'ow' && g === 'Q16') return ['waterheater', 'Водонагреватель 100 л'];
  if (k === 'o1' && g === 'Q4' && /Холодильник/.test(p.d)) return ['fridge', 'Холодильник'];
  if (k === 'o1' && g === 'Q23') return ['socket', 'Насос скважины'];
  if (k === 'o1' && g === 'Q21') return ['socket', 'Конвектор 1,5 кВт'];
  if (sockLbl[k]) return ['socket', sockLbl[k]];
  if (k === 'oterm') return { Q6: ['hob', 'Варочная 7,4 кВт'], Q15: ['boiler', 'Электрокотёл 9 кВт'], Q10: ['socket', 'Полотенцесушитель (вывод)'], Q24: ['junctionbox', 'Греющий кабель'] }[g];
  if (k === 'res') return g === 'R4' ? ['junctionbox', 'Резерв: тв. топливо'] : ['aircon', 'Резерв: кондиционер'];
  if (k === 'th') return ['thermostat', 'Терморегулятор'];
  if (k === 's1' || k === 's2' || k === 's3') return [p.pass ? 'twoway' : 'switch', (p.pass ? 'Проходной ' : 'Выкл. ') + k[1] + '-кл.'];
  if (k === 'panel') return ['panel', 'ЩР 54 мод.']; if (k === 'inbox') return ['panel', 'ЩВ'];
  if (k === 'media') return ['netcabinet', 'Медиащит'];
  if (k === 'kup') return ['junctionbox', 'КУП'];
  return { rj: ['rj45', 'RJ45'], tvrj: ['tvsocket', 'ТВ + RJ45'], ap: ['wifi', 'Wi-Fi PoE'], cam: ['camera', 'Камера PoE'], ant: ['router', '4G/5G модем'],
    leak: ['sensor', 'Датчик протечки'], valve: ['valve', 'Краны с приводом'], smoke: ['smoke', 'Дымовой'], heat: ['smoke', 'Тепловой'], lvres: ['rj45', 'Резерв СС'] }[k] || ['note', HD.kindName ? HD.kindName(k) : k];
}
const LMAP = { spot: 'spot', deco: 'ceilinglight', ceil: 'ceilinglight', pend: 'ceilinglight', lin: 'ceilinglight', strip: 'ceilinglight', sconce: 'walllight', mirror: 'walllight', step: 'walllight', out: 'outdoorlight', fan: 'ventilation' };
const pos = p => { const [nx, nz] = HD.NV[p.n] || [0, 0], off = p.room === 'out' ? .25 : .15; return [r2((p.x + nx * off) * S), r2((p.z + nz * off) * S)]; };
HD.POINTS.forEach(p => {
  const [type, label] = mapPoint(p), [x, y] = pos(p);
  const keep = ['panel', 'netcabinet', 'boiler', 'aircon', 'hob', 'oven', 'waterheater', 'router', 'valve'].includes(type) || /Насос|Конвектор|Полотенце|16–20|Греющий|Резерв|КУП|Сушильная/.test(label);
  const e = { type, x, y, rot: ROT[p.n] || 0, label: keep ? label : '', notes: [label, p.d, p.h != null && p.n !== 'c' ? `Высота оси ${p.h} м` : '', gnote(p.g)].filter(Boolean).join('. ') };
  if (POWER(p.g)) e.circuit = p.g;
  add(e);
});
HD.LIGHTS.forEach(l => {
  const [x, y] = pos(l), K = HD.KINDS[l.k];
  add({ type: LMAP[l.k] || 'ceilinglight', x, y, rot: ROT[l.n] || 0, circuit: l.g, label: '',
    notes: [K.n, l.lm ? `${l.lm} лм, ${l.K} K, Ra ${l.Ra}, ${l.W} Вт` : `${l.W} Вт`, l.ip, l.d, `Сценарий: ${HD.SCENES[l.sc].n}`, gnote(l.g)].filter(Boolean).join('. ') });
});
// трассы и распаечные коробки на чердаке
const R = HD.routes();
R.boxes.forEach(b => add({ type: 'junctionbox', x: r2(b.x * S), y: r2(b.z * S), label: '', notes: `${b.id} (на чердаке). ${b.d}` }));
// на плане — только фидеры от щита (до распаечной коробки или до прибора); отпуски от коробок к точкам не рисуем, чтобы не загромождать
const isBox = (x, z) => R.boxes.some(b => Math.abs(b.x - x) < 1e-6 && Math.abs(b.z - z) < 1e-6);
R.segs.filter(s => s.L !== 'lvr' && !isBox(s.pts[0][0], s.pts[0][2])).forEach(s => {
  const pts = []; s.pts.forEach(([x, , z]) => { const q = [r2(x * S), r2(z * S)]; const l = pts[pts.length - 1]; if (!l || l[0] !== q[0] || l[1] !== q[1]) pts.push(q); });
  if (pts.length < 2) return; pts.reverse();
  const cab = G[s.g].cab.replace(',', '.'), n = cab.split('×')[0];
  add({ type: `cable${n}G`, pts, spec: `${n}G${cab.split('×')[1]}`, label: s.g, notes: `Фидер ${s.g} от ЩР. По чердаку в металлорукаве/стальной трубе. ${gnote(s.g)}` });
});
const plan = { format: 'kasiopa-home-plans', version: 2,
  meta: { id: 'dom-3dhome-1et', rev: 1, title: 'Дом: план с электрикой и слаботочкой', level: '1 этаж', standard: 'IEC', lang: 'ru' },
  elements: els, nextId: id };
fs.writeFileSync(path.join(__dirname, 'plan.json'), JSON.stringify(plan, null, 1));
console.log('elements', els.length);
