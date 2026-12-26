const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./battle-DXjEstfQ.js","./pkmn-sim-CWQhbFf-.js","./pkmn-randoms-BuFwAMEf.js","./battle-CTCTDE0J.css"])))=>i.map(i=>d[i]);
(function(){const r=document.createElement("link").relList;if(r&&r.supports&&r.supports("modulepreload"))return;for(const t of document.querySelectorAll('link[rel="modulepreload"]'))s(t);new MutationObserver(t=>{for(const n of t)if(n.type==="childList")for(const l of n.addedNodes)l.tagName==="LINK"&&l.rel==="modulepreload"&&s(l)}).observe(document,{childList:!0,subtree:!0});function o(t){const n={};return t.integrity&&(n.integrity=t.integrity),t.referrerPolicy&&(n.referrerPolicy=t.referrerPolicy),t.crossOrigin==="use-credentials"?n.credentials="include":t.crossOrigin==="anonymous"?n.credentials="omit":n.credentials="same-origin",n}function s(t){if(t.ep)return;t.ep=!0;const n=o(t);fetch(t.href,n)}})();const y="modulepreload",I=function(e,r){return new URL(e,r).href},v={},g=function(r,o,s){let t=Promise.resolve();if(o&&o.length>0){let l=function(i){return Promise.all(i.map(d=>Promise.resolve(d).then(u=>({status:"fulfilled",value:u}),u=>({status:"rejected",reason:u}))))};const c=document.getElementsByTagName("link"),h=document.querySelector("meta[property=csp-nonce]"),N=h?.nonce||h?.getAttribute("nonce");t=l(o.map(i=>{if(i=I(i,s),i in v)return;v[i]=!0;const d=i.endsWith(".css"),u=d?'[rel="stylesheet"]':"";if(!!s)for(let _=c.length-1;_>=0;_--){const f=c[_];if(f.href===i&&(!d||f.rel==="stylesheet"))return}else if(document.querySelector(`link[href="${i}"]${u}`))return;const a=document.createElement("link");if(a.rel=d?"stylesheet":y,d||(a.as="script"),a.crossOrigin="",a.href=i,N&&a.setAttribute("nonce",N),document.head.appendChild(a),d)return new Promise((_,f)=>{a.addEventListener("load",_),a.addEventListener("error",()=>f(new Error(`Unable to preload CSS for ${i}`)))})}))}function n(l){const c=new Event("vite:preloadError",{cancelable:!0});if(c.payload=l,window.dispatchEvent(c),!c.defaultPrevented)throw l}return t.then(l=>{for(const c of l||[])c.status==="rejected"&&n(c.reason);return r().catch(n)})};let m=null,p=null,E=null;function L(e){e&&(e.innerHTML=`
    <div class="card">
      <div class="cr">
        <div class="ldg" role="status">
          <p><b>Preparando arena de combate…</b></p>
          <p class="mu">Cargando el simulador Pokémon (solo la primera vez).</p>
          <span class="bar" aria-hidden="true"><i style="width:65%;animation:sk 1.2s infinite;background-size:200%"></i></span>
        </div>
      </div>
    </div>
  `)}function T(e,r){if(!e)return;const o=window.__MINIDEX__?.esc??(s=>String(s));e.innerHTML=`
    <div class="card">
      <div class="cr">
        <div class="ldg">
          <p><b>No se pudo cargar el combate</b></p>
          <p class="mu">${o(r?.message||"Error desconocido al cargar el simulador.")}</p>
          <button class="btn" id="bt-retry">Reintentar</button>
        </div>
      </div>
    </div>
  `,e.querySelector("#bt-retry")?.addEventListener("click",()=>{window.__MINIDEX_MOUNT_BATTLE__?.(window.__MINIDEX_LAST_TOKEN__)})}function b(){if(E){try{E()}catch(e){console.warn("Error al desmontar combate:",e)}E=null}}async function w(e){window.__MINIDEX_LAST_TOKEN__=e;const r=window.__MINIDEX__,o=r?.V||document.querySelector("#v");if(o){b(),m||L(o);try{if(m||(p||=g(()=>import("./battle-DXjEstfQ.js"),__vite__mapDeps([0,1,2,3]),import.meta.url),m=await p),r?.isCur&&!r.isCur(e)||!document.body.classList.contains("battle-mode"))return;E=m.mountBattle(o,r)||null}catch(s){p=null,console.error("Error cargando módulo de combate:",s),(!r?.isCur||r.isCur(e))&&T(o,s)}}}window.__MINIDEX_MOUNT_BATTLE__=w;window.__MINIDEX_UNMOUNT_BATTLE__=b;if(window.__MINIDEX_PENDING_BATTLE__!=null){const e=window.__MINIDEX_PENDING_BATTLE__;delete window.__MINIDEX_PENDING_BATTLE__,w(e)}else location.hash.startsWith("#/combate")&&w(window.__MINIDEX_LAST_TOKEN__??0);export{g as _};
