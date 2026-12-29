// The owner's plants: loads the list, the room readings and the watering log from this PC's server, works out what needs water, and draws the Plants panel and cards.
import { TONES, toneOf } from './chatter.js';
import { KINDS, kindOf, inWater, noHole, status, cups, amount, retemper, guessRoom, guessBath } from './water.js';
const DAY = 864e5, $ = id => document.getElementById(id), make = (tag, text, more = {}) => Object.assign(document.createElement(tag), text === undefined ? {} : { textContent: text }, more);
const EXAMPLE = [['Pothos', 'Epipremnum aureum', 6, 6, 'red plastic'], ['Peace lily', 'Spathiphyllum', 8, 9, 'glazed ceramic with saucer'], ['Snake plant', 'Dracaena trifasciata', 8, 6.5, 'textured white pot'], ['Holiday cactus', 'Schlumbergera', 5, 6, 'glazed china bowl'], ['Rubber plant', 'Ficus elastica', 5, 7, 'white ceramic'], ['Dumb cane', 'Dieffenbachia', 5, 6, 'black nursery pot'], ['Nerve plant', 'Fittonia albivenis', 3, 4, 'white ceramic'], ['Begonia', 'Begonia, cane type', 5, 5, 'terracotta coloured plastic']].map(([name, latin, depthIn, widthIn, pot], i) => ({ id: String([1, 2, 16, 3, 7, 18, 4, 8][i]), room: 'A', name, latin, depthIn, widthIn, pot, state: 'An example. Put your own plants in plants.json.' }));
let data = { plants: [], log: {}, air: {}, past: {}, rooms: {} }, own = false, got = 0, hooks = { outside: () => null, deg: t => `${Math.round(t)}°C`, isF: () => false, fly() {}, say() {}, card() {}, garden: () => null, watered() {} }, busy = false;
const LAST = 'wg.live.plants.last';
export const list = () => data.plants;
/** true once the owner's own plants are shown, false while these are only the examples */
export const mine = () => data.plants !== EXAMPLE;
export async function loadPlants(force) {
  if (!force && Date.now() - got < 6e4 && data.plants.length) return data;
  for (const wait of [9000, 14000]) try { const r = await fetch('./api/plants', { signal: AbortSignal.timeout(wait) }); if (!r.ok) throw 0; const d = await r.json(); if (d.plants?.length) { data = { log: {}, air: {}, past: {}, rooms: {}, ...d }; own = !d.shared; got = Date.now(); try { localStorage.setItem(LAST, JSON.stringify(data)); } catch { /* no room to remember it */ } return data; } break; } catch { if (own) return data; }
  try { const d = JSON.parse(localStorage.getItem(LAST) || 'null'); if (d?.plants?.length) { data = d; got = Date.now(); return data; } } catch { /* never loaded here */ }   // the PC does not answer: the last list this device saw
  let log = {}; try { log = JSON.parse(localStorage.getItem('wg.live.plants') || '{}'); } catch { /* start empty */ } data = { plants: EXAMPLE, log, air: {}, past: {}, rooms: {} }; got = Date.now(); return data;
}
// ---------- the air of each room
const fix = (room, q) => { const w = q.w ?? data.rooms[room]?.warm ?? 0; return { t: q.t - w, h: w ? retemper(q.t, q.h, q.t - w) : q.h, at: q.at }; };
const fresh = room => { const q = data.air[room]; return q && Date.now() - q.at < 36e5 ? fix(room, q) : null; };
/** the air of a room now, and where the number comes from */
export function airOf(room) {
  const own = fresh(room); if (own) return { ...own, by: data.rooms[room]?.by || 'sensor', real: true };
  const near = Object.keys(data.rooms).map(fresh).filter(Boolean); if (room === 'bath') return { ...(guessBath(near.length ? near : [guessRoom(hooks.outside()?.now)])), by: near.length ? 'worked out from the rooms beside it' : 'a guess', real: false };
  if (near.length) return { t: near[0].t, h: near[0].h, by: 'taken from the other room', real: false }; const out = hooks.outside()?.now; return { ...guessRoom(out), by: out ? 'worked out from the weather outside' : 'a typical room', real: false };
}
/** light in lux, which is lumens on each square metre: now, the last day's mean and its brightest hour. Only at home, where a room has a light sensor. */
export function lightOf(room) { const q = data.air[room]; return q && q.l != null && Date.now() - q.lt < 36e5 ? { now: q.l, day: q.day, top: q.top, hours: q.hours } : null; }
/** the mean over day and night, in lux, that keeps each kind going, and what it grows well in. General houseplant guidance, not a measurement of these plants. */
const NEED = { snake: [100, 400], euphorbia: [600, 2000], holiday: [250, 900], pothos: [100, 500], peace: [100, 400], nerve: [120, 500] }, needOf = p => NEED[kindOf(p)] || [150, 600];
/** is there enough light for this plant where the sensor sits? null until most of a day has been measured */
export function lit(p) { const l = lightOf(p.room); if (!l || l.hours < 20) return null; const [low, good] = needOf(p); return { ...l, low, good, tone: l.day < low ? 'dim' : l.day < good ? 'ok' : 'good' }; }
const lux = v => `${Math.round(v).toLocaleString()} lux`, bright = v => v < 5 ? 'dark' : v < 60 ? 'dim' : v < 250 ? 'lamp light' : v < 1200 ? 'bright room' : v < 8000 ? 'by a window' : 'sun';
const pressure = room => { const q = data.air[room]; return q?.p && Date.now() - q.at < 36e5 ? q.p : null; };
/** the next days: when the air outside gets drier or damper, a heated room follows */
function ahead(a) { const o = hooks.outside(); if (!o?.later) return a; const e = q => .6108 * Math.exp(17.27 * q.t / (q.t + 237.3)) * q.h / 100, full = .6108 * Math.exp(17.27 * a.t / (a.t + 237.3)); return { t: a.t, h: Math.max(10, Math.min(95, a.h + .7 * (e(o.later) - e(o.now)) / full * 100)) }; }
function airAt(room) {
  const now = airOf(room), soon = ahead(now), old = (data.past[room] || []).map(([at, t, h, w]) => ({ at: at + DAY / 8, ...fix(room, { t, h, w }), when: at + DAY / 8 })), beside = room === 'bath' ? Object.keys(data.rooms).map(k => airAt(k)) : null;
  return t => { if (t > Date.now() - 36e5) return soon; if (beside?.length) return guessBath(beside.map(f => f(t))); let best = null; for (const q of old) if (!best || Math.abs(q.when - t) < Math.abs(best.when - t)) best = q; return best && Math.abs(best.when - t) < 3 * DAY ? best : now; };
}
/** every plant with what it needs, most urgent first */
export function due(now = Date.now()) { const airs = {}; return data.plants.map(p => ({ p, id: String(p.id), wet: inWater(p), ...status(p, data.log[String(p.id)] || [], airs[p.room] ||= airAt(p.room), now) })).sort((a, b) => (a.known ? a.left : 1e3) - (b.known ? b.left : 1e3)); }
const days = n => { n = Math.round(n); return n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`; }, since = at => { const n = Math.floor((new Date().setHours(23, 59, 59, 999) - at) / DAY); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; };
const words = q => !q.known ? 'Not watered here yet' : q.wet ? q.left < .5 ? 'Change the water' : `Change the water ${days(q.left)}` : q.left < -2 ? `Check the soil, ${Math.round(-q.left)} days late` : q.left < .5 ? 'Check the soil today' : `Check the soil ${days(q.left)}`;
const wants = q => q.known && q.left < .5;
const date = at => new Date(at).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }), ahead_ = q => Math.max(0, Math.round(q.left)), next = q => ahead_(q) ? date(Date.now() + ahead_(q) * DAY) : 'today';
/** what was just noted, with a way to take it back */
let last = null, lastOff = 0;
async function water(ids, name) {
  const back = +$('lv-when').value; if (!await note(ids, 'water', Date.now() - back * DAY)) return; const q = due().find(q => q.id === String(ids[0]));
  last = { ids, text: `${name}: noted as watered ${since(Date.now() - back * DAY)}.${ids.length === 1 && q ? ` Next: ${next(q)}.` : ''}` }; clearTimeout(lastOff); lastOff = setTimeout(() => { last = null; draw(); }, 2e4); draw();
}
// ---------- the log
async function send(body) { const r = await fetch('./api/plants', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status === 400 ? 'That could not be used.' : 'It was not saved. Is the PC on?'); return r.json(); }
export async function note(ids, what, at = Date.now()) {
  if (data.shared) { if (what === 'water') ids.forEach((i, n) => setTimeout(() => hooks.garden()?.pour(String(i)), n * 60)); hooks.say('Poured here only. The real log is kept at home, so nothing was saved.'); return false; }
  if (busy) return false; busy = true; ids = ids.map(String);
  try { if (own) data.log = (await send({ ids, what, at })).log; else { for (const i of ids) { const l = data.log[i] ||= []; what === 'undo' ? l.pop() : l.push({ at, what }); } localStorage.setItem('wg.live.plants', JSON.stringify(data.log)); }
    if (what === 'water') ids.slice(0, 40).forEach((i, n) => setTimeout(() => hooks.garden()?.pour(i), n * 60)); if (what === 'water' || what === 'light') { if (what === 'light') hooks.garden()?.pour(ids[0]); hooks.watered(ids, what === 'light'); } return true;
  } catch (e) { hooks.say(e.name === 'TimeoutError' || e instanceof TypeError ? 'It was not saved. The PC did not answer.' : e.message); return false; } finally { busy = false; draw(); }
}
export const when = (n = 0) => { const s = make('select', undefined, { id: n ? '' : 'lv-when' }); s.setAttribute('aria-label', 'When it was watered'); for (const [v, t] of [[0, 'Today'], [1, 'Yesterday'], ...[2, 3, 4, 5, 6, 7, 10, 14, 21, 30].map(d => [d, `${d} days ago`])]) s.append(make('option', t, { value: v })); return s; };
/** was the newest watering only a little? */
export const lightly = log => [...log].filter(e => e.what === 'water' || e.what === 'light').sort((a, b) => a.at - b.at).at(-1)?.what === 'light';
export const logOf = id => data.log[String(id)] || [];
/** what the card of one plant shows: lines and buttons */
export function card(id) {
  const q = due().find(q => q.id === String(id)); if (!q) return null; const p = q.p, k = KINDS[kindOf(p)], log = data.log[q.id] || [], a = airOf(p.room), light = lightOf(p.room), before = [...new Set(log.filter(e => e.what === 'water' || e.what === 'light').map(e => e.at).sort((x, y) => y - x).slice(0, 5).map(date))];
  const lines = [q.known ? `Next: ${next(q)}${q.left < -1.5 ? `, ${Math.round(-q.left)} days late` : ''}.${q.last ? ` Last ${q.wet ? 'changed' : lightly(log) ? 'lightly watered' : 'watered'} ${since(q.last)}.` : ''}` : 'Not watered here yet. Tap Watered when you do, and it works out the next date.', q.wet ? 'Growing in water: change it, and rinse the roots and the glass.' : k.how, !q.wet && (noHole(p) ? `Pour about ${amount(p)}, slowly. That is a small amount because this pot may have no hole.` : `Pour about ${amount(p)}, slowly. Stop when some runs out of the bottom.`), `Right now that is every ${Math.round(q.every)} days or so, at ${hooks.deg(a.t)} and ${Math.round(a.h)}% humidity.`, before.length > 1 && `${q.wet ? 'Changed' : 'Watered'} on ${before.join('; ')}.`, Math.abs(q.pace - 1) > .04 && `Learned from you: it dries ${q.pace > 1 ? 'faster' : 'slower'} than most.`, light && (light.hours < 20 ? `The room has ${lux(light.now)} now (${bright(light.now)}). It needs about a day of readings before it can say if that is enough.` : `Light at the sensor: ${lux(light.now)} now, ${lux(light.day)} on average over the last day. ${{ dim: 'That is less than this plant likes. A spot nearer the window or a lamp would help.', ok: 'Enough to keep it going. It would grow faster with more.', good: 'Plenty for this plant.' }[lit(p).tone]}`), p.state && `When you sent the photo: ${p.state}.`, `${p.latin}${p.sure === 'low' ? ' (not sure)' : ''}. Pot ${p.depthIn} in deep${p.depthGuessed ? " (guessed)" : ""}${p.widthIn ? `, ${p.widthIn} in wide` : ', width guessed'}.`];
  const row = make('div', undefined, { className: 'lv-picks' }), day = when(1), b = (t, f) => { const e = make('button', t, { type: 'button' }); e.onclick = f; row.append(e); return e; }, again = async (...a) => { if (await note(...a)) hooks.card(q.id); };
  row.append(day); b(q.wet ? 'Water changed' : 'Watered', () => again([q.id], 'water', Date.now() - day.value * DAY)); if (!q.wet) { b('Just a little', () => again([q.id], 'light', Date.now() - day.value * DAY)); b('Soil still damp', () => again([q.id], 'wet')); b('Soil already dry', () => again([q.id], 'dry')); } if (log.length) b('Undo', () => again([q.id], 'undo')); return { name: `${p.name} (${q.id})`, lines, row };
}
// ---------- the panel
let filter = 'all';
export function draw() {
  const g = hooks.garden(), l = due(); g?.mark(l.map(q => [q.id, toneOf(q)])); $('lv-plants-open').dataset.n = l.filter(wants).length || ''; if ($('lv-plants').hidden) return;
  const out = hooks.outside()?.now, rooms = [...new Set(data.plants.map(p => p.room))].map(r => { const a = airOf(r), name = r === 'bath' ? 'Bathroom' : data.rooms[r]?.name || 'Room', e = make('div', undefined, { className: 'lv-air' }); e.append(make('b', name), make('span', `${hooks.deg(a.t)}, ${Math.round(a.h)}%`), make('small', a.real ? `${a.by}${data.rooms[r].warm ? ', corrected' : ''}` : a.by));
    const l_ = lightOf(r), hpa = pressure(r); if (l_) e.append(make('small', `Light ${lux(l_.now)}, ${bright(l_.now)}${l_.hours > 1 ? `. Brightest today ${lux(l_.top)}` : ''}`)); if (hpa) e.append(make('small', `Pressure ${hooks.isF() ? `${(hpa * .02953).toFixed(2)} inHg` : `${Math.round(hpa)} hPa`}`));
    if (a.real && !data.shared) { const c = make('button', 'Correct', { type: 'button', title: 'Tell it what a real thermometer in this room says' }); c.onclick = () => correct(r, e); e.append(c); } return e; });
  if (out) { const e = make('div', undefined, { className: 'lv-air' }); e.append(make('b', 'Outside'), make('span', `${hooks.deg(out.t)}, ${Math.round(out.h)}%`), make('small', 'live weather')); rooms.push(e); } if (!$('lv-air').contains(document.activeElement) || document.activeElement.tagName !== 'INPUT') $('lv-air').replaceChildren(...rooms);
  const n = l.filter(wants).length, fresh_ = l.filter(q => !q.known).length; const sum = $('lv-plants-sum'), when_ = +$('lv-when').value; for (const o of $('lv-plants').querySelectorAll('.lv-mark')) o.classList.toggle('is-back', when_ > 0); sum.textContent = last ? last.text + ' ' : `${n ? `${n} to check today.` : fresh_ === l.length ? 'Tell it when you last watered, and it works out the rest.' : 'Nothing to check today.'}${fresh_ && fresh_ < l.length ? ` ${fresh_} not watered here yet.` : ''}${out ? '' : ' Turn on Live to count the weather outside too.'}`; if (last) { const u = make('button', 'Undo', { type: 'button' }), l_ = last; u.onclick = async () => { if (await note(l_.ids, 'undo')) { last = null; draw(); } }; sum.append(u); }
  for (const b of $('lv-plant-filter').children) b.setAttribute('aria-pressed', b.dataset.k === filter); const show = l.filter(q => filter === 'all' || (filter === 'due' ? wants(q) : q.p.room === filter));
  const row = q => { const e = make('div', undefined, { className: 'lv-plant' + (wants(q) ? ' is-due' : '') }), go = make('button', undefined, { type: 'button' }), ok = make('button', when_ ? `${when_ === 1 ? 'Yesterday' : `${when_} days ago`}` : q.wet ? 'Changed' : 'Watered', { type: 'button' }); go.append(make('b', q.p.name), make('em', [q.id, q.wet ? 'change water' : `about ${amount(q.p)}`, !q.known ? `every ${Math.round(q.every)} days or so` : q.left < -1.5 ? `${Math.round(-q.left)} days late` : q.last && `last ${since(q.last)}`].filter(Boolean).join(' · '))); go.style.setProperty('--tone', TONES[toneOf(q)][0]); go.title = TONES[toneOf(q)][1]; go.style.setProperty('--f', q.known ? `${Math.max(0, Math.min(1, 1 - q.used)) * 100}%` : '0%'); go.onclick = () => { hooks.fly(q.id); hooks.card(q.id); }; ok.setAttribute('aria-label', `${q.p.name} ${q.id}: ${when_ ? 'watered ' : ''}${ok.textContent.toLowerCase()}`); ok.onclick = () => water([q.id], `${q.p.name} (${q.id})`); e.append(go, ok); return e; };
  $('lv-plant-key').replaceChildren(...Object.entries(TONES).map(([k, [c, t]]) => { const n = l.filter(q => toneOf(q) === k).length, e = make('span', `${t} ${n}`); e.style.setProperty('--tone', c); e.hidden = !n; return e; }));
  // the schedule: a heading for every day, with how much water to bring
  const groups = new Map(); for (const q of show) { const k = q.known ? ahead_(q) : 1e3; groups.has(k) ? groups.get(k).push(q) : groups.set(k, [q]); }
  $('lv-plant-list').replaceChildren(...[...groups].flatMap(([k, g]) => { const h = make('h3', k === 1e3 ? 'Not watered here yet' : k ? `${date(Date.now() + k * DAY)}, ${days(k)}` : 'Today'), c = g.filter(q => !q.wet).reduce((s, q) => s + cups(q.p), 0); h.append(make('small', `${g.length} plant${g.length > 1 ? 's' : ''}${c >= .75 ? `, about ${Math.round(c)} cup${c < 1.5 ? '' : 's'}` : ''}`)); return [h, ...g.map(row)]; }), ...(show.length ? [] : [make('p', 'Nothing here right now.')]));
}
function correct(room, row) {
  const f = make('form', undefined, { className: 'lv-row' }), i = make('input', undefined, { type: 'text', inputMode: 'decimal', placeholder: hooks.isF() ? 'Real °F' : 'Real °C' }); i.setAttribute('aria-label', 'What a real thermometer in this room says'); f.append(i, make('button', 'Save', { type: 'submit' })); row.append(f); i.focus();
  f.onsubmit = async e => { e.preventDefault(); const v = parseFloat(i.value.replace(',', '.')); if (!Number.isFinite(v)) return hooks.say('Type a number.'); try { await send({ warm: room, real: hooks.isF() ? (v - 32) / 1.8 : v }); i.blur(); await loadPlants(true); hooks.say('Saved. The humidity is corrected with it.'); } catch (x) { hooks.say(x.message === 'That could not be used.' ? 'That is too far from the sensor. Check the number.' : x.message); } draw(); };
}
export function setup(h) {
  Object.assign(hooks, h); $('lv-when').replaceWith(when()); $('lv-when').onchange = draw; $('lv-plants-open').addEventListener('click', () => { $('lv-when').value = '0'; }); const all = $('lv-plants-all'); let sure = 0;
  all.onclick = async () => { if (!sure) { all.textContent = 'Tap again: all of these'; sure = setTimeout(() => { sure = 0; all.textContent = 'All of these'; }, 4000); return; } clearTimeout(sure); sure = 0; all.textContent = 'All of these'; const l = due().filter(q => filter === 'all' || (filter === 'due' ? wants(q) : q.p.room === filter)); if (l.length) await water(l.map(q => q.id), `${l.length} plants`); };
  for (const b of $('lv-plant-filter').children) b.onclick = () => { filter = b.dataset.k; draw(); };
}
