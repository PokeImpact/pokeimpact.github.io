/* Lista de salas abertas para as páginas à parte (Corre, Rattata! e Tem um Ditto Entre Nós): mesmo canal do Poke Impact.
   A lista fica no ar só enquanto a sala existe; nada é gravado no banco. */
'use strict';
window.SALAS = (() => {
  const URL_ = 'https://rnooahntmqutvobhyauu.supabase.co', KEY = 'sb_publishable_jIlSHzZhLTHnFsAimG5dbw_1e0gnBay';   // chave pública: pode ficar no site
  const tipo = /\/teste\//.test(location.pathname) ? 'teste' : /\/natal\//.test(location.pathname) ? 'natal' : /^(localhost|127\.)/.test(location.hostname) ? 'local' : 'site';
  const S = { tipo, list:[], on:false, look:0, mudou:null }; let ch = null, sb = null, want = null, sig = '', loading = null;
  const load = () => window.supabase ? Promise.resolve() : loading || (loading = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://unpkg.com/@supabase/supabase-js@2.46.2/dist/umd/supabase.js'; s.onload = ok; s.onerror = () => { loading = null; no(new Error('supabase')); }; document.head.append(s); }));
  S.abrir = async () => { if (!want){ want = { look:1 }; envia(); } if (ch) return;   // quem só olha também se anuncia (look): sem isso o canal não manda a lista
      ch = 1; try { await load(); if (ch !== 1) return; sb = sb || supabase.createClient(URL_, KEY, { auth:{ persistSession:false, autoRefreshToken:false, detectSessionInUrl:false, storageKey:'pi-salas' }, realtime:{ worker:true } });
      const c = ch = sb.channel('pi-salas', { config:{ presence:{ key:'k' + Math.random().toString(36).slice(2, 10) } } });
      c.on('presence', { event:'sync' }, () => { const all = Object.values(c.presenceState()).flat(); S.list = all.filter(r => r && /^[A-Z]{4}$/.test(r.code || '') && r.t === tipo); S.look = all.filter(r => r && r.look).length; if (S.mudou) S.mudou(); });
      c.subscribe(s => { S.on = s === 'SUBSCRIBED'; if (S.on){ sig = ''; envia(); } if (S.mudou) S.mudou(); }); } catch(e){ ch = null; } };
  function envia(){ if (!ch || ch === 1 || !S.on) return; const j = JSON.stringify(want); if (j === sig) return; sig = j; try { want ? ch.track(want) : ch.untrack(); } catch(e){} }
  S.anunciar = info => { want = info ? Object.assign({ t:tipo }, info) : null; if (want && !ch) S.abrir(); envia(); };   // null = some da lista
  const cl = v => String(v || '').replace(/[<>&"'`\\]/g, '').slice(0, 40);
  S.html = (jogo, img) => { const L = S.list.filter(r => r.g === jogo).sort((a, b) => a.ph - b.ph || b.n - a.n);
    if (!S.on) return '<div class="slv">Procurando salas…</div>'; if (!L.length) return '<div class="slv">Ninguém criou sala agora. Crie a sua: ela aparece aqui para os amigos.</div>';
    return L.map(r => { const n = r.n | 0, mx = r.mx | 0 || 8, cheia = n >= mx; return `<div class="sl"><img src="${img}" alt=""><span><b>Sala de ${cl(r.nick)}</b><small>${r.ph ? '<i class="on2">● jogando agora</i>' : '<i>● esperando gente</i>'} · ${cl(r.det)}</small><span class="bon">${Array.from({ length:mx }, (_, i) => `<u class="${i < n ? 'c' : ''}"></u>`).join('')}<small>${n} de ${mx}</small></span></span><button class="b2" data-sala="${r.code}" ${cheia ? 'disabled' : ''}>${cheia ? 'Cheia' : 'Entrar'}</button></div>`; }).join(''); };
  return S;
})();
