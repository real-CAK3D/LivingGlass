// The owner's own home on their own devices. The PC server hands it out from a folder outside this project. The public site has no such server and never asks for it:
// there, the owner's own devices can be linked once from the PC's page, window to window. From then on the public page asks the owner's PC itself, straight from that device,
// and keeps a copy for when the PC is off. Nothing of it passes through any website, and nobody else's device has the key.
const BOX = 'own-home', PUBLIC = 'https://livingglass.vercel.app', key = p => location.origin + '/own' + p;
export const open_ = /\.vercel\.app$|\.github\.io$/.test(location.hostname);   // true where strangers can come
const box = () => typeof caches === 'undefined' ? null : caches.open(BOX).catch(() => null);
let link; const linked = () => link ||= (async () => { const r = await (await box())?.match(key('/link')); return r ? r.json() : null; })().catch(() => null);
let away = 0;   // no answer from the PC a moment ago: do not wait for it again at once
/** like fetch, for things only the owner's PC knows: a linked device asks the PC, any other the site it is on */
export async function home(path, { wait = 8000, ...o } = {}) {
  const l = open_ ? await linked() : null; if (l && (o.method || Date.now() > away)) try { const r = await fetch(l.at + path, { ...o, headers: { ...o.headers, 'X-Home-Key': l.key }, signal: AbortSignal.timeout(o.method ? wait : Math.min(wait, 6000)) }); if (r.ok || o.method) return r; } catch (e) { if (o.method) throw e; away = Date.now() + 45000; }
  return fetch(path, { ...o, signal: AbortSignal.timeout(wait) });
}
const store = async (p, j) => (await box())?.put(key(p), new Response(JSON.stringify(j), { headers: { 'Content-Type': 'application/json' } }));
export async function own(path, wait = 6000) {
  const b = await box(), old = await b?.match(key(path)); if (open_ && !await linked()) return old ? old.json() : null;
  const ask = async () => { const r = await home(path, { wait }), j = r.ok && /json/.test(r.headers.get('content-type') || '') ? await r.json() : null; if (open_ && j) await store(path, j); return j; };
  if (old) { ask().catch(() => {}); return old.json(); } return ask();   // the kept copy at once, a fresh one for next time
}
export const forget = () => caches.delete(BOX);
/** on the PC's page: open the public app and link it to this PC, once it says it is ready */
export function send(places, say) {
  const w = window.open(PUBLIC + '/?home'); if (!w) return say('The browser blocked the new window. Allow pop-ups here and try again.');
  const pack = (async () => { const out = {}, take = async p => { const j = await own(p, 20000).catch(() => null); if (j) out[p] = j; }; await Promise.all(['/api/homes', '/api/me'].map(take)); out['/link'] = { at: location.origin, key: (await (await fetch('/api/link')).json()).key }; const { N } = await import('./mapdata.js'), seen = new Set();
    for (const p of places) { const q = Math.sin(p.lat * Math.PI / 180), X = Math.floor((p.lon + 180) / 360 * N), Y = Math.floor((.5 - Math.log((1 + q) / (1 - q)) / (4 * Math.PI)) * N); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) seen.add(`/api/roofs?x=${X + i}&y=${Y + j}`); } await Promise.all([...seen].map(take)); return out; })();
  const hear = async e => { if (e.source !== w || e.origin !== PUBLIC || e.data !== 'home?') return; removeEventListener('message', hear); w.postMessage({ home: await pack }, PUBLIC); }; addEventListener('message', hear); say('Opening the public app. Answer its question there.');
}
/** on the public page, opened by the PC's page */
export function receive() {
  if (!open_ || !/[?&]home\b/.test(location.search) || !window.opener) return; const from = window.opener;
  addEventListener('message', async e => { const h = e.source === from && e.data?.home; if (!h) return; const mine = /^http:\/\/localhost:\d+$|^https:\/\/[^/]+\.ts\.net(:\d+)?$/.test(e.origin); if (!mine || h['/link']?.at !== e.origin || !Array.isArray(h['/api/homes']) || !confirm(`Link this device to your PC at ${e.origin}? Say yes only if you just pressed Link on your own PC's page.`)) return;
    const b = await box(); if (!b) return alert('This browser cannot keep it.'); for (const [p, j] of Object.entries(h)) if (/^\/(link|api\/(homes|me|roofs\?x=\d+&y=\d+))$/.test(p)) await store(p, j); location.replace('/'); });
  from.postMessage('home?', '*');
}
