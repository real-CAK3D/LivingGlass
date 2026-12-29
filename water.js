// When does each houseplant need water? An estimate from pot size, plant, and the temperature and dampness of its room. No page code in here, so it can be tested with node.
// How it works: a pot holds so much water a plant can use. Every day some leaves through the soil and the leaves, faster in warm, dry air. When the share that this plant likes to use up is gone, it is time to feel the soil.
/** how much of what a plant has used a light watering gives back */
export const LIGHT = .55;
const DAY = 864e5, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** use = share of the water it likes to use before the next watering, leaf = leaf area for every pot area, drink = litres a square metre of leaf a day at 1 kPa, least/most = days that are ever sensible */
export const KINDS = {
  pothos: { name: 'Pothos', use: .5, leaf: 4, drink: .15, least: 4, most: 21, how: 'Water when the top inch or two is dry.' },
  peace: { name: 'Peace lily', use: .4, leaf: 6, drink: .17, least: 4, most: 14, how: 'Water when the top inch is dry. It droops when thirsty and stands up again within hours.' },
  holiday: { name: 'Holiday cactus', use: .55, leaf: 4, drink: .05, least: 6, most: 21, how: 'Not a desert cactus: water when the top half of the soil is dry.' },
  snake: { name: 'Snake plant', use: .92, leaf: 5, drink: .02, least: 14, most: 45, how: 'Let the soil dry out all the way down first. Too much water is what kills it.' },
  nerve: { name: 'Nerve plant', use: .3, leaf: 3, drink: .15, least: 2, most: 9, how: 'Keep the soil lightly damp. It faints when dry.' },
  euphorbia: { name: 'Euphorbia', use: .95, leaf: 2, drink: .02, least: 14, most: 45, how: 'Water only when the soil is completely dry.' },
  trailer: { name: 'Goldfish plant', use: .5, leaf: 6, drink: .1, least: 4, most: 16, how: 'Water when the top inch is dry.' },
  begonia: { name: 'Begonia', use: .45, leaf: 4, drink: .14, least: 4, most: 14, how: 'Water when the top inch is dry, and keep the leaves dry.' },
  olive: { name: 'Olive', use: .5, leaf: 3, drink: .18, least: 4, most: 16, how: 'Water when the top inch is dry, then let it drain.' },
  ficus: { name: 'Rubber plant', use: .55, leaf: 5, drink: .09, least: 6, most: 21, how: 'Water when the top two inches are dry. Empty the saucer afterwards.' },
  dumbcane: { name: 'Dumb cane', use: .5, leaf: 4, drink: .13, least: 5, most: 16, how: 'Water when the top inch or two is dry.' },
};
const LATIN = [[/epipremnum/i, 'pothos'], [/spathi/i, 'peace'], [/schlumb/i, 'holiday'], [/dracaena|sansev/i, 'snake'], [/fittonia/i, 'nerve'], [/euphorbia/i, 'euphorbia'], [/columnea|aeschyn/i, 'trailer'], [/begonia/i, 'begonia'], [/olea/i, 'olive'], [/ficus/i, 'ficus'], [/dieffen/i, 'dumbcane']];
export const kindOf = p => p.kind || (LATIN.find(([r]) => r.test(p.latin || '')) || [, 'pothos'])[1];
export const inWater = p => p.water ?? (/\b(jar|bottle|vase|cup)\b.*\bwater\b/i.test(p.pot || '') && !/reservoir/i.test(p.pot));
/** most vapour air can hold, kPa */
const full = t => .6108 * Math.exp(17.27 * t / (t + 237.3));
/** how strongly the air dries things, kPa */
export const thirst = (t, h) => clamp(full(t) * (1 - h / 100), .08, 4);
/** the same air at another temperature: the vapour stays, so the percentage changes */
export const retemper = (t, h, to) => clamp(h * full(t) / full(to) * (to + 273.15) / (t + 273.15), 3, 100);
/** what to expect of a heated room when only the weather outside is known: the vapour from outside, plus what people, cooking and plants add */
export function guessRoom(out, warm = 21.5) { const t = Math.max(warm, out ? Math.min(out.t, 30) : warm), e = out ? full(out.t) * out.h / 100 + .38 : full(t) * .4; return { t, h: clamp(e / full(t) * 100, 15, 85) }; }
/** the bathroom between the rooms: a little colder than both; showers keep it damp */
export function guessBath(rooms) { const r = rooms.filter(Boolean); if (!r.length) return null; const t = Math.min(...r.map(q => q.t)) - 1.5, e = r.reduce((s, q) => s + full(q.t) * q.h / 100, 0) / r.length + .75; return { t, h: clamp(e / full(t) * 100, 20, 92) }; }
/** the wattage of the season: less light in winter, so less is drunk. day = day of the year, north = false below the equator */
const season = (at, north = true) => { const y = new Date(at), n = (Date.UTC(y.getFullYear(), y.getMonth(), y.getDate()) - Date.UTC(y.getFullYear(), 0, 0)) / DAY; return .94 + .16 * Math.cos((n - 172) / 365.25 * 2 * Math.PI) * (north ? 1 : -1); };
export function pot(p) { const d = p.depthIn || 4, w = p.widthIn || d * 1.05; return { d, w, area: Math.PI / 4 * (w * .0254) ** 2, litres: Math.PI / 4 * (w * .254) ** 2 * d * .254 * .85, guessed: !p.widthIn }; }
/** litres it may use before the next watering */
export const supply = p => pot(p).litres * .3 * KINDS[kindOf(p)].use * (/reservoir/i.test(p.pot || '') ? 1.8 : 1);
/** litres a day in this air */
export function daily(p, air, at = Date.now()) { const k = KINDS[kindOf(p)], q = pot(p), dry = 1 - k.use * .35; return thirst(air.t, air.h) * season(at) * (q.area * .6 * dry * (/\bclay\b/i.test(p.pot || '') ? 1.6 : 1) + (q.area * k.leaf + (p.vineFt ? Math.max(...[].concat(p.vineFt)) : 0) * .003) * k.drink); }
/** days from full to "feel the soil" if the air stayed like this */
export function span(p, air, at = Date.now()) { if (inWater(p)) return clamp(9 - (air.t - 21) * .4, 5, 12); const k = KINDS[kindOf(p)]; return clamp(supply(p) / daily(p, air, at), k.least, k.most); }
/** Where a plant stands now. log = [{at, what: 'water' | 'light' | 'wet' | 'dry'}], airAt(time) = the air of its room then. 'wet' and 'dry' are what a finger in the soil said, and they correct the pace for good. */
export function status(p, log, airAt, now = Date.now()) {
  let pace = 1, last = null, used = 0, wait = 0, from = 0; const add = (a, z) => { for (let t = a; t < z; t += DAY / 4) { const f = Math.min(DAY / 4, z - t); used += f / DAY / span(p, airAt(t + f / 2), t) * pace; } };
  for (const e of [...log].filter(e => e.at <= now + 6e4).sort((a, b) => a.at - b.at)) {
    if (last !== null) add(from, e.at); from = e.at;
    if (e.what === 'water') { last = e.at; used = 0; wait = 0; }
    else if (e.what === 'light') { if (inWater(p)) { if (last === null) continue; } else { used = Math.max(0, (last === null ? 1 : used) - LIGHT); last = e.at; } }   // a light watering: only part of the way back to full. With no earlier note, the plant is taken to have been ready for water
    else if (last === null) { if (e.what === 'wet') { last = e.at; used = .7; } else { last = e.at; used = 1; } }   // never watered here yet: start from what the soil said
    else if (e.what === 'wet') { if (used > .5) pace = clamp(pace * .87, .4, 2.5); used = Math.min(used, .85); }
    else if (e.what === 'dry') { if (used < .9) pace = clamp(pace * 1.15, .4, 2.5); used = Math.max(used, 1); }
  }
  if (last === null) return { known: false, pace, used: null, left: null, every: span(p, airAt(now), now) };
  add(from, now); const every = span(p, airAt(now), now) / pace; return { known: true, pace, last: [...log].filter(e => e.what === 'water' || e.what === 'light').reduce((m, e) => Math.max(m, e.at), 0) || null, used, left: (1 - used) * every, every };
}
/** a pot that may have no hole: what is poured in stays in */
export const noHole = p => /no drainage|unknown/i.test(p.pot || '');
/** how much to pour, in cups. With a hole, a little extra to wet all the soil; without one, less than it has used, so that no water stands at the bottom */
export const cups = p => (noHole(p) ? supply(p) * .75 : pot(p).litres * .3 * Math.min(1, KINDS[kindOf(p)].use + .15)) / .2366;
/** the amount in kitchen words */
export function amount(p) { const c = cups(p); if (c < .22) { const n = Math.max(1, Math.round(c * 16)); return `${n} tablespoon${n > 1 ? 's' : ''}`; } if (c >= 1.88) return `${Math.round(c)} cups`; const n = Math.max(1, Math.round(c * 4)); return `${['', '¼', '½', '¾', '1', '1¼', '1½', '1¾', '2'][n]} cup${n > 4 ? 's' : ''}`; }
