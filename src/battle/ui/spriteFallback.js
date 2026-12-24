/**
 * Shared ordered sprite fallback helper.
 * Each <img> receives:
 * - data-skey: cache key for the resolved working URL
 * - data-sfb: remaining fallback URLs joined by "|"
 */

export function resolveChainStart(chain, key, cache) {
  const list = Array.isArray(chain) ? chain.filter(Boolean) : [];
  if (!list.length) return { src: '', rest: '' };
  const cached = key && cache?.get(key);
  let idx = cached ? list.indexOf(cached) : -1;
  if (idx < 0) idx = 0;
  return {
    src: list[idx],
    rest: list.slice(idx + 1).join('|'),
  };
}

export function isBackSpriteUrl(url) {
  return /\/(back|ani-back|gen5-back)(-shiny)?\//.test(url || '');
}

export function bindSpriteFallbacks(root, cache, { onLoad } = {}) {
  if (!root) return;
  root.querySelectorAll('img[data-sfb]').forEach((img) => {
    if (img.dataset.fbBound === '1') return;
    img.dataset.fbBound = '1';

    const handleLoaded = () => {
      const url = img.currentSrc || img.src || '';
      if (url && img.dataset.skey && cache) {
        cache.set(img.dataset.skey, url);
      }
      if (img.style.opacity === '0.25' || img.style.opacity === '0.3') {
        img.style.opacity = '';
      }
      onLoad?.(img, url);
    };

    img.addEventListener('load', handleLoaded);
    img.addEventListener('error', () => {
      const rem = img.dataset.sfb ? img.dataset.sfb.split('|').filter(Boolean) : [];
      const cur = img.currentSrc || img.src || '';
      let next = '';
      while (rem.length) {
        const candidate = rem.shift();
        if (candidate && candidate !== cur) {
          next = candidate;
          break;
        }
      }
      img.dataset.sfb = rem.join('|');
      if (next) {
        img.src = next;
      } else {
        img.style.opacity = '0.25';
      }
    });

    if (img.complete && img.naturalWidth > 0) {
      handleLoaded();
    }
  });
}
