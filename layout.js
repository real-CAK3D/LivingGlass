// Three ways to set up every tank: as it was made, mirrored, and rearranged. A scene asks for its layout before it is built, and all fixed places go through here.
//   turned: the back and the front of the tank swap sides separately (used where a pool or a front row is mirrored under branches that stay)
//   slid:   everything moves along the tank, and what leaves on one side comes back on the other (used on open ground)
const KEY = 'weatherglass.layouts', HOW = { terrarium: 'front', frogs: 'front', desert: 'slid', spiders: 'slid', scorpions: 'slid', snakes: 'slid', freshwater: 'back', saltwater: 'back' }, anchors = [];
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const NAMES = ['First', 'Mirrored', 'Rearranged'], layouts = scene => !!HOW[scene], layoutOf = scene => read()[scene] || 1;
export function setLayout(scene, n) { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), [scene]: n })); } catch {} }
export const now = { n: 1, how: '', back: 1, front: 1, slide: 0 };
/** chooses the layout for the scene about to be built, and moves the shared fixed points with it */
export function use(scene) { const how = HOW[scene], n = how ? layoutOf(scene) : 1; Object.assign(now, { n, how, back: n === 2 || n === 3 && how === 'back' ? -1 : 1, front: n === 2 || n === 3 && how === 'front' ? -1 : 1, slide: n === 3 && how === 'slid' ? -3.4 : 0 }); for (const [list, was] of anchors) was.forEach((p, i) => { const q = was.length > 2 && p.length > 2 ? was[0] : p; list[i][0] = place(p[0], q.length > 2 ? q[2] : q[1]); }); }
/** where a spot with this x and depth is in the layout in use */
export function place(x, z = 0) { if (now.slide) { let q = x + now.slide; if (q < -5.5) q += 11; return q; } return x * (z > 0 ? now.front : now.back); }
/** which way something faces there */
export const facing = (turn, z = 0) => now.slide ? turn : turn * (z > 0 ? now.front : now.back);
/** points that must follow the layout: [x, z] or [x, y, z] */
export function anchor(...lists) { for (const l of lists) anchors.push([l, l.map(p => [...p])]); }
/** a list of [name, x, z, size, turn, ...] */
export const arrange = list => list.map(q => { const p = [...q]; p[1] = place(q[1], q[2]); p[4] = facing(q[4], q[2]); return p; });
