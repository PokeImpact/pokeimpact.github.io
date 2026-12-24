'use strict';
/* ---------- bots: veem só o que um jogador veria, lembram, conversam na reunião e votam ----------
   ai.sus[i] = desconfiança de cada um; ai.last[i] = onde e quando viu cada um; ai.pub[i] = o que já foi dito em público */
const DIFF = { facil:{ see:.45, mem:.6, thr:46, react:1.3, hunt:.6, rest:[20, 40] }, normal:{ see:.75, mem:1, thr:36, react:1, hunt:.72, rest:[14, 34] }, dificil:{ see:1, mem:1.3, thr:32, react:.75, hunt:1, rest:[1, 8] } };
const DF = () => DIFF[CFG.diff] || DIFF.normal;
function botInit(u){ u.auto = u.auto || false; u.ai = { path:null, pi:0, goal:null, wait:0, think:rnd(0, .4), sus:G.units.map(() => rnd(0, 6)), last:G.units.map(() => null), clear:{}, saw:-1, said:0, talkT:0, voteT:0, stuck:0, lx:u.x, ly:u.y, hunt:rnd(4, 10), sabT:rnd(4, 14), body:null, log:[], fake:0 }; }
const brains = () => G.units.filter(u => u.ai && (u.bot || u.auto));
const add = (u, i, v) => { if (!u.ai || i === u.id || i < 0) return; if (v > 0 && u.ai.clear[i]) v *= .15; if (u.role && G.units[i].role) return; u.ai.sus[i] = clamp(u.ai.sus[i] + v, -60, 160); };
/* o que os bots percebem quando algo acontece à vista deles (a cor que aparece é a do disfarce) */
function botKill(k, v){ for (const u of brains()) if (u !== k && u !== v && u.alive && sees(u, k) && Math.random() < DF().see + .2){ if (!u.role){ add(u, k.skin, 110); u.ai.saw = k.skin; u.ai.body = { x:v.x, y:v.y, id:v.id, t:G.t }; } } }
function botVent(k){ for (const u of brains()) if (u !== k && u.alive && !u.role && Math.hypot(k.x - u.x, k.y - u.y) < visR(u) && los(u.x, u.y, k.x, k.y) && Math.random() < DF().see){ add(u, k.skin, 90); u.ai.hole = k.skin; } }
function botMorph(k, a, b){ for (const u of brains()) if (u !== k && u.alive && !u.role && Math.hypot(k.x - u.x, k.y - u.y) < visR(u) && los(u.x, u.y, k.x, k.y) && Math.random() < DF().see){ add(u, k.id, 95); u.ai.hole = k.id; } }
function botJet(k, hit){ if (hit < 0 || !k.role || Math.random() > .3 * DF().see) return; for (const u of brains()) if (u !== k && u.alive && !u.role && sees(u, k)) add(u, k.skin, 5); }
function botClear(k){ for (const u of brains()) if (u !== k && u.alive && !u.role && sees(u, k)){ u.ai.clear[k.id] = 1; u.ai.sus[k.id] = -40; } }
function botBody(by, b){ for (const u of brains()){ if (u.role) continue; const A = u.ai; A.nb = {}; for (const o of G.units){ const l = A.last[o.id]; if (!o.alive || o === u || !l || o === by) continue; const dt = G.t - l.t; if (dt < 24 && Math.hypot(l.x - b.x, l.y - b.y) < 9){ add(u, o.id, 30 * DF().mem * (1 - dt / 40)); A.nb[o.id] = 1; } else if (dt < 14) add(u, o.id, -7); }
    if (by !== u) add(u, by.id, 3); } }
function botMeet(by, body){ const P = brains().filter(u => u.alive); for (const u of P){ const A = u.ai; A.talkT = rnd(1.5, 9); A.said = 0; A.voteT = rnd(4, Math.min(20, CFG.vote * .55)); A.told = {}; A.goal = null; A.path = null; A.body = null; A.hunt = Math.max(A.hunt, G.kcd * .8 + rnd(...DF().rest) * .6); A.pub = G.units.map(() => 0); A.rep = by.id === u.id && body ? body : null; } }
/* conversa: frases prontas com sentido (q), que os bots também entendem */
const QT = { onde:'Onde?', vi:'Eu vi {v} perto do casco!', foi:'Foi {v}! Eu vi!', acho:'Acho que é {v}.', nao:'{v} é inocente.', eu:'Eu estava em {r}.', com:'{v} estava comigo.', tunel:'{v} usou um túnel!', pingo:'{v} estava pingando gosma!', gosma:'Tem gosma rosa em {r}!', pula:'Melhor pular o voto.', tar:'Eu estava fazendo tarefa.', achei:'Achei o casco em {r}!', exame:'{v} fez o exame. É Squirtle!' };
const qText = m => m.s != null ? m.s : (QT[m.q] || '').replace('{v}', m.v != null ? G.units[m.v].name : '').replace('{r}', m.r != null ? ROOMS[m.r].n : '');
function botHear(from, m){ let v = m.v, q = m.q;
  if (m.s){ const s = m.s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), f = G.units.find(u => { const n = u.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return u.alive && (s.includes(n) || s.includes(colN(u.id).toLowerCase())); }); if (!f) return; v = f.id; q = /inocente|nao (e|foi)|confio|limpo/.test(s) ? 'nao' : /\bvi\b|tunel|foi|matou|nocaut|certeza/.test(s) ? 'foi' : /ditto|suspeit|acho|vota|estranh/.test(s) ? 'acho' : ''; if (!q) return; }
  const W = { vi:15, foi:36, tunel:34, pingo:30, acho:9, nao:-10, com:-8, exame:-14 }[q]; if (!W || v == null) return;
  for (const u of brains()){ if (u === from || !u.alive) continue; if (u.ai.pub) u.ai.pub[v] += W; if (u.role) continue; const tr = clamp(1 - u.ai.sus[from.id] / 70, 0, 1.15); if (v === u.id){ if (W > 0) add(u, from.id, W * .6); } else add(u, v, W * tr); } }
function botTalk(dt){ const M = G.meet, L = brains().filter(u => u.alive); for (const u of L){ const A = u.ai; if ((A.talkT -= dt) <= 0 && A.said < 3){ A.talkT = rnd(5, 13); A.said++; const l = botLine(u); if (l) chat(u, l); }
    if (M.sub === 'vote' && u.vote === -2 && (A.voteT -= dt) <= 0) castVote(u, botVote(u)); } }
const topSus = (u, arr) => { let b = -1, bv = -1e9; for (const o of G.units) if (o.alive && o !== u && !(u.role && o.role) && arr[o.id] > bv){ bv = arr[o.id]; b = o.id; } return [b, bv]; };
function botLine(u){ const A = u.ai, T = A.told, lastR = A.log.length ? A.log[A.log.length - 1] : 0; const once = (k, o) => { if (T[k]) return null; T[k] = 1; return o; };
  if (u.role){ const alive = G.units.filter(o => o.alive && !o.role && o !== u); if (!alive.length) return null; const [pb, pv] = topSus(u, A.pub);
    if (A.rep && !T.rep) return once('rep', { k:'chat', q:'achei', r:Math.max(0, roomAt(A.rep.x, A.rep.y)) });
    if (pb >= 0 && pv > 12 && Math.random() < .7) return once('a' + pb, { k:'chat', q:'acho', v:pb }); if (Math.random() < .3 * DF().hunt && G.meet.body >= 0){ return once('l', { k:'chat', q:'vi', v:pick(alive).id }); } return once('eu', { k:'chat', q:'eu', r:A.alibi != null ? A.alibi : Math.floor(Math.random() * ROOMS.length) }) || once('t', { k:'chat', q:'tar' }); }
  if (A.saw >= 0 && G.units[A.saw].alive) { const o = once('saw', { k:'chat', q:'foi', v:A.saw }); if (o) return o; } if (A.hole != null && G.units[A.hole] && G.units[A.hole].alive){ const o = once('hole', { k:'chat', q:'tunel', v:A.hole }); if (o) return o; }
  if (A.dr != null && G.units[A.dr].alive){ const o = once('dr', { k:'chat', q:'pingo', v:A.dr }); if (o) return o; }
  if (A.rep && !T.rep) return once('rep', { k:'chat', q:'achei', r:Math.max(0, roomAt(A.rep.x, A.rep.y)) });
  const [b, v] = topSus(u, A.sus); if (b >= 0 && v > 26){ const o = once('s' + b, { k:'chat', q:G.meet.body >= 0 && A.nb && A.nb[b] ? 'vi' : 'acho', v:b }); if (o) return o; }
  for (const k in A.clear) if (G.units[k].alive && Math.random() < .5){ const o = once('c' + k, { k:'chat', q:'exame', v:+k }); if (o) return o; }
  if (Math.random() < .75){ const o = once('eu', { k:'chat', q:'eu', r:lastR }); if (o) return o; } if (v < 18 && Math.random() < .4) return once('p', { k:'chat', q:'pula' }); return null; }
function botVote(u){ const A = u.ai; if (u.role){ const [b, v] = topSus(u, A.pub); return v >= 14 && Math.random() < .85 ? b : -1; } const [b, v] = topSus(u, A.sus); const n = crew().length, d = dits().length, need = d >= n - 1 ? 9 : DF().thr - (n + d <= 5 ? 12 : 0); /* mais uma perda e acabou: ninguém pula */ return b >= 0 && v >= need ? b : -1; }
function botResult(R){ for (const u of brains()){ const A = u.ai; A.saw = -1; A.hole = null; A.dr = null; for (let i = 0; i < A.sus.length; i++) A.sus[i] *= .55; if (R.out >= 0 && R.role === 0) R.v.forEach((v, i) => { if (v === R.out) add(u, i, 6); }); if (R.role === 1) R.v.forEach((v, i) => { if (v === R.out) add(u, i, -10); }); } }

/* ---------- andar ---------- */
function goTo(u, x, y, tag){ const A = u.ai; if (!u.alive){ A.path = [[x, y]]; A.pi = 0; A.gx = x; A.gy = y; A.tag = tag; return true; } const p = pathTo(u.x, u.y, x, y); if (!p) return false; A.path = p; A.pi = 0; A.gx = x; A.gy = y; A.tag = tag; A.stuck = 0; return true; }
function walkPath(u, dt){ const A = u.ai; u.mv = false; if (!A.path) return true; const V = u.alive ? RULE.spd * (u.carry ? .78 : 1) * .97 : RULE.ghost;
  if (u.alive) for (let q = Math.min(A.path.length - 1, A.pi + 5); q > A.pi; q--){ const [x, y] = A.path[q], d = Math.hypot(x - u.x, y - u.y), n = Math.ceil(d / .3); let ok = true; for (let i = 1; i <= n && ok; i++) ok = canStand(u.x + (x - u.x) * i / n, u.y + (y - u.y) * i / n, -1); if (ok){ A.pi = q; break; } }
  const [x, y] = A.path[A.pi], dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy); if (d < .22){ if (++A.pi >= A.path.length){ A.path = null; return true; } return false; }
  const s = Math.min(V, d / dt); u.face = Math.atan2(dy, dx); u.mv = true; const ox = u.x, oy = u.y; moveIn(u, dx / d * s, dy / d * s, dt, !u.alive);
  if (Math.hypot(u.x - ox, u.y - oy) < s * dt * .25){ A.stuck += dt; if (A.stuck > .7){ A.stuck = 0; if (!goTo(u, A.gx + rnd(-.6, .6), A.gy + rnd(-.6, .6), A.tag)) A.path = null; } } else A.stuck = Math.max(0, A.stuck - dt); return false; }
const spotIn = r => { for (let q = 0; q < 30; q++){ const x = rnd(r.x + 1, r.x + r.w - 1), y = rnd(r.y + 1, r.y + r.h - 1); if (okC(cid(x, y))) return [x, y]; } return [r.cx, r.cy]; };
const WATER = [[35, 27], [46, 28], [40, 24.2], [30, 52.8], [47, 55.8], [52, 55.8]];
const nearWater = u => WATER.slice().sort((a, b) => Math.hypot(a[0] - u.x, a[1] - u.y) - Math.hypot(b[0] - u.x, b[1] - u.y))[0];
const nearestOf = (list, x, y) => list.map(u => [Math.hypot(u.x - x, u.y - y), u]).sort((a, b) => a[0] - b[0]).map(a => a[1]);

/* ---------- pensar ---------- */
function botStep(u, dt){ const A = u.ai || (botInit(u), u.ai); if (G.camUse) {}
  if (u.vent >= 0){ u.mv = false; if ((A.ventT -= dt) <= 0) act(u, { k:'vent', h:-1 }); return; }
  if (u.scan > 0){ u.mv = false; return; }
  if ((A.think -= dt) <= 0){ A.think = .25 + Math.random() * .1; botSense(u); u.role && u.alive ? thinkDitto(u) : thinkCrew(u); }
  if (A.fire){ aimFire(u, dt); return; }
  if (A.wait > 0 && !A.path){ u.mv = false; A.wait -= dt; if (A.wait <= 0 && A.goal){ const g = A.goal; A.goal = null; finishGoal(u, g); } return; }
  if (A.path && walkPath(u, dt) && A.goal){ A.wait = A.goal.w || .3; if (A.goal.face) u.face = A.goal.face; } }
function botSense(u){ const A = u.ai; if (!u.alive) return; const r = roomAt(u.x, u.y); if (r >= 0 && A.log[A.log.length - 1] !== r){ A.log.push(r); if (A.log.length > 6) A.log.shift(); }
  A.vis = []; for (const o of G.units) if (o !== u && sees(u, o)){ A.vis.push(o); A.last[o.skin] = { t:G.t, x:o.x, y:o.y }; if (o.dripT > 0 && !u.role && Math.random() < DF().see * .5 && !(A.nb && A.dr === o.skin)){ add(u, o.skin, 62); A.dr = o.skin; } }
  if (!u.role || Math.random() < .02) for (const b of G.bodies) if (Math.hypot(b.x - u.x, b.y - u.y) < visR(u) * .95 && los(u.x, u.y, b.x, b.y)){ A.body = b; } }
function aimFire(u, dt){ const A = u.ai, s = SPOTS[A.fire - 1]; u.mv = false; if (!s || G.fs[s.i] !== 1 || u.water < 1 || Math.hypot(s.x - u.x, s.y - u.y) > RULE.jetR || (A.fireT = (A.fireT || 0) + dt) > 6){ A.fire = 0; A.fireT = 0; return; } if ((A.shotT = (A.shotT || 0) - dt) <= 0){ A.shotT = rnd(.6, .95) * DF().react; act(u, { k:'jet', a:Math.atan2(s.y - u.y, s.x - u.x) }); } }
function seeFire(u){ let b = 0, bd = RULE.jetR - .3; for (const s of SPOTS) if (G.fs[s.i] === 1){ const d = Math.hypot(s.x - u.x, s.y - u.y); if (d < bd && los(u.x, u.y, s.fx, s.fy)){ bd = d; b = s.i + 1; } } return b; }
function setGoal(u, g){ const A = u.ai; const ok = goTo(u, g.x, g.y, g.k); if (!ok){ A.wait = .8; A.goal = null; return false; } A.goal = g; return true; }
const stGoal = (s, k, o) => Object.assign({ k, x:s.x, y:s.y + s.r + .35 }, o);
function thinkCrew(u){ const A = u.ai;
  if (u.alive){
    if (A.body && G.bodies.includes(A.body)){ if (Math.hypot(A.body.x - u.x, A.body.y - u.y) < 2.2) return act(u, { k:'report' }); if (!A.goal || A.goal.k !== 'corpo'){ A.wait = 0; A.fire = 0; setGoal(u, { k:'corpo', x:A.body.x, y:A.body.y, w:.1 }); } return; } A.body = null;
    if (A.saw >= 0 && u.bell > 0 && !G.sab && G.t > 20){ if (near(u, STS.sino)) return act(u, { k:'bell' }); if (!A.goal || A.goal.k !== 'sino') setGoal(u, stGoal(STS.sino, 'sino', { w:.1 })); return; }
    if (G.sab){ const L = G.units.filter(o => o.alive && !o.role && o.ai);
      if (G.sab.k === 'agua'){ const a = nearestOf(L, STS.valv1.x, STS.valv1.y)[0], b = nearestOf(L.filter(o => o !== a), STS.valv2.x, STS.valv2.y)[0], i = u === a ? 0 : u === b ? 1 : -1, hum = G.units.some(o => o.alive && !o.ai); if (i >= 0 || L.length < 2){ const k = i < 0 ? 0 : i, w = L.length < 2 && (G.sab.v[0] > 0) ? 1 : k, s = STS['valv' + (w + 1)]; if (near(u, s, 1.9)){ A.path = null; u.mv = false; if ((A.valT = (A.valT || 0) + .3) > 1.4){ A.valT = 0; act(u, { k:'valve', i:w }); } return; } if (!A.goal || A.goal.k !== 'valv' + w){ A.wait = 0; A.fire = 0; setGoal(u, stGoal(s, 'valv' + w, { w:.2 })); } return; } }
      else if (G.sab.t > 2.5 * DF().react && nearestOf(L, STS.vento.x, STS.vento.y).slice(0, 2).includes(u)){ if (!A.goal || A.goal.k !== 'vento'){ A.wait = 0; A.fire = 0; setGoal(u, stGoal(STS.vento, 'vento', { w:5 })); } return; } }
    if (A.fire) return; if (!u.carry && u.water >= 1){ const f = seeFire(u); if (f){ A.fire = f; A.fireT = 0; A.shotT = .25 * DF().react; return; } }
    if (u.wet && u.water < RULE.tank && (!A.goal || A.goal.k !== 'agua')) { if (A.path){ A.goal = null; A.path = null; } A.goal = { k:'agua' }; A.wait = 1.6; return; }
  }
  if (A.goal || A.path || A.wait > 0) return;
  if (u.alive && !u.carry && G.dry <= 0){ const burn = SPOTS.filter(s => G.fs[s.i] === 1); if (u.water < 1.5 && (burn.length || Math.random() < .5)){ const w = nearWater(u); return void setGoal(u, { k:'agua', x:w[0], y:w[1], w:2 }); }
    if (burn.length && u.water >= 2){ const s = burn.map(s => [Math.hypot(s.x - u.x, s.y - u.y), s]).sort((a, b) => a[0] - b[0])[0], helpers = crew().filter(o => o.ai && o.ai.goal && o.ai.goal.k === 'fogo').length; if (s[0] < 16 + burnPct() * .6 && helpers < Math.max(1, burn.length / 2.5) && Math.random() < .8) return void setGoal(u, { k:'fogo', x:s[1].fx, y:s[1].fy, w:.2 }); } }
  const T = u.tasks.map((t, i) => [t, i]).filter(([t]) => t.s < t.st.length); if (T.length && !u.role){ const cur = T.find(([t]) => t.s > 0) || (() => { const o = T.map(([t, i]) => { const s = STS[t.st[t.s]]; return [Math.hypot(s.x - u.x, s.y - u.y) + rnd(0, 26), t, i]; }).sort((a, b) => a[0] - b[0])[0]; return [o[1], o[2]]; })(); const [t, i] = cur, s = STS[t.st[t.s]]; return void setGoal(u, stGoal(s, 'tarefa', { i, w:t.k === 'exame' ? .2 : rnd(5, 9.5) * DF().react, exame:t.k === 'exame' })); }
  const r = pick(ROOMS), [x, y] = spotIn(r); setGoal(u, { k:'passeio', x, y, w:rnd(1, 4) }); }
function finishGoal(u, g){ const A = u.ai; if (g.k === 'tarefa'){ if (g.exame){ act(u, { k:'scan' }); if (!u.scan) A.wait = 1.5; } else act(u, { k:'task', i:g.i }); } else if (g.k === 'vento') act(u, { k:'fix' }); else if (g.k === 'fuga'){} }
/* o Ditto: finge tarefa, procura alguém sozinho, nocauteia sem testemunha, foge pelo túnel e sabota */
function thinkDitto(u){ const A = u.ai, D = DF(), vis = A.vis || [], prey = vis.filter(o => !o.role), dn = Math.hypot; const wt = v => prey.some(o => o !== v && los(o.x, o.y, v.x, v.y) && dn(o.x - v.x, o.y - v.y) < 9);
  A.sabT -= .3; A.hunt -= .3;
  if (A.sabT <= 0 && G.sabCd <= 0 && !G.sab){ A.sabT = rnd(12, 34) / D.hunt; const q = Math.random(); if (q < .52) act(u, { k:'sab', s:'fogo', r:pick([...new Set(SPOTS.map(s => s.room))].filter(r => dn(ROOMS[r].cx - u.x, ROOMS[r].cy - u.y) > 12 || Math.random() < .3)) }); else act(u, { k:'sab', s:q < .76 ? 'fumaca' : 'agua' }); }
  if (u.killCd <= 0 && A.hunt <= 0){ const v = prey.filter(v => !wt(v)).sort((a, b) => dn(a.x - u.x, a.y - u.y) - dn(b.x - u.x, b.y - u.y))[0];
    if (v){ const d = dn(v.x - u.x, v.y - u.y); if (d < RULE.killR - .1 && Math.random() < .75 * D.hunt){ if (kill(u, v)){ A.hunt = G.kcd + rnd(...D.rest); A.goal = null; A.path = null; A.wait = 0; A.fire = 0; const h = HOLES.find(h => dn(h.x - u.x, h.y - u.y) < 9), r = roomAt(u.x, u.y); A.alibi = pick(ROOMS.filter(o => o.i !== r)).i; if (r >= 0 && Math.random() < .35) act(u, { k:'sab', s:'cipo', r }); if (h && Math.random() < .55) A.esc = h.i + 1; else { const o = pick(ROOMS.filter(o => o.i !== r)), [x, y] = spotIn(o); setGoal(u, { k:'fuga', x, y, w:rnd(3, 6) }); } } return; }
      if (d < 7.5 && (!A.goal || A.goal.k !== 'caca' || dn(A.gx - v.x, A.gy - v.y) > 1.2) && Math.random() < D.hunt){ A.wait = 0; A.fire = 0; if (u.copyCd <= 0 && prey.length === 1 && d > 5 && Math.random() < .12){ const o = G.units.filter(o => o.alive && o !== u && o !== v); if (o.length) act(u, { k:'copy', v:pick(o).id }); } setGoal(u, { k:'caca', x:v.x, y:v.y, w:.1 }); return; } if (A.goal && A.goal.k === 'caca') return; } }
  if (A.esc){ const h = HOLES[A.esc - 1]; if (dn(h.x - u.x, h.y - u.y) < 1.5){ A.esc = 0; if (!prey.length){ act(u, { k:'vent', h:h.i }); if (u.vent >= 0){ const o = pick(HOLES.filter(o => o.net === h.net && o !== h)); act(u, { k:'vent', h:o.i }); A.ventT = rnd(1.5, 4); A.goal = null; A.path = null; } } return; } if (!A.goal || A.goal.k !== 'esc') setGoal(u, { k:'esc', x:h.x, y:h.y, w:.1 }); if (A.wait > 0 && !A.path) A.esc = 0; return; }
  if (!A.fire && u.water >= 1 && prey.length && Math.random() < .25){ const f = seeFire(u); if (f){ A.fire = f; A.fireT = 3; A.shotT = .3; return; } }
  if (A.goal || A.path || A.wait > 0) return;
  if (u.killCd < 6 && A.hunt < 6 && Math.random() < .55 * D.hunt){ const L = A.last.map((l, i) => l && G.units[i].alive && !G.units[i].role && G.t - l.t < 25 ? l : null).filter(Boolean); if (L.length){ const l = pick(L); return void setGoal(u, { k:'ronda', x:l.x, y:l.y, w:.4 }); } }
  const s = STS[pick(Object.values(TASKS)).s[0][0]] || STS.carimbo; setGoal(u, stGoal(s, 'finge', { w:rnd(3.5, 8) })); }
