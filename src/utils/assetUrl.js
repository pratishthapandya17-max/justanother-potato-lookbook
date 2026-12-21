/**
 * Resolve any public/ asset or JSON path against Vite's configured BASE_URL.
 *  - Local `npm run dev`  -> BASE_URL is '/'
 *  - GitHub Pages `build` -> BASE_URL is '/justanother-potato-lookbook/'
 * Leaves external https:// URLs and data: URIs untouched.
 */
export function assetUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path) || path.startsWith('data:')) return path;
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const normalizedPath = String(path).replace(/^\/+/, '');
  return `${normalizedBase}${normalizedPath}`;
}
