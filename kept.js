// The owner's own home on their own devices. The PC server hands it out from a folder outside this project. The public site has no such server and never asks for it:
// there, a device can keep a copy the owner sends it from the PC's page, window to window, without it passing through any website.
const BOX = 'own-home', PUBLIC = 'https://livingglass.vercel.app', key = p => location.origin + '/own' + p;
export const open_ = /\.vercel\.app$|\.github\.io$/.test(location.hostname);   // true where strangers can come
const box = () => typeof caches === 'undefined' ? null : caches.open(BOX).catch(() => null);
export async function own(path, wait = 6000) {
  const b = await box(), old = await b?.match(key(path)); if (old) return old.json(); if (open_) return null;
  const r = await fetch(path, { signal: AbortSignal.timeout(wait) }); return r.ok && /json/.test(r.headers.get('content-type') || '') ? r.json() : null;
}
export const holds = async () => !!(await (await box())?.match(key('/api/homes')));
export const forget = () => caches.delete(BOX);
/** on the PC's page: open the public app and give it the home, once it says it is ready */
export function send(places, say) {
  const w = window.open(PUBLIC + '/?home'); if (!w) return say('The browser blocked the new window. Allow pop-ups here and try again.');
  const pack = (async () => { const out = {}, take = async p => { const j = await own(p, 20000).catch(() => null); if (j) out[p] = j; }; await Promise.all(['/api/homes', '/api/me'].map(take)); const { N } = await import('./mapdata.js'), seen = new Set();
    for (const p of places) { const q = Math.sin(p.lat * Math.PI / 180), X = Math.floor((p.lon + 180) / 360 * N), Y = Math.floor((.5 - Math.log((1 + q) / (1 - q)) / (4 * Math.PI)) * N); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) seen.add(`/api/roofs?x=${X + i}&y=${Y + j}`); } await Promise.all([...seen].map(take)); return out; })();
  const hear = async e => { if (e.source !== w || e.origin !== PUBLIC || e.data !== 'home?') return; removeEventListener('message', hear); w.postMessage({ home: await pack }, PUBLIC); }; addEventListener('message', hear); say('Opening the public app. Answer its question there.');
}
/** on the public page, opened by the PC's page */
export function receive() {
  if (!open_ || !/[?&]home\b/.test(location.search) || !window.opener) return; const from = window.opener;
  addEventListener('message', async e => { const h = e.source === from && e.data?.home; if (!h) return; if (!Array.isArray(h['/api/homes']) || !confirm(`Keep the home sent by ${e.origin} on this device? It stays in this browser and is not uploaded.`)) return;
    const b = await box(); if (!b) return alert('This browser cannot keep it.'); for (const [p, j] of Object.entries(h)) if (/^\/api\/(homes|me|roofs\?x=\d+&y=\d+)$/.test(p)) await b.put(key(p), new Response(JSON.stringify(j), { headers: { 'Content-Type': 'application/json' } })); location.replace('/'); });
  from.postMessage('home?', '*');
}
