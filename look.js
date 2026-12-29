// What the owner of this screen likes to see: choices for the whole app and for each scene, kept on this device.
const read = k => { try { return JSON.parse(localStorage.getItem('wg.live.' + k)); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem('wg.live.' + k, JSON.stringify(v)); } catch { /* private window */ } };
const was = read('stars') !== false;                                  // the single switch there used to be
export const look = { lines: was ? 1 : 0, figures: was, stars: was, planets: was, sats: true, satNames: 1, dark: false, planeNames: true, trails: true, traffic: true, works: true, clock24: false, turn: 0, awake: false, idle: false, tour: 0, ...read('look') };
const own = read('look.scenes') || {}, heard = [];
export const onLook = f => heard.push(f);
export function setLook(k, v) { look[k] = v; write('look', look); for (const f of heard) f(k, v); }
/** one scene's own choice, or what it does by itself */
export const mine = (scene, k, usual) => own[scene]?.[k] ?? usual;
export function setMine(scene, k, v) { const s = own[scene] ||= {}; if (v === undefined) delete s[k]; else s[k] = v; write('look.scenes', own); for (const f of heard) f(k, v, scene); }
export const shown = (d, kind) => mine(d.name || d.desc?.name, 'no ' + kind) !== true;
/** A group that can be switched off: what is added to it, moves in it, leaves tracks in it or can be tapped in it goes with it. Returns stand-ins for group and d. */
export function part(group, d, kind) {
  const g = new d.T.Group(), real = d; g.name = 'part-' + kind; g.userData.part = kind; group.add(g); d.tickers.push(() => { g.visible = shown(real, kind); });
  return [g, Object.create(real, { tickers: { value: { push: f => real.tickers.push((dt, t) => { if (g.visible) f(dt, t); }) } }, cars: { get: () => real.cars, set: l => { for (const q of l) if (!real.cars?.includes(q)) q.part = kind; real.cars = l; } } })];
}
