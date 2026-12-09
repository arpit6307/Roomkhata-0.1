/**
 * Resolves `/api/...` routes cleanly for both same-origin web/TWA hosting and
 * standalone mobile WebView/Capacitor packages configured with VITE_PUBLIC_APP_ORIGIN.
 */
export function resolveApiUrl(path = '') {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const origin =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_PUBLIC_APP_ORIGIN
      ? String(import.meta.env.VITE_PUBLIC_APP_ORIGIN).trim().replace(/\/+$/, '')
      : '';
  return origin ? `${origin}${cleanPath}` : cleanPath;
}
