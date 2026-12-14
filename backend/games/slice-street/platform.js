// Slice Street v1.9
// One small adapter for wherever the game runs, so the rest of the code never asks.
//   crazygames: CrazyGames SDK v3 (rewarded ads, gameplay events, cloud save via the data module)
//   poki:       Poki SDK v2 (rewarded breaks, gameplay events)
//   enz:        the original postMessage bridge to a parent page
//   none:       self-hosted or opened from disk: no ads, boosts are free on a cooldown
// Pick one by hand with ?portal=crazygames|poki|enz|none
'use strict';
const PLATFORM = (() => {
  const q = new URLSearchParams(location.search), ref = document.referrer || '', host = location.hostname;
  const inFrame = window.parent !== window;
  const name = q.get('portal') || (/crazygames/.test(host + ref) ? 'crazygames' : /poki/.test(host + ref) ? 'poki' : inFrame ? 'enz' : 'none');
  // ADS_ON: false for the base launch. The portal SDKs still load (loading and gameplay events, cloud save),
  // but no ad is ever requested: boosts, rerolls and the away bonus are free on a cooldown, as self-hosted.
  // Turn ads back on later by setting this to true (or test with ?ads=1).
  const ADS_ON = q.get('ads') === '1';
  const api = { name, ads: ADS_ON && name !== 'none', ready: Promise.resolve(), onPause: () => {}, onResume: () => {} };
  const loadScript = src => new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); });
  const timeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
  let cg = null, poki = null, enzReady = false, enzPending = null;

  if (name === 'crazygames') {
    api.ready = timeout(loadScript('https://sdk.crazygames.com/crazygames-sdk-v3.js').then(() => window.CrazyGames.SDK.init()).then(() => { cg = window.CrazyGames.SDK; }).catch(() => { api.ads = false; }), 4000);
  } else if (name === 'poki') {
    api.ready = timeout(loadScript('https://game-cdn.poki.com/scripts/v2/poki-sdk.js').then(() => window.PokiSDK.init()).then(() => { poki = window.PokiSDK; }).catch(() => { api.ads = false; }), 4000);
  } else if (name === 'enz') {
    const post = (type, extra) => window.parent.postMessage({ source: 'enz', type, ...extra }, '*');
    addEventListener('message', e => {
      if (e.source !== window.parent || !e.data || e.data.source !== 'enz') return;
      const t = e.data.type;
      if (t === 'pause') api.onPause(); else if (t === 'resume') api.onResume();
      else if (t === 'rewardReady') enzReady = !!e.data.ready;
      else if (t === 'rewardDone') { const cb = enzPending; enzPending = null; enzReady = false; if (cb) cb(!!e.data.ok); setTimeout(() => post('rewardCheck'), 1500); }
    });
    if (api.ads) { setInterval(() => { if (!enzReady && !enzPending) post('rewardCheck'); }, 20000); setTimeout(() => post('rewardCheck'), 1000); }
    api.enzPost = post;
  }

  // Can a rewarded ad be offered right now? (CrazyGames and Poki answer only when asked, so we offer and handle "no fill".)
  api.rewardAvailable = () => api.ads && (name === 'enz' ? enzReady : (!!cg || !!poki));
  // Show a rewarded ad; done(true) only when the player earned the reward. The game is muted meanwhile.
  api.showRewarded = done => {
    if (!api.ads) done(false);
    else if (cg) cg.ad.requestAd('rewarded', { adStarted: () => api.onPause(), adFinished: () => { api.onResume(); done(true); }, adError: () => { api.onResume(); done(false); } });
    else if (poki) { api.gameplay(false); poki.rewardedBreak({ size: 'medium', onStart: () => api.onPause() }).then(ok => { api.onResume(); done(!!ok); }, () => { api.onResume(); done(false); }); }
    else if (name === 'enz' && enzReady) { enzPending = done; api.enzPost('rewardShow'); }
    else done(false);
  };
  api.loadingStart = () => { try { if (cg) cg.game.loadingStart(); } catch (e) { /* ignore */ } };
  api.loadingDone = () => { try { if (cg) cg.game.loadingStop(); if (poki) poki.gameLoadingFinished(); } catch (e) { /* ignore */ } };
  let playing = false;
  api.gameplay = on => { if (on === playing) return; playing = on; try { if (cg) on ? cg.game.gameplayStart() : cg.game.gameplayStop(); if (poki) on ? poki.gameplayStart() : poki.gameplayStop(); } catch (e) { /* ignore */ } };
  api.happy = () => { try { if (cg) cg.game.happytime(); } catch (e) { /* ignore */ } };
  // Saves: CrazyGames keeps them in its cloud (follows the player across devices); everywhere also keeps a local copy.
  api.save = (key, text) => { try { localStorage.setItem(key, text); } catch (e) { /* private mode */ } try { if (cg && cg.data) cg.data.setItem(key, text); } catch (e) { /* ignore */ } };
  api.load = key => {
    let local = null, cloud = null;
    try { local = localStorage.getItem(key); } catch (e) { /* private mode */ }
    try { if (cg && cg.data) cloud = cg.data.getItem(key); } catch (e) { /* ignore */ }
    const seen = s => { try { return JSON.parse(s).seen || 0; } catch (e) { return -1; } };
    return cloud && seen(cloud) >= seen(local) ? cloud : local;
  };
  api.wipe = key => { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } try { if (cg && cg.data) cg.data.removeItem(key); } catch (e) { /* ignore */ } };
  return api;
})();
