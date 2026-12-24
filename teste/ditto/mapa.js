'use strict';
/* ---------- Tem um Ditto Entre Nós: o mapa (Reserva do Esquadrão) ----------
   Grade de 80 x 62 casas. FL: 0 = mata fechada (barra o passo e a visão), 1 = chão, 2 = água (barra só o passo).
   RM: número da área (-1 = trilha). Tudo aqui é fixo e igual para todo mundo; o que muda na partida está em jogo.js. */
const MW = 80, MH = 62, NC = MW * MH;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const h2 = (a, b) => hash(a * 12.9 + b * 78.2);
const ROOMS = [
  { k:'quartel', n:'Quartel',       ic:'🔔', x:30, y:4,  w:20, h:12, c:['#b48d5c', '#a67f50'] },
  { k:'viveiro', n:'Viveiro',       ic:'🌱', x:4,  y:5,  w:15, h:9,  c:['#7a5a36', '#6d4f2f'], door:1 },
  { k:'torre',   n:'Torre de vigia',ic:'🔭', x:61, y:5,  w:15, h:9,  c:['#6f9a4a', '#648d42'], door:1 },
  { k:'enferm',  n:'Enfermaria',    ic:'🩺', x:4,  y:21, w:15, h:9,  c:['#e9cfd6', '#dfc0ca'], door:1 },
  { k:'lago',    n:'Lago',          ic:'💧', x:31, y:22, w:18, h:11, c:['#78a852', '#6d9c49'] },
  { k:'pomar',   n:'Pomar',         ic:'🫐', x:61, y:21, w:15, h:9,  c:['#86ad4e', '#79a045'], door:1 },
  { k:'caverna', n:'Caverna',       ic:'🪨', x:4,  y:37, w:15, h:9,  c:['#5b5566', '#524c5d'], door:1, rock:1 },
  { k:'usina',   n:'Usina',         ic:'⚡', x:23, y:37, w:12, h:9,  c:['#6c7683', '#626c79'], door:1, rock:1 },
  { k:'acamp',   n:'Acampamento',   ic:'⛺', x:44, y:37, w:14, h:9,  c:['#a98b58', '#9d804f'], door:1 },
  { k:'ninhos',  n:'Ninhos',        ic:'🪺', x:61, y:37, w:15, h:9,  c:['#97a656', '#8a994c'], door:1 },
  { k:'represa', n:'Represa',       ic:'🌊', x:18, y:50, w:18, h:9,  c:['#939aa0', '#878e94'], door:1 },
  { k:'cais',    n:'Cais',          ic:'🎣', x:44, y:50, w:18, h:9,  c:['#d8c08a', '#ccb37c'], door:1 },
];
const RI = {}; ROOMS.forEach((r, i) => { RI[r.k] = i; r.i = i; r.cx = r.x + r.w / 2; r.cy = r.y + r.h / 2; });
const TRAILS = [
  [[18, 9.5], [24, 7], [31, 9.5]], [[49, 9.5], [55.5, 12], [62, 9.5]],
  [[11, 13], [8.5, 17.5], [11, 22]], [[68, 13], [71.5, 17.5], [68.5, 22]],
  [[40, 15], [40, 23]], [[18, 25.5], [25, 28.5], [32, 27.5]], [[48, 27.5], [54.5, 24], [62, 25.5]],
  [[11, 29], [13.5, 33.5], [11, 38]], [[68, 29], [65.5, 33.5], [68, 38]],
  [[40, 32], [39.5, 44], [40, 55]], [[34, 41.5], [40, 41.5], [45, 41.5]], [[57, 41.5], [62, 41.5]],
  [[11, 45], [7.5, 51], [12, 55.5], [19, 55.5]], [[68, 45], [72, 51], [68, 55.5], [61, 55.5]], [[35, 55.5], [45, 55.5]],
];
const FL = new Uint8Array(NC), RM = new Int8Array(NC).fill(-1), PB = new Uint8Array(NC), DB = new Uint8Array(NC), WR = new Uint8Array(NC);   // PB: enfeite no caminho; DB: cipó fechado; WR: parede de pedra
const cid = (x, y) => { const i = Math.floor(x), j = Math.floor(y); return i < 0 || j < 0 || i >= MW || j >= MH ? -1 : j * MW + i; };
/* enfeites e aparelhos: k = desenho, r = raio que barra o passo (0 = nada) */
const PROPS = [], STS = {}, HOLES = [], CAMS = [
  { n:'Trilha do Viveiro', x:24.5, y:7.6 }, { n:'Trilha do Lago', x:25, y:28.4 }, { n:'Trilha da Usina', x:39.8, y:44 }, { n:'Trilha dos Ninhos', x:66, y:33.4 } ];
const prop = (k, x, y, r, o) => { const p = Object.assign({ k, x, y, r:r || 0 }, o); PROPS.push(p); return p; };
const station = (id, k, x, y, r, n) => { STS[id] = prop(k, x, y, r == null ? .55 : r, { st:id, n, room:-1 }); STS[id].id = id; };
station('sino', 'sino', 40, 10, 1.15, 'Sino de emergência');
station('carimbo', 'mesa', 33.5, 6.7, .7, 'Mesa de fichas');
station('painel', 'painel', 46.6, 6.6, .7, 'Mapa do fogo');
station('radio2', 'radio', 47.6, 12.6, .55, 'Rádio do Quartel');
station('mudas', 'bancada', 8, 7.4, .75, 'Bancada de mudas');
station('regar', 'canteiro', 14.6, 11.4, .6, 'Canteiro');
station('radio1', 'quadro', 64.4, 7.6, .55, 'Quadro de recados');
station('binoculo', 'luneta', 69.6, 11.4, .4, 'Luneta');
station('cameras', 'monitor', 73.4, 7.8, .6, 'Câmeras das trilhas');
station('exame', 'maca', 7.6, 27.2, 0, 'Exame da Chansey');
station('ovo', 'chocadeira', 15.2, 22.8, .65, 'Chocadeira');
station('balde', 'cais_balde', 33.8, 30.6, .5, 'Balde do lago');
station('valv2', 'valvula', 46.6, 24.2, .5, 'Válvula do lago');
station('berries', 'caixas', 64.8, 23, .75, 'Caixas de berries');
station('pedras', 'pedras', 6.8, 40, .6, 'Pedras cantoras');
station('fossil', 'fossil', 16.3, 39.6, .65, 'Fóssil');
station('voltorb', 'tomada', 25, 39, .65, 'Bateria do Voltorb');
station('gerador', 'gerador', 25, 44, .75, 'Gerador');
station('vento', 'ventilador', 32.8, 38.8, .6, 'Ventiladores');
station('folhas', 'folhas', 47.8, 39.4, 0, 'Folhas secas');
station('ninho', 'ninho', 72.4, 40.2, .7, 'Ninho da Pidgey');
station('canos', 'canos', 24, 52.4, .65, 'Canos da represa');
station('valv1', 'valvula', 20.8, 56.6, .5, 'Válvula da represa');
station('pesca', 'pesca', 57.6, 54.6, .3, 'Ponto de pesca');
station('plot0', 'terra', 73.4, 11.6, 0, 'Terra fofa');
station('plot1', 'terra', 55.4, 43.8, 0, 'Terra fofa');
station('plot2', 'terra', 73, 28, 0, 'Terra fofa');
[[17, 28.2, 0], [33.4, 44.3, 0], [33.8, 57.2, 0], [31.8, 14, 1], [62.8, 28.2, 1], [62.9, 44.2, 2], [59.8, 51.8, 2]].forEach(([x, y, net], i) => HOLES.push({ x, y, net, i }));
/* moradores e enfeites */
const pk = (sp, x, y, r, s, a, o) => prop('pk', x, y, r, Object.assign({ sp, s:s || 1.3, a:a || 'Idle' }, o));
prop('mastro', 35.4, 5.6, .3); prop('mastro', 44.6, 5.6, .3); prop('banco', 34.6, 12.8, .5); prop('banco', 45, 13, .5); prop('hidrante', 37.2, 14.2, .3); prop('caixote', 48.4, 9.4, .45); prop('baldes', 31.8, 9.8, 0);
prop('vaso', 11.4, 6.6, .35); prop('vaso', 13.2, 6.6, .35); prop('vaso', 15, 6.6, .35, { f:1 }); prop('canteiro', 7.4, 11.6, .5); prop('canteiro', 11, 11.6, .5); pk(43, 5.8, 9.4, .35); pk(12, 17, 8.6, 0, 1.3, 'Idle', { fly:.9 });
prop('torre', 69.6, 9, 1.25); prop('caixote', 63.2, 11.6, .45); pk(163, 66.6, 6.8, .35); prop('toco', 75, 10, .35);
pk(113, 9.8, 23.4, .45, 1.4); prop('cama', 5.8, 23.6, .6); prop('cama', 12.6, 23, .6); prop('vaso', 17.2, 24.4, .35, { f:1 }); prop('biombo', 11.6, 27.4, .5);
pk(60, 44.6, 31.2, .35); prop('placa', 38, 31.6, .25); prop('banco', 41.8, 31.4, .5); prop('pedra', 33, 24.6, .5); prop('junco', 35.4, 25, 0); prop('junco', 44.8, 29.6, 0);
pk(143, 69.4, 25.6, 1.15, 1.7, 'Sleep'); prop('arvfruta', 66.4, 27.4, .5); prop('arvfruta', 74.4, 23.6, .5); prop('arvfruta', 71.6, 22.8, .5); prop('cesta', 63.4, 26, .35); prop('cesta', 67.4, 23.2, .35);
pk(74, 8.8, 42.8, .4); prop('cristal', 5.8, 43.4, .4); prop('cristal', 17.4, 43.6, .4); prop('cristal', 12.4, 38.4, .35); prop('lampiao', 9.8, 38.6, .25); prop('estalag', 15.4, 44.2, .45);
prop('poste', 32.8, 42, .35); prop('caixote', 28.2, 38.4, .45); prop('barril', 27, 44.6, .35);
prop('barraca', 51.6, 38.8, 1); prop('barraca', 55.6, 39.6, 1, { f:1 }); prop('fogueira', 51.4, 42.6, .5); prop('toco', 49.6, 43.6, .35); prop('toco', 53.4, 43.8, .35); prop('caixote', 46, 44.4, .45);
prop('arvninho', 66, 39.4, .55); prop('arvninho', 75, 43, .55); pk(16, 69.6, 43.4, .3); pk(16, 71.2, 38.6, .3); prop('ninhozinho', 65.4, 43.4, .35); prop('pedra', 74.4, 38.8, .45);
prop('barril', 22.4, 58, .35); prop('caixote', 26.4, 57.6, .45); prop('manivela', 28.8, 52.6, .45); prop('barril', 32.8, 53.2, .35);
pk(131, 50.6, 57.9, 0, 1.5); prop('bote', 46.6, 53, .8); prop('barril', 53.4, 51.6, .35); prop('caixote', 54.6, 51.4, .45); prop('mastro', 49.4, 51.4, .3);
/* moitas altas dentro das áreas (barram a visão) */
const HEDGE = [[28, 40, 3, 2, 1], [11, 41, 2, 1, 1], [13, 41, 1, 2, 1], [65, 41, 1, 1, 0], [68, 41, 2, 1, 0], [35, 8, 1, 1, 0], [44, 8, 1, 1, 0], [7, 25, 1, 1, 0], [28, 55, 2, 1, 1], [49, 53, 1, 2, 0], [70, 26, 0, 0, 0]];
let SPOTS = [], DOORS = [];
(function build(){
  for (const r of ROOMS) for (let j = r.y; j < r.y + r.h; j++) for (let i = r.x; i < r.x + r.w; i++){
    const dx = Math.max(r.x + 2.4 - i - .5, i + .5 - (r.x + r.w - 2.4), 0), dy = Math.max(r.y + 2.4 - j - .5, j + .5 - (r.y + r.h - 2.4), 0);
    if (Math.hypot(dx, dy) < 2.55){ const c = j * MW + i; FL[c] = 1; RM[c] = r.i; } }
  for (const t of TRAILS) for (let q = 0; q < t.length - 1; q++){ const [ax, ay] = t[q], [bx, by] = t[q + 1], L = Math.hypot(bx - ax, by - ay);
    for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++){ const x = i + .5, y = j + .5, k = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (L * L), 0, 1), d = Math.hypot(x - ax - (bx - ax) * k, y - ay - (by - ay) * k);
      if (d < 1.62){ const c = j * MW + i; if (!FL[c]) FL[c] = 1; } } }
  const water = (x0, y0, w, h, rr) => { for (let j = y0; j < y0 + h; j++) for (let i = x0; i < x0 + w; i++){ const c = j * MW + i, dx = (i + .5 - x0 - w / 2) / (w / 2), dy = (j + .5 - y0 - h / 2) / (h / 2); if (FL[c] && (!rr || dx * dx + dy * dy < 1.12)) FL[c] = 2; } };
  water(36, 25, 9, 5, 1); water(27, 50, 9, 2); water(44, 57, 18, 2);
  for (const [x, y, w, h, k] of HEDGE) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++){ const c = j * MW + i; FL[c] = 0; WR[c] = k ? 1 : 0; WR[c] |= 2; }
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++){ const c = j * MW + i; if (FL[c]) continue;   // paredes de pedra em volta da caverna e da usina
    for (const r of ROOMS) if (r.rock && i >= r.x - 2 && i < r.x + r.w + 2 && j >= r.y - 2 && j < r.y + r.h + 2) WR[c] |= 1; }
  for (const p of PROPS){ const c = cid(p.x, p.y); p.room = RM[c]; if (!p.r) continue;
    for (let j = Math.floor(p.y - p.r - .5); j <= p.y + p.r + .5; j++) for (let i = Math.floor(p.x - p.r - .5); i <= p.x + p.r + .5; i++) if (Math.hypot(i + .5 - p.x, j + .5 - p.y) < p.r + .34) { const q = cid(i, j); if (q >= 0) PB[q] = 1; } }
  for (const h of HOLES) h.room = RM[cid(h.x, h.y)];
  // saídas de cada área: as casas de trilha encostadas nela
  ROOMS.forEach((r, i) => { DOORS[i] = []; if (!r.door) return; for (let c = 0; c < NC; c++) if (FL[c] === 1 && RM[c] < 0 && [1, -1, MW, -MW].some(d => RM[c + d] === i)) DOORS[i].push(c); });
  // árvores que podem pegar fogo: na beira das trilhas e das áreas de mata, uma a cada 2,7 casas
  const cand = []; for (let j = 1; j < MH - 1; j++) for (let i = 1; i < MW - 1; i++){ const c = j * MW + i; if (FL[c] || WR[c]) continue; const nb = [1, -1, MW, -MW].filter(d => FL[c + d] === 1); if (nb.length) cand.push([h2(i, j), i, j, c + nb[0]]); }
  cand.sort((a, b) => a[0] - b[0]); for (const [, i, j, f] of cand) if (!SPOTS.some(s => Math.hypot(s.x - i - .5, s.y - j - .5) < 2.7)) SPOTS.push({ x:i + .5, y:j + .5, f });
  SPOTS.sort((a, b) => a.y - b.y || a.x - b.x);
  SPOTS.forEach((s, i) => { s.i = i; s.fx = s.f % MW + .5; s.fy = Math.floor(s.f / MW) + .5; let best = 1e9; for (const r of ROOMS){ const dx = Math.max(r.x - s.x, s.x - r.x - r.w, 0), dy = Math.max(r.y - s.y, s.y - r.y - r.h, 0), d = Math.hypot(dx, dy); if (d < best){ best = d; s.room = r.i; } } s.trail = best > 1.6; });
  SPOTS.forEach(s => { s.nb = SPOTS.filter(o => o !== s && Math.hypot(o.x - s.x, o.y - s.y) < 4.6).map(o => o.i); });
})();
const roomAt = (x, y) => { const c = cid(x, y); return c < 0 ? -1 : RM[c]; };
function placeName(x, y){ const r = roomAt(x, y); if (r >= 0) return ROOMS[r].n; let b = 1e9, n = ''; for (const o of ROOMS){ const d = Math.hypot(Math.max(o.x - x, x - o.x - o.w, 0), Math.max(o.y - y, y - o.y - o.h, 0)); if (d < b){ b = d; n = o.n; } } return 'trilha perto de: ' + n; }
const blockV = c => c < 0 || FL[c] === 0 || DB[c] === 1;
/* passo: círculo de raio .3 contra a grade e contra os enfeites redondos. from = casa atual (dá para sair de um cipó fechado) */
function canStand(x, y, from){
  const R = .29; for (const [dx, dy] of [[-R, -R], [R, -R], [-R, R], [R, R]]){ const c = cid(x + dx, y + dy); if (c < 0 || FL[c] !== 1 || (DB[c] && c !== from)) return false; }
  for (const p of PROPS) if (p.r && Math.abs(p.x - x) < 2 && Math.abs(p.y - y) < 2 && Math.hypot(p.x - x, (p.y - y) * 1.15) < p.r + .22) return false;
  return true; }
function moveIn(u, vx, vy, dt, ghost){
  if (ghost){ u.x = clamp(u.x + vx * dt, 1, MW - 1); u.y = clamp(u.y + vy * dt, 1, MH - 1); return; }
  if (!canStand(u.x, u.y, cid(u.x, u.y))){ const c = nearOk(u.x, u.y); if (c >= 0){ const X = c % MW + .5 - u.x, Y = Math.floor(c / MW) + .5 - u.y, l = Math.hypot(X, Y) || 1, s = Math.min(l, 4 * dt); u.x += X / l * s; u.y += Y / l * s; } return; }   // caiu num lugar apertado: sai sozinho
  const n = Math.max(1, Math.ceil(Math.hypot(vx, vy) * dt / .15)), sx = vx * dt / n, sy = vy * dt / n;
  for (let q = 0; q < n; q++){ const from = cid(u.x, u.y);
    if (canStand(u.x + sx, u.y + sy, from)){ u.x += sx; u.y += sy; continue; }
    if (sx && canStand(u.x + sx, u.y, from)){ u.x += sx; if (!sy) continue; } else if (sy && canStand(u.x, u.y + sy, from)) u.y += sy;
    else {   // desliza na quina
      const l = Math.hypot(sx, sy) || 1, px = -sy / l, py = sx / l; for (const s of [1, -1]) if (canStand(u.x + sx * .4 + px * s * l, u.y + sy * .4 + py * s * l, from)){ u.x += sx * .4 + px * s * l; u.y += sy * .4 + py * s * l; break; } } } }
function los(x0, y0, x1, y1){ const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / .22); for (let i = 1; i < n; i++) if (blockV(cid(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n))) return false; return true; }
/* caminho (largura primeiro, 8 lados, sem cortar quina) */
const PV = new Int32Array(NC), PQ = new Int32Array(NC); let PS = 0; const PM = new Int32Array(NC);
const okC = c => c >= 0 && FL[c] === 1 && !PB[c] && !DB[c];
function nearOk(x, y){ let c = cid(x, y); if (okC(c)) return c; let b = -1, bd = 1e9; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++){ const q = cid(x + i, y + j); if (okC(q)){ const d = Math.hypot(q % MW + .5 - x, Math.floor(q / MW) + .5 - y); if (d < bd){ bd = d; b = q; } } } return b; }
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function pathTo(x, y, tx, ty){
  const s = nearOk(x, y), g = nearOk(tx, ty); if (s < 0 || g < 0) return null; PS++; let a = 0, b = 0; PQ[b++] = g; PM[g] = PS; PV[g] = -1;
  while (a < b){ const c = PQ[a++]; if (c === s) break; const ci = c % MW, cj = (c - ci) / MW; for (const [dx, dy] of D8){ const i = ci + dx, j = cj + dy; if (i < 0 || j < 0 || i >= MW || j >= MH) continue; const q = j * MW + i; if (PM[q] === PS || !okC(q)) continue; if (dx && dy && (!okC(cj * MW + i) || !okC(j * MW + ci))) continue; PM[q] = PS; PV[q] = c; PQ[b++] = q; } }
  if (PM[s] !== PS) return null; const out = []; let c = s; while (c >= 0 && out.length < 400){ out.push([c % MW + .5, Math.floor(c / MW) + .5]); c = PV[c]; } return out; }

/* ---------- pintura ---------- */
const pe_ = (g, x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
const pb_ = (g, x, y, w, h, c, r) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r == null ? .03 : r); g.fill(); };
const pp_ = (g, p, c) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
const pl_ = (g, p, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
function treeAt(g, x, y, r, tone, burnt){   // copa vista de cima, 4 tons
  const P = burnt ? ['#0e0b0c', '#2a2322', '#3a302d', '#4a3d38'] : [['#0c2417', '#1c4a2c', '#2a6a39', '#3f8848'], ['#0b2119', '#17443a', '#216050', '#358068'], ['#10240f', '#2c5426', '#417536', '#5e9546']][tone];
  g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x + r * .12, y + r * .5, r * 1.02, r * .72, 0, 0, 7); g.fill();
  const blob = (k, c, ox, oy) => { g.fillStyle = c; g.beginPath(); const n = 9; for (let i = 0; i <= n; i++){ const a = i / n * 6.283 + x, a2 = a - 3.1416 / n, rr = r * k; if (!i) g.moveTo(x + ox * r + Math.cos(a) * rr, y + oy * r + Math.sin(a) * rr * .92); else g.quadraticCurveTo(x + ox * r + Math.cos(a2) * rr * 1.2, y + oy * r + Math.sin(a2) * rr * 1.1, x + ox * r + Math.cos(a) * rr, y + oy * r + Math.sin(a) * rr * .92); } g.fill(); };
  blob(1.02, P[0], 0, 0); blob(.9, P[1], 0, -.03); blob(.62, P[2], -.12, -.16); blob(.3, P[3], -.24, -.3); }
function rockAt(g, x, y, r){ g.fillStyle = '#15121c'; g.beginPath(); g.ellipse(x, y + .06, r * 1.04, r * .94, 0, 0, 7); g.fill(); pp_(g, [[-.9, .3], [-.7, -.5], [-.1, -.85], [.6, -.6], [.92, .1], [.6, .75], [-.4, .8]].map(([a, b]) => [x + a * r, y + b * r]), '#453f52'); pp_(g, [[-.7, .05], [-.55, -.45], [-.05, -.75], [.5, -.5], [.3, .1], [-.3, .3]].map(([a, b]) => [x + a * r, y + b * r]), '#5d566d'); pp_(g, [[-.5, -.2], [-.05, -.65], [.25, -.45], [-.15, -.1]].map(([a, b]) => [x + a * r, y + b * r]), '#7a7289'); }
const MPX = 32; let GROUND = null;
function paintGround(){
  const cv = document.createElement('canvas'); cv.width = MW * MPX; cv.height = MH * MPX; const g = cv.getContext('2d'); g.scale(MPX, MPX);
  g.fillStyle = '#0c1f16'; g.fillRect(0, 0, MW, MH);
  const cell = f => { for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) f(j * MW + i, i, j); };
  // base arredondada: um disco por casa, primeiro a borda de terra, depois o chão
  cell((c, i, j) => { if (FL[c]) pe_(g, i + .5, j + .5, .98, .98, RM[c] < 0 ? '#5a4327' : ROOMS[RM[c]].rock ? '#2f2b38' : '#3f5a2a'); });
  cell((c, i, j) => { if (FL[c] && RM[c] < 0) pe_(g, i + .5, j + .5, .82, .82, '#8d6d42'); });
  cell((c, i, j) => { if (FL[c] && RM[c] >= 0) pe_(g, i + .5, j + .5, .8, .8, ROOMS[RM[c]].c[0]); });
  cell((c, i, j) => { if (!FL[c]) return; const h = h2(i, j), R = RM[c], r = R >= 0 ? ROOMS[R] : null;
    if (!r){ g.globalAlpha = .5; pe_(g, i + h, j + h2(j, i), .3 + h * .25, .2 + h * .12, h > .5 ? '#9c7b4d' : '#7d5f38'); g.globalAlpha = 1; if (h > .8) pe_(g, i + .3, j + .6, .09, .06, '#6a5030'); if (h < .14){ pl_(g, [[i + .5, j + .6], [i + .44, j + .4]], '#6f8f48', .05); pl_(g, [[i + .55, j + .6], [i + .62, j + .42]], '#6f8f48', .05); } return; }
    if (r.k === 'quartel'){ g.globalAlpha = .55; pb_(g, i + .04, j + .04, .92, .92, (i + j) % 2 ? r.c[1] : '#bd9765', .08); g.globalAlpha = 1; pl_(g, [[i + .04, j + .96], [i + .96, j + .96]], 'rgba(70,45,20,.25)', .04); }
    else if (r.k === 'enferm'){ pb_(g, i + .03, j + .03, .94, .94, (i + j) % 2 ? '#f3dfe4' : '#e3c5ce', .05); }
    else if (r.k === 'usina'){ pb_(g, i + .03, j + .03, .94, .94, (i * 3 + j) % 4 ? r.c[1] : '#737e8b', .05); if (h > .75) for (const q of [.2, .8]) pe_(g, i + q, j + .2, .05, .05, '#4d5661'); }
    else if (r.k === 'represa'){ pb_(g, i + .02, j + .02, .96, .96, (i >> 1) + j & 1 ? r.c[1] : '#9ba2a8', .03); }
    else if (r.k === 'caverna'){ g.globalAlpha = .6; pe_(g, i + h, j + h2(j, i), .45, .28, h > .5 ? '#655e72' : r.c[1]); g.globalAlpha = 1; if (h > .8) pe_(g, i + .4, j + .5, .1, .07, '#3f3a49'); }
    else if (r.k === 'viveiro'){ if (j % 2) pl_(g, [[i, j + .5], [i + 1, j + .5]], '#5d4327', .16); if (h > .72){ pl_(g, [[i + .5, j + .55], [i + .4, j + .35]], '#7fb053', .07); pl_(g, [[i + .5, j + .55], [i + .62, j + .33]], '#8fc05c', .07); } }
    else if (r.k === 'cais'){ g.globalAlpha = .6; pe_(g, i + h, j + h2(j, i), .5, .2, h > .5 ? '#e2cd9b' : r.c[1]); g.globalAlpha = 1; if (h > .9) pe_(g, i + .5, j + .5, .1, .08, '#f3e8cf'); }
    else { g.globalAlpha = .55; pe_(g, i + h, j + h2(j, i), .5, .34, h > .5 ? r.c[1] : '#a8bf68'); g.globalAlpha = 1; if (h > .55){ const x = i + h2(i, j + 9), y = j + .6; for (const d of [-.1, 0, .1]) pl_(g, [[x + d * .5, y], [x + d * 1.6, y - .22]], r.k === 'acamp' ? '#8a9a4c' : '#5c8a3c', .045); } if (h < .06){ pe_(g, i + .5, j + .5, .08, .08, ['#ffd86b', '#ff9ec2', '#ffffff'][Math.floor(h * 50) % 3]); } } });
  // água
  cell((c, i, j) => { if (FL[c] === 2) pe_(g, i + .5, j + .5, .92, .86, '#d9c48a'); }); cell((c, i, j) => { if (FL[c] === 2) pe_(g, i + .5, j + .5, .76, .74, '#2f7fc0'); }); cell((c, i, j) => { if (FL[c] === 2 && [1, -1, MW, -MW].every(d => FL[c + d] !== 1)) pe_(g, i + .5, j + .5, .72, .7, '#2468a6'); });
  // cais de madeira por cima do mar
  for (let i = 0; i < 5; i++) pb_(g, 55.4 + i * .82, 56.4, .76, 2, i % 2 ? '#a4793f' : '#96703a', .04); pl_(g, [[55.4, 56.6], [59.5, 56.6]], '#6e4f26', .07); pl_(g, [[55.4, 58.2], [59.5, 58.2]], '#6e4f26', .07);
  // placas pintadas: praça do quartel e pinta da barragem
  g.globalAlpha = .5; g.strokeStyle = '#7a5630'; g.lineWidth = .14; g.beginPath(); g.arc(40, 10, 2.6, 0, 7); g.stroke(); g.lineWidth = .06; g.beginPath(); g.arc(40, 10, 2.95, 0, 7); g.stroke(); g.globalAlpha = 1;
  pb_(g, 27, 51.8, 9, .34, '#5f666c', .05); for (let i = 0; i < 9; i++) pb_(g, 27.1 + i, 51.84, .4, .26, i % 2 ? '#f0c23c' : '#2b2f33', .03);
  for (const h of HOLES){ pe_(g, h.x, h.y, .62, .44, '#6e5233'); pe_(g, h.x, h.y - .02, .5, .34, '#2a1c10'); pe_(g, h.x, h.y + .06, .4, .24, '#140c06'); for (let q = 0; q < 6; q++) pe_(g, h.x + Math.cos(q * 1.05) * .62, h.y + Math.sin(q * 1.05) * .43, .1, .07, '#8a6a43'); }
  // mata e pedra
  const T = []; cell((c, i, j) => { if (FL[c]) return; let d = 9; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++){ const q = cid(i + x, j + y); if (q >= 0 && FL[q]) d = Math.min(d, Math.hypot(x, y)); }
    const h = h2(i, j), hedge = WR[c] & 2, e = d < 1.5; if (d > 3.4 && (i + j) % 2) return; T.push([i + .5 + (h - .5) * (e ? .16 : .6), j + .5 + (h2(j, i) - .5) * (e ? .16 : .6), hedge ? .62 : e ? .78 + h * .1 : 1.02 + h * .35, d, WR[c] & 1, Math.floor(h2(i >> 2, j >> 2) * 2.99), hedge]); });
  T.sort((a, b) => a[1] - b[1]); for (const [x, y, r, d, w, tn] of T) if (!w) treeAt(g, x, y, r, tn); for (const [x, y, r, d, w] of T) if (w) rockAt(g, x, y, r * .95);
  const dc = document.createElement('canvas'); dc.width = MW; dc.height = MH; const dg = dc.getContext('2d'), DK = dg.createImageData(MW, MH); g.globalCompositeOperation = 'source-atop';   // o fundo da mata some no escuro
  cell((c, i, j) => { if (FL[c]) return; let d = 9; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++){ const q = cid(i + x, j + y); if (q >= 0 && FL[q]) d = Math.min(d, Math.hypot(x, y)); } DK.data.set([6, 17, 13, d > 1.6 ? clamp((d - 1.4) * .2, 0, .6) * 255 : 0], c * 4); }); dg.putImageData(DK, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(dc, 0, 0, MW, MH); g.globalCompositeOperation = 'source-over';
  GROUND = cv; return cv; }
/* desenho dos enfeites: base em (0,0), para cima é negativo. t = tempo, p = o enfeite */
const sh_ = (g, a, b) => pe_(g, 0, 0, a, b || a * .4, 'rgba(0,0,0,.26)');
const DRAWP = {
  sino(g, t, p){ sh_(g, 1.35, .62); pe_(g, 0, -.05, 1.2, .55, '#7d8790'); pe_(g, 0, -.18, 1.12, .5, '#a4aeb6'); pe_(g, 0, -.2, .86, .37, '#8b959d'); pb_(g, -.62, -1.75, .14, 1.55, '#6b4726'); pb_(g, .48, -1.75, .14, 1.55, '#6b4726'); pb_(g, -.8, -1.95, 1.6, .22, '#8a5e33', .08); const s = Math.sin(t * 2) * .03; pp_(g, [[-.2 + s, -1.62], [.2 + s, -1.62], [.3 + s, -1.05], [.44 + s, -.86], [-.44 + s, -.86], [-.3 + s, -1.05]], '#d6a734'); pe_(g, s, -1.62, .2, .1, '#eec65c'); pl_(g, [[-.16 + s, -1.5], [-.22 + s, -1.05]], '#fbe6a2', .07); pe_(g, s * 2, -.8, .1, .1, '#7c5a17'); },
  mesa(g){ sh_(g, .95); pb_(g, -.8, -.2, .14, .3, '#5e3f22'); pb_(g, .66, -.2, .14, .3, '#5e3f22'); pb_(g, -.9, -.7, 1.8, .55, '#9a6a3a', .08); pb_(g, -.9, -.7, 1.8, .14, '#b98450', .06); pb_(g, -.6, -.62, .5, .34, '#f5efe0'); pl_(g, [[-.52, -.52], [-.2, -.52]], '#9aa0a8', .04); pl_(g, [[-.52, -.42], [-.3, -.42]], '#9aa0a8', .04); pb_(g, .25, -.92, .2, .34, '#c0392b', .05); pe_(g, .35, -.96, .13, .09, '#e05a4a'); },
  painel(g, t){ sh_(g, .95); pb_(g, -.75, -.3, .14, .4, '#4d5560'); pb_(g, .61, -.3, .14, .4, '#4d5560'); pb_(g, -.95, -1.55, 1.9, 1.3, '#39424d', .1); pb_(g, -.84, -1.45, 1.68, 1.08, '#17301f', .06); for (const [x, y, w, h] of [[-.2, -1.36, .4, .2], [-.74, -1.34, .3, .2], [.42, -1.34, .3, .2], [-.18, -.98, .36, .22], [-.74, -.98, .3, .2], [.42, -.98, .3, .2], [-.36, -.62, .28, .18], [.1, -.62, .28, .18]]) pb_(g, x, y, w, h, '#4f8a57', .03); const b = Math.sin(t * 5) > 0; pe_(g, .56, -1.02, .07, .07, b ? '#ff7a2b' : '#8a3a12'); pe_(g, -.6, -.9, .06, .06, b ? '#8a3a12' : '#ff7a2b'); },
  radio(g, t){ sh_(g, .7); pb_(g, -.6, -.55, 1.2, .5, '#7a5230', .06); pb_(g, -.5, -1.05, 1, .55, '#46525e', .08); pe_(g, -.24, -.78, .17, .17, '#20272e'); pe_(g, -.24, -.78, .1, .1, '#3a454f'); pb_(g, .04, -.96, .36, .14, '#9fe08a', .03); for (const x of [.1, .22, .34]) pe_(g, x, -.68, .045, .045, '#ffcf5a'); pl_(g, [[.4, -1.05], [.58, -1.6]], '#aab4bd', .05); pe_(g, .58, -1.62, .06, .06, Math.sin(t * 6) > .6 ? '#ff5a4a' : '#7a2a22'); },
  bancada(g){ sh_(g, 1); pb_(g, -.9, -.6, 1.8, .55, '#8a5c33', .06); pb_(g, -.9, -.72, 1.8, .2, '#a9743f', .05); for (const x of [-.6, -.1, .4]){ pb_(g, x, -1, .34, .32, '#c4693a', .05); pl_(g, [[x + .17, -1], [x + .17, -1.2]], '#4c8a3a', .05); pe_(g, x + .08, -1.24, .11, .07, '#6cb04a'); pe_(g, x + .26, -1.2, .11, .07, '#83c65a'); } },
  canteiro(g){ pb_(g, -.75, -.5, 1.5, .72, '#6b4a2a', .1); pb_(g, -.64, -.42, 1.28, .52, '#4a321c', .08); for (const [x, y] of [[-.45, -.1], [0, -.15], [.45, -.1], [-.22, .02], [.24, .02]]){ pl_(g, [[x, y], [x, y - .26]], '#4f8a3a', .06); pe_(g, x, y - .32, .13, .1, '#74b84e'); pe_(g, x - .03, y - .35, .05, .04, '#a5dc7a'); } },
  quadro(g){ sh_(g, .7); pb_(g, -.5, -.3, .1, .38, '#5e3f22'); pb_(g, .4, -.3, .1, .38, '#5e3f22'); pb_(g, -.65, -1.25, 1.3, 1, '#7a5230', .06); pb_(g, -.55, -1.15, 1.1, .8, '#c79a62', .04); pb_(g, -.45, -1.06, .32, .36, '#fff7e4'); pb_(g, .02, -1.02, .4, .28, '#ffe08a'); pb_(g, -.2, -.66, .36, .26, '#bfe3ff'); pe_(g, -.3, -1.06, .04, .04, '#d6453a'); pe_(g, .2, -1.02, .04, .04, '#d6453a'); },
  luneta(g){ sh_(g, .5); pl_(g, [[0, -.7], [-.3, 0]], '#4d5560', .07); pl_(g, [[0, -.7], [.3, 0]], '#4d5560', .07); pl_(g, [[0, -.7], [0, .05]], '#3b424c', .07); g.save(); g.translate(0, -.78); g.rotate(-.35); pb_(g, -.42, -.12, .7, .24, '#b5803e', .05); pb_(g, .24, -.16, .28, .32, '#d29a52', .05); g.restore(); },
  monitor(g, t){ sh_(g, .8); pb_(g, -.7, -.5, 1.4, .5, '#59636e', .06); pb_(g, -.72, -1.35, 1.44, .92, '#2a3038', .08); for (const [x, y] of [[-.62, -1.27], [.04, -1.27], [-.62, -.87], [.04, -.87]]) pb_(g, x, y, .58, .34, Math.sin(t * 3 + x * 9 + y * 5) > .96 ? '#cfe8d0' : '#4f8f78', .03); },
  maca(g, t){ pe_(g, 0, 0, .95, .5, '#b7707f'); pe_(g, 0, -.05, .85, .43, '#ffe9ee'); pe_(g, 0, -.05, .62, .3, '#ff9fb4'); pe_(g, 0, -.05, .5, .24, '#ffe9ee'); pb_(g, -.08, -.24, .16, .38, '#ff6f8c'); pb_(g, -.26, -.12, .52, .14, '#ff6f8c'); },
  chocadeira(g, t){ sh_(g, .85); pb_(g, -.7, -.55, 1.4, .55, '#c9d3da', .08); pb_(g, -.7, -.3, 1.4, .12, '#9fb0bb'); g.globalAlpha *= .9; for (const x of [-.4, 0, .4]){ pe_(g, x, -.68, .17, .22, '#fff4dc'); pe_(g, x + .04, -.62, .05, .05, '#8fce7c'); pe_(g, x - .06, -.74, .04, .04, '#8fce7c'); } g.globalAlpha /= .9; pb_(g, -.72, -1.05, 1.44, .55, 'rgba(190,235,255,.28)', .2); pe_(g, .52, -.42, .06, .06, Math.sin(t * 3) > 0 ? '#ff6d5a' : '#8f3a30'); },
  cais_balde(g){ pb_(g, -.6, -.3, 1.2, .5, '#8f6a38', .05); pl_(g, [[-.6, -.05], [.6, -.05]], '#6e4f26', .04); pp_(g, [[-.24, -.6], [.24, -.6], [.18, -.14], [-.18, -.14]], '#7e8b96'); pe_(g, 0, -.6, .24, .09, '#4f9fd6'); g.strokeStyle = '#59646e'; g.lineWidth = .04; g.beginPath(); g.arc(0, -.6, .24, Math.PI, 0); g.stroke(); },
  valvula(g, t, p){ sh_(g, .55); pb_(g, -.16, -.6, .32, .6, '#5f6a75', .05); pb_(g, -.42, -.2, .84, .22, '#7d8994', .06); g.save(); g.translate(0, -.82); g.rotate((p.rot || 0)); g.strokeStyle = p.on ? '#6fd16a' : '#d6453a'; g.lineWidth = .11; g.beginPath(); g.arc(0, 0, .32, 0, 7); g.stroke(); for (let q = 0; q < 3; q++) pl_(g, [[Math.cos(q * 1.047) * -.3, Math.sin(q * 1.047) * -.3], [Math.cos(q * 1.047) * .3, Math.sin(q * 1.047) * .3]], p.on ? '#4aa84a' : '#a93228', .07); g.restore(); },
  caixas(g){ sh_(g, 1); [['#e5484d', -.62], ['#4f7fe0', 0], ['#f2b63a', .62]].forEach(([c, x]) => { pb_(g, x - .3, -.5, .6, .48, '#a9743f', .05); pb_(g, x - .3, -.5, .6, .1, '#c08a50', .04); for (const [a, b] of [[-.16, -.52], [0, -.58], [.16, -.52]]){ pe_(g, x + a, b, .11, .1, c); pe_(g, x + a - .03, b - .03, .03, .03, '#fff'); } }); },
  pedras(g, t){ sh_(g, .85); for (const [x, y, r, c] of [[-.45, -.18, .3, '#8a6fb0'], [.45, -.18, .3, '#5f9ab5'], [-.02, -.12, .32, '#b58a5f'], [0, -.56, .26, '#7fae72']]){ pe_(g, x, y, r, r * .8, '#2f2a3b'); pe_(g, x, y - .04, r * .88, r * .68, c); pe_(g, x - r * .3, y - r * .3, r * .25, r * .16, 'rgba(255,255,255,.4)'); } },
  fossil(g){ sh_(g, .9); pp_(g, [[-.8, 0], [-.7, -.5], [-.2, -.72], [.5, -.62], [.8, -.1], [.6, .08]], '#8c7a63'); pp_(g, [[-.6, -.1], [-.5, -.45], [-.1, -.6], [.42, -.5], [.6, -.12]], '#a8947a'); g.strokeStyle = '#efe4cc'; g.lineWidth = .07; g.beginPath(); for (let a = 0; a < 9; a += .3) g.lineTo(Math.cos(a) * a * .032, -.32 + Math.sin(a) * a * .027); g.stroke(); },
  tomada(g, t){ sh_(g, .85); pb_(g, -.7, -.45, 1.4, .45, '#47505b', .06); pb_(g, -.7, -.45, 1.4, .1, '#66727f', .04); pe_(g, 0, -.5, .5, .16, '#2f353d'); const b = Math.sin(t * 8) * .02; g.save(); g.translate(0, -.78 + b); pe_(g, 0, 0, .4, .4, '#1a1a22'); g.beginPath(); g.arc(0, 0, .36, Math.PI, 0); g.fillStyle = '#d8453c'; g.fill(); g.beginPath(); g.arc(0, 0, .36, 0, Math.PI); g.fillStyle = '#f1eef0'; g.fill(); pp_(g, [[-.24, -.12], [-.06, -.06], [-.22, .02]], '#fff'); pp_(g, [[.24, -.12], [.06, -.06], [.22, .02]], '#fff'); g.restore(); if (Math.sin(t * 5) > .7) pl_(g, [[-.6, -.6], [-.48, -.75], [-.52, -.62], [-.38, -.78]], '#ffe45a', .05); },
  gerador(g, t){ sh_(g, 1); pb_(g, -.85, -.95, 1.5, .95, '#c08a2e', .08); pb_(g, -.85, -.95, 1.5, .16, '#e0aa48', .06); for (const x of [-.65, -.4, -.15]) pb_(g, x, -.62, .14, .42, '#6b4a14', .03); pe_(g, .7, -.45, .26, .26, '#3b424c'); pe_(g, .7, -.45, .16, .16, '#7d8994'); pl_(g, [[.7, -.45], [.7 + Math.cos(t * 2) * .3, -.45 + Math.sin(t * 2) * .3]], '#d9dfe4', .07); pb_(g, .2, -.78, .3, .2, '#1b2a1c', .03); pb_(g, .23, -.75, .14, .14, '#8fe06a'); },
  ventilador(g, t, p){ sh_(g, .75); pb_(g, -.62, -1.35, 1.24, 1.25, '#4a5460', .1); pe_(g, 0, -.74, .5, .5, '#20262d'); g.save(); g.translate(0, -.74); g.rotate(t * (p.off ? .4 : 7)); for (let q = 0; q < 3; q++){ g.rotate(2.094); pe_(g, .22, 0, .24, .12, '#aeb9c3'); } g.restore(); pe_(g, 0, -.74, .09, .09, '#e6ecf0'); g.strokeStyle = 'rgba(220,230,240,.4)'; g.lineWidth = .03; for (const r of [.25, .46]){ g.beginPath(); g.arc(0, -.74, r, 0, 7); g.stroke(); } },
  folhas(g){ for (let q = 0; q < 16; q++){ const a = hash(q) * 6.28, d = hash(q + 40) * .75; g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d * .6); g.rotate(a * 3); pe_(g, 0, 0, .17, .08, ['#c9822f', '#b5652a', '#dba244', '#93502a'][q % 4]); g.restore(); } },
  ninho(g){ sh_(g, .95); pb_(g, -.14, -.5, .28, .55, '#6b4726'); pe_(g, 0, -.62, .85, .36, '#5e4122'); pe_(g, 0, -.68, .8, .32, '#8a6334'); pe_(g, 0, -.72, .58, .2, '#4a3218'); for (let q = 0; q < 9; q++){ const a = q * .7; pl_(g, [[Math.cos(a) * .55, -.66 + Math.sin(a) * .22], [Math.cos(a + .35) * .88, -.64 + Math.sin(a + .35) * .34]], q % 2 ? '#a57a44' : '#73502a', .05); } },
  canos(g){ sh_(g, .85); pb_(g, -.72, -1.1, 1.44, 1.05, '#56616c', .06); pl_(g, [[-.6, -.8], [-.1, -.8], [-.1, -.35], [.55, -.35]], '#2f6fa8', .2); pl_(g, [[-.6, -.8], [-.1, -.8], [-.1, -.35], [.55, -.35]], '#5fb0e8', .09); pe_(g, .34, -.8, .16, .16, '#e8edf0'); pl_(g, [[.34, -.8], [.42, -.88]], '#d6453a', .04); },
  pesca(g, t){ pl_(g, [[-.2, .1], [.35, -1]], '#7a5230', .07); pl_(g, [[.35, -1], [.55, 1.6 + Math.sin(t * 2) * .05]], 'rgba(255,255,255,.7)', .025); pe_(g, .55, 1.65 + Math.sin(t * 2) * .06, .09, .09, '#e5484d'); pb_(g, -.62, -.3, .4, .3, '#4f8f78', .05); },
  terra(g, t, p){ pe_(g, 0, 0, .7, .4, '#5a3f24'); pe_(g, 0, -.03, .58, .31, '#6f5030'); for (const x of [-.3, 0, .3]) pe_(g, x, 0, .1, .05, '#8a6640'); if (p.grow > 0){ const k = Math.min(1, p.grow); pl_(g, [[0, 0], [0, -.9 * k]], '#6b4726', .12 * k); pe_(g, 0, -1.05 * k, .5 * k, .45 * k, '#2f7a3c'); pe_(g, -.12 * k, -1.2 * k, .28 * k, .22 * k, '#5fae50'); } },
  mastro(g, t){ sh_(g, .35); pb_(g, -.05, -2.2, .1, 2.2, '#c9d1d8'); pe_(g, 0, -2.22, .09, .09, '#f0c23c'); const w = Math.sin(t * 3) * .05; pp_(g, [[.05, -2.12], [.5, -2.08 + w], [.95, -2.14 - w], [.95, -1.6 - w], [.5, -1.54 + w], [.05, -1.58]], '#2f86d0'); pe_(g, .5, -1.84, .16, .16, '#fff'); pe_(g, .5, -1.8, .07, .09, '#5fb8f0'); },
  banco(g){ sh_(g, .7); pb_(g, -.6, -.16, .1, .2, '#5e3f22'); pb_(g, .5, -.16, .1, .2, '#5e3f22'); pb_(g, -.7, -.36, 1.4, .22, '#a9743f', .05); pb_(g, -.7, -.7, 1.4, .16, '#94622f', .05); },
  hidrante(g){ sh_(g, .32); pb_(g, -.18, -.55, .36, .55, '#d6453a', .06); pe_(g, 0, -.56, .2, .13, '#ea6a5c'); pe_(g, -.22, -.32, .08, .08, '#b5362c'); pe_(g, .22, -.32, .08, .08, '#b5362c'); },
  caixote(g){ sh_(g, .55); pb_(g, -.42, -.72, .84, .74, '#a9743f', .05); pb_(g, -.42, -.72, .84, .16, '#c08a50', .04); pl_(g, [[-.34, -.5], [.34, -.04]], '#7f5429', .07); g.strokeStyle = '#7f5429'; g.lineWidth = .06; g.strokeRect(-.39, -.52, .78, .5); },
  baldes(g){ for (const [x, y] of [[-.3, 0], [.15, .08], [.0, -.25]]){ pp_(g, [[x - .17, y - .32], [x + .17, y - .32], [x + .13, y], [x - .13, y]], '#c94a3f'); pe_(g, x, y - .32, .17, .06, '#5fb0e8'); } },
  vaso(g, t, p){ sh_(g, .35); pp_(g, [[-.24, -.4], [.24, -.4], [.17, 0], [-.17, 0]], '#c4693a'); pb_(g, -.27, -.46, .54, .12, '#d98352', .04); pe_(g, 0, -.62, .3, .24, '#3f8a45'); pe_(g, -.08, -.7, .15, .11, '#6cb85a'); if (p.f) for (const [x, y] of [[-.16, -.62], [.12, -.74], [.18, -.55]]) pe_(g, x, y, .07, .07, '#ff9ec2'); },
  torre(g){ sh_(g, 1.5, .7); for (const [a, b] of [[-1, -.7], [1, .7]]) pl_(g, [[a, 0], [b, -2.6]], '#6b4726', .16); pl_(g, [[-.95, -.3], [.75, -2]], '#805830', .08); pl_(g, [[.95, -.3], [-.75, -2]], '#805830', .08); pb_(g, -1, -2.9, 2, .32, '#94622f', .05); pb_(g, -.85, -3.7, 1.7, .85, '#a9743f', .05); pb_(g, -.6, -3.55, 1.2, .42, '#233040', .04); pp_(g, [[-1.15, -3.65], [0, -4.5], [1.15, -3.65]], '#2f86d0'); pp_(g, [[-1.15, -3.65], [0, -4.5], [-.2, -3.65]], '#56a6e4'); },
  toco(g){ sh_(g, .42); pb_(g, -.3, -.34, .6, .34, '#6e4826', .08); pe_(g, 0, -.34, .3, .14, '#c89a62'); pe_(g, 0, -.34, .17, .07, '#a87a48'); },
  cama(g){ sh_(g, .75); pb_(g, -.65, -.5, 1.3, .5, '#cfd8de', .08); pb_(g, -.6, -.62, 1.2, .42, '#ffffff', .1); pb_(g, -.55, -.62, .36, .3, '#ffd3dc', .1); pb_(g, -.1, -.6, .7, .4, '#ff9fb4', .08); },
  biombo(g){ sh_(g, .6); for (const x of [-.5, -.17, .16]) pb_(g, x, -1.05, .32, 1.05, x === -.17 ? '#fbeef1' : '#f0d9df', .04); },
  placa(g){ sh_(g, .28); pb_(g, -.05, -.8, .1, .8, '#6b4726'); pb_(g, -.45, -1.05, .9, .4, '#a9743f', .05); pe_(g, -.2, -.85, .07, .09, '#5fb8f0'); pl_(g, [[0, -.85], [.3, -.85]], '#5e3f22', .05); },
  pedra(g){ sh_(g, .55); pp_(g, [[-.5, 0], [-.42, -.35], [-.05, -.52], [.35, -.38], [.52, -.02]], '#7f878d'); pp_(g, [[-.34, -.2], [-.25, -.36], [0, -.45], [.15, -.28]], '#a2abb1'); },
  junco(g, t){ for (let q = 0; q < 5; q++){ const s = Math.sin(t * 1.6 + q) * .05, x = -.3 + q * .15; pl_(g, [[x, 0], [x + s, -.75 - (q % 2) * .2]], '#4f8a3a', .06); if (q % 2) pb_(g, x + s - .05, -1.12, .1, .26, '#7a4e28', .05); } },
  arvfruta(g){ sh_(g, .7); pb_(g, -.13, -.8, .26, .8, '#6b4726'); treeAt(g, 0, -1.25, .85, 0); for (const [x, y] of [[-.4, -1.2], [.1, -1.6], [.42, -1.1], [-.1, -.95], [.35, -1.5]]){ pe_(g, x, y, .11, .11, '#e5484d'); pe_(g, x - .03, y - .03, .03, .03, '#fff'); } },
  cesta(g){ sh_(g, .4); pp_(g, [[-.34, -.32], [.34, -.32], [.24, 0], [-.24, 0]], '#b5803e'); for (const x of [-.18, 0, .18]) pe_(g, x, -.34, .12, .1, '#4f7fe0'); },
  cristal(g, t){ sh_(g, .45); pp_(g, [[-.3, 0], [-.36, -.5], [-.18, -.9], [-.02, -.4], [0, 0]], '#7e6bd8'); pp_(g, [[0, 0], [-.04, -.7], [.14, -1.15], [.3, -.6], [.3, 0]], '#9c8cf0'); pp_(g, [[.02, -.65], [.14, -1.1], [.17, -.55]], '#d4ccff'); },
  lampiao(g, t){ sh_(g, .25); pb_(g, -.14, -.1, .28, .1, '#4a4038'); pb_(g, -.12, -.46, .24, .36, `rgba(255,${200 + Math.sin(t * 9) * 20 | 0},100,.95)`, .06); pb_(g, -.15, -.54, .3, .1, '#4a4038'); },
  estalag(g){ sh_(g, .5); pp_(g, [[-.45, 0], [-.2, -.9], [-.02, -.3], [.14, -1.2], [.45, 0]], '#6c657a'); pp_(g, [[.02, -.2], [.14, -1.1], [.2, -.2]], '#8f879e'); },
  poste(g, t){ sh_(g, .35); pb_(g, -.08, -1.7, .16, 1.7, '#5b4630'); pb_(g, -.5, -1.62, 1, .12, '#5b4630'); for (const x of [-.4, .4]) pe_(g, x, -1.72, .07, .1, '#cfe2ee'); if (Math.sin(t * 7) > .8) pl_(g, [[-.4, -1.8], [-.1, -2], [.05, -1.82], [.4, -1.8]], '#ffe45a', .05); },
  barril(g){ sh_(g, .4); pb_(g, -.3, -.75, .6, .75, '#8a5c33', .14); pl_(g, [[-.3, -.55], [.3, -.55]], '#4d5560', .07); pl_(g, [[-.3, -.2], [.3, -.2]], '#4d5560', .07); pe_(g, 0, -.74, .27, .09, '#a9743f'); },
  barraca(g, t, p){ sh_(g, 1.15); const c = p.f ? ['#c9603a', '#a84a2a', '#e08058'] : ['#3f8f86', '#2f726b', '#62b3a9']; pp_(g, [[-1.05, 0], [0, -1.5], [1.05, 0]], c[0]); pp_(g, [[0, -1.5], [1.05, 0], [.35, 0]], c[1]); pp_(g, [[-.36, 0], [-.02, -1], [.3, 0]], '#1c2126'); pl_(g, [[-1.05, 0], [0, -1.5], [1.05, 0]], c[2], .06); },
  fogueira(g, t){ pe_(g, 0, 0, .55, .28, '#4a4038'); for (let q = 0; q < 8; q++) pe_(g, Math.cos(q * .785) * .5, Math.sin(q * .785) * .25, .11, .08, '#8b8f94'); pl_(g, [[-.28, .02], [.24, -.12]], '#3a2616', .12); pl_(g, [[.28, .02], [-.24, -.12]], '#2b1c10', .12); g.globalAlpha *= .5; pe_(g, 0, -.3 - (t % 2) * .3, .1 + (t % 2) * .08, .08, '#8d8d92'); g.globalAlpha *= 2; },
  arvninho(g){ sh_(g, .7); pb_(g, -.16, -.9, .32, .9, '#7a5230'); treeAt(g, 0, -1.4, .9, 2); pe_(g, .1, -1.35, .34, .15, '#6e4f26'); pe_(g, 0, -1.42, .1, .12, '#fff4dc'); pe_(g, .2, -1.42, .1, .12, '#fff4dc'); },
  ninhozinho(g){ pe_(g, 0, 0, .5, .24, '#6e4f26'); pe_(g, 0, -.04, .42, .18, '#94703c'); pe_(g, -.1, -.1, .11, .14, '#fff4dc'); pe_(g, .12, -.1, .11, .14, '#d9efff'); },
  manivela(g, t){ sh_(g, .5); pb_(g, -.35, -.6, .7, .6, '#5f6a75', .06); pe_(g, 0, -.6, .22, .22, '#3b424c'); pl_(g, [[0, -.6], [.3, -.9]], '#aab4bd', .08); pe_(g, .3, -.92, .08, .08, '#d6453a'); },
  bote(g){ sh_(g, 1); pp_(g, [[-1, -.45], [1, -.45], [.7, 0], [-.7, 0]], '#94622f'); pp_(g, [[-1, -.45], [1, -.45], [.8, -.3], [-.8, -.3]], '#5e3f22'); pl_(g, [[-1, -.45], [1, -.45]], '#c08a50', .08); pl_(g, [[-.3, -.6], [.8, -.9]], '#a9743f', .07); },
};
