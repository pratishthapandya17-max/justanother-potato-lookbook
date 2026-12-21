/**
 * Resolve any public/ asset or JSON path against Vite's configured BASE_URL.
 *  - Leaves external http://, https://, and data: URIs completely UNCHANGED.
 *  - Prefixes local paths (e.g. /models/..., /data/...) with import.meta.env.BASE_URL.
 */
export function assetUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path) || path.startsWith('data:')) return path;
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const normalizedPath = String(path).replace(/^\/+/, '');
  return `${normalizedBase}${normalizedPath}`;
}

/**
 * Append Shopify CDN width parameter cleanly for fast thumbnails/detail photos.
 */
export function cdnSized(url, width = 600) {
  const resolved = assetUrl(url);
  if (!resolved || !/^https:\/\/cdn\.shopify\.com\//i.test(resolved)) return resolved;
  try {
    const u = new URL(resolved);
    u.searchParams.set('width', String(width));
    return u.toString();
  } catch {
    return resolved;
  }
}
