// What is going on nearby: the town's name, its headlines, local stories from Wikipedia, and recent earthquakes.
import { N, get, readTile } from './mapdata.js';
const json = async url => { const r = await fetch(url, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('no answer'); return r.json(); };
const inUS = p => p.lat > 17 && p.lat < 72 && (p.lon < -64 || p.lon > 144);

/** The nearest town, for finding headlines. Asked for with the spot rounded to about 1 km, or read from a map square about 30 km wide. */
export async function townOf(p) {
  if (p.name && p.name !== 'Your location') return p.name;
  if (inUS(p)) try { const q = (await json(`https://api.weather.gov/points/${p.lat.toFixed(2)},${p.lon.toFixed(2)}`)).properties.relativeLocation.properties; return `${q.city}, ${q.state}`; } catch { /* try the map */ }
  const n = 1024, x = (p.lon + 180) / 360 * n, s = Math.sin(p.lat * Math.PI / 180), y = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n, info = JSON.parse(new TextDecoder().decode(await get('https://tiles.openfreemap.org/planet', { keep: false })));
  const l = readTile(new Uint8Array(await get(info.tiles[0].replace('{z}', 10).replace('{x}', Math.floor(x)).replace('{y}', Math.floor(y))))).place; let best = null;
  for (const f of l?.features || []) { const k = { city: .35, town: .6, village: 1 }[f.props.class]; if (!k) continue; const [a, b] = f.parts[0][0], d = Math.hypot(Math.floor(x) + a / l.extent - x, Math.floor(y) + b / l.extent - y) * k; if (!best || d < best.d) best = { d, name: f.props['name:en'] || f.props.name }; }
  return best?.name || '';
}
export async function headlines(town) {
  const [city, state = ''] = town.split(',').map(s => s.trim()), list = await json('/api/news?q=' + encodeURIComponent(`"${city}" ${state}`.trim())), since = Date.now() / 1000 - 4 * 86400, seen = new Set();
  return list.filter(n => n.title && (!n.when || n.when > since) && !seen.has(n.title) && seen.add(n.title)).sort((a, b) => (b.when || 0) - (a.when || 0)).slice(0, 12);
}
/** Earthquakes within 300 km in the past week. */
export async function quakes(p) {
  const f = (await json(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&latitude=${p.lat.toFixed(1)}&longitude=${p.lon.toFixed(1)}&maxradiuskm=300&minmagnitude=2.5&orderby=time&limit=3&starttime=${new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)}`)).features;
  return f.map(q => ({ mag: q.properties.mag, where: q.properties.place, when: q.properties.time / 1000, link: q.properties.url }));
}
/** Places near here that have their own Wikipedia article. */
export async function stories(p, reach) {
  const q = (await json(`https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${p.lat.toFixed(2)}|${p.lon.toFixed(2)}&gsradius=${Math.round(reach)}&gslimit=200&format=json&origin=*`)).query?.geosearch || [];
  return q.filter(s => s.title !== 'Palazzo Bernardo Nani').map(s => ({ title: s.title, lat: s.lat, lon: s.lon }));
}
const told = new Map();
export function story(title) {
  if (!told.has(title)) told.set(title, json('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_'))).then(s => ({ text: s.extract || '', image: s.thumbnail?.source, link: s.content_urls?.desktop?.page || 'https://en.wikipedia.org/wiki/' + encodeURIComponent(title) })).catch(e => { told.delete(title); throw e; }));
  return told.get(title);
}
const words = s => ' ' + s.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ', PLAIN = new Set(['the', 'market', 'church', 'school', 'library', 'park', 'subway', 'target', 'shell', 'chase', 'visa', 'police', 'fire department', 'post office', 'high street', 'main street', 'church street', 'broadway', 'state', 'community', 'first', 'union', 'express', 'premier']);
/** Ties headlines to places and streets in view when the headline names them. */
export function pinNews(list, places, streets, town) {
  const city = words(town.split(',')[0]); let n = 0; for (const p of [...places, ...streets]) p.news = null;
  const names = [...places, ...streets].map(p => [p, words(p.name)]).filter(([p, w]) => w.trim().length > 7 && w.trim().includes(' ') && !PLAIN.has(w.trim()) && w !== city && !p.quiet);
  for (const a of list) { const t = words(a.title + ' ' + a.about); a.place = null; const hits = names.filter(([, w]) => t.includes(w)).sort((x, y) => y[1].length - x[1].length); if (!hits.length) continue; const p = hits[0][0]; (p.news ||= []).push(a); a.place = p; n++; } return n;
}
