/* Owner devices are left out of site analytics: on a device marked with ?me=owner the page-view
   beacon is not sent, so visit counts show other people only. ?me=everyone undoes it. */
declare global { interface Window { __hbOwn?: boolean } }

const isRum = (u: unknown) => {
  const s = String(u ?? '');
  return s.includes('/cdn-cgi/rum') || s.includes('cloudflareinsights.com/cdn-cgi');
};

export function ownerAnalytics() {
  if (window.__hbOwn) return;
  window.__hbOwn = true;
  const m = /[?&]me=(owner|everyone)(&|$)/.exec(location.search);
  if (m) {
    try {
      if (m[1] === 'owner') { localStorage.setItem('hbme_own', '1'); document.cookie = 'hbo=1; Path=/; Max-Age=63072000; Secure; SameSite=Lax'; }
      else { localStorage.removeItem('hbme_own'); document.cookie = 'hbo=; Path=/; Max-Age=0'; }
    } catch { /* storage blocked: the cookie alone still marks the device */ }
    if (m[1] === 'owner' && /localrootsdg\.com$/.test(location.hostname)) { location.replace('https://hbnightflyers.com/?me=owner'); return; }
    const rest = location.search.replace(/([?&])me=(owner|everyone)(&|$)/, '$1').replace(/[?&]$/, '');
    try { history.replaceState(null, '', location.pathname + (rest === '?' ? '' : rest) + location.hash); } catch { /* ignore */ }
  }
  let marked = /(^|;\s*)hbo=1/.test(document.cookie || '');
  try { marked = marked || localStorage.getItem('hbme_own') === '1'; } catch { /* ignore */ }
  if (!marked) return;
  try {
    const sb = navigator.sendBeacon?.bind(navigator);
    if (sb) navigator.sendBeacon = (u: string | URL, d?: BodyInit | null) => isRum(u) ? true : sb(u, d);
  } catch { /* ignore */ }
  try {
    const f = window.fetch;
    window.fetch = function (this: unknown, ...args: Parameters<typeof fetch>) {
      const u = typeof args[0] === 'string' ? args[0] : (args[0] as Request)?.url;
      return isRum(u) ? Promise.resolve(new Response(null, { status: 204 })) : f.apply(this as never, args);
    };
  } catch { /* ignore */ }
  try {
    const XP = XMLHttpRequest.prototype as unknown as { open: (...a: unknown[]) => void; send: (...a: unknown[]) => void };
    const xo = XP.open, xs = XP.send;
    XP.open = function (this: { __rum?: boolean }, ...a: unknown[]) { this.__rum = isRum(a[1]); return xo.apply(this, a); };
    XP.send = function (this: { __rum?: boolean }, ...a: unknown[]) { if (this.__rum) return; return xs.apply(this, a); };
  } catch { /* ignore */ }
}
