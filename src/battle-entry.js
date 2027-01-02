let battleModule = null;
let loadingPromise = null;
let activeCleanup = null;

function renderLoading(container) {
  if (!container) return;
  container.innerHTML = `
    <div class="card bt-load">
      <div class="cr">
        <div class="ldg" role="status">
          <p><b>Preparando arena de combate…</b></p>
          <p class="mu">Cargando el simulador Pokémon (solo la primera vez).</p>
          <span class="bar" aria-hidden="true"><i style="width:65%;background:linear-gradient(90deg,var(--p2),var(--p),var(--p2));background-size:200% 100%;animation:sk 1.2s infinite"></i></span>
        </div>
      </div>
    </div>
  `;
}

function fallbackEsc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

function renderError(container, err) {
  if (!container) return;
  const esc = window.__MINIDEX__?.esc ?? fallbackEsc;
  container.innerHTML = `
    <div class="card">
      <div class="cr">
        <div class="ldg">
          <p><b>No se pudo cargar el combate</b></p>
          <p class="mu">${esc(err?.message || 'Error desconocido al cargar el simulador.')}</p>
          <button type="button" class="btn" id="bt-retry">Reintentar</button>
        </div>
      </div>
    </div>
  `;
  container.querySelector('#bt-retry')?.addEventListener('click', () => {
    window.__MINIDEX_MOUNT_BATTLE__?.(window.__MINIDEX_LAST_TOKEN__);
  });
}

function unmount() {
  if (activeCleanup) {
    try {
      activeCleanup();
    } catch (err) {
      console.warn('Error al desmontar combate:', err);
    }
    activeCleanup = null;
  }
}

async function mount(routeToken) {
  window.__MINIDEX_LAST_TOKEN__ = routeToken;
  const bridge = window.__MINIDEX__;
  const container = bridge?.V || document.querySelector('#v');
  if (!container) return;
  if (bridge?.isCur && !bridge.isCur(routeToken)) return;
  if (!document.body.classList.contains('battle-mode')) return;

  unmount();
  if (!battleModule) renderLoading(container);

  try {
    if (!battleModule) {
      loadingPromise ||= import('./battle/index.js');
      battleModule = await loadingPromise;
    }
    if (bridge?.isCur && !bridge.isCur(routeToken)) return;
    if (!document.body.classList.contains('battle-mode')) return;
    unmount();
    activeCleanup = battleModule.mountBattle(container, bridge) || null;
  } catch (err) {
    loadingPromise = null;
    console.error('Error cargando módulo de combate:', err);
    if (!bridge?.isCur || bridge.isCur(routeToken)) renderError(container, err);
  }
}

function warmUp(event) {
  if (battleModule || loadingPromise || !event.target.closest?.('a[href^="#/combate"]')) return;
  loadingPromise = import('./battle/index.js');
  loadingPromise.catch(() => { loadingPromise = null; });
}

for (const type of ['pointerover', 'pointerdown', 'focusin']) {
  document.addEventListener(type, warmUp, { passive: true });
}

window.__MINIDEX_MOUNT_BATTLE__ = mount;
window.__MINIDEX_UNMOUNT_BATTLE__ = unmount;

if (window.__MINIDEX_PENDING_BATTLE__ != null) {
  const token = window.__MINIDEX_PENDING_BATTLE__;
  delete window.__MINIDEX_PENDING_BATTLE__;
  mount(token);
} else if (/^#\/combate(?:\/|$)/.test(location.hash)) {
  mount(window.__MINIDEX_LAST_TOKEN__ ?? 0);
}
