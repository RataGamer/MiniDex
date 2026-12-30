export function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

export function hpColor(pct) {
  if (pct > 50) return '#5cd47a';
  if (pct > 20) return '#f0c243';
  return '#eb5e55';
}
