/* Tela cheia e gestos no celular e no iPad (usado pelo Poke Impact, Corre, Rattata! e Tem um Ditto Entre Nós).
   Cada página diz quando está em partida: TELA.jogando = () => true/false; TELA.voltar = o que fazer no "voltar" durante a partida. */
'use strict';
window.TELA = (() => {
  const ua = navigator.userAgent, ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || /[?&]ipad=1/.test(location.search), iphone = /iPhone|iPod/.test(ua);   // iPad novo se apresenta como Mac
  const toque = ipad || matchMedia('(pointer:coarse)').matches || /[?&]mob=1/.test(location.search), el = document.documentElement;
  const cheia = () => !!(document.fullscreenElement || document.webkitFullscreenElement) || matchMedia('(display-mode:fullscreen)').matches || matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
  const deitar = () => { try { const p = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if (p && p.catch) p.catch(() => {}); } catch(e){} };
  let ask = 0;
  function ir(){ if (!T.toque) return; if (cheia()) return deitar(); if (performance.now() - ask < 600) return; ask = performance.now();
    const old = () => { try { if (el.webkitRequestFullscreen){ el.webkitRequestFullscreen(); setTimeout(deitar, 300); } } catch(e){} };
    if (!el.requestFullscreen) return old();
    try { const p = el.requestFullscreen({ navigationUI:'hide' }); if (p && p.then) p.then(deitar, old); } catch(e){ old(); } }
  const T = { ipad, iphone, toque, cheia, ir, deitar, jogando:() => false, voltar:null, instalar:() => (ipad || iphone) && !cheia() };
  // dedo que começa colado na borda: não deixa o Safari entender como "voltar a página"
  document.addEventListener('touchstart', e => { if (!T.jogando()) return; for (const t of e.changedTouches) if ((t.clientX <= 32 || t.clientX >= innerWidth - 32) && !(e.target.closest && e.target.closest('button,a,input,select,textarea,label,summary'))){ if (e.cancelable) e.preventDefault(); return; } }, { passive:false, capture:true });
  for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, e => { if (T.jogando()) e.preventDefault(); }, { passive:false });   // pinça de zoom
  // se mesmo assim a página "voltar", ela volta para um passo guardado do próprio jogo. O passo é renovado a cada toque: o Safari ignora os que nascem sem toque
  const marca = () => { try { if (!(history.state && history.state.jogo)) history.pushState({ jogo:1 }, ''); } catch(e){} };
  T.marca = marca;
  document.addEventListener('touchend', () => { if (T.jogando()){ marca(); ir(); } }, { capture:true, passive:true });
  addEventListener('popstate', () => { if (T.voltar && T.jogando()){ marca(); T.voltar(); } });
  return T;
})();
