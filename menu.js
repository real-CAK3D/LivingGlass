// The one button that hides everything else, and the settings page: what belongs to the scene in the glass, and what belongs to the whole app.
import { trailMap, setTrailMap } from './jay.js';
import { layouts, layoutOf, setLayout, NAMES } from './layout.js';
import { CARS } from './me.js';
import { JOBS } from './jobs.js';
const $ = id => document.getElementById(id), el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const k in props) if (k.includes('-')) e.setAttribute(k, props[k]); e.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); return e; };

/** h: { track, scene(), isArea(), size(), sizes, setSize(k), rebuild(), redress(), me(), follow(), unit(), flipUnit(), toggles(), pick(done), say(text), closeAll(), store } */
export function menu(h) {
  const bar = $('lv-bar'), open = v => { document.body.classList.toggle('lv-open', v); $('lv-menu').setAttribute('aria-expanded', v); }, tools = v => { document.body.classList.toggle('lv-tools', v); h.store.set('tools', v); $('lv-tools').setAttribute('aria-pressed', v); }; let tab = 'scene';
  const box = el('section', { id: 'lv-settings', hidden: true, 'aria-label': 'Settings' }), body = el('div'), tabs = el('div', { className: 'lv-tabs', role: 'group' }); $('live').append(box);
  bar.append(el('button', { id: 'lv-tools', type: 'button', textContent: 'Time, season and tools' }), el('button', { id: 'lv-set', type: 'button', textContent: 'Settings', 'aria-controls': 'lv-settings' }));
  const heading = t => el('strong', { textContent: t }), note = t => el('p', { textContent: t }), row = (label, ...kids) => el('div', { className: 'lv-row lv-opt' }, el('span', { textContent: label }), el('span', { className: 'lv-picks' }, ...kids)), pick = (text, on, act, more = {}) => el('button', { type: 'button', textContent: text, onclick: act, 'aria-pressed': on, ...more }), toggle = (label, on, act) => row(label, pick(on ? 'On' : 'Off', on, () => { act(!on); draw(); }));
  const track = h.track, set = track.set, keep = again => { track.save(); if (again) h.redress(); draw(); };
  function scenePage() {
    const s = h.scene(), out = [];
    if (h.isArea()) { out.push(heading('My area'), row('Show', ...h.sizes.map(([k, t]) => pick(t, h.size() === k, () => { h.setSize(k); draw(); }))), ...h.toggles().map(([t, on, act]) => toggle(t, on, act)), el('div', { className: 'lv-picks' }, pick('Find me and follow', false, () => { close(); h.follow(); }))); }
    else if (layouts(s)) out.push(heading('How the tank is set up'), el('div', { className: 'lv-picks' }, ...NAMES.map((t, i) => pick(t, layoutOf(s) === i + 1, () => { setLayout(s, i + 1); draw(); h.rebuild(); }))), note('Who lives here, how many, food, light and heat are under Care.'), el('div', { className: 'lv-picks' }, pick('Open Care', false, () => { close(); $('lv-care').click(); })));
    else if (s === 'jay') out.push(heading('Jay Peak'), toggle('Trail map', trailMap(), () => { setTrailMap(!trailMap()); draw(); }), note('Every run in the color of its sign: green, blue and black, orange for backcountry. Tap a trail for its name.'));
    else out.push(heading('This scene'), note('Nothing special to set here. The time of day, season and tools are in the menu.')); return out;
  }
  function placeRow(kind, title) {
    const mine = set.places.find(p => p.kind === kind), known = track.places.find(p => p.kind === kind) || (kind === 'home' && track.own), here = () => { if (!track.at) return h.say('Your location is not known yet. Open My area first.'); track.mark(kind, kind === 'work' ? { job: known?.job || 'desk' } : {}); h.redress(); draw(); h.say(`${title} is set to where you are now.`); };
    const out = [row(title, pick('I am here now', false, here), pick('Tap it on the map', false, () => { if (!h.isArea()) return h.say('Open My area first, then come back here.'); close(); h.say(`Tap your ${kind} on the map.`); h.pick(p => { set.places = [...set.places.filter(q => q.kind !== kind), { kind, at: [p.lat, p.lon], ...(kind === 'work' ? { job: known?.job || 'desk' } : {}) }]; keep(true); h.say(`${title} is set.`); }); }), mine && pick('Forget', false, () => { set.places = set.places.filter(p => p.kind !== kind); keep(true); })), el('p', { textContent: mine ? 'Set on this device.' : known ? 'Set on your PC.' : 'Not set yet.' })];
    if (kind === 'work' && known) out.push(row('What you do there', ...Object.keys(JOBS).map(j => pick(JOBS[j][0], (known.job || 'desk') === j, () => { const p = mine || { kind, at: known.at }; set.places = [...set.places.filter(q => q.kind !== kind), { ...p, job: j }]; keep(true); })))); return out;
  }
  function appPage() {
    const paint = (label, key) => { const i = el('input', { type: 'color', value: set[key], 'aria-label': label }); i.onchange = () => { set[key] = i.value; keep(true); }; return row(label, i); };
    return [heading('You on the map'), toggle('Show me', set.on, v => { set.on = v; track.save(); }), toggle('Pin over my head', set.pin !== false, v => { set.pin = v; track.save(); }), el('div', { className: 'lv-people', role: 'group', 'aria-label': 'Who you look like' }, ...Array.from({ length: 18 }, (_, i) => el('button', { type: 'button', 'aria-label': `Person ${i + 1}`, 'aria-pressed': set.who === i, style: `background-position:${(i % 9) / 8 * 100}% ${i < 9 ? 0 : 100}%`, onclick: () => { set.who = i; keep(true); } }))),
      heading('Places'), ...placeRow('home', 'Home'), ...placeRow('work', 'Work'), heading('Car'), row('Kind', ...Object.entries(CARS).map(([k, [t]]) => pick(t, set.car === k, () => { set.car = k; keep(true); }))), paint('Color', 'paint'),
      heading('Dog'), toggle('A dog at home', set.dog, v => { set.dog = v; keep(true); }), ...(set.dog ? [row('Build', pick('Labrador', !pit(), () => { set.build = 'lab'; keep(true); }), pick('Pit bull', pit(), () => { set.build = 'pit'; keep(true); })), paint('Coat', 'coat')] : []),
      heading('Units'), row('Temperature and distance', pick('°F, miles', h.unit() === 'F', () => { if (h.unit() !== 'F') h.flipUnit(); draw(); }), pick('°C, km', h.unit() === 'C', () => { if (h.unit() !== 'C') h.flipUnit(); draw(); })),
      el('small', { textContent: 'Your places and your position are kept on this device and are not sent anywhere by these settings. What the small figure does is made up; where it is comes from your GPS.' })];
  }
  const pit = () => set.build ? set.build === 'pit' : track.own?.dog?.build === 'pit';
  function draw() { if (box.hidden) return; const y = box.scrollTop; tabs.replaceChildren(pick('This scene', tab === 'scene', () => { tab = 'scene'; draw(); }), pick('Whole app', tab === 'app', () => { tab = 'app'; draw(); })); body.replaceChildren(...(tab === 'scene' ? scenePage() : appPage())); box.scrollTop = y; }
  const close = () => { box.hidden = true; };
  box.append(el('div', { className: 'lv-row' }, el('strong', { textContent: 'Settings' }), el('button', { type: 'button', textContent: 'Close', onclick: close })), tabs, body);
  $('lv-menu').onclick = () => { const v = !document.body.classList.contains('lv-open'); if (v || !h.closeAll()) open(v); if (v) { h.closeAll(); } };
  bar.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.id === 'lv-finger' || b.id === 'lv-toggle') return; if (b.id === 'lv-tools') tools(!document.body.classList.contains('lv-tools')); if (b.id === 'lv-set') { h.closeAll(); box.hidden = false; tab = 'scene'; draw(); } else box.hidden = true; open(false); });
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; open(false); h.closeAll(); });
  h.pane.addEventListener('pointerdown', () => open(false)); tools(h.store.get('tools', false)); open(false); return { draw, close, box };
}
