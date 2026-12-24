'use strict';
/* ---------- Tem um Ditto Entre Nós: regras e rede ----------
   Quem cria a sala comanda tudo (papéis, fogo, nocautes, votos, bots). Cada um anda com o próprio Squirtle, sem atraso, e pede ações com act(). */
const $ = s => document.querySelector(s);
const store = { get(k){ try { return JSON.parse(localStorage.getItem(k)); } catch(e){ return null; } }, set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} } };
const r2 = v => Math.round(v * 100) / 100, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cleanNick = v => String(v || '').replace(/[<>&"'`\\]/g, '').trim().slice(0, 12);
const esc = v => String(v || '').replace(/[<>&"]/g, c => ({ '<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;' }[c]));
const COLS = [['Vermelho', '#e5484d'], ['Azul', '#3f7fe8'], ['Verde', '#3fae52'], ['Amarelo', '#f2c230'], ['Rosa', '#f27fb8'], ['Laranja', '#f08a32'], ['Roxo', '#9a63e0'], ['Branco', '#e9edf2'], ['Preto', '#59606c'], ['Ciano', '#35c6c6']];
const BOTN = ['Ana', 'Beto', 'Caio', 'Duda', 'Enzo', 'Fabi', 'Guga', 'Helena', 'Igor', 'Júlia'];
const MAXP = 10, MINP = 4;
const CFG = Object.assign({ bots:7, dit:0, disc:15, vote:45, tk:1, kcd:0, diff:'normal', reveal:1, want:'rand', mute:false }, store.get('dt-cfg') || {});
const saveCfg = () => store.set('dt-cfg', CFG);
const RULE = { spd:4.5, ghost:6.2, vis:[6.8, 8.8], smoke:2.5, tank:5, jetR:4.6, jetCd:.55, killR:1.75, copyT:15, copyCd:30, sabCd:32, doorT:10, doorCd:30, aguaT:45, dry:25, limit:40, fireIv:33, burnT:42, bodyR:2.6, drip:7 };
/* tarefas: cada passo = [aparelho, minijogo]. curtas têm 1 passo; longas, 2 */
const TASKS = {
  carimbo:{ n:'Carimbar a ficha', c:1, s:[['carimbo', 'carimbo']] },
  berries:{ n:'Separar as berries', s:[['berries', 'berries']] },
  canos:{ n:'Ligar os canos', s:[['canos', 'canos']] },
  voltorb:{ n:'Acalmar o Voltorb', s:[['voltorb', 'voltorb']] },
  gerador:{ n:'Girar o gerador', s:[['gerador', 'gerador']] },
  pesca:{ n:'Pescar o Magikarp', s:[['pesca', 'pesca']] },
  binoculo:{ n:'Achar os Pidgeys', s:[['binoculo', 'binoculo']] },
  folhas:{ n:'Juntar folhas secas', s:[['folhas', 'folhas']] },
  exame:{ n:'Exame da Chansey', s:[['exame', 'exame']], vis:1 },
  pedras:{ n:'Repetir as pedras', s:[['pedras', 'pedras']] },
  fossil:{ n:'Limpar o fóssil', s:[['fossil', 'fossil']] },
  mudas:{ n:'Plantar uma árvore', s:[['mudas', 'mudas'], ['plot', 'plantar']], l:1, vis:1 },
  balde:{ n:'Regar o canteiro', s:[['balde', 'balde'], ['regar', 'regar']], l:1 },
  recado:{ n:'Passar o recado', s:[['radio1', 'recado1'], ['radio2', 'recado2']], l:1 },
  ovo:{ n:'Levar o ovo ao ninho', s:[['ovo', 'ovo'], ['ninho', 'ninho']], l:1 },
};
const TKN = [{ c:1, l:1, s:2 }, { c:1, l:1, s:3 }, { c:1, l:3, s:4 }];   // poucas, normal, muitas
const NET = { on:false, host:false, peer:null, conn:null, peers:[], ev:[], code:'', nick:'', sendT:0, busy:0 };
const isClient = () => NET.on && !NET.host;
const DEV = (() => { let d = sessionStorage.getItem('dt-dev'); if (!d){ d = Math.random().toString(36).slice(2, 12); try { sessionStorage.setItem('dt-dev', d); } catch(e){} } return d; })();
let G = { phase:'menu', t:0, run:0, units:[], bodies:[], goo:[], me:null };

/* ---------- começo ---------- */
function mkUnit(o, i){ return { id:i, name:o.name, bot:!!o.bot, net:!!o.net, dev:o.dev || '', x:40, y:14, tx:40, ty:14, face:Math.PI / 2, mv:false, alive:true, role:0, skin:i, skinT:0, water:RULE.tank, wT:0, jetCd:0, killCd:20, copyCd:12, vent:-1, bell:1, tasks:[], carry:0, scan:0, ep:0, left:false, vote:-2, rnd:Math.random(), an:null }; }
function dealTasks(u, less){
  const Q = TKN[CFG.tk] || TKN[1], L = shuffle(Object.keys(TASKS).filter(k => TASKS[k].l)).slice(0, Q.l), S = shuffle(Object.keys(TASKS).filter(k => !TASKS[k].l && !TASKS[k].c)).slice(0, Math.max(1, Q.s - (less ? 1 : 0)));
  u.tasks = ['carimbo', ...L, ...S].map(k => { const t = { k, s:0, st:TASKS[k].s.map(s => s[0] === 'plot' ? 'plot' + Math.floor(Math.random() * 3) : s[0]) }; if (k === 'recado') t.c = Array.from({ length:4 }, () => Math.floor(Math.random() * 6)); return t; }); }
function seat(i, n){ const a = i / n * 6.283 + .3; return [40 + Math.cos(a) * 2.6, 10.4 + Math.sin(a) * 2.35]; }
/* recarga do nocaute no automático: quanto menos Squirtles por Ditto, mais demorada */
const autoCd = (n, d) => Math.round(30 * clamp(.88 + (4 - (n - d) / d) * .42 + (n < 6 ? .2 : 0), .65, 1.6));
function newGame(){
  if (isClient()) return; const hum = NET.on ? [{ name:NET.nick, me:1 }, ...NET.peers.filter(c => c.open).map(c => ({ name:c.nick, net:1, c, dev:c.dev }))] : [{ name:myNick(), me:1 }];
  const want = clamp(Math.max(MINP, hum.length + CFG.bots), hum.length, MAXP), names = shuffle(BOTN.filter(n => !hum.some(h => h.name === n))); while (hum.length < want) hum.push({ name:names.pop() || 'Bot', bot:1 });
  const cols = shuffle(COLS.map((_, i) => i)), units = shuffle(hum).map((h, i) => { const u = mkUnit(h, i); u.src = h; return u; });
  startWorld(units, cols, G.run + 1); G.me = units.find(u => u.src.me); units.forEach(u => { if (u.src.c) u.src.c.u = u; });
  const nd = CFG.dit ? Math.min(CFG.dit, Math.max(1, Math.floor((units.length - 1) / 2))) : units.length >= 8 ? 2 : 1; let D = shuffle(units).slice(0, nd);
  if (!NET.on && CFG.want === 'ditto' && !D.includes(G.me)) D[0] = G.me; if (!NET.on && CFG.want === 'crew' && D.includes(G.me)) D = shuffle(units.filter(u => u !== G.me)).slice(0, nd);
  D.forEach(u => u.role = 1); G.kcd = CFG.kcd || autoCd(units.length, nd); units.forEach(u => { dealTasks(u, (units.length - nd) / nd <= 3.5); u.killCd = 18; }); G.total = units.filter(u => !u.role).reduce((a, u) => a + u.tasks.reduce((b, t) => b + t.st.length, 0), 0);
  units.forEach((u, i) => { [u.x, u.y] = seat(i, units.length); u.tx = u.x; u.ty = u.y; if (u.bot) botInit(u); });
  G.phase = 'intro'; G.pt = 5; netGo(); onStart(); }
function startWorld(units, cols, run){
  DB.fill(0); for (const k in STS){ STS[k].grow = 0; STS[k].on = 0; STS[k].off = 0; }
  G = { phase:'intro', pt:5, t:0, run, units, cols, me:null, bodies:[], goo:[], fs:new Uint8Array(SPOTS.length), fh:new Float32Array(SPOTS.length), ft:new Float32Array(SPOTS.length), fv:1, nextFire:16, doors:ROOMS.map(() => 0), dcd:ROOMS.map(() => 0), sab:null, sabCd:18, dry:0, done:0, total:1, parts:[], texts:[], meet:null, res:null, end:null, camUse:0, nMeet:0, stats:{ ko:0, votes:0, jets:0, fires:0 } }; }
const col = i => COLS[G.cols[i] == null ? 0 : G.cols[i]][1], colN = i => COLS[G.cols[i] == null ? 0 : G.cols[i]][0];
const crew = () => G.units.filter(u => !u.role && u.alive), dits = () => G.units.filter(u => u.role && u.alive);
const burnPct = () => { let n = 0; for (const s of G.fs) if (s === 2) n++; return n / SPOTS.length * 100; };
const visR = u => !u.alive ? 40 : u.role ? RULE.vis[1] : G.sab && G.sab.k === 'fumaca' ? RULE.smoke : RULE.vis[0];
const sees = (u, o) => o.alive && o.vent < 0 && u.vent < 0 && Math.hypot(o.x - u.x, o.y - u.y) < visR(u) && los(u.x, u.y, o.x, o.y);
const reach = s => s.r + 1.3, near = (u, s, k) => Math.hypot(u.x - s.x, u.y - s.y) < (k || reach(s));

/* ---------- avisos: emit = todo mundo; tell = só para uma pessoa ---------- */
function emit(e){ if (NET.on && NET.host) NET.ev.push(e); showEv(e); }
function tell(u, e){ if (u === G.me) showEv(e); else if (u.net){ const c = NET.peers.find(c => c.u === u); if (c && c.open) c.send({ t:'pv', e }); } }

/* ---------- fogo ---------- */
function ignite(i, hp){ if (G.fs[i]) return false; G.fs[i] = 1; G.fh[i] = hp || 1.4; G.ft[i] = 0; G.stats.fires++; return true; }
function stepFire(dt){
  const n = G.units.filter(u => u.alive && !u.role).length;
  if ((G.nextFire -= dt) <= 0){ G.nextFire = RULE.fireIv * clamp(6 / Math.max(3, n), .7, 1.7) * rnd(.75, 1.25); const ok = SPOTS.filter(s => !G.fs[s.i]); if (ok.length) ignite(pick(ok).i); }
  for (let i = 0; i < G.fs.length; i++) if (G.fs[i] === 1){ G.ft[i] += dt; G.fh[i] = Math.min(3, G.fh[i] + dt * .04);
    if (G.ft[i] > RULE.burnT){ G.fs[i] = 2; continue; }
    if (G.ft[i] > 9 && Math.random() < dt / 21){ const nb = SPOTS[i].nb.filter(k => !G.fs[k]); if (nb.length) ignite(pick(nb), 1.2); } }
  if (G.dry > 0 && (G.dry -= dt) <= 0) emit({ k:'say', s:'💧 A água voltou!', c:'#8fd0ff' }); }
function jet(u, ang){
  if (u.jetCd > 0 || u.vent >= 0 || !u.alive || u.carry || u.scan) return; if (u.water < 1){ tell(u, { k:'say', s:'Sem água! Encha perto do Lago, da Represa ou do Cais.', c:'#8fd0ff' }); u.jetCd = .8; return; }
  u.water--; u.jetCd = RULE.jetCd; G.stats.jets++; let best = -1, bs = 1e9; for (const s of SPOTS){ if (G.fs[s.i] !== 1) continue; const d = Math.hypot(s.x - u.x, s.y - u.y); if (d > RULE.jetR || !los(u.x, u.y, s.fx, s.fy)) continue; const da = Math.abs(Math.atan2(Math.sin(Math.atan2(s.y - u.y, s.x - u.x) - ang), Math.cos(Math.atan2(s.y - u.y, s.x - u.x) - ang))); if (da > 1.1) continue; const q = d + da * 3; if (q < bs){ bs = q; best = s.i; } }
  let tx, ty; if (best >= 0){ tx = SPOTS[best].x; ty = SPOTS[best].y; } else { let d = .6; while (d < 3.6 && !blockV(cid(u.x + Math.cos(ang) * d, u.y + Math.sin(ang) * d))) d += .25; tx = u.x + Math.cos(ang) * d; ty = u.y + Math.sin(ang) * d; }
  u.face = Math.atan2(ty - u.y, tx - u.x); let out = 0; if (best >= 0){ G.fh[best] -= u.role ? .5 : 1; if (G.fh[best] <= 0){ G.fs[best] = 0; out = 1; if (!u.role) u.outs = (u.outs || 0) + 1; } }
  emit({ k:'jet', u:u.id, x:r2(tx), y:r2(ty), o:out, h:best >= 0 ? 1 : 0 }); botJet(u, best); }

/* ---------- ações: valem para você, para os amigos (pela rede) e para os bots ---------- */
function act(u, a){
  if (!u || !a) return; const P = G.phase;
  if (P === 'meet'){ if (a.k === 'vote') return castVote(u, a.v | 0); if (a.k === 'chat') return chat(u, a); return; }
  if (P !== 'play') return;
  if (a.k === 'chat' && !u.alive) return chat(u, a);
  if (a.k === 'task') return doStep(u, a.i | 0);
  if (u.role && a.k === 'sab') return sabotage(u, String(a.s), a.r | 0);
  if (a.k === 'cam'){ u.cam = a.v ? 1 : 0; return; }
  if (!u.alive) return;
  if (a.k === 'jet') return jet(u, +a.a || 0);
  if (a.k === 'scan') return startScan(u);
  if (a.k === 'report'){ const b = G.bodies.find(b => Math.hypot(b.x - u.x, b.y - u.y) < RULE.bodyR && los(u.x, u.y, b.x, b.y)); if (b && u.vent < 0) callMeet(u, b); return; }
  if (a.k === 'bell'){ if (G.bellCd > 0) return tell(u, { k:'say', s:`O sino libera em ${Math.ceil(G.bellCd)} s.`, c:'#ffe08a' }); if (u.vent < 0 && near(u, STS.sino) && u.bell > 0 && !G.sab && G.t > 20){ u.bell--; callMeet(u, null); } return; }
  if (a.k === 'fix'){ if (u.vent < 0 && G.sab && G.sab.k === 'fumaca' && near(u, STS.vento)){ G.sab = null; G.sabCd = Math.max(G.sabCd, 15); emit({ k:'say', s:'💨 Os ventiladores voltaram. A fumaça sumiu!', c:'#c9f0a8', snd:'ok' }); } return; }
  if (a.k === 'valve'){ const i = a.i ? 1 : 0; if (u.vent < 0 && G.sab && G.sab.k === 'agua' && near(u, STS['valv' + (i + 1)])){ G.sab.v[i] = crew().length + dits().length <= 4 ? 16 : 9; if (G.sab.v[1 - i] > 0){ G.sab = null; G.sabCd = Math.max(G.sabCd, 15); emit({ k:'say', s:'🌊 Represa consertada!', c:'#8fd0ff', snd:'ok' }); } else emit({ k:'say', s:`🔧 ${i ? 'Válvula do Lago' : 'Válvula da Represa'} girada! Falta a outra.`, c:'#8fd0ff' }); } return; }
  if (!u.role) return;
  if (a.k === 'kill') return kill(u, G.units[a.v]);
  if (a.k === 'copy') return copyAs(u, G.units[a.v]);
  if (a.k === 'vent') return ventTo(u, a.h | 0); }
function doStep(u, i){
  const t = u.tasks[i]; if (!t || t.s >= t.st.length || u.role || u.vent >= 0) return; const s = STS[t.st[t.s]]; if (!near(u, s, reach(s) + .8)) return;
  if (t.k === 'exame' && u.scan !== -1) return; u.scan = 0; t.s++; G.done++;
  if (t.k === 'ovo') u.carry = t.s === 1 ? 1 : 0;
  if (t.k === 'mudas' && t.s === 2){ const j = +t.st[1].slice(4), F = SPOTS.filter(q => G.fs[q.i] === 2).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y)).slice(0, 4); F.forEach(q => { G.fs[q.i] = 0; }); emit({ k:'sprout', j, h:F.map(q => q.i) }); botClear(u, 'plantar'); }
  if (t.s >= t.st.length) tell(u, { k:'tdone', n:TASKS[t.k].n }); checkWin(); }
function startScan(u){ if (G.units.some(o => o !== u && o.scan > 0)){ tell(u, { k:'say', s:'Alguém já está no exame. Espere a sua vez.', c:'#ffd0da' }); return; } const t = u.tasks.find(t => t.k === 'exame' && t.s === 0); if (!t || !near(u, STS.exame, 1.2) || u.role) return; u.scan = 7; }
const tp = (u, x, y) => { u.x = u.tx = x; u.y = u.ty = y; u.ep++; };
function kill(u, v){
  if (!v || !v.alive || v.role || u.vent >= 0 || u.killCd > 0 || Math.hypot(v.x - u.x, v.y - u.y) > RULE.killR + (u.net ? .5 : 0) || !los(u.x, u.y, v.x, v.y)) return false;
  botKill(u, v); u.killCd = G.kcd; u.dripT = RULE.drip; u.dripN = .5; v.alive = false; v.ghostT = G.t; v.carry = 0; v.scan = 0; v.vent = -1; G.stats.ko++; const b = { id:v.id, x:v.x, y:v.y, t:G.t }; G.bodies.push(b); tp(u, v.x, v.y);
  emit({ k:'ko', x:r2(b.x), y:r2(b.y) }); tell(v, { k:'dead', by:u.id, as:u.skin }); checkWin(); return true; }
function copyAs(u, v){ if (!v || v === u || !v.alive || u.copyCd > 0 || u.skinT > 0 || u.vent >= 0) return; u.skin = v.id; u.skinT = RULE.copyT; u.copyCd = RULE.copyCd + RULE.copyT; G.goo.push({ x:r2(u.x), y:r2(u.y), t:28 }); emit({ k:'morph', x:r2(u.x), y:r2(u.y) }); botMorph(u, u.id, v.id); }
function unCopy(u, quiet){ if (u.skin === u.id) return; const was = u.skin; u.skin = u.id; u.skinT = 0; if (quiet) return; if (u.vent < 0){ G.goo.push({ x:r2(u.x), y:r2(u.y), t:28 }); emit({ k:'morph', x:r2(u.x), y:r2(u.y) }); botMorph(u, was, u.id); } }
function ventTo(u, h){ const H = HOLES[h];
  if (u.vent >= 0){ const c = HOLES[u.vent]; if (h < 0 || !H){ emit({ k:'hole', h:u.vent }); u.vent = -1; botVent(u); return; } if (H.net !== c.net) return; u.vent = h; tp(u, H.x, H.y); return; }
  if (!H || Math.hypot(H.x - u.x, H.y - u.y) > 1.7) return; botVent(u); u.vent = h; tp(u, H.x, H.y); emit({ k:'hole', h }); }
function sabotage(u, s, r){
  if (s === 'cipo'){ if (!DOORS[r] || !DOORS[r].length || G.dcd[r] > 0 || G.doors[r] > 0) return; G.doors[r] = RULE.doorT; for (let i = 0; i < G.dcd.length; i++) G.dcd[i] = Math.max(G.dcd[i], 7); G.dcd[r] = RULE.doorCd; setDoors(); emit({ k:'cipo', r }); return true; }
  if (G.sabCd > 0 || G.sab) return; G.sabCd = RULE.sabCd;
  if (s === 'fogo'){ const L = shuffle(SPOTS.filter(q => !G.fs[q.i] && q.room === r)).slice(0, 3); if (!L.length){ G.sabCd = 1; return; } L.forEach(q => ignite(q.i, 2)); emit({ k:'queima', r }); }
  else if (s === 'fumaca'){ G.sab = { k:'fumaca', t:0 }; emit({ k:'say', s:'🌫️ Fumaça na floresta! Ligue os ventiladores da Usina.', c:'#ffb27a', snd:'alarm', big:1 }); }
  else if (s === 'agua'){ G.sab = { k:'agua', t:RULE.aguaT, v:[0, 0] }; emit({ k:'say', s:'🌊 A represa quebrou! Girem as DUAS válvulas: Represa e Lago.', c:'#ff8f7a', snd:'alarm', big:1 }); } else { G.sabCd = 0; return; } return true; }
function setDoors(){ DB.fill(0); G.doors.forEach((t, r) => { if (t > 0) for (const c of DOORS[r]) DB[c] = 1; }); }

/* ---------- reunião ---------- */
function callMeet(by, body){
  if (G.phase !== 'play') return; G.phase = 'meet'; G.nMeet++; G.meet = { by:by.id, body:body ? body.id : -1, where:body ? placeName(body.x, body.y) : '', t:CFG.disc, sub:'disc', log:[] }; G.pt = 0;
  const P = G.units.filter(u => u.alive); for (const u of G.units){ unCopy(u, 1); u.vote = -2; u.vent = -1; u.scan = 0; u.jetCd = 0; u.cam = 0; u.dripT = 0; } if (body) botBody(by, body);
  P.forEach((u, i) => { [u.x, u.y] = seat(i, P.length); u.tx = u.x; u.ty = u.y; u.ep++; u.mv = false; }); G.found = G.bodies.map(b => b.id); G.bodies = []; G.goo = []; G.sab = null; G.doors.fill(0); setDoors(); G.dry = 0;
  emit({ k:'meet', by:by.id, body:G.meet.body, where:G.meet.where, dead:G.found }); botMeet(by, body); }
function chat(u, a){ const now = G.t; if (now - (u.chT || -9) < .7) return; u.chT = now; const m = { k:'chat', u:u.id, d:u.alive ? 0 : 1 }; if (a.q){ m.q = String(a.q).slice(0, 8); if (a.v != null) m.v = a.v | 0; if (a.r != null) m.r = clamp(a.r | 0, 0, ROOMS.length - 1); if (m.v != null && !G.units[m.v]) return; } else { m.s = String(a.s || '').slice(0, 120).trim(); if (!m.s) return; }
  if (u.alive){ emit(m); botHear(u, m); } else for (const o of G.units) if (!o.alive && !o.bot) tell(o, m); }
function castVote(u, v){ if (G.meet.sub !== 'vote' || !u.alive || u.vote !== -2 || (v >= 0 && !(G.units[v] && G.units[v].alive))) return; u.vote = v < 0 ? -1 : v; G.stats.votes++; emit({ k:'voted', u:u.id }); if (G.units.every(o => !o.alive || o.vote !== -2)) G.meet.t = Math.min(G.meet.t, 1.2); }
function stepMeet(dt){ const M = G.meet; M.t -= dt; botTalk(dt); if (M.t > 0) return;
  if (M.sub === 'disc'){ M.sub = 'vote'; M.t = CFG.vote; emit({ k:'vote0' }); return; }
  const n = {}; for (const u of G.units) if (u.alive){ const v = u.vote === -2 ? -1 : u.vote; n[v] = (n[v] || 0) + 1; } let best = -1, bn = 0, tie = false; for (const k in n){ if (n[k] > bn){ bn = n[k]; best = +k; tie = false; } else if (n[k] === bn) tie = true; } if (tie) best = -1;
  const R = { out:best, tie, v:G.units.map(u => u.alive ? u.vote === -2 ? -1 : u.vote : -3), role:best >= 0 && CFG.reveal ? G.units[best].role : -1, left:CFG.reveal ? dits().length - (best >= 0 && G.units[best].role ? 1 : 0) : -1 };
  if (best >= 0){ const o = G.units[best]; o.alive = false; o.out = 1; o.carry = 0; } G.res = R; G.phase = 'res'; G.pt = 8.5; botResult(R); emit({ k:'res', R }); }
function backToPlay(){ G.bellCd = 15; G.phase = 'play'; G.meet = null; G.res = null; for (const u of G.units){ u.killCd = Math.max(G.kcd * .8, 15); u.water = Math.max(u.water, 3); } G.sabCd = Math.max(G.sabCd, 12); for (let i = 0; i < G.fs.length; i++) if (G.fs[i] === 1) G.ft[i] = Math.min(G.ft[i], 20); emit({ k:'back' }); checkWin(); }
function checkWin(){ if (G.phase === 'end' || G.phase === 'menu') return; let w = -1, y = ''; const c = crew().length, d = dits().length;
  if (!d){ w = 0; y = 'exp'; } else if (G.done >= G.total){ w = 0; y = 'tar'; } else if (burnPct() >= RULE.limit){ w = 1; y = 'fogo'; } else if (d >= c){ w = 1; y = 'nok'; }
  if (w < 0 || G.phase === 'meet' || G.phase === 'res' && G.pt > 0) return; const E = { w, y, roles:G.units.map(u => u.role), burn:Math.round(burnPct()), done:G.done, total:G.total, t:Math.round(G.t), kos:G.stats.ko, meets:G.nMeet }; G.phase = 'end'; emit({ k:'end', E }); }

/* ---------- andamento (só quem comanda) ---------- */
function update(dt){
  G.t += dt; if (isClient()) return clientStep(dt);
  if (G.phase === 'intro'){ if ((G.pt -= dt) <= 0){ G.phase = 'play'; emit({ k:'go' }); } return; }
  if (G.phase === 'meet') return stepMeet(dt);
  if (G.phase === 'res'){ if ((G.pt -= dt) <= 0) backToPlay(); return; }
  if (G.phase !== 'play') return;
  for (const u of G.units){
    if (u.jetCd > 0) u.jetCd -= dt; if (u.killCd > 0 && u.vent < 0) u.killCd -= dt; if (u.copyCd > 0) u.copyCd -= dt; if (u.skinT > 0 && (u.skinT -= dt) <= 0) unCopy(u);
    if (u === G.me && !u.auto) walkMe(u, dt); else if (u.bot || u.auto) botStep(u, dt); else follow(u, dt);
    if (u.alive && u.vent < 0){ let wet = false; if (G.dry <= 0 && u.water < RULE.tank) for (const d of [[0, 0], [.9, 0], [-.9, 0], [0, .9], [0, -.9], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]){ const c = cid(u.x + d[0], u.y + d[1]); if (c >= 0 && FL[c] === 2){ wet = true; break; } } u.wet = wet; if (wet && (u.wT += dt) > .38){ u.wT = 0; u.water++; if (u === G.me || u.net) tell(u, { k:'gota' }); } }
    if (u.dripT > 0){ u.dripT -= dt; if (u.alive && u.vent < 0 && (u.dripN -= dt) <= 0){ u.dripN = .42; G.goo.push({ x:r2(u.x), y:r2(u.y), t:24, s:1 }); } }
    if (u.scan > 0){ if (!near(u, STS.exame, 1.25)) u.scan = 0; else if ((u.scan -= dt) <= 0){ u.scan = -1; botClear(u, 'exame'); const i = u.tasks.findIndex(t => t.k === 'exame'); doStep(u, i); } } }
  G.camUse = G.units.some(u => u.cam && (!u.alive || near(u, STS.cameras, 3.6))) ? 1 : 0; for (const g of G.goo) g.t -= dt; G.goo = G.goo.filter(g => g.t > 0); if (G.sabCd > 0) G.sabCd -= dt; if (G.bellCd > 0) G.bellCd -= dt;
  let ch = false; for (let r = 0; r < ROOMS.length; r++){ if (G.dcd[r] > 0) G.dcd[r] -= dt; if (G.doors[r] > 0 && (G.doors[r] -= dt) <= 0){ G.doors[r] = 0; ch = true; } } if (ch) setDoors();
  if (G.sab && G.sab.k === 'agua'){ G.sab.v[0] -= dt; G.sab.v[1] -= dt; if ((G.sab.t -= dt) <= 0){ G.sab = null; G.dry = RULE.dry; for (const u of G.units) u.water = 0; shuffle(SPOTS.filter(s => !G.fs[s.i])).slice(0, 7).forEach(s => ignite(s.i, 1.6)); emit({ k:'say', s:'🔥 A água acabou e o fogo se espalhou!', c:'#ff7a5a', snd:'alarm', big:1 }); } }
  if (G.sab && G.sab.k === 'fumaca') G.sab.t += dt;
  stepFire(dt); G.wt = (G.wt || 0) + dt; if (G.wt > .5){ G.wt = 0; checkWin(); } }
function walkMe(u, dt){ let [ix, iy] = u.vent >= 0 || u.scan > 0 || busyUI() ? [0, 0] : myInput(u); const l = Math.hypot(ix, iy); u.mv = l > .08; if (!u.mv) return; const k = Math.min(1, l) / l, v = (u.alive ? RULE.spd * (u.carry ? .78 : 1) : RULE.ghost); u.face = Math.atan2(iy, ix); moveIn(u, ix * k * v, iy * k * v, dt, !u.alive); }
function follow(u, dt){ const dx = u.tx - u.x, dy = u.ty - u.y, d = Math.hypot(dx, dy); if (d > 3.5){ u.x = u.tx; u.y = u.ty; return; } const k = Math.min(1, dt * 14); u.x += dx * k; u.y += dy * k; }
function clientStep(dt){ const me = G.me; if (!me) return; if (G.phase === 'play'){ walkMe(me, dt); if (me.jetCd > 0) me.jetCd -= dt; for (const k of ['killCd', 'copyCd']) if (me[k] > 0) me[k] -= dt; if (G.sabCd > 0) G.sabCd -= dt; if (me.scan > 0) me.scan -= dt; if (G.sab && G.sab.k === 'agua') G.sab.t -= dt; }
  else if (G.meet) G.meet.t = Math.max(0, G.meet.t - dt); if (G.phase === 'intro' || G.phase === 'res') G.pt -= dt; for (const u of G.units) if (u !== me) follow(u, dt); }
/* pedido do jogador desta tela */
function ask(a){ if (isClient()) netSend({ t:'a', r:G.run, a, x:G.me ? r2(G.me.x) : 0, y:G.me ? r2(G.me.y) : 0, e:G.me ? G.me.ep : 0 }); else act(G.me, a); }

/* ---------- online ---------- */
function netSend(m){ if (NET.conn && NET.conn.open) try { NET.conn.send(m); } catch(e){} }
function netAll(m){ if (NET.on && NET.host) for (const c of NET.peers) if (c.open) try { c.send(m); } catch(e){} }
function loadPeer(){ if (window.Peer) return Promise.resolve(); return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'; s.onload = res; s.onerror = () => rej(new Error('peerjs')); document.head.appendChild(s); }); }
const roomId = c => 'dittoentrenos-' + c.toLowerCase();
const roomLink = () => location.origin + location.pathname + '?sala=' + NET.code;
async function netHost(){
  const nick = getNick(); if (!nick || NET.busy) return; NET.busy = 1; say('Criando sala…');
  try { await loadPeer(); } catch(e){ NET.busy = 0; return say('Não deu para carregar o online. Confira a internet.'); }
  const code = Array.from({ length:4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join(''), P = NET.peer = new Peer(roomId(code), { debug:0 });
  P.on('open', () => { if (NET.on) return; Object.assign(NET, { on:true, host:true, nick, code, peers:[], ev:[], busy:0 }); CFG.bots = 0; say(''); netLobby(); });
  P.on('disconnected', () => { if (NET.peer === P && !P.destroyed) setTimeout(() => { try { P.reconnect(); } catch(e){} }, 1000); });
  P.on('error', e => { if (NET.peer !== P) return; if (e.type === 'unavailable-id'){ P.destroy(); NET.busy = 0; netHost(); } else if (!NET.on){ NET.busy = 0; say('Não deu para criar a sala (' + e.type + '). Tente de novo.'); } });
  P.on('connection', c => { c.seen = performance.now(); c.on('data', m => hostRecv(c, m)); c.on('close', () => netDrop(c)); c.on('error', () => netDrop(c)); }); }
function netLobby(){ const list = [NET.nick, ...NET.peers.map(c => c.nick)], g = ['bots', 'dit', 'disc', 'vote', 'tk', 'kcd', 'diff', 'reveal'].map(k => CFG[k]); netAll({ t:'l', list, code:NET.code, g }); if (G.phase === 'menu'){ renderMenu(); renderLobby(list); } }
const goMsg = u => ({ t:'go', r:G.run, you:u.id, cols:G.cols, units:G.units.map(o => ({ name:o.name, bot:o.bot ? 1 : 0 })), role:u.role, mates:u.role ? G.units.filter(o => o.role).map(o => o.id) : [], tasks:u.tasks, total:G.total, nd:G.units.filter(o => o.role).length, cfg:[CFG.disc, CFG.vote, CFG.kcd, CFG.reveal], ph:G.phase });
function netGo(only){ if (!NET.on || !NET.host) return; for (const c of only ? [only] : NET.peers) if (c.open && c.u) c.send(goMsg(c.u)); }
function hostRecv(c, m){ c.seen = performance.now(); if (!m || c.gone) return;
  if (m.t === 'hello'){ if (NET.peers.includes(c)) return; if (!NET.on || NET.peers.length >= MAXP - 1){ c.send({ t:'no', w:'A sala está cheia (10 jogadores).' }); return setTimeout(() => c.close(), 500); }
    c.nick = cleanNick(m.n) || 'Jogador'; c.dev = String(m.dev || '').slice(0, 20); let n = 2; const base = c.nick.slice(0, 10); while ([NET.nick, ...NET.peers.map(p => p.nick)].includes(c.nick)) c.nick = base + ' ' + n++; NET.peers.push(c);
    if (G.phase !== 'menu' && G.phase !== 'end'){ const x = G.units.find(x => x.left && x.dev && x.dev === c.dev); if (x){ Object.assign(x, { bot:false, net:true, left:false, name:c.nick, tx:x.x, ty:x.y }); x.ep++; c.u = x; netLobby(); netGo(c); emit({ k:'say', s:'👋 ' + c.nick + ' voltou.', c:'#cfe8ff' }); } else { netLobby(); c.send({ t:'busy' }); } }
    else netLobby(); return; }
  if (m.t === 'bye') return netDrop(c); const u = c.u; if (!u || m.r !== G.run) return;
  if (m.t === 'p' || m.t === 'a'){ if (m.e === u.ep && isFinite(m.x) && isFinite(m.y) && G.phase === 'play' && u.vent < 0){ u.tx = clamp(+m.x, 0, MW); u.ty = clamp(+m.y, 0, MH); if (m.t === 'p'){ u.face = +m.f || 0; u.mv = !!m.m; } else { u.x = u.tx; u.y = u.ty; } } }
  if (m.t === 'a') act(u, m.a); }
function netDrop(c){ if (c.gone) return; c.gone = 1; const i = NET.peers.indexOf(c); if (i < 0) return; NET.peers.splice(i, 1); try { c.close(); } catch(e){}
  const u = c.u; if (u && G.units.includes(u) && G.phase !== 'menu' && G.phase !== 'end'){ Object.assign(u, { bot:true, net:false, left:true, mv:false }); botInit(u); emit({ k:'say', s:'🔌 ' + c.nick + ' saiu: um bot assumiu o lugar.', c:'#cfe8ff' }); } c.u = null; netLobby(); }
const fireStr = () => { let s = ''; for (let i = 0; i < G.fs.length; i++) s += G.fs[i] === 1 ? String(Math.ceil(clamp(G.fh[i], .1, 3))) : G.fs[i] === 2 ? '9' : '0'; return s; };
function netSnap(){ const ev = NET.ev; NET.ev = []; const f = fireStr(); G.fN = (G.fN || 0) + 1; const sendF = f !== G.fS || G.fN % 20 === 0; G.fS = f;
  const base = { t:'s', r:G.run, T:r2(G.t), ph:G.phase, pt:r2(G.pt || 0), f:sendF ? f : undefined, d:G.doors.map(v => v > 0 ? 1 : 0).join(''), sb:G.sab ? [G.sab.k, r2(G.sab.t), G.sab.v ? G.sab.v.map(v => v > 0 ? 1 : 0) : 0] : 0, dn:G.done, b:G.bodies.map(b => [b.id, r2(b.x), r2(b.y)]), g:G.goo.map(o => [o.x, o.y, r2(o.t), o.s || 0]), dy:G.dry > 0 ? 1 : 0, cu:G.camUse > 0 ? 1 : 0, m:G.meet ? [G.meet.sub, r2(G.meet.t), G.units.map(u => u.vote !== -2 ? 1 : 0).join('')] : 0, ev:ev.length ? ev : undefined };
  for (const c of NET.peers){ if (!c.open || !c.u) continue; const v = c.u, all = !v.alive || G.phase === 'end';
    base.u = G.units.map(u => { const hid = u !== v && (!all && (!u.alive || (u.vent >= 0 && !v.role))); return [hid ? -9 : r2(u.x), hid ? -9 : r2(u.y), r2(u.face), (u.alive ? 1 : 0) | (u.mv ? 2 : 0) | (u.vent >= 0 ? 4 : 0) | (u.carry ? 8 : 0) | (u.scan > 0 ? 16 : 0) | (u.bot ? 32 : 0) | (u.wet && u.water < RULE.tank ? 64 : 0), u.skin, u.ep]; });
    base.p = [v.water, r2(v.killCd), r2(v.copyCd), r2(v.skinT), r2(G.sabCd), v.vent, v.bell, v.tasks.map(t => t.s).join(''), r2(v.scan), v.role ? G.dcd.map(x => Math.ceil(Math.max(0, x))) : 0]; try { c.send(base); } catch(e){} } }
async function netJoin(again){
  const nick = again ? NET.nick : getNick(); if (!nick || NET.busy) return; const code = again ? NET.code : ($('#roomIn').value || '').trim().toUpperCase(); if (code.length !== 4){ $('#roomIn').focus(); return say('O código tem 4 letras.'); }
  NET.busy = 1; say('Entrando na sala ' + code + '…'); try { await loadPeer(); } catch(e){ NET.busy = 0; return say('Não deu para carregar o online. Confira a internet.'); }
  Object.assign(NET, { nick, code }); const P = NET.peer = new Peer({ debug:0 }); let done = false;
  const fail = s => { if (done || NET.peer !== P) return; done = true; NET.busy = 0; try { P.destroy(); } catch(e){} NET.peer = null; NET.on = false; say(s); if (G.phase === 'menu') renderMenu(); };
  const wait = setTimeout(() => fail('A sala ' + code + ' não respondeu. Confira o código e a internet, e tente de novo.'), 15000);
  P.on('error', e => { clearTimeout(wait); fail(e.type === 'peer-unavailable' ? 'Sala ' + code + ' não encontrada. Confira o código (ou a sala já fechou).' : 'Erro no online: ' + e.type); });
  P.on('open', () => { if (NET.conn && NET.conn.open) return; const c = NET.conn = P.connect(roomId(code), { reliable:true, serialization:'json' });
    c.on('open', () => { c.send({ t:'hello', n:nick, dev:DEV }); });
    c.on('data', m => { if (NET.conn !== c) return; if (!done && m.t !== 'no'){ done = true; clearTimeout(wait); NET.busy = 0; Object.assign(NET, { on:true, host:false, peers:[] }); say(''); } if (m.t === 'no'){ clearTimeout(wait); return fail(m.w); } clientRecv(m); });
    c.on('close', () => { if (NET.conn !== c || !NET.on) return; const inRun = G.phase !== 'menu'; NET.tries = (NET.tries || 0) + 1; const T = NET.tries; netLeave(inRun ? 'A conexão com a sala caiu. Tentando voltar…' : 'A sala fechou.'); if (inRun && T < 3){ NET.nick = nick; NET.code = code; NET.tries = T; setTimeout(() => { if (!NET.on) netJoin(true); }, 1200); } }); }); }
function clientRecv(m){
  if (m.t === 'l'){ NET.code = cleanNick(m.code); NET.list = m.list; ['bots', 'dit', 'disc', 'vote', 'tk', 'kcd', 'diff', 'reveal'].forEach((k, i) => { NET['c_' + k] = m.g[i]; }); if (G.phase === 'menu'){ renderMenu(); renderLobby(m.list); } return; }
  if (m.t === 'busy') return say('A partida já começou. Você entra na próxima.');
  if (m.t === 'go'){ NET.tries = 0; const us = m.units.map((o, i) => mkUnit({ name:cleanNick(o.name), bot:o.bot }, i)); [CFG.disc, CFG.vote, CFG.kcd, CFG.reveal] = m.cfg; startWorld(us, m.cols, m.r); G.me = us[m.you]; G.me.role = m.role; G.me.ep = -1; for (const i of m.mates) us[i].role = 1; G.me.tasks = m.tasks; G.total = m.total; NET.nd = m.nd; G.phase = m.ph; onStart(); return; }
  if (m.t === 'lobbyBack'){ toMenu(); if (NET.list) renderLobby(NET.list); return; }
  if (m.t === 'pv') return showEv(m.e);
  if (m.t !== 's' || m.r !== G.run || !G.me) return; const me = G.me; G.t += (m.T - G.t) * (Math.abs(m.T - G.t) > .5 ? 1 : .1);
  if (G.phase !== 'end') G.phase = m.ph; G.pt = m.pt; if (m.f){ for (let i = 0; i < m.f.length; i++){ const v = +m.f[i]; G.fs[i] = v === 9 ? 2 : v ? 1 : 0; G.fh[i] = v === 9 ? 0 : v; } }
  let ch = 0; for (let i = 0; i < ROOMS.length; i++){ const v = +m.d[i]; if ((G.doors[i] > 0 ? 1 : 0) !== v){ G.doors[i] = v; ch = 1; } } if (ch) setDoors();
  G.sab = m.sb ? { k:m.sb[0], t:m.sb[1], v:m.sb[2] } : null; G.done = m.dn; G.bodies = m.b.map(b => ({ id:b[0], x:b[1], y:b[2] })); G.goo = m.g.map(b => ({ x:b[0], y:b[1], t:b[2], s:b[3] })); G.dry = m.dy; G.camUse = m.cu;
  if (m.m){ if (!G.meet) G.meet = { by:0, body:-1, log:[] }; G.meet.sub = m.m[0]; G.meet.t = m.m[1]; G.units.forEach((u, i) => { u.voted = +m.m[2][i]; }); } else if (m.ph === 'play') G.meet = null;
  m.u.forEach((a, i) => { const u = G.units[i]; if (!u) return; const f = a[3]; u.alive = !!(f & 1); u.vent = f & 4 ? 0 : -1; u.carry = f & 8 ? 1 : 0; u.bot = !!(f & 32); u.wet = !!(f & 64); u.skin = a[4]; if (u !== me){ u.scan = f & 16 ? 1 : 0; u.mv = !!(f & 2); u.face = a[2]; } if (u.ep !== a[5]){ u.ep = a[5]; u.x = u.tx = a[0]; u.y = u.ty = a[1]; } else if (u !== me){ u.tx = a[0]; u.ty = a[1]; } });
  const p = m.p; me.water = p[0]; me.killCd = p[1]; me.copyCd = p[2]; me.skinT = p[3]; G.sabCd = p[4]; me.vent = p[5]; me.bell = p[6]; if (!me.role) me.tasks.forEach((t, i) => { t.s = +p[7][i]; }); me.scan = p[8]; if (p[9]) G.dcd = p[9];
  for (const e of m.ev || []) showEv(e); }
function netLeave(s){ const P = NET.peer, c = NET.conn, host = NET.host; NET.on = false; if (c && !host) try { c.send({ t:'bye' }); } catch(e){} Object.assign(NET, { host:false, peer:null, conn:null, peers:[], ev:[], busy:0, code:'' }); Object.assign(CFG, { bots:7 }, store.get('dt-cfg') || {}); setTimeout(() => { try { if (P) P.destroy(); } catch(e){} }, host ? 0 : 200); toMenu(); say(s); }
function netTick(dt){ if (!NET.on || G.phase === 'menu') return; NET.sendT -= dt; if (NET.sendT > 0) return; NET.sendT = .06; if (NET.host) netSnap(); else if (G.me && G.phase === 'play' && G.me.vent < 0) netSend({ t:'p', r:G.run, e:G.me.ep, x:r2(G.me.x), y:r2(G.me.y), f:r2(G.me.face), m:G.me.mv ? 1 : 0 }); }
setInterval(() => { if (!NET.on) return; if (!NET.host) return netSend({ t:'hb' }); const n = performance.now(); for (const c of NET.peers.slice()) if (n - c.seen > 60000) netDrop(c); }, 2000);
addEventListener('pagehide', () => { if (!NET.on) return; try { if (NET.host) for (const c of NET.peers) c.close(); else netSend({ t:'bye' }); NET.peer.destroy(); } catch(e){} });
