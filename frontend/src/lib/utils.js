export const cn = (...classes) => classes.filter(Boolean).join(' ');

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export const hexToRgb = (hex) => {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
