// LivingGlass, the live layer: reads the real weather and drives the glass scene with it.
// The original scene and all of its controls stay as they were when live is off.
import { loadEarth } from './earth.js';
import { Freshwater, Saltwater } from './aquarium.js';
import { loadModels } from './wild.js';
import { loadBeasts } from './savanna.js';
import { loadWhale } from './whale.js';
import { loadMoose } from './moose.js';
import { loadGondola } from './gondola.js';
import './scene.js';                                                  // the scene must be up before anything here runs
import { Diorama } from './diorama.js';
import { SCENES } from './places.js';
import { MONUMENTS, MONUMENT_NEEDS } from './monuments.js';
import { DEEP, DEEP_NEEDS } from './deep.js';
import { truman } from './show.js';
import { spy, STAGES } from './ispy.js';
import { HUNT, HUNT_NEEDS } from './hunt.js';
import { WORLD, WANTS } from './world.js';
import { PARKS, PARK_NEEDS, loadPark } from './parks.js';
import { station } from './station.js';
import { alley } from './alley.js';
import { north } from './north.js';
import { arena, loadTeam } from './arena.js';
import { SIZES, myArea } from './area.js';
import { STYLES, REAL, viewNames } from './styles.js';
import { Labels, holidays } from './names.js';
import { Sky, Planes, Tags } from './sky.js';
import { Streets, Fireworks } from './streets.js';
import { Track } from './track.js';
import { receive } from './kept.js';
receive();
import { menu } from './menu.js';
import { sheets } from './sheets.js';
import { loadPeople } from './throng.js';
import { loadJay } from './jay.js';
import { loadAnts } from './ants.js';
import { PLACES, MAPS } from './where.js';
import { NESTS } from './nests.js';
import { hamsters } from './hamsters.js';
import { WONDERS, WONDER_NEEDS } from './wonders.js';
import { Trails } from './trails.js';
import { Sounds } from './sounds.js';
import { Motion, able as movable } from './motion.js';
import { Tides, coastal } from './tide.js';
import { Ambient } from './ambient.js';
import { note, days as dayList, reach, forget as forgetDays, Replay } from './day.js';
import { Family } from './family.js';
import { use as useLayout, layouts, layoutOf, setLayout, NAMES as LAYOUTS } from './layout.js';
import { Me } from './me.js';
import { Shop } from './shop.js';
import { townOf, headlines, quakes, stories, story, pinNews } from './news.js';
import { Terrarium } from './terrarium.js';
import * as plants from './plants.js';
import { Chatter } from './chatter.js';
import { Talk } from './talk.js';
import { Life } from './life.js';
import { loadTrees } from './trees.js';
import { SpiderTank, SnakeTank, ScorpionTank } from './dens.js';
import { FrogTank } from './frogs.js';
import { Desert } from './desert.js';
import { board } from './times.js';
import { Finger } from './finger.js';
import { EVENTS, Santa, Calendar, force, isForced } from './events.js';
import * as astro from './astro.js';
import { look, setLook, mine, setMine, onLook, shown } from './look.js';
import { Traffic } from './traffic.js';
const $ = id => document.getElementById(id);
const wg = window.__wg, ctx = wg?.ctx;
const HOUR = 3600, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), nowS = () => Date.now() / 1000;
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('wg.live.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('wg.live.' + k, JSON.stringify(v)); } catch { /* private window */ } },
};

let on = false, busy = false, wx = null, place = null, at = null, target = null, fetchedAt = 0, run = 0;
let town = store.get('town', null);                                   // a town picked by hand; GPS fixes are never stored
let visit = null, builtFor = null;                                           // a place typed under Scene, and the place the area scene was last built for
let unit = store.get('unit', /-(US|LR|MM|BS|BZ|KY|PW)$/i.test(navigator.language) ? 'F' : 'C');

// ---------- weather codes: words, rain or snow strength (0-1), storm, fog ----------
const CODES = {
  0: ['Clear'], 1: ['Mostly clear'], 2: ['Partly cloudy'], 3: ['Overcast'], 45: ['Fog', 0, 0, 0, 1], 48: ['Freezing fog', 0, 0, 0, 1],
  51: ['Light drizzle', .2], 53: ['Drizzle', .28], 55: ['Heavy drizzle', .38], 56: ['Freezing drizzle', .25], 57: ['Freezing drizzle', .38],
  61: ['Light rain', .35], 63: ['Rain', .6], 65: ['Heavy rain', .95], 66: ['Freezing rain', .4], 67: ['Heavy freezing rain', .85],
  71: ['Light snow', 0, .35], 73: ['Snow', 0, .6], 75: ['Heavy snow', 0, .95], 77: ['Snow grains', 0, .25],
  80: ['Light showers', .4], 81: ['Showers', .65], 82: ['Violent showers', 1], 85: ['Snow showers', 0, .5], 86: ['Heavy snow showers', 0, .9],
  95: ['Thunderstorm', .85, 0, 1], 96: ['Thunderstorm with hail', .95, 0, 1], 99: ['Severe thunderstorm', 1, 0, 1],
};
const sky = c => { const [words = 'Unknown', rain = 0, snow = 0, storm = 0, fog = 0] = CODES[c] || []; return { words, rain, snow, storm, fog }; };
const deg = c => { const v = Math.round(unit === 'F' ? c * 1.8 + 32 : c); return `${v < 0 ? '−' : ''}${Math.abs(v)}°`; };
const speed = k => unit === 'F' ? `${Math.round(k * .621).toLocaleString()} mph` : `${Math.round(k).toLocaleString()} km/h`;
const clock = (t, opts) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: wx?.timezone, ...(look.clock24 ? { hourCycle: 'h23' } : {}), ...opts }).format(t * 1000);

function sample(t) {                                                  // the weather at a moment: measured now, or the hourly forecast
  const h = wx.hourly, c = wx.current, i = clamp(Math.round((t - h.time[0]) / HOUR), 0, h.time.length - 1);
  const src = at === null ? c : Object.fromEntries(Object.keys(h).map(k => [k, h[k][i]]));
  return { ...withRadar(sky(src.weather_code), src.temperature_2m, t), temp: src.temperature_2m, hum: src.relative_humidity_2m, cover: src.cloud_cover,
    wind: src.wind_speed_10m, dir: src.wind_direction_10m, depth: h.snow_depth?.[i] ?? 0 };
}
function withRadar(w, temp, t) {                                     // if radar has rain or snow over you at that time, show it
  const near = echoes.filter(e => Math.abs(e.t - t) <= 1900).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
  if (!near || near.power < .28) return w;
  const p = clamp((near.power - .1) * 1.1, .25, 1), size = p > .75 ? 'Heavy ' : p < .45 ? 'Light ' : '', name = k => size ? size + k : k[0].toUpperCase() + k.slice(1);
  if (w.snow || !w.rain && temp < 1) return w.snow >= p ? w : { ...w, words: name('snow'), snow: p, fog: 0 };
  return w.rain >= p ? w : { ...w, words: w.storm ? w.words : name('rain'), rain: p, fog: 0 };
}
// Real sunrise = .25 and sunset = .75 on the scene's clock, so the light matches outside.
function sunDay(t) {
  const off = wx.utc_offset_seconds, midnight = Math.floor((t + off) / 86400) * 86400 - off;
  const d = Math.max(0, wx.daily.sunrise.findIndex(r => r >= midnight && r < midnight + 86400));
  const r = (((wx.daily.sunrise[d] - midnight) / 86400) % 1 + 1) % 1, len = (wx.daily.sunset[d] - wx.daily.sunrise[d]) / 86400;
  return { midnight, r, e: Math.min(r + len, .999), plain: !(len > .02 && len < .98) };   // plain: polar day or night
}
function sunClock(t) {
  const { midnight, r, e, plain } = sunDay(t), s = (t - midnight) / 86400;
  return plain ? s : s < r ? .25 * s / r : s < e ? .25 + .5 * (s - r) / (e - r) : .75 + .25 * (s - e) / (1 - e);
}
function momentFor(tod) {                                             // the next time the sun will be there: later today, or tomorrow
  const now = nowS(), on = day => { const { midnight, r, e, plain } = sunDay(day);
    return midnight + 86400 * (plain ? tod : tod < .25 ? tod / .25 * r : tod < .75 ? r + (tod - .25) / .5 * (e - r) : e + (tod - .75) / .25 * (1 - e)); };
  const today = on(now);
  if (Math.abs(today - now) < 600) return null;
  return today > now ? today : on(now + 86400);
}
function season(t) {
  if (place?.local && PLACES[scene]?.green) return 1;                  // near the equator, and in the ice, the leaves do not turn
  const d = new Date(t * 1000), day = (d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
  const s = ((day - 105) / 365.25 * 4 + (wx.latitude < 0 ? 2 : 0) + 8) % 4;
  return s > 2.3 && s < 2.65 ? 2.3 + (s - 2.3) / .35 * .67 : s >= 2.65 && s < 3.35 ? 2.97 + (s - 2.65) / .7 * .38 : s;   // the last leaves are down by early December, and winter stays bare
}

// ---------- drive the scene ----------
const { world, wind, fields } = ctx, clouds = ctx.modules.clouds, fog = ctx.modules.fog;
const worldUpdate = world.update.bind(world), windUpdate = wind.update.bind(wind);
let fogClock = 0, cloudClock = 0, lastTod = NaN, hourShown = null, minuteShown = '', echoes = [];
let terra = null;                                                     // the terrarium in the glass, if one is
let indoor = false;                                                    // a scene that stands in a room, like the ant farm: always the same gentle light, no weather
const live = () => on && target && !terra && !indoor;

world.update = dt => {
  glass.update(dt);
  if (live() && Math.abs(world.timeOfDay - lastTod) > 1e-6) travel();   // someone moved the sun or the time slider
  if (live() && !world.dayCycle) {
    const gap = ((target.tod - world.timeOfDay + 1.5) % 1) - .5;
    world.timeOfDay = (world.timeOfDay + gap * (1 - Math.exp(-dt * 1.6)) + 1) % 1;
  }
  worldUpdate(dt); if (glass.desc?.straw && scene === glass.desc.name) { world.seasonal.grass.set(...glass.desc.straw[0]); world.seasonal.grassDry.set(...glass.desc.straw[1]); } const gust = mine(scene, 'wind', null);
  if (!live()) { if (gust !== null) world.seasonal.breeze = gust; return; }
  if (world.dayCycle) travel();                                       // the play button runs through the next 24 hours
  lastTod = world.timeOfDay;
  const base = world._seaTemp - world.tempOffset;
  world.tempOffset = target.simTemp - base; world._seaTemp = target.simTemp;
  world.humidity = target.fog ? .9 : clamp(target.hum / 100, .5, .7);
  world.seasonal.breeze = gust ?? clamp(target.wind / 32, .05, 1.7);
};
const temperatureAt = world.temperatureAt.bind(world);               // the box cools 5 degrees per unit of height; when it is
world.temperatureAt = y => live() && target.rain ? world._seaTemp - Math.max(0, y) : temperatureAt(y);  // raining, keep it rain all the way up
const updateLight = world._updateLight.bind(world);
const relight = () => {                                               // overcast days are grey, not just cloudy
  if (!live()) return updateLight();
  const real = world.storminess;
  world.storminess = Math.max(real, clamp((target.cover - 55) / 45, 0, 1) * .45 + Math.max(target.rain, target.snow) * .25);
  updateLight(); world.storminess = real;
};
// The moment on show, to the second, so satellites and stars keep moving while a later hour is on show.
let held = 0, heldAt = 0;
const skyTime = () => { if (at === null) return Date.now(); if (held !== target.t) { held = target.t; heldAt = performance.now(); } return target.t * 1000 + performance.now() - heldAt; };
const sky3 = new Sky(ctx, { at: () => live() ? place : null, time: skyTime, cover: () => live() ? target.cover / 100 : 0 });
const planes = new Planes(ctx, { at: () => live() && at === null ? place : null, summit: () => glass.desc?.summit || 0, unit: () => glass.desc?.name === 'area' ? glass.desc.unit : 0 }); planes.on = store.get('planes', true);
const lampLight = () => { world.timeOfDay = .5; relight(); const lamp = glass.desc?.lamp; if (lamp) { world.lightColor.setRGB(...lamp.tint); } world.sunDir.set(.3, .6, .75).normalize(); world.moonDir.set(-.2, .95, .24).normalize(); world.sunPosition.set(0, 900, 0); world.moonPosition.set(0, 900, 0); world.golden = 0; world.lightIntensity *= .8; if (lamp) { world.lightDir.set(...lamp.dir).normalize(); world.lightIntensity *= lamp.bright; world.ambientIntensity *= lamp.fill; } const deep = glass.desc?.deep; if (deep) { world.lightIntensity *= deep; world.ambientIntensity *= deep * 1.6; world.skyColor.setRGB(.25, .5, .75); world.groundColor.setRGB(.05, .1, .14); } };
world._updateLight = () => terra ? terra.light(world, relight) : indoor ? lampLight() : sky3.light(world, relight);                // the sun and moon stand where they really are
wind.update = dt => {
  if (live()) { const a = target.dir * Math.PI / 180; wind.ambientDir = Math.atan2(Math.cos(a), -Math.sin(a)); }  // blows away from its compass bearing
  windUpdate(dt);
  if (live() && dt > 0) tend(dt);
};
function travel() {
  at = momentFor(world.timeOfDay); target.t = at ?? nowS(); target.tod = world.timeOfDay;
  const hour = at === null ? null : Math.round(at / 1800);            // new weather each half hour
  if (hour !== hourShown) { const tod = target.tod; apply(false); target.tod = tod; syncRadar(); }
  const minute = clock(target.t); if (minute !== minuteShown) { minuteShown = minute; drawBar(); }
}
function plan(w) {                                                    // which clouds the sky should hold
  const wet = Math.max(w.rain, w.snow), out = [];
  const n = w.storm ? 6 : Math.max(wet ? 3 : 0, w.cover < 8 || mine(scene, 'no clouds') ? 0 : Math.ceil(w.cover / 100 * 7));
  const raining = wet ? (wet > .5 ? 3 : 2) : 0;
  for (let i = 0; i < n; i++) {
    const r = i < raining, s = w.storm && i < 2 ? 1 - i * .3 : 0;
    out.push({ size: s ? 1.75 - i * .25 : r ? 1.3 : .75 + w.cover / 100 * .5 - (i % 3) * .1,
      water: s ? 1.2 : r ? .75 + wet * .25 : .25 + w.cover / 100 * .45, squeeze: r ? .2 + wet * .7 : 0, storm: s });
  }
  return out;
}
const SPOTS = [[-1.4, .6], [2.6, 1.6], [.6, -1.8], [-4, -1.4], [4.3, -1.2], [-3.6, 2.2], [1.2, 2.8]];
function tend(dt) {
  fogClock -= dt; cloudClock -= dt;
  if (target.fog && fogClock <= 0) {
    fogClock = 5;
    for (const [x, z, r] of [[.5, 1.2, 3.2], [-3, .5, 2.5], [2.8, 2.6, 2.2]]) fog?.addFog?.(x, z, r, .45);
  }
  if (cloudClock > 0) return;
  cloudClock = .5;
  const mine = clouds.list.filter(c => !c.dissolving), want = target.clouds;
  mine.slice(want.length).forEach(c => { if (!c.grabbed) c.dissolving = true; });
  want.forEach((p, i) => {
    const c = mine[i];
    if (!c) { const S = glass.desc?.skySpots || SPOTS; return void clouds.spawn({ x: S[i][0], z: S[i][1], y: S[i][2] ?? 5.2 + (i * .37 % 1.1), size: p.size, water: p.water, squeeze: p.squeeze, storm: p.storm, charge: p.storm * .5, fadeIn: true }); }
    if (c.grabbed) return;
    c.size += (p.size - c.size) * .15; c.water += (p.water - c.water) * .3;
    c.heldSqueeze = p.squeeze; c.stormTarget = p.storm; if (!p.storm) c.storm *= .8;
  });
  settle(.05);
  if (target.simTemp < -2) fields.lakeFrozen = Math.max(fields.lakeFrozen, clamp((-target.simTemp - 2) / 6, 0, 1));
}
// Snow on the ground follows the real depth (now, or forecast for the chosen hour); what falls in the glass piles up on top.
const snowLevel = d => d > .003 ? 1.4 * (1 - Math.exp(-d / .12)) : 0;
function settle(f) {
  const want = { none: 0, deep: 1.25 }[mine(scene, 'snow')] ?? snowLevel(target.depth), top = want + (target.snow ? .5 : 0), s = fields.snow;
  for (let i = 0; i < s.length; i++) {
    if (fields.water[i] && fields.lakeFrozen < .5) continue;
    const kept = 1 - (fields.cleared?.[i] || 0), goal = want * kept * (.8 + .4 * ((i * 7919 % 97) / 97));
    if (s[i] < goal) s[i] += (goal - s[i]) * f; else if (s[i] > top) s[i] += (top - s[i]) * f; else if (f < 1) s[i] += target.snow * .008 * kept;   // a dusting everywhere, not only under the clouds
  }
}
function apply(first) {
  if (!on || !wx || terra || indoor) return;
  let t = at ?? nowS(), w = sample(t); if (glass?.desc?.sheltered) w = { ...w, rain: 0, snow: 0, depth: 0 }; hourShown = at === null ? null : Math.round(at / 1800);
  const simTemp = w.snow ? Math.min(w.temp, -2) : w.rain ? Math.max(w.temp, 11) : glass?.desc?.sheltered ? 21 : w.temp;  // so the scene drops the kind that is really falling
  target = { ...w, simTemp, t, tod: sunClock(t), clouds: plan(w) };
  cloudClock = 0; fogClock = 0;
  world.setSeasonTarget(season(t));
  if (!w.fog) { if (first || at !== null) fog?.clear?.(); }
  if (first) {
    clouds.clear(); fields.clear(); world.waterRise = 0; world.season = season(t); world.seasonTarget = null; world.timeOfDay = lastTod = target.tod; world.dayCycle = false;
    world.update(0);
    settle(1);
    if (w.rain) fields.addWet(0, .5, 5, .7);
  }
  drawPanel();
}
window.__wgLive = {                                                   // the original readouts ask here first
  clock: () => live() ? clock(target.t) : null, temp: () => live() ? deg(target.temp) : null, cond: () => live() ? target.words.toLowerCase() : null,
  hum: () => live() ? `${Math.round(target.hum)}%` : null, wind: () => live() ? speed(target.wind) : null,
};

// ---------- where and what ----------
const track = new Track(); let me = null, shops = [], recentred = 0, ownSize = null;
const whereAmI = () => new Promise((ok, no) => {
  if (!navigator.geolocation || !isSecureContext) return no(new Error('GPS needs a secure (https) address. Pick a town instead.'));
  navigator.geolocation.getCurrentPosition(p => { if (!track.at) track.feed({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, t: p.timestamp / 1000 }); ok({ lat: p.coords.latitude, lon: p.coords.longitude, name: 'Your location' }); },
    e => no(new Error(e.code === 1 ? 'Location is blocked for this page. Allow it in the browser, or pick a town.' : 'Your device could not find its location. Pick a town instead.')),
    { maximumAge: 6e5, timeout: 15000 });
});
const json = async url => { const r = await fetch(url, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('The weather service did not answer. Try again in a minute.'); return r.json(); };
async function refresh(first) {
  const id = ++run; busy = true; drawBar();
  try {
    const p = away() || visit || town || await whereAmI(), back = place?.local;
    if (id !== run) return;
    const vars = 'temperature_2m,relative_humidity_2m,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m';
    // Rounded to about 1 km: close enough for weather, and the exact spot stays on the device.
    const data = await json(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(2)}&longitude=${p.lon.toFixed(2)}&current=${vars}&hourly=${vars},precipitation_probability,snow_depth&daily=sunrise,sunset&timezone=auto&timeformat=unixtime&forecast_days=3`);
    if (id !== run || !on) return;
    const moved = !place || Math.hypot(p.lat - place.lat, p.lon - place.lon) > .05;
    wx = data; place = p; fetchedAt = nowS(); say('');
    if (moved) { sky3.moved(); planes.clear(); passList = null; gossip(p); echoes = []; alerts = []; drawAlerts(); }
    apply(first || moved);
    listen(p, id); warnings(p, id);
    if (moved && scene === 'area' && builtFor !== p && !back) showScene('area');
    if (radarWanted || !$('lv-map-panel').hidden) { radarWanted = false; await openRadar(moved); }
  } catch (e) {
    if (id !== run) return;
    say(e.name === 'TimeoutError' || e instanceof TypeError ? 'No connection to the weather service. Check the internet and try again.' : e.message);
    radarWanted = false;
    if (!wx) { $('lv-panel').hidden = false; drawPanel(); }
  } finally { if (id === run) { busy = false; drawBar(); } }
}
// Live is the weather where you are; Local is the weather of the place in the glass, when it is a real one.
let local = store.get('local', false); const away = () => local && PLACES[scene] || null;
function choose(here) {
  if (indoor) return say('This one stands indoors. Pick another scene for live weather.');
  if (terra) return say(`The ${terra.tank ? 'aquarium' : 'terrarium'} has its own climate. Pick another scene for live weather.`);
  if (on && !!away() === here) return at !== null ? goTo(null) : stop(true);
  local = here; store.set('local', here); if (!on) return start(); at = null; world.dayCycle = false; refresh(true);
}
function start() { on = true; at = null; lastTod = NaN; world.dayCycle = false; store.set('on', true); drawBar(); refresh(true); }
function stop(reset) {
  if (!on) return;
  on = false; run++; busy = false; target = null; at = null; store.set('on', false); say('');
  $('lv-panel').hidden = true; playRadar(false); drawAround();
  world.tempOffset = clamp(world.tempOffset, -15, 15);
  if (reset) { wg.scenario('calm'); fields.clear(); fields.lakeFrozen = 0; fog?.clear?.(); world.waterRise = 0; }
  drawBar();
}

// ---------- panel ----------
let msgTimer;
function say(text) { clearTimeout(msgTimer); $('lv-msg').textContent = text; $('lv-msg').hidden = !text; if (text) msgTimer = setTimeout(() => say(''), 9000); }
const dayWord = t => clock(t, { hour: undefined, minute: undefined, weekday: 'short' }) === clock(nowS(), { hour: undefined, minute: undefined, weekday: 'short' }) ? '' : 'Tomorrow ';
const WATER = new Set(['island', 'pond']), koi = () => glass?.name === 'pond' ? glass.group?.userData.koi : null;   // scenes whose fish follow a finger
function drawBar() { trails.sync();
  $('live').classList.toggle('is-busy', busy); $('live').classList.toggle('is-later', on && at !== null);
  document.body.classList.toggle('is-live-scene', on);
  const there = !!away(), later = on && at !== null ? dayWord(at) + clock(at) : ''; for (const [id, word, mine] of [['lv-toggle', 'Live', !there], ['lv-local', 'Local', there]]) { const b = $(id); b.setAttribute('aria-pressed', on && mine); b.lastChild.textContent = mine && later || word; }
  $('lv-local').hidden = !!terra || !PLACES[scene]; $('lv-local').title = PLACES[scene] ? `Weather and time in ${PLACES[scene].name}` : '';
  { const b = $('lv-finger'); b.hidden = !terra && !WATER.has(scene); b.textContent = play ? 'Play' : 'Turn'; b.setAttribute('aria-pressed', play); } $('lv-care').hidden = !terra; $('lv-feed').hidden = !koi(); { const g = glass.name === 'garden'; $('lv-plants-open').hidden = !g; if (!g) $('lv-plants').hidden = true; $('lv-plants-open').setAttribute('aria-expanded', !$('lv-plants').hidden); } document.body.classList.toggle('is-terra', !!terra); $('lv-care').setAttribute('aria-expanded', !$('lv-terra').hidden); $('lv-toggle').hidden = $('lv-radar').hidden = $('lv-near').hidden = !!terra; $('lv-more').hidden = !on || !!terra; $('lv-more').setAttribute('aria-expanded', !$('lv-panel').hidden);
  $('lv-more').textContent = (on && alerts.length ? '⚠ ' : '') + (target ? `${deg(target.temp)} ${target.words}` : busy ? away() ? 'Looking…' : 'Finding you…' : 'Choose a place');
  $('lv-radar').setAttribute('aria-expanded', !$('lv-map-panel').hidden); $('lv-near').setAttribute('aria-expanded', !$('lv-around').hidden);
}
function drawPanel() {
  drawBar();
  $('lv-unit').textContent = unit === 'F' ? 'Show °C' : 'Show °F';
  $('lv-place').textContent = place?.name || town?.name || 'No location yet';
  if (!wx || !target) { $('lv-now').textContent = 'Allow location, or type a town below.'; return; }
  $('lv-now').textContent = `${at === null ? 'Now' : clock(at, { weekday: 'short' })}: ${deg(target.temp)}, ${target.words.toLowerCase()}, ${Math.round(target.cover)}% cloud, wind ${speed(target.wind)}${target.depth > .003 ? `, ${unit === 'F' ? `${(target.depth * 39.37).toFixed(1)} in` : `${Math.round(target.depth * 100)} cm`} of snow on the ground` : ''}`; if (tides.now) $('lv-now').textContent += `. ${tides.words({ clock, unit })}`;
  const h = wx.hourly, from = h.time.findIndex(t => t > nowS()), box = $('lv-hours'), left = box.scrollLeft;
  box.replaceChildren(...[null, ...h.time.slice(from, from + 24)].map((t, k) => {
    const i = from + k - 1, b = document.createElement('button'), pop = t === null ? 0 : h.precipitation_probability[i];
    const el = (tag, text) => { const n = document.createElement(tag); n.textContent = text; b.append(n); };
    b.type = 'button'; b.setAttribute('aria-pressed', t === at || t !== null && at !== null && Math.abs(t - at) < 1800);
    el('span', t === null ? 'Now' : clock(t, { minute: undefined }));
    el('b', deg(t === null ? wx.current.temperature_2m : h.temperature_2m[i]));
    el('em', pop >= 10 ? `${pop}%` : '\u00a0');
    b.title = sky(t === null ? wx.current.weather_code : h.weather_code[i]).words;
    b.onclick = () => goTo(t);
    return b;
  }));
  box.scrollLeft = left;
  const pick = box.querySelector('[aria-pressed=true]');
  if (pick && (pick.offsetLeft < left || pick.offsetLeft + 70 > left + box.clientWidth)) box.scrollLeft = pick.offsetLeft - box.clientWidth / 2;
  $('lv-src').textContent = `Drag the sun or the time slider to see the weather coming in the next 24 hours. Updated ${clock(fetchedAt)}. Weather from Open-Meteo.com, US warnings from the National Weather Service. Location is rounded to about 1 km before it is sent.`;
}
function goTo(t) { world.dayCycle = false; at = t; apply(false); syncRadar(); }

$('lv-toggle').onclick = () => choose(false); $('lv-local').onclick = () => choose(true);
$('lv-more').onclick = () => { $('lv-panel').hidden = !$('lv-panel').hidden; if (!$('lv-panel').hidden) { say(''); $('lv-scenes').hidden = $('lv-around').hidden = true; if (innerWidth <= 900) closeRadar(); } drawPanel(); };
$('lv-unit').onclick = () => { unit = unit === 'F' ? 'C' : 'F'; store.set('unit', unit); drawPanel(); };
$('lv-gps').onclick = () => { town = visit = null; store.set('local', local = false); store.set('town', null); $('lv-found').replaceChildren(); refresh(true); };
$('lv-form').onsubmit = async e => {
  e.preventDefault();
  const q = $('lv-city').value.trim(), out = $('lv-found'); if (!q) return;
  out.textContent = 'Looking…';
  try {
    const { results = [] } = await json(`https://geocoding-api.open-meteo.com/v1/search?count=5&name=${encodeURIComponent(q)}`);
    out.replaceChildren(...results.map(r => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = [r.name, r.admin1, r.country].filter(Boolean).join(', ');
      b.onclick = () => { visit = null; store.set('local', local = false); town = { lat: r.latitude, lon: r.longitude, name: [r.name, r.admin1].filter(Boolean).join(', ') }; store.set('town', town); out.replaceChildren(); $('lv-city').value = ''; at = null; refresh(true); };
      return b;
    }));
    if (!results.length) out.textContent = 'No town by that name. Try the name without the state.';
  } catch (err) { out.textContent = err.message; }
};
// The time slider and the sun move through the real forecast. Temperature, season, clear and reset hand the scene back to you.
$('ui').addEventListener('pointerdown', e => { if (on && e.target.closest('.wg-climate,[data-act=clear],[data-act=reset]')) { stop(false); say('Live is off. You have the controls.'); } }, true);
$('ui').addEventListener('keydown', e => { if (on && /^(Arrow|Page|Home|End)/.test(e.key) && e.target.closest('.wg-climate')) stop(false); }, true);

// ---------- radar ----------
let map, dot, frames = [], cur = 0, layers = new Map(), timer = null, radarSrc = '', radarWanted = false;
const IEM = 'https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/';
const inUS = p => p.lat > 24 && p.lat < 50 && p.lon > -125.5 && p.lon < -66;
const stamp = t => new Date(t * 1000).toISOString().replace(/\D/g, '').slice(0, 12);
async function loadFrames(p = place) {
  if (inUS(p)) {
    const last = Math.floor((nowS() - 420) / 600) * 600;
    const past = Array.from({ length: 13 }, (_, i) => last - (12 - i) * 600).map(t => ({ t, url: `${IEM}ridge::USCOMP-N0Q-${stamp(t)}/{z}/{x}/{y}.png`, z: 8 }));
    let next = [];
    try {
      const m = await json('https://mesonet.agron.iastate.edu/data/gis/images/4326/hrrr/refd_1080.json'), init = Date.parse(m.model_init_utc) / 1000;
      for (let f = 30; f <= 1080; f += 30) if (init + f * 60 > last + 600) next.push({ t: init + f * 60, later: true, z: 8, url: `${IEM}hrrr::REFD-F${String(f).padStart(4, '0')}-${stamp(init)}/{z}/{x}/{y}.png` });
    } catch { /* the past still works */ }
    radarSrc = next.length ? 'Before now: NEXRAD radar. After now: the HRRR forecast, a prediction and not a measurement.' : 'The forecast radar is not answering, so this shows the past two hours only.';
    return [...past, ...next];
  }
  const m = await json('https://api.rainviewer.com/public/weather-maps.json');
  radarSrc = 'Past two hours, from RainViewer. The forecast radar only covers the mainland US.';
  return m.radar.past.map(f => ({ t: f.time, blue: true, url: `${m.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`, z: 7 }));
}
// Strength 0-1 from a radar colour: blue is faint, then green, yellow, red, purple.
function strength(r, g, b, a, blue) {
  const hi = Math.max(r, g, b), d = hi - Math.min(r, g, b);
  if (a < 40) return 0; if (d < 30) return .08;
  const h = (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  return h < 20 || h >= 345 ? .9 : h < 45 ? .74 : h < 70 ? .62 : h < 165 ? .3 + (1 - hi / 255) * .3 : h < 260 ? (blue ? .16 + (1 - hi / 255) * .55 : .17) : .98;
}
async function over(f, p) {                                           // how strong one radar picture is within a few km of you
  const size = 256 * 2 ** f.z, s = Math.sin(p.lat * Math.PI / 180);
  const x = (p.lon + 180) / 360 * size, y = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size, tx = Math.floor(x / 256), ty = Math.floor(y / 256);
  const img = new Image(); img.crossOrigin = 'anonymous'; img.src = f.url.replace('{z}', f.z).replace('{x}', tx).replace('{y}', ty);
  await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const px = g.getImageData(clamp(Math.floor(x) - tx * 256 - 4, 0, 247), clamp(Math.floor(y) - ty * 256 - 4, 0, 247), 9, 9).data;
  let sum = 0; for (let i = 0; i < px.length; i += 4) sum += strength(px[i], px[i + 1], px[i + 2], px[i + 3], f.blue);
  return { t: f.t, power: sum / 81 };
}
async function listen(p, id) {                                        // runs after the weather shows, and fills in as pictures arrive
  let list; try { list = await loadFrames(p); } catch { return; }
  const now = list.findLastIndex(f => !f.later), wanted = list.filter((f, i) => i === now || f.later), found = [];
  const queue = [...wanted];
  await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length && id === run) { const e = await over(queue.shift(), p).catch(() => null); if (e) found.push(e); } }));
  if (id !== run || !on) return;
  echoes = found; apply(false);
}
// ---------- official warnings (National Weather Service, United States) ----------
let alerts = [], told_ = new Set();
async function warnings(p, id) {
  let list = []; const us = p.lat > 17 && p.lat < 72 && (p.lon < -64 || p.lon > 144);
  if (us) try { list = (await json(`https://api.weather.gov/alerts/active?point=${p.lat.toFixed(2)},${p.lon.toFixed(2)}`)).features.map(f => ({ id: f.id, ...f.properties })).filter(a => a.status === 'Actual' && a.messageType !== 'Cancel'); } catch { if (id === run && on) drawAlerts('The National Weather Service did not answer, so warnings are not shown.'); return; }
  if (id !== run || !on) return; const order = ['Extreme', 'Severe', 'Moderate', 'Minor']; alerts = list.sort((a, b) => (order.indexOf(a.severity) + 9) % 9 - (order.indexOf(b.severity) + 9) % 9);
  drawAlerts(); drawBar(); const fresh = alerts.filter(a => !told_.has(a.id)); fresh.forEach(a => told_.add(a.id)); if (fresh.length) say(`${fresh[0].event} for your area. Tap the temperature to read it.`);
}
function drawAlerts(problem) {
  $('lv-alerts').replaceChildren(...alerts.map(a => { const d = document.createElement('details'), s = document.createElement('summary'), p = document.createElement('p'), end = Date.parse(a.ends || a.expires) / 1000; d.dataset.level = a.severity; s.textContent = a.event + (end ? `, until ${clock(end, { weekday: 'short' })}` : ''); p.textContent = [a.description, a.instruction].filter(Boolean).join('\n\n') || a.headline || ''; d.append(s, p); return d; }), ...(problem ? [Object.assign(document.createElement('small'), { textContent: problem })] : []));
}
async function openRadar(recentre) {
  if (!on || !wx) { radarWanted = true; if (!on) start(); else if (!busy) refresh(true); return; }
  $('lv-map-panel').hidden = false; if (innerWidth <= 900) $('lv-panel').hidden = $('lv-scenes').hidden = $('lv-around').hidden = true; drawBar();
  const c = [place.lat, place.lon];
  if (!map) {
    map = L.map('lv-map', { maxZoom: 10, minZoom: 3 }).setView(c, 7);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { className: 'lv-base', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> | Radar: <a href="https://mesonet.agron.iastate.edu/">IEM</a>, <a href="https://www.rainviewer.com/">RainViewer</a>' }).addTo(map);
    dot = L.marker(c, { icon: L.divIcon({ className: 'lv-dot', iconSize: [14, 14] }), interactive: false, keyboard: false }).addTo(map);
  }
  map.invalidateSize(); dot.setLatLng(c); if (recentre) map.setView(c, 7);
  try { frames = await loadFrames(); } catch (e) { frames = []; radarSrc = e.message; }
  layers.forEach(l => l.remove()); layers.clear();
  $('lv-map-note').textContent = radarSrc;
  $('lv-time').max = Math.max(0, frames.length - 1); $('lv-time').disabled = $('lv-play').disabled = !frames.length;
  syncRadar();
}
const nearest = t => frames.reduce((b, f, i) => Math.abs(f.t - t) < Math.abs(frames[b].t - t) ? i : b, 0);
const latest = () => Math.max(0, frames.findLastIndex(f => !f.later));
function layer(i) {
  const f = frames[i];
  if (!layers.has(f.url)) layers.set(f.url, L.tileLayer(f.url, { opacity: 0, maxNativeZoom: f.z, zIndex: 5, updateWhenZooming: false }).addTo(map));
  return layers.get(f.url);
}
function show(i) {
  if (!frames.length) return;
  cur = clamp(i, 0, frames.length - 1);
  const active = layer(cur); layers.forEach(l => l.setOpacity(l === active ? .75 : 0));
  if (timer) layer((cur + 1) % frames.length);                        // have the next frame ready
  if (layers.size > 14) for (const [k, l] of layers) { if (layers.size <= 14) break; if (l !== active && k !== frames[(cur + 1) % frames.length].url) { l.remove(); layers.delete(k); } }
  const f = frames[cur], when = clock(f.t, { weekday: 'short' });
  $('lv-map-title').textContent = f.later ? `Forecast for ${when}` : cur === latest() ? `Latest radar, ${when}` : `Radar at ${when}`;
  $('lv-time').value = cur; $('lv-time').setAttribute('aria-valuetext', $('lv-map-title').textContent);
}
function syncRadar() { if (!$('lv-map-panel').hidden && frames.length && !timer) show(at === null ? latest() : nearest(at)); }
function playRadar(go) {
  clearInterval(timer); timer = null; $('lv-play').textContent = go ? 'Pause' : 'Play';
  if (go) { timer = setInterval(() => show((cur + 1) % frames.length), 900); show(cur); }
}
function sceneFromRadar() { const f = frames[cur]; if (on && wx && f) { at = f.later ? f.t : null; apply(false); } }
function closeRadar() { playRadar(false); $('lv-map-panel').hidden = true; drawBar(); }
$('lv-radar').onclick = () => $('lv-map-panel').hidden ? openRadar(false) : closeRadar();
$('lv-map-close').onclick = closeRadar;
$('lv-play').onclick = () => { const go = !timer; playRadar(go); if (!go) sceneFromRadar(); };
$('lv-time').oninput = e => { playRadar(false); show(+e.target.value); };
$('lv-time').onchange = sceneFromRadar;                               // the scene follows when you let go
$('lv-back').onclick = () => { playRadar(false); if (on) goTo(null); show(latest()); };

// ---------- what is in the glass ----------
const glass = new Diorama(ctx);
// In every scene but the original valley you can zoom right down to street level, toward whatever is under the pointer or between two fingers.
const rig = ctx.cameraRig, far = { ...rig.limits }, zoom = rig.zoom.bind(rig), step = rig.update.bind(rig), eye = new ctx.THREE.Raycaster(), spot = new ctx.THREE.Vector2(), HOME = new ctx.THREE.Vector3(0, 1.7, 0), P = new ctx.THREE.Vector3();
let near = false;
const names = new Labels(ctx, $('lv-names')); names.on = store.get('names', true); let lightsOn = store.get('lights', true);
function closeUp(name) { near = name !== 'valley'; rig.limits.minRadius = near ? (name === 'jay' ? .16 : name === 'grandcanyon' ? .3 : 1.1) / (rig.fit || 1) : far.minRadius; if (!near && rig.goal.radius < far.minRadius) rig.preset('hero'); }
const lens = v => { if (ctx.camera.near !== v) { ctx.camera.near = v; ctx.camera.updateProjectionMatrix(); } };
function groundUnder() {                                              // where the line of sight meets the ground
  const i = ctx.input, box = i.el.getBoundingClientRect(), x = i.pinch ? i.pinch.cx - box.left : i.pointer.x, y = i.pinch ? i.pinch.cy - box.top : i.pointer.y;
  eye.setFromCamera(spot.set(x / box.width * 2 - 1, 1 - y / box.height * 2), ctx.camera); const { origin: o, direction: d } = eye.ray;
  for (let t = 0; t < 60; t += .04) { P.copy(o).addScaledVector(d, t); if (Math.abs(P.x) < 5.9 && Math.abs(P.z) < 3.9 && P.y < (glass.desc.over || glass.height)(P.x, P.z)) return P; if (P.y < -1) return null; }
  return null;
}
rig.zoom = t => {
  window.__wgGlow = .22 + .78 * clamp((rig.radius - .4) / 6, 0, 1);
  if (near && glass.height) { rig.limits.minRadius = (glass.name === 'jay' ? .16 : glass.name === 'grandcanyon' ? .3 : 1.1) / (rig.fit || 1); if (following) { /* stay with it */ } else if (terra && !terra.tank && t < 1) rig.goalTarget.lerp(terra.pet.pos, Math.min(1, (1 - t) * 1.6)); else if (t < 1 && rig.goal.radius > rig.limits.minRadius * 1.001) { const p = groundUnder(); if (p) { p.y += .06; rig.goalTarget.lerp(p, Math.min(1, (1 - t) * 1.15)); } } else if (t > 1) rig.goalTarget.lerp(HOME, Math.min(1, (t - 1) * .7)); }
  zoom(t);
};
let following = null, streets = null;
window.__wgWeather = () => street.weather();
const street = { snow: (x, z) => fields.snowAt(clamp(x, -5.9, 5.9), clamp(z, -3.9, 3.9)), weather: () => live() ? target : { rain: world.rainfall || 0, snow: world.snowfall || 0, storm: 0, temp: world.seaLevelTemp ?? 12 }, date: () => {   // the day and hour on show; with Live off, the middle of the season on the dial
  if (!live()) { const s = Math.floor((((world.season ?? 0) + .5) % 4 + 4) % 4); return { year: new Date().getFullYear(), month: [4, 7, 10, 1][s], day: 15, week: 3, hour: world.timeOfDay * 24 }; }
  const q = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: wx.timezone, year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(target.t * 1000).map(x => [x.type, x.value])); return { year: +q.year, month: +q.month, day: +q.day, week: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(q.weekday), hour: +q.hour + q.minute / 60 }; } };
const days = new Calendar(street); let dayClock = 0;
const tags = new Tags(ctx, $('lv-sky')), fire = new Fireworks(ctx, (x, z) => ctx.terrain.height(x, z)); const santa = new Santa(ctx, days, (...a) => fire.spark(...a)); let peopleOn = store.get('people', true), party = 0;
rig.update = t => {
  sky3.update(t); planes.update(t); if ((dayClock -= t) < 0) { dayClock = 1; days.read(); } santa.update(t); fire.update(t); if ((party -= t) < 0) { party = 1; celebrate(); tell(); }
  if (following) { const p = following.pos; if (following.gone || following.live === false || following.plane && !following.inside) { follow(null); } else { rig.goalTarget.set(p.x ?? p[0], p.y ?? p[1], p.z ?? p[2]); rig.target.lerp(rig.goalTarget, 1 - Math.exp(-t * 5)); } }
  if (!building) tides.update(t, spotKey(), live() ? target.t : null, mine(spotKey(), 'tide', null)); motion.update(t); finger.update(t); if (terra) terra.update(t);
  life.pace = mine('app', 'pace', 1); talk.on = mine('app', 'bubbles', true); if (!talk.on && talk.list.length) talk.clear(); life.tick(Math.min(t, .1)); if (!building) chatter.update(Math.min(t, .1)); talk.update(t);
  aim(t); trails.look(t); names.update(t); tags.update(t, tagList());
};
const trails = new Trails({ ctx, glass, rig, store, say, unit: () => unit, follow: q => follow(q), drawBar: () => drawBar(), closeOthers: () => { for (const i of ['lv-panel', 'lv-scenes', 'lv-around', 'lv-card', 'lv-settings', 'lv-trails']) if ($(i)) $(i).hidden = true; } });
function follow(q) { following = q; if (q?.me) rig.goal.phi = Math.min(rig.goal.phi, .72); if (q) rig.goal.radius = Math.max(rig.limits.minRadius, (q.pet ? 6.6 : q.big ? Math.max(2.6, q.big * 3.2) : q.life ? Math.min(1.7, Math.max(q.tall * 9, .42)) : q.person ? 1.3 : q.plane ? 2.6 : 1.7) / (rig.fit || 1)); const b = $('lv-follow'); if (b) { b.textContent = q ? 'Stop following' : 'Follow'; b.setAttribute('aria-pressed', !!q); } }
function tagList() {                                                  // names that float beside planes, satellites, planets and stars
  const out = []; if (!live()) return out; const night = sky3.night || 0;
  if (look.planeNames) for (const [k, p] of planes.list) if (p.inside) out.push({ key: 'p' + k, name: p.name, pos: p.pos, color: '#8fd3ff', rank: 3 - planes.far(p) / 20, thing: p });
  if (night > .15) {
    for (const o of sky3.up) if (o.seen && (o.kind === 'stations' || o.lead || o.kind === 'visual' && o.alt > (look.satNames > 1 ? 8 : 25) || look.satNames > 1 && o.kind === 'starlink' && o.alt > 35) && look.satNames > 0 || o.seen && o === tags.sat) out.push({ key: 's' + o.id, name: o.label, pos: o.pos, color: '#fff', rank: o.kind === 'stations' || o.lead ? 5 : 1, sat: o });
    if (look.planets) for (const q of sky3.planets) if (q.alt > 3) out.push({ key: q.name, name: q.name, pos: q.pos, color: '#ffd98a', rank: 4, planet: q });
    if (look.stars) for (const q of sky3.stars || []) if (q.name && q.mag < Math.min(1.3, sky3.faint) && q.alt > 6) out.push({ key: '*' + q.name, name: q.name, pos: q.pos, color: '#cfe0ff', rank: 1.6 - q.mag, star: q, bare: true });
    if (look.figures) for (const f of sky3.figures) if (f.big <= (look.lines > 1 ? 3 : 2)) out.push({ key: '#' + f.name, name: f.name, pos: f.pos, color: 'transparent', rank: f.big == 1 ? 1.2 : .4, figure: f, bare: true });
  }
  return out;
}
function tell() {                                                     // what the Times Square ticker and weather screen say
  const on = live(), h = (world.timeOfDay * 24) % 24, stamp = on ? target.t * 1000 : 0; board.temp = on ? deg(target.temp) : ''; board.extra = on ? `Humidity ${Math.round(target.hum)}%, wind ${speed(target.wind)}` : ''; board.hours = []; if (on) { const q = wx.hourly, i = q.time.findIndex(t => t > target.t); if (i >= 0) for (let k = i; k < Math.min(q.time.length, i + 10); k += 2) board.hours.push({ at: clock(q.time[k]).replace(/:\d\d/, ''), temp: deg(q.temperature_2m[k]), wet: `${q.precipitation_probability?.[k] ?? 0}% wet` }); } board.words = on ? target.words : ''; board.lines = on ? news.slice(0, 5).map(n => n.title.length > 70 ? n.title.slice(0, 68) + '…' : n.title) : [];
  board.time = () => on ? clock(target.t) : new Date(2000, 0, 1, h, h % 1 * 60).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); board.now = () => on ? new Date(new Date(at === null ? Date.now() : stamp).toLocaleString('en-US', { timeZone: wx.timezone })) : new Date();
}
function celebrate() {                                                // New Year's midnight anywhere, and the evening of July 4 in the US
  if (!live()) return; const q = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: wx.timezone, month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(target.t * 1000).map(x => [x.type, +x.value]));
  if (q.month === 1 && q.day === 1 && q.hour === 0 && q.minute < 15 || q.month === 7 && q.day === 4 && q.hour === 21 && /^America\/|Honolulu/.test(wx.timezone) && inUS(place)) fire.go(3);
}
function aim(t) {
  step(t); const c = ctx.camera, p = c.position; if (!near || !glass.height) return lens(.1);
  lens(rig.radius * (rig.fit || 1) < 7 ? .03 : .1);
  if (Math.abs(p.x) < 6.1 && Math.abs(p.z) < 4.1) { const top = glass.desc?.over || ctx.terrain.height.bind(ctx.terrain), y = top(Math.max(-5.95, Math.min(5.95, p.x)), Math.max(-3.95, Math.min(3.95, p.z))) + .12; if (p.y < y) { p.y = y; c.lookAt(rig.target); } }   // stay above ground and roofs
}
// If the phone's graphics stop, say so and start again instead of leaving a black screen.
ctx.renderer.domElement.addEventListener('webglcontextlost', () => { say('The graphics stopped. Starting again…'); const last = +sessionStorage.getItem('wg.lost') || 0; sessionStorage.setItem('wg.lost', Date.now()); if (Date.now() - last > 60000) setTimeout(() => location.reload(), 1500); else { store.set('scene', 'valley'); setTimeout(() => location.reload(), 1500); } });
// Misted glass can be wiped with a finger or the mouse, whatever tool is picked. A drag on clear glass still turns the view.
const pane = ctx.modules.glass;
if (pane?._wipeTarget) {
  const MIST = .22, misty = ray => { const h = pane._wipeTarget(ray); return h && pane._filmAt(h.k, h.u, h.v) > MIST ? h : null; }, own = ctx.input.handlers.find(h => h.name === 'glass');
  ctx.input.addHandler({ ...own, name: 'glass-hand', priority: 45, tools: ['hand'], hitTest: p => { const h = misty(p.ray); return h ? { distance: h.t, k: h.k, u: h.u, v: h.v } : null; } });
}
// One finger on the glass plays with the animals; two fingers, the right button, or a drag that starts beside the box turn the view.
const finger = new Finger(ctx, pane); let play = store.get('play', true); const petting = () => play && (!!terra || WATER.has(glass.name)) && !building;
ctx.input.addHandler({ name: 'finger', priority: 44, tools: ['hand'], cursor: 'pointer', activeCursor: 'pointer',
  hitTest: p => { if (!petting()) return null; finger.sea = terra ? terra.sea ?? null : .1; finger.floor = terra ? (x, z) => terra.floor(x, z) : (x, z) => ctx.terrain.height(x, z); return finger.read(p.ray); },
  onDown: h => { finger.press(h); return true; }, onMove: p => finger.move(finger.read(p.ray)), onCancel: () => finger.drop(),
  onUp: () => { if (!finger.down || !finger.lift()) return; ctx.audio?.play?.('pop', { volume: .05, pitch: .45 }); if (terra?.pet.mood === 'sleep') say('It is asleep. It will look up when the lights come on.'); else if (finger.banging) (terra?.pet || koi())?.startle?.(); } });
let scene = store.get('scene', 'valley'), size = store.get('size', 'area'), sceneRun = 0, building = false, sceneNote = '', stage = '', told = false;
let still = null;
let posed = false;                                                     // the camera was placed for one scene
// ---------- the plant garden
const outside_ = () => { if (!on || !wx) return null; const h = wx.hourly, i = h.time.findIndex(t => t > nowS()), l = i < 0 ? [] : h.time.map((_, k) => k).slice(i, i + 48), mean = k => l.reduce((s, j) => s + h[k][j], 0) / l.length; return { now: { t: wx.current.temperature_2m, h: wx.current.relative_humidity_2m }, later: l.length ? { t: mean('temperature_2m'), h: mean('relative_humidity_2m') } : null }; };
Object.defineProperty(ctx, 'temp', { get: () => street.weather().temp }); const life = ctx.life = new Life(ctx), talk = ctx.talk = new Talk(ctx); let quoted = 0;
/** a visitor says something about what just happened */
life.quote = (list, near) => { if (!talk.on || nowS() - quoted < 14) return; const p = near(); if (!p) return; quoted = nowS(); talk.say(() => p.live === false ? null : [p.x ?? p[0], (p.y ?? p[1]) + .07, p.z ?? p[2]], list[Math.floor(Math.random() * list.length)]); };
const chatter = new Chatter({ talk, due: () => plants.due(), garden: () => inGarden(), pace: () => life.pace, open: id => plantCard(id), env: q => { const o = outside_()?.now, c = on && wx ? wx.current : null; return { air: plants.airOf(q.p.room), deg, out: o ? { t: o.t, rain: (c?.rain || c?.precipitation || 0) > 0 && !(c?.snowfall > 0), snow: c?.snowfall > 0 } : null, hour: new Date().getHours(), light_: plants.lit(q.p), light: plants.lightly(plants.logOf(q.id)) }; } });
const inGarden = () => glass?.name === 'garden' ? glass.group?.userData.garden : null;
function plantCard(id) { const c = plants.card(id); if (!c) return; if (innerWidth <= 900) { $('lv-plants').hidden = true; drawBar(); } info(c.name, c.lines); $('lv-card-body').append(c.row); }
plants.setup({ outside: outside_, deg, isF: () => unit === 'F', say, garden: inGarden, watered: (ids, light) => chatter.watered(ids.map(String), light), card: plantCard, fly: id => { const s = inGarden()?.spots.get(String(id)); if (s) { flyTo({ x: s.x, y: s.y + s.h * 1.2, z: s.z }); rig.goal.radius = Math.max(2.4, s.r * 9) / (rig.fit || 1); rig.goal.phi = 1.22; } } });
$('lv-plants-open').onclick = () => { const h = $('lv-plants').hidden = !$('lv-plants').hidden; if (!h) { $('lv-scenes').hidden = $('lv-panel').hidden = $('lv-around').hidden = true; if (innerWidth <= 900) { closeRadar(); card(null, null); } } drawBar(); drawScenes(); plants.draw(); };
$('lv-bar').addEventListener('click', e => { if (e.target.closest('button')?.id !== 'lv-plants-open' && !$('lv-plants').hidden) { $('lv-plants').hidden = true; drawBar(); } }, true); $('lv-plants-close').onclick = () => { $('lv-plants').hidden = true; drawBar(); };
let gardenTick = 0; setInterval(async () => { if (!document.hidden && inGarden() && (!plants.mine() || ++gardenTick % 10 === 0)) { const was = plants.mine(); await plants.loadPlants(true); if (plants.mine() && !was && inGarden() && !building) showScene('garden'); else plants.draw(); } }, 3e4);
$('lv-feed').onclick = () => { const q = koi(), s = finger.on ? finger.spot : []; if (q) say(q.feed(s[0], s[2])); };
// Long rain lifts the lake in the original valley. The other scenes have boats, beaches, houses and paths set for one height, so their water stays there.
{ let rise = world.waterRise || 0; Object.defineProperty(world, 'waterRise', { configurable: true, enumerable: true, get: () => scene === 'valley' && (glass.name || 'valley') === 'valley' ? rise : 0, set: v => { rise = v; } }); }
Object.assign(SCENES, NESTS, { hamsters: ['Hamster house', hamsters] }, WORLD, PARKS, WONDERS, MONUMENTS, DEEP, { truman: ['The show town', truman] }, HUNT, { spy: ['I spy', spy], wizstation: ['Wizard station', station], wizalley: ['Crooked alley', alley], northpole: ['North Pole', north], arena: ['Roman arena', arena] });
const NEEDS = { ...WANTS, ...PARK_NEEDS, ...WONDER_NEEDS, ...MONUMENT_NEEDS, ...DEEP_NEEDS, ...HUNT_NEEDS, wizstation: ['crowd'], wizalley: ['crowd'], northpole: ['crowd', 'farm'], truman: ['city', 'crowd'], ants: ['wild'], lake: ['ocean'], room: ['room', 'house', 'wild'], garden: ['house', 'pond', 'wild', 'koi'], pond: ['pond', 'wild', 'koi'], farm: ['farm', 'homes', 'cars', 'service'], city: ['city', 'crowd', 'cars', 'service'], canyon: ['crowd'], times: ['city', 'crowd', 'service'], tokyo: ['tokyo', 'city', 'crowd', 'koi', 'service'], bay: ['boats', 'homes', 'cars', 'service'], island: ['sea', 'boats', 'crowd', 'ocean', 'school'], freshwater: ['fresh', 'pond'], saltwater: ['salt', 'school', 'pond'] };   // the real models each scene waits for
function hold() {                                                     // keep the last picture up until the new ground can be drawn
  still?.remove(); const c = ctx.renderer.domElement, s = document.createElement('canvas'); s.width = c.width; s.height = c.height; s.className = 'lv-still';
  try { ctx.post.render(0, ctx.time, ctx.world); s.getContext('2d').drawImage(c, 0, 0); } catch { return; } c.after(s); still = s;
}
function release() { const s = still; still = null; if (s) { s.style.opacity = 0; setTimeout(() => s.remove(), 500); } }
let seasonBefore = null;   // Jay Peak is shown in winter; the season you had comes back when you leave
/** the scene the settings and the buttons go by: Paris is built like an area, but it is a scene of its own */
const key = () => scene === 'area' && visit?.of in REAL ? visit.of : scene;
/** a famous place built from the real map, close by, in its streets, or from far above */
function realView(k, how = REAL[k] || 'area') { visit = { ...MAPS[k], of: k, style: k, local: undefined }; at = null; const p = showScene('area', how); if (on) refresh(true); return p; }
/** a place someone typed that lies next to one we know looks like it */
const styleFor = v => { if (v.style !== undefined) return; v.style = Object.keys(STYLES).find(k => { const p = MAPS[k]; return Math.hypot((p.lat - v.lat) * 111, (p.lon - v.lon) * 111 * Math.cos(p.lat * Math.PI / 180)) < ({ amazon: 900, paris: 6, venice: 3, times: 9, tokyo: 12, giza: 3, cape: 1.5 }[k] || 0); }) || null; };
async function showScene(name, how = size) {
  if (name in REAL) return realView(name); if (name !== 'area' && visit?.of) { visit = null; at = null; if (on) refresh(true); }
  if (name === 'area' && visit) { styleFor(visit); if (visit.of) { const c = STYLES[visit.of]?.at?.[how], p = MAPS[visit.of]; Object.assign(visit, { lat: c?.[0] ?? p.lat, lon: c?.[1] ?? p.lon, name: c?.[2] || p.name }); } }
  const winter = name === 'jay' || name === 'area' && visit?.of === 'jay'; if (winter && seasonBefore === null && !live()) { seasonBefore = world.seasonTarget ?? world.season; world.seasonTarget = 3; } else if (!winter && seasonBefore !== null) { if (!live()) world.seasonTarget = seasonBefore; seasonBefore = null; }
  finger.drop(); talk.clear(); life.hush();
  const id = ++sceneRun; building = true; scene = name; standing = ''; if (on && away() !== (place?.local ? place : null)) { at = null; refresh(true); } size = how; sceneNote = ''; stage = name === 'area' ? (visit ? `Going to ${visit.name}…` : 'Finding your area…') : 'Changing the scene…'; closeUp(name); drawScenes();
  try {
    if (name === 'valley') { forget(); streets = null; glass.valley(); }
    else if (name === 'area') {
      const wood = loadTrees(), p = visit || town || (track.at && { ...ahead(), name: 'Your location' }) || (on && !place?.local && place) || await whereAmI(), desc = (builtFor = p, await Promise.all([loadPeople(ctx.THREE), loadModels(ctx.THREE, 'homes'), loadModels(ctx.THREE, 'cars'), loadModels(ctx.THREE, 'service'), visit?.style === 'venice' && loadGondola(ctx.THREE)]), await myArea(p, how, ctx.quality, t => { if (id === sceneRun) { stage = t; drawScenes(); } }));
      await wood; if (id !== sceneRun) return; if (visit) visit.auto = false; how = size = desc.size;
      await track.mine(); if (id !== sceneRun) return;   // before the scene is built: no waiting between show and ready, or a frame is drawn in between and every graphics program is prepared one by one while the page stands still
      forget(); hold(); glass.show(desc); lights(); populate(desc); people(desc); home = p; sceneNote = `${p.name}: ${desc.note}`; stage = visit ? `Putting ${visit.name} in the glass…` : 'Putting your area in the glass…'; drawScenes();
    } else { await Promise.all([loadPeople(ctx.THREE), !HOMES[name] && loadTrees(), loadEarth(ctx.THREE, name), name === 'garden' && plants.loadPlants(), name === 'jay' && loadJay(ctx.THREE), loadPark(name), name === 'ants' && loadAnts(), name === 'serengeti' && loadBeasts(ctx.THREE), name === 'arena' && loadTeam(ctx.THREE), name === 'hawaii' && loadWhale(ctx.THREE), name === 'lake' && loadMoose(ctx.THREE), name === 'venice' && loadGondola(ctx.THREE), ...(NEEDS[name] || []).map(f => loadModels(ctx.THREE, f)), new Promise(r => setTimeout(r, 30))]); if (id !== sceneRun) return; forget(); hold(); useLayout(name); glass.show(SCENES[name][1]()); if (HOMES[name]) moveIn(name); else { populate(glass.desc); if (glass.desc.indoor) shelter(); } }
    if (name !== 'valley') { await glass.ready(() => { if (id === sceneRun) requestAnimationFrame(() => requestAnimationFrame(release)); }); if (id !== sceneRun) return; drawBar(); if (streets && !terra) streets.open = true; const v = glass.desc?.view; if (v) { Object.assign(rig.goal, { theta: v.theta, phi: v.phi, radius: v.radius }); rig.goalTarget.set(...v.target); posed = true; } else if (posed && !terra) { posed = false; rig.preset('hero'); } if (terra) { drawBar(); if (!terra.tank) rig.preset('hero'); $('lv-scenes').hidden = true; $('lv-terra').hidden = true; drawCare(); } }
    { const v = mine(key(), 'view'); if (v) { Object.assign(rig.goal, { theta: v.theta, phi: v.phi, radius: v.radius }); rig.goalTarget.set(...v.at); posed = true; } }
    if (name === 'area') { names.set([...glass.desc.places, ...glass.desc.streets], glass.desc.index); tellStories(home, glass.desc); gossip(home); }
    if (name === 'garden') { plants.draw(); } store.set('scene', key()); if (!visit?.of) store.set('size', how);
    if (live()) settle(1);
  } catch (e) {
    if (id !== sceneRun) return;
    console.error(e); scene = glass.name; $('lv-scenes').hidden = false;
    sceneNote = e.name === 'TimeoutError' || e instanceof TypeError ? 'The map could not be loaded. Check the internet and try again.' : e.message.replace('or pick a town', 'or turn on Live and pick a town');
  } finally { if (id === sceneRun) { if (still) setTimeout(release, 100); building = false; drawScenes(); } }
}
// ---------- names: find one, tap one ----------
function lights() { const o = glass.group?.children.find(c => c.name === 'holiday'); if (o) o.visible = lightsOn; }
let home = null;
if (wg) Object.assign(wg, { me: () => me, shops: () => shops, track, cars: () => glass.cars || [], ticks: () => glass.tickers });
/** you on the map, and the garage's working doors */
function people(desc) {
  const w = () => { const q = street.weather(), t = street.date(); return { rain: q.rain, snow: q.snow, storm: q.storm > .3, temp: q.temp, month: t.month - 1, night: ctx.uniforms.uNight.value > .55, north: (home?.lat ?? 45) > 0, deep: fields.snowAt(0, 0) }; }; if (!visit && !town) track.start();
  me = desc.size && new Me(glass, desc, track, { weather: w, snow: street.snow, edge, camera: () => ctx.camera });
  if (replay) { me.track = replay.fake; me.hooks.edge = null; trail = replay.trail(glass, desc, glass.group); }
  shops = (desc.shops || []).map(s => new Shop(glass, desc, s, { snow: street.snow, hour: () => street.date().hour, weekday: () => street.date().week, temp: () => street.weather().temp ?? 12, mine: () => me?.home?.shop === s && me.state === 'busy' }));
}
/** the middle of the next map: a little ahead of you while driving, so there is road to show */
function ahead() { const a = track.at; if (track.mode !== 'drive' || track.heading === undefined) return { lat: a.lat, lon: a.lon }; const h = track.heading * Math.PI / 180, far = { block: 45, area: 160, town: 620 }[size] || 0; return { lat: a.lat + Math.cos(h) * far / 111320, lon: a.lon + Math.sin(h) * far / 111320 / Math.cos(a.lat * Math.PI / 180) }; }
/** the spot on the ground under a tap, as latitude and longitude */
function groundAt(ray) { const y = glass.height(0, 0), t = (y - ray.origin.y) / ray.direction.y, b = glass.desc.index.hit(ray.origin, ray.direction), x = b ? (b.box[0] + b.box[2]) / 2 : ray.origin.x + ray.direction.x * t, z = b ? (b.box[1] + b.box[3]) / 2 : ray.origin.z + ray.direction.z * t, f = glass.desc.toGlass; if (!(b || t > 0) || Math.abs(x) > 5.9 || Math.abs(z) > 3.9) return null; let lat = home.lat, lon = home.lon; for (let i = 0; i < 6; i++) { const [a, b] = f(lat, lon), [c] = f(lat, lon + .001), [, d] = f(lat + .001, lon); lon += (x - a) / (c - a) * .001; lat += (z - b) / (d - b) * .001; } return { lat, lon }; }
let picking = null, parkedFor = 0;
// ---------- family, sounds and the day played back ----------
const family = new Family(track), sounds = new Sounds(ctx, { place: () => {
  const c = rig.target, r = rig.radius, by = (p, reach) => p ? clamp(1 - (Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) + r * .55) / reach, 0, 1) : 0, g = glass.name, w = street.weather(), named = (n, reach) => Math.max(0, ...(glass.cars || []).filter(q => q.name === n && q.live).map(q => by(q.pos, reach))), s = shops[0];
  return { name: g, frog: terra?.set?.who, night: ctx.uniforms.uNight.value > .5, warm: w.temp ?? 12, rain: w.rain || 0, ice: fields.lakeFrozen > .5, winter: (m => m > 9 || m < 3)(window.__wgMonth ?? new Date().getMonth()), busy: !!s?.bays?.some(b => b.state === 'work'), barking: me?.group.visible && me.hound?.visible && /arking/.test(me.pet3.say),
    near: k => k === 'shop' ? s ? by({ x: s.w.x, y: s.w.floor, z: s.w.z }, 3.4) : 0 : k === 'truck' ? s?.rig && !['away', 'work'].includes(s.rig.state) ? by(s.rig.cab.getWorldPosition(new ctx.THREE.Vector3()), 3) : 0 : k === 'dog' ? by(me?.pet3?.pos, 3.5) : k === 'guns' ? w.temp < -2 ? named('Snow gun', 2.2) : 0 : k === 'cat' ? named('Groomer', 2) : k === 'lift' ? Math.max(named('Aerial Tram', 3), clamp(1 - r / 5, 0, 1) * .7) : 0 };
} }); sounds.on = store.get('sounds', true);
const motion = new Motion(ctx, ctx.THREE, { opt: (k, usual) => mine('app', k, usual), height: (x, z) => scene !== 'valley' && glass.over ? glass.over(x, z) : ctx.terrain.height(x, z), water: (x, z) => scene !== 'valley' && glass.wetAt ? glass.wetAt(x, z) : ctx.terrain.height(x, z) < .1, tank: () => !!terra, busy: () => !!building || !!glass.desc?.inside && scene !== 'valley', cold: () => (street.weather().temp ?? 12) < 1.5, heard: (k, v) => sounds.moved(k, v) });
const tides = new Tides(), ambient = new Ambient(sounds), spotKey = () => scene === 'area' ? visit?.of || 'area' : scene;
let replay = null, trail = null, kept = null; if (wg) Object.assign(wg, { tides, ambient, motion, family, sounds, replay: () => replay, terra: () => terra });
setInterval(() => { if (!document.hidden) { sounds.update(.15); if (!building) ambient.update(.15, { ...sounds.h.place(), name: spotKey(), wave: tides.now?.wave, wind: live() ? target.wind : 12, mist: live() ? target.hum > 95 : false, close: clamp(1.25 - rig.radius / 26, 0, 1) }); if (replay && me?.live && !building) stepReplay(.15); } }, 150);
setInterval(() => { note(track); family.tick().then(() => { if (glass.name === 'area' && me?.live && !building && family.able && !replay) family.draw(glass, glass.desc, me.hooks); }); }, 3000);
async function playDay(list) {
  const q = reach(list), wide = Math.max(q.wide / 12, q.tall / 8); kept = { on, tod: world.timeOfDay, size, visit }; replay = new Replay(list, track); on = false; $('lv-panel').hidden = true; visit = { lat: q.lat, lon: q.lon, name: 'Your day', auto: false }; ownSize = null; await showScene('area', wide < 17 ? 'block' : wide < 45 ? 'area' : 'town');
  if (!replay) return; if (scene !== 'area') return endDay(); say(`Your day in ${Math.round(replay.long)} seconds. Tap Stop to end it.`); $('lv-stopday').hidden = false; await me?.ready; if (me && replay) follow(me);
}
function stepReplay(dt) { replay.step(dt); trail?.(); const d = new Date(replay.now * 1000); world.dayCycle = false; world.timeOfDay = (d.getHours() + d.getMinutes() / 60) / 24; $('lv-stopday').textContent = `${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · ${me?.words || ''} · Stop`; if (replay.done) endDay(); }
function endDay() { if (!replay) return; replay = trail = null; $('lv-stopday').hidden = true; const b = kept; kept = null; visit = b.visit; world.timeOfDay = b.tod; follow(null); if (b.on) start(); showScene('area', b.size); }
{ const b = document.createElement('button'); b.type = 'button'; b.id = 'lv-stopday'; b.hidden = true; b.onclick = endDay; $('live').append(b); }
// a drive shows the whole town; some seconds after parking the map goes back to the size you had chosen
setInterval(() => { if (!ownSize || document.hidden) return; if (track.mode === 'drive' || me?.state === 'drive') { parkedFor = 0; return; } if (++parkedFor < 5 || visit || town || building) return; parkedFor = 0; const k = ownSize, back = following?.me; ownSize = null; if (scene !== 'area') { size = k; return; } showScene('area', k).then(() => { if (back && me) follow(me); }); }, 4000);
/** you reached the edge of the glass: move the map along. In a car a block goes by in seconds, so the town is shown until you stop. */
function edge(who, soon) { if (visit || town || building || scene !== 'area' || performance.now() - recentred < (soon ? 30000 : 12000)) return; recentred = performance.now(); const back = following?.me; if (track.mode === 'drive' && size !== 'town') { ownSize = size; size = 'town'; } showScene('area', size).then(() => { if (back && me) follow(me); }); }
function populate(desc) { family.clear(); me = null; shops = []; if (glass.name !== 'area') track.stop(); if (desc.inside) { streets = null; fields.cleared = null; return; } streets = new Streets(glass, desc, street); streets.on = peopleOn; }
let before = null, outside = () => {};
const hideWildlife = () => { const g = ctx.modules.life?.group; if (!g) return () => {}; g.visible = false; return () => { g.visible = true; }; };   // no fireflies, birds or blowing leaves in there
const HOMES = { terrarium: Terrarium, desert: Desert, spiders: SpiderTank, scorpions: ScorpionTank, snakes: SnakeTank, frogs: FrogTank, freshwater: Freshwater, saltwater: Saltwater };
const ROWS = ['bask', 'air', 'hum', 'food', 'water'], LABELS = [['lv-l-bask', 'Basking spot', 'Water'], ['lv-l-air', 'Air', 'Cleanliness'], ['lv-l-hum', 'Humidity', 'Salt'], ['lv-l-heat', 'Heat lamp', 'Heater'], ['lv-l-keep', 'Keep humidity at', 'Salt'], ['lv-uvb', 'UV light', 'Moonlight']];   // what the Care panel calls things: in a terrarium, in an aquarium
function moveIn(name) {
  streets = null; before = Object.fromEntries(['season', 'timeOfDay', 'humidity', 'tempOffset', 'dayCycle'].map(k => [k, world[k]])); clouds.clear(); fog?.clear?.(); fields.clear(); sky3.indoors = true; outside = hideWildlife();
  terra = new HOMES[name](ctx, glass, { saved: store.get(name, null), save: v => store.set(name, { ...v }), now: () => Date.now() }); ctx.terra = terra; closeRadar(); $('lv-panel').hidden = $('lv-around').hidden = true;
  const c = terra.care, tank = !!c.tank; if (tank) c.humid ||= [0, 100]; $('lv-terra').setAttribute('aria-label', tank ? 'Aquarium care' : 'Terrarium care'); for (const [id, a, b] of LABELS) $(id).textContent = tank ? b : a; $('lv-flakes').hidden = $('lv-change').hidden = !tank; $('lv-flakes').textContent = c.food || 'Fish food'; $('lv-hum').closest('label').hidden = tank && c.dials.length < 2; for (const n of ROWS) $('lv-g-' + n).hidden = false;
  $('lv-decor').hidden = !tank; $('lv-decor').replaceChildren(...Object.entries(terra.decor || {}).map(([k, name]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.dataset.decor = k; b.onclick = () => { terra.toggle(k); terra.keep(); drawCare(); }; return b; }));
  [$('lv-heat').min, $('lv-heat').max] = c.heat; [$('lv-hum').min, $('lv-hum').max] = c.humid; $('lv-hopper').hidden = $('lv-bowl').hidden = !c.bowl; $('lv-mist').hidden = !!c.bowl; $('lv-cricket').hidden = $('lv-worm').hidden = !!c.noInsects; if (c.noHopper) $('lv-hopper').hidden = true; $('lv-mouse').hidden = !c.mouse; $('lv-g-food').hidden = !!c.noFood; $('lv-tap').hidden = !c.tap; if (tank) for (const id of ['lv-cricket', 'lv-worm', 'lv-hopper', 'lv-mouse', 'lv-mist', 'lv-bowl']) $(id).hidden = true;
  const who = $('lv-who'); who.replaceChildren(...Object.entries(terra.residents || {}).map(([k, r]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = r.name; b.dataset.who = k; b.onclick = () => { if (terra.set.who === k) return; follow(null); $('lv-watch').textContent = 'Follow'; terra.swap(k); drawCare(); }; return b; })); who.hidden = !terra.residents; drawBar();
}
$('lv-flakes').onclick = () => { say(terra?.feed() || ''); drawCare(); }; $('lv-change').onclick = () => { terra?.change?.(); say('Some of the old water is out and fresh water is in.'); drawCare(); };
for (const [id, by] of [['lv-fewer', -1], ['lv-another', 1]]) $(id).onclick = () => { if (!terra?.settle) return; follow(null); $('lv-watch').textContent = 'Follow'; terra.settle(terra.many + by); drawCare(); };
$('lv-tap').onclick = () => { terra?.pet.startle?.(); drawCare(); };
$('lv-finger').onclick = () => { play = !play; store.set('play', play); finger.drop(); drawBar(); say(play ? 'Tap or slide on the glass and the animals come to you. Two fingers turn the view.' : 'One finger turns the view again.'); };
function moveOut() { terra.keep(); terra = ctx.terra = null; sky3.indoors = false; outside(); Object.assign(world, before); $('lv-terra').hidden = true; drawBar(); if (on && wx) apply(true); }
function drawCare() {
  if (!terra) return; const t = terra, s = t.set, c = t.care, bar = (id, v, lo, hi, a, b, text) => { const e = $(id); e.style.setProperty('--at', `${clamp((v - lo) / (hi - lo), 0, 1) * 100}%`); e.style.setProperty('--a', `${(a - lo) / (hi - lo) * 100}%`); e.style.setProperty('--b', `${(b - lo) / (hi - lo) * 100}%`); e.lastElementChild.textContent = text; e.classList.toggle('is-off', v < a || v > b); };
  $('lv-pet').textContent = t.pet.words; const day = t.glow > .5, hr = new Date().getHours(); if (t.gauges) { const rows = t.gauges(deg); for (const n of ROWS) $('lv-g-' + n).hidden = !rows.some(r => r[0] === n); for (const [n, , ...r] of rows) bar('lv-g-' + n, ...r); for (const b of $('lv-decor').children) b.setAttribute('aria-pressed', t.shown(b.dataset.decor)); } else { bar('lv-g-bask', t.bask, 15, 48, ...c.bask[day ? 0 : 1], deg(t.bask)); bar('lv-g-air', t.air, 15, 48, ...c.air[day ? 0 : 1], deg(t.air)); bar('lv-g-hum', t.hum, 0, 100, ...c.hum, `${Math.round(t.hum)}%`); bar('lv-g-food', 100 - s.hunger, 0, 100, 30, 100, s.hunger < 9 ? 'Full' : s.hunger > 70 ? 'Hungry' : 'Fine'); bar('lv-g-water', 100 - s.thirst, 0, 100, 30, 100, s.thirst < 15 ? 'Full' : s.thirst > 70 ? 'Thirsty' : 'Fine'); }
  for (const b of $('lv-who').children) b.setAttribute('aria-pressed', b.dataset.who === s.who); $('lv-many').hidden = !t.settle; if (t.settle) { $('lv-count').textContent = t.many; $('lv-fewer').disabled = t.many <= 1; $('lv-another').disabled = t.many >= t.limit; }
  for (const b of $('lv-lamp').children) b.setAttribute('aria-pressed', b.dataset.v === s.lamp); $('lv-uvb').setAttribute('aria-pressed', s.uvb); $('lv-heat').value = s.heat; $('lv-heat-now').textContent = deg(s.heat); $('lv-hum').value = s.humid; $('lv-hum-now').textContent = t.gauges ? `${s.humid} g/L` : `${s.humid}%`;
  $('lv-care-note').textContent = c.note(s, day, s.lamp === 'on' && (hr > 20 || hr < 6)) || (s.eaten ? `${s.eaten} eaten so far.` : '');
}
$('lv-care').onclick = () => { $('lv-terra').hidden = !$('lv-terra').hidden; $('lv-scenes').hidden = true; if (innerWidth <= 900) card(null, null); drawBar(); drawScenes(); drawCare(); };
for (const [id, kind] of [['lv-cricket', 'cricket'], ['lv-worm', 'worm'], ['lv-hopper', 'hopper'], ['lv-mouse', 'mouse']]) $(id).onclick = () => { if (terra) say(!terra.feed(kind) ? 'That is plenty of food for now.' : terra.lit || terra.care.mouse || terra.care.night ? '' : 'It is asleep. It will eat when the lights come on.'); drawCare(); };
$('lv-mist').onclick = () => { terra?.spritz(6); drawCare(); }; $('lv-bowl').onclick = () => { terra?.pour?.(); drawCare(); }; for (const b of $('lv-lamp').children) b.onclick = () => { terra.set.lamp = b.dataset.v; terra.keep(); drawCare(); };
$('lv-uvb').onclick = () => { terra.set.uvb = !terra.set.uvb; terra.keep(); drawCare(); }; $('lv-heat').oninput = e => { terra.set.heat = +e.target.value; drawCare(); }; $('lv-hum').oninput = e => { terra.set.humid = +e.target.value; drawCare(); };
$('lv-watch').onclick = () => { follow(following ? null : terra.pet); $('lv-watch').textContent = following ? 'Stop following' : 'Follow'; if (innerWidth <= 900) { $('lv-terra').hidden = true; drawBar(); } };
setInterval(() => { if (terra && !$('lv-terra').hidden && !document.hidden) drawCare(); }, 700); window.addEventListener('pagehide', () => terra?.keep());
function shelter() { indoor = true; before = Object.fromEntries(['season', 'timeOfDay', 'humidity', 'tempOffset', 'dayCycle'].map(k => [k, world[k]])); clouds.clear(); fog?.clear?.(); fields.clear(); world.dayCycle = false; sky3.indoors = true; outside = hideWildlife(); drawBar(); }
function comeOut() { indoor = false; sky3.indoors = false; outside(); Object.assign(world, before); drawBar(); if (on && wx) apply(true); }
function forget() { ctx.folks = []; if (terra) moveOut(); if (indoor) comeOut(); fields.cleared = null; follow(null); names.set([]); $('lv-card').hidden = true; $('lv-find').value = ''; $('lv-hits').replaceChildren(); }
function flyTo(p) {
  const zoomed = { block: 4.5, area: 3, town: 2.4 }[glass.desc.size] || 4.5; rig.goalTarget.set(p.x, p.y, p.z); rig.goal.radius = Math.min(rig.goal.radius, zoomed / (rig.fit || 1));
}
const length = v => unit === 'F' ? `${Math.round(v * 3.281)} ft` : `${Math.round(v)} m`;
let cardRun = 0;
async function card(p, b = p?.block) {
  follow(null); tags.picked = null;
  const id = ++cardRun, body = $('lv-card-body'), line = text => { const n = document.createElement('p'); n.textContent = text; body.append(n); return n; }; if (!p && !b) { $('lv-card').hidden = true; names.picked = null; return; }
  if (innerWidth <= 900) { $('lv-scenes').hidden = $('lv-panel').hidden = $('lv-around').hidden = true; closeRadar(); drawScenes(); }
  names.picked = p && !p.quiet ? p : null; $('lv-card').hidden = false; $('lv-card-name').textContent = p?.name || (b.shed ? 'Shed or garage' : b.house ? 'House' : 'Building'); body.replaceChildren();
  if (p?.kind || p?.street) line(p.kind || 'Street'); const where = p?.street ? null : line(p?.address || 'Looking up the address…');
  if (p?.phone || p?.web) {
    const row = document.createElement('div'); row.className = 'lv-picks'; const link = (href, text) => row.append(Object.assign(document.createElement('a'), { href, textContent: text, target: '_blank', rel: 'noopener noreferrer' }));
    const digits = String(p.phone || '').replace(/[^\d+]/g, ''); if (digits.length > 6) link('tel:' + digits, digits.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '($1) $2-$3'));
    try { const u = new URL(p.web); if (/^https?:$/.test(u.protocol)) { [...u.searchParams.keys()].forEach(k => /^utm_|clid$/.test(k) && u.searchParams.delete(k)); link(u.href, u.hostname.replace(/^www\./, '')); } } catch { /* no usable web address */ }
    if (row.children.length) body.append(row);
  }
  if (p?.news) { line('In the news'); body.append(newsList(p.news)); }
  if (p?.story) tellOne(p.story, body, id);
  if (b) line([b.tall && `About ${length(b.tall)} tall`, b.whole && b.m2 && `${unit === 'F' ? `${(Math.round(b.m2 * 10.764 / 10) * 10).toLocaleString()} sq ft` : `${Math.round(b.m2)} m²`} on the ground`].filter(Boolean).join(', '));
  const others = (b?.places || []).filter(q => q !== p); if (others.length) { line(p ? 'Also here' : 'Listed here'); const box = document.createElement('div'); box.className = 'lv-picks'; box.append(...others.slice(0, 12).map(q => { const n = document.createElement('button'); n.type = 'button'; n.textContent = q.name; n.onclick = () => card(q, b); return n; })); body.append(box); if (others.length > 12) line(`and ${others.length - 12} more`); }
  if (where && !p?.address) try {
    const list = await glass.desc.addresses(); if (id !== cardRun) return; const x = b ? (b.box[0] + b.box[2]) / 2 : p.x, z = b ? (b.box[1] + b.box[3]) / 2 : p.z; let best = null;
    for (const [X, Z, text] of list) { const d = Math.hypot(X - x, Z - z) - (b && glass.desc.index.at(X, Z) === b ? 99 : 0); if (d < 22 * glass.desc.unit && (!best || d < best.d)) best = { d, text }; } where.textContent = best?.text || 'No address on the map'; if (best && !p && b?.house) $('lv-card-name').textContent = best.text, where.textContent = 'House';
  } catch { if (id === cardRun) where.textContent = 'The address could not be loaded.'; }
}
{ // a quick tap that does not move picks what is under it; drags and pinches are left alone
  const el = ctx.renderer.domElement, down = new Map(); let start = null;
  el.addEventListener('pointerdown', e => { down.set(e.pointerId, 1); start = down.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; });
  window.addEventListener('pointercancel', e => { down.delete(e.pointerId); start = null; });
  window.addEventListener('pointerup', e => {
    if (!down.delete(e.pointerId) || !start) return; const s = start; start = null;
    if (sheet.spent() || Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8 || performance.now() - s.t > 450 || building || ctx.input.tool !== 'hand') return;
    const r = el.getBoundingClientRect(); eye.setFromCamera(spot.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), ctx.camera);
    if (picking && glass.name === 'area') { const q = groundAt(eye.ray); if (!q) return void say('That is outside the map. Tap a spot inside the glass.'); const f = picking; picking = null; return void f(q); }
    const tag = tags.under(e.clientX, e.clientY, tagList()); if (tag) return void about(tag); const area = glass.name === 'area', label = area && names.under(e.clientX, e.clientY); if (label) return void card(label);
    const film = pane?._wipeTarget?.(eye.ray); if (film && pane._filmAt(film.k, film.u, film.v) > .22) return;   // that tap wiped the glass
    const thing = touch(e.clientX, e.clientY); if (thing) return void about(thing); if (!area) return void card(null, null);
    const b = glass.desc.index.hit(eye.ray.origin, eye.ray.direction), best = b?.places?.find(q => !q.quiet); card(best || null, b);
  });
}
$('lv-card-close').onclick = () => card(null, null);
$('lv-names-on').onclick = () => { names.on = !names.on; store.set('names', names.on); drawScenes(); };
$('lv-lights-on').onclick = () => { lightsOn = !lightsOn; store.set('lights', lightsOn); lights(); drawScenes(); };
$('lv-find').oninput = () => {
  const q = $('lv-find').value.trim().toLowerCase(), out = $('lv-hits'); if (q.length < 2 || glass.name !== 'area') return out.replaceChildren();
  const hits = [...glass.desc.places, ...glass.desc.streets].map(p => { const n = p.name.toLowerCase(), i = n.indexOf(q); return [p, i === 0 ? 3 : i > 0 && /\W/.test(n[i - 1]) ? 2 : i > 0 ? 1 : (p.kind || '').toLowerCase().includes(q) ? .5 : 0]; }).filter(h => h[1]).sort((a, b) => b[1] - a[1] || b[0].rank - a[0].rank).slice(0, 7);
  out.replaceChildren(...hits.map(([p]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = p.name + (p.street ? '' : p.kind ? `, ${p.kind.toLowerCase()}` : ''); b.onclick = () => { if (p.street) [p.x, p.y, p.z] = p.spots.reduce((a, c) => Math.hypot(c[0], c[2]) < Math.hypot(a[0], a[2]) ? c : a); $('lv-scenes').hidden = true; flyTo(p); card(p); drawScenes(); }; return b; }));
  if (!hits.length) out.textContent = 'Nothing by that name in this view. Try a bigger area.';
};
// ---------- things that move, and the sky ----------
/** What a finger landed on: a plane, someone on the street, a car, or a light in the sky. */
function touch(x, y) {
  const c = ctx.camera, tall = innerHeight / (2 * Math.tan(c.fov * Math.PI / 360)); let best = null; const test = (thing, pos, least, big, make) => { const s = tags.spot(pos); if (!s) return; const d = Math.hypot(s[0] - x, s[1] - y), far = c.position.distanceTo(P.set(...(Array.isArray(pos) ? pos : [pos.x, pos.y, pos.z]))), px = big * tall / far; if (px < 4 || d > Math.max(least, px * .75)) return; if (!best || d < best.d) best = { d, pos, make, thing }; };
  if (terra?.things) { for (const q of terra.things) test(q, q.pos, 14, q.big, () => ({ thing: q })); return best?.make() || null; } if (terra) { test(terra.pet, terra.pet.pos, 60, 2.4, () => ({ thing: terra.pet })); return best?.make() || null; } for (const p of planes.list.values()) if (p.inside && planes.group.visible) test(p, p.pos, 22, .34, () => ({ thing: p })); if (santa.live) test(santa, santa.pos, 30, 1.4, () => ({ thing: santa })); if (best) return best.make();
  for (const m of family.people) test(m, m.pos, 16, 2.2 * m.s, () => ({ thing: m })); if (me) for (const p of me.targets()) test(p, p.pos, 16, 2.2 * me.s, () => ({ thing: p })); if (streets) for (const p of streets.targets()) if (!p.q) test(p, p.pos, 10, p.person ? streets.H : 6 * streets.desc.unit, () => ({ thing: p })); for (const f of ctx.folks || []) if (f.throng.sets[0]?.o.parent?.visible) for (const q of f.list) if (q.seen && q.life && !q.tap) test(q, q.pos, 11, q.tall * 1.1, () => ({ thing: q })); for (const q of glass.cars || []) if (q.live && (!q.part || (q.part === 'works' ? look.works : shown(glass, q.part)))) test(q, q.pos, 10, q.big || Math.max(4.6 * glass.desc.unit, .055), () => ({ thing: q }));
  if (best) { const p = best.pos; if (!glass.desc?.index?.hidden([p.x, p.y + .01, p.z], c.position)) return best.make(); best = null; }
  if (live() && sky3.night > .15) { for (const o of sky3.up) if (o.seen) test(o, o.pos, 13, 1, () => ({ sat: o })); for (const q of sky3.planets) if (q.alt > 0) test(q, q.pos, 14, 1, () => ({ planet: q })); if (best) return best.make(); if (glass.name === 'area' && glass.desc.index.hit(eye.ray.origin, eye.ray.direction)) return null; for (const q of sky3.stars || []) if (q.name && q.alt > 0 && q.mag < Math.min(3.2, sky3.faint)) test(q, q.pos, 11, 1, () => ({ star: q })); }
  return best?.make() || null;
}
const miles = km => unit === 'F' ? `${km < 16 ? (km * .621).toFixed(1) : Math.round(km * .621).toLocaleString()} miles` : `${km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString()} km`;
function info(name, lines, q) {                                       // the same card, for things that are not buildings
  const id = ++cardRun, body = $('lv-card-body'); follow(null); names.picked = null; if (innerWidth <= 900) { $('lv-scenes').hidden = $('lv-panel').hidden = $('lv-around').hidden = true; closeRadar(); drawScenes(); }
  $('lv-card').hidden = false; $('lv-card-name').textContent = name; const text = t => Object.assign(document.createElement('p'), { textContent: t }), box = document.createElement('div'); box.append(...lines.filter(Boolean).map(text)); body.replaceChildren(box);
  if (q) { const b = document.createElement('button'), row = document.createElement('div'); row.className = 'lv-picks'; b.id = 'lv-follow'; b.type = 'button'; b.onclick = () => follow(following ? null : q); row.append(b); if (q.trail && !q.plane) { const w = document.createElement('button'); w.type = 'button'; w.textContent = 'Plan a way here'; w.onclick = () => trails.planTo(q.trail); row.append(w); } body.append(row); follow(null); }
  return { id, set: list => { if (id === cardRun) box.replaceChildren(...list.filter(Boolean).map(text)); } };
}
/** one of the little people: who they are, how they feel, and what you can do with them */
function lifeCard(q) {
  const home = q.of, L = q.life; ctx.audio?.play?.('pop', { volume: .05, pitch: 1.6 }); if (!q.busy) home.meet(q, 'hello'); const a = home.about(q), c = info(a.name, a.lines, q), body = $('lv-card-body'), bars = document.createElement('div'), row = document.createElement('div'); bars.className = 'lv-needs'; row.className = 'lv-picks';
  const cells = a.needs.map(([n]) => { const e = document.createElement('span'), i = document.createElement('i'); e.textContent = n; e.append(i); bars.append(e); return i; }), fill = () => home.about(q).needs.forEach(([, v], i) => { cells[i].style.setProperty('--v', `${Math.round(v * 100)}%`); cells[i].style.setProperty('--c', v > .55 ? '#7fc98a' : v > .28 ? '#ffd07a' : '#ff8a6b'); }); fill();
  for (const [k, t] of [['joke', 'Tell a joke'], ['snack', 'Hot drink'], ['dance', 'Dance']]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => { home.meet(q, k); c.set(home.about(q).lines); fill(); }; row.append(b); } body.insertBefore(bars, body.children[1] || null); body.append(row);
  const beat = setInterval(() => { if (c.id !== cardRun || $('lv-card').hidden || !ctx.folks?.includes(home)) return clearInterval(beat); c.set(home.about(q).lines); fill(); }, 700); void L;
}
function meCard() { const say = () => [me?.words, track.error || `GPS is good to about ${unit === 'F' ? `${Math.round(track.acc * 3.281)} ft` : `${Math.round(track.acc)} m`}.`, me?.state === 'busy' ? 'You are really here. What you are doing is made up.' : ''], c = info('You', say(), me), tick = setInterval(() => { if (c.id !== cardRun || $('lv-card').hidden || !me) return clearInterval(tick); c.set(say()); }, 1000); }
function about(t) {
  tags.picked = t.key || null; tags.sat = t.sat || null; const p = t.thing;
  if (p?.plane) {
    tags.picked = 'p' + p.info.hex; planeCard(p); return;
  }
  if (p?.friend) { const ago = () => [p.words, `${p.friend} is sharing this place. Heard from ${p.seen < 20 ? 'just now' : `${Math.round(p.seen / 60) || 1} min ago`}.`]; info(p.friend, ago(), p); return; } if (p?.me) return void meCard(); if (p && p === me?.pet3) { const say = () => [p.words], c = info(p.name, say(), p), tick = setInterval(() => { if (c.id !== cardRun || $('lv-card').hidden) return clearInterval(tick); c.set(say()); }, 1000); return; }
  if (p?.pet) { const say = () => [p.words, `${deg(p.warm || 25)} where it is sitting`, p.fact, terra?.set.eaten ? `${terra.set.eaten} insects eaten so far` : ''], c = info(p.name, say(), p), tick = setInterval(() => { if (c.id !== cardRun || !terra) return clearInterval(tick); c.set(say()); }, 1000); return; }
  if (p?.life && !p.tap) return void lifeCard(p); if (p?.q?.life) return void lifeCard(p.q);
  if (p?.person) { p.hop = 1.4; ctx.audio?.play?.('pop', { volume: .06, pitch: 2 }); return void info(p.say, ['Made up, like everyone on the street.'], p); }
  if (p?.tap && !p.say) { p.tap(); if (p.quiet) return; ctx.audio?.play?.('pop', { volume: .05, pitch: .8 }); }
  if (p?.say && p.still) { p.tap?.(); if (p.tap) ctx.audio?.play?.('pop', { volume: .05, pitch: .8 }); const c = info(p.name, p.say()), b = p.tap && setInterval(() => { if (c.id !== cardRun || $('lv-card').hidden || !glass.cars.includes(p)) return clearInterval(b); c.set(p.say()); }, 1000); return; }
  if (p?.plant) return plantCard(p.plant); if (p?.ride) return void info(p.name, [p.say, roads.about(p)], p); if (p) return void info(p.name || 'Car', [p.fact || roads.about(p) || (p.kindName ? 'Made up, not a real boat.' : 'Made up, not real traffic.')], p);
  if (t.sat) return void satCard(t.sat);
  const q = t.planet || t.star || t.figure; info(q.name, [t.planet ? 'Planet' : t.star ? 'Star' : `Constellation${q.english && q.english !== q.name ? `: ${q.english}` : ''}`, `${Math.round(q.alt)}° up in the ${astro.compass(q.dir ? astro.bearing(q.dir) : q.az)}`, t.planet && 'Shown where it really is. Planets do not twinkle like stars do.']);
}
const feet = m => unit === 'F' ? `${(Math.round(m * 3.281 / 100) * 100).toLocaleString()} ft` : `${(Math.round(m / 50) * 50).toLocaleString()} m`, tidy = s => (s || '').toLowerCase().replace(/(^|[\s/(-])\w/g, c => c.toUpperCase());
/** a card of facts that keeps itself up to date: rows() gives [label, value] pairs, more is what stands under it */
function facts(name, rows, q, more) {
  const c = info(name, [], q), box = $('lv-card-body').firstChild, dl = document.createElement('dl'), foot = document.createElement('div'); dl.className = 'lv-facts'; box.append(dl, foot); const draw = () => { const l = rows().filter(r => r && r[1]); if (l.length !== dl.children.length / 2) dl.replaceChildren(...l.flatMap(() => [document.createElement('dt'), document.createElement('dd')])); l.forEach(([k, v], i) => { const a = dl.children[i * 2], b = dl.children[i * 2 + 1]; if (a.textContent !== k) a.textContent = k; if (b.textContent !== v) b.textContent = v; }); };
  draw(); const tick = setInterval(() => { if (c.id !== cardRun || $('lv-card').hidden) return clearInterval(tick); draw(); }, 1000); return { id: c.id, draw, foot, top: n => box.prepend(n), live: () => c.id === cardRun };
}
const SQUAWK = { 7500: 'Hijack signal', 7600: 'Lost its radio', 7700: 'Emergency' }, SORT = { A1: 'Light aircraft', A2: 'Small aircraft', A3: 'Airliner', A4: 'Large airliner', A5: 'Heavy wide-body', A6: 'High performance', A7: 'Helicopter', B1: 'Glider', B2: 'Balloon or airship', B4: 'Ultralight', B6: 'Drone' };
function planeCard(p) {
  const f = () => p.frame || {}, rows = () => { if (p.gone) return [['Now', 'It has landed or flown out of range']]; const q = p.info, r = p.route, left = r ? 6371 * Math.acos(clamp(Math.sin(q.lat * .0174533) * Math.sin(r.to.lat * .0174533) + Math.cos(q.lat * .0174533) * Math.cos(r.to.lat * .0174533) * Math.cos((r.to.lon - q.lon) * .0174533), -1, 1)) : 0, min = r && p.v > .03 ? left / p.v / 60 : 0, up = Math.round(Math.abs(p.climb) * 196.85 / 100) * 100;
    return [['From', r && `${r.from.city} (${r.from.code})`], ['To', r && `${r.to.city} (${r.to.code})`], ['Still to go', r && left < 12 && p.m < 900 ? 'Landing now' : r && `${miles(left)}${min ? `, about ${min < 60 ? `${Math.round(min)} min` : `${Math.floor(min / 60)} hr ${Math.round(min % 60)} min`}` : ''}`], ['Aircraft', f().type ? `${f().manufacturer} ${f().type}` : q.desc ? tidy(q.desc) : q.t], ['Kind', SORT[q.category]], ['Built', q.year], ['Registration', q.r], ['Owner', f().registered_owner || (q.ownOp && tidy(q.ownOp))], ['Registered in', f().registered_owner_country_name], ['Flight', p.call], ['Height', `${feet(p.m)}${p.climb > 1.5 ? ', climbing' : p.climb < -1.5 ? ', coming down' : ', level'}${up >= 200 ? ` ${unit === 'F' ? `${up.toLocaleString()} ft` : `${Math.round(up / 3.281)} m`} a minute` : ''}`], ['Cleared to', p.m > 1500 && q.nav_altitude_mcp && Math.abs(q.nav_altitude_mcp * .3048 - p.m) > 200 && feet(q.nav_altitude_mcp * .3048)], ['Ground speed', speed(p.v * 3600)], ['Flying', astro.compass(p.track * 57.2958)], ['From you', `${miles(planes.far(p))} ${astro.compass(Math.atan2(p.e, p.n) * 57.2958)}`], ['Signal', SQUAWK[q.squawk]]]; };
  const c = facts(p.name, rows, p); c.foot.append(Object.assign(document.createElement('small'), { textContent: 'Position from adsb.fi. The route comes from the flight number and can be out of date; the time left is an estimate.' }));
  planes.route(p).then(() => { if (c.live()) { $('lv-card-name').textContent = p.name; c.draw(); } });
  planes.airframe(p).then(a => { if (!c.live()) return; c.draw(); const u = a?.url_photo_thumbnail; if (!/^https:\/\/(www\.|image\.)?airport-data\.com\//.test(u || '')) return; const i = Object.assign(document.createElement('img'), { className: 'lv-photo', alt: `Photo of ${p.info.r || 'this aircraft'}`, referrerPolicy: 'no-referrer' }); i.onerror = () => i.remove(); i.src = u; c.top(i); c.foot.append(Object.assign(document.createElement('small'), { textContent: ` Photo of this very aircraft: airport-data.com.` })); });
}
const OWNERS = { US: 'United States', ISS: 'International partners', CIS: 'Russia', PRC: 'China', JPN: 'Japan', ESA: 'European Space Agency', FR: 'France', UK: 'United Kingdom', IND: 'India', CA: 'Canada', GER: 'Germany', IT: 'Italy', ISRA: 'Israel', SKOR: 'South Korea', EUME: 'EUMETSAT', EUTE: 'Eutelsat', SES: 'SES', BRAZ: 'Brazil', AUS: 'Australia', SPN: 'Spain', TURK: 'Turkey', UAE: 'United Arab Emirates', UKR: 'Ukraine', ARGN: 'Argentina', FRIT: 'France and Italy' }, SITES = { AFETR: 'Cape Canaveral, Florida', KSCUT: 'Uchinoura, Japan', AFWTR: 'Vandenberg, California', TYMSC: 'Baikonur, Kazakhstan', PLMSC: 'Plesetsk, Russia', FRGUI: 'Kourou, French Guiana', TANSC: 'Tanegashima, Japan', JSC: 'Jiuquan, China', TAISC: 'Taiyuan, China', XICLF: 'Xichang, China', WSC: 'Wenchang, China', SRILR: 'Sriharikota, India', VOSTO: 'Vostochny, Russia', WLPIS: 'Wallops Island, Virginia', RLLB: 'Mahia, New Zealand', SVOBO: 'Svobodny, Russia', DLS: 'Dombarovsky, Russia', SEAL: 'Sea Launch, Pacific Ocean', YAVNE: 'Palmachim, Israel', SNMLP: 'San Marco, Kenya', ERAS: 'a plane over the ocean' };
function satCard(o) {
  let rec = {}, pass = 'Working it out…', asked = 'Asking CelesTrak, up to half a minute…'; const what = () => o.label === 'Space Station' ? 'Space station with a crew on board' : o.kind === 'stations' ? 'China’s space station, with a crew on board' : o.kind === 'starlink' ? o.lead || o.train ? 'New Starlink internet satellite, still climbing' : 'Starlink internet satellite' : rec.OBJECT_TYPE === 'R/B' || o.label.startsWith('Rocket') ? 'Used rocket, still going around the Earth' : 'Satellite', born = () => rec.LAUNCH_DATE ? new Date(rec.LAUNCH_DATE + 'T12:00Z') : null;
  const rows = () => { const ms = skyTime(), p = astro.fly(o, ms), r = Math.hypot(...p), v = Math.sqrt(398600.4 * (2 / r - 1 / (o.a * 6378.135))), lat = Math.asin(p[2] / r) * 57.2958, lon = ((Math.atan2(p[1], p[0]) * 57.2958 - astro.siderealTime(ms)) % 360 + 540) % 360 - 180, round = 1440 / o.turns, b = born(), years = b && (Date.now() - b) / 31557.6e6;
    return [['What it is', what()], ['Belongs to', OWNERS[rec.OWNER] || rec.OWNER], ['Launched', b ? `${b.toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' })}${years > 1 ? `, ${Math.floor(years)} year${years >= 2 ? 's' : ''} ago` : ''}` : o.id.slice(0, 4)], ['From', SITES[rec.LAUNCH_SITE]], ['Size', rec.RCS > 0 && rec.OBJECT_TYPE ? rec.RCS > 20 ? 'Very large' : rec.RCS > 1 ? 'Large, bigger than a car door' : rec.RCS > .1 ? 'Small, like a table' : 'Tiny' : ''], ['State', { '+': 'Working', '-': 'Not working', P: 'Partly working', B: 'Spare', S: 'Spare', X: 'Mission extended', D: 'Fell back to Earth' }[rec.OPS_STATUS_CODE]], ['Height', miles(astro.height(p))], ['Speed', speed(v * 3600)], ['Once around', `${Math.round(round)} min, ${o.turns.toFixed(1)} times a day`], ['Now above', `${Math.abs(lat).toFixed(1)}° ${lat < 0 ? 'south' : 'north'}, ${Math.abs(lon).toFixed(1)}° ${lon < 0 ? 'west' : 'east'}`], ['From you', o.dir && o.alt > 0 ? `${miles(o.far)}, ${Math.round(o.alt)}° up in the ${astro.compass(astro.bearing(o.dir))}` : 'Below the horizon'], ['In sunlight', o.dir ? o.lit ? 'Yes, which is why you can see it' : 'No, it is in the Earth’s shadow' : ''], ['Next good view', pass], ['Catalog number', rec.NORAD_CAT_ID && String(rec.NORAD_CAT_ID)], ['Owner and launch', asked]]; };
  const c = facts(o.label, rows); c.foot.append(Object.assign(document.createElement('small'), { textContent: 'Orbit and records from CelesTrak. The size is how big it looks to radar.' }));
  fetch('/api/satellite?id=' + encodeURIComponent(o.id)).then(r => r.ok ? r.json() : Promise.reject()).then(r => { rec = r; asked = ''; if (c.live()) c.draw(); }).catch(() => { asked = 'CelesTrak did not answer. Tap again later.'; if (c.live()) c.draw(); });
  setTimeout(() => { const from = skyTime() + 15 * 6e4; let now = null, best = null; for (let t = from; t < from + 72 * 36e5; t += 60000) { if (astro.look(astro.sun(t).at, t, place)[0] > -6) { if (now) break; t += 3e5; continue; } const s = astro.watcher(t, place)(astro.fly(o, t)); if (s.alt > 12 && s.sunlit) { now ||= t; if (!best || s.alt > best.alt) best = { alt: s.alt, t, from: astro.compass(astro.bearing(s.dir)) }; } else if (now) break; } pass = best ? `${clock(now / 1000, { weekday: 'short' })}, up to ${Math.round(best.alt)}° in the ${best.from}` : 'None in the next 3 nights'; if (c.live()) c.draw(); }, 60);
}
async function tellOne(title, body, id) {
  const p = document.createElement('p'); p.textContent = 'Loading the story…'; body.append(p);
  try { const s = await story(title); if (id !== cardRun) return; p.textContent = s.text; if (s.image) { const i = document.createElement('img'); i.src = s.image; i.alt = ''; i.referrerPolicy = 'no-referrer'; p.before(i); } const a = Object.assign(document.createElement('a'), { href: s.link, textContent: 'Read more on Wikipedia', target: '_blank', rel: 'noopener noreferrer' }), row = document.createElement('div'); row.className = 'lv-picks'; row.append(a); p.after(row); } catch { if (id === cardRun) p.textContent = 'The story could not be loaded.'; }
}
async function tellStories(p, desc) {                                 // places here that have a Wikipedia article
  let list; try { list = await stories(p, Math.min(9000, desc.across * .62 + 1100)); } catch { return; } if (glass.desc !== desc) return; const key = s => s.toLowerCase().replace(/,.*|\(.*|[^a-z0-9]/g, ''), extra = [];
  for (const s of list) { const [x, z] = desc.toGlass(s.lat, s.lon); if (Math.abs(x) > 5.8 || Math.abs(z) > 3.8) continue; const k = key(s.title), same = desc.places.find(q => key(q.name) === k && Math.hypot(q.x - x, q.z - z) < 400 * desc.unit); if (same) { same.story = s.title; same.rank += .4; continue; } if (extra.length > 60) continue; const b = desc.index.at(x, z); extra.push({ name: s.title.replace(/, [A-Z][^,]*$|\s*\(.*\)$/g, ''), story: s.title, kind: 'Local story', group: 'learn', rank: 1.05, x, z, y: desc.top(x, z) + Math.max(1.5 * desc.unit, .03), block: b, quiet: false }); }
  if (extra.length) { desc.places.push(...extra); desc.places.sort((a, b) => b.rank - a.rank); names.set([...desc.places, ...desc.streets], desc.index); pin(); }
}
// ---------- the Nearby panel ----------
let newsFor = '', newsAt = 0, news = [], shakes = [], newsNote = '', townName = '', passList = null, passFor = 0;
async function gossip(p) {
  const k = p.lat.toFixed(2) + p.lon.toFixed(2); if (k === newsFor && nowS() - newsAt < 900) return pin(); if (k !== newsFor) { news = []; shakes = []; townName = ''; } newsFor = k; newsAt = nowS(); newsNote = 'Looking for headlines…'; drawAround();
  try { const name = await townOf(p); if (k !== newsFor) return; townName = name; const [n, q] = await Promise.all([name ? headlines(name) : [], quakes(p).catch(() => [])]); if (k !== newsFor) return; news = n; shakes = q; newsNote = n.length ? '' : name ? `No recent headlines for ${name}.` : 'No town found near here.'; } catch { if (k === newsFor) { newsNote = 'The news could not be loaded.'; newsAt = 0; } } pin(); drawAround();
}
function pin() { if (glass.name === 'area' && glass.desc?.places) { pinNews(news, glass.desc.places, glass.desc.streets, townName); for (const p of [...glass.desc.places, ...glass.desc.streets]) if (p.news && !p.told) { p.told = true; p.rank += 1.5; } names.retag(); } }
const ago = t => { const m = (nowS() - t) / 60; return m < 60 ? `${Math.max(1, Math.round(m))} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : m < 2160 ? 'Yesterday' : `${Math.round(m / 1440)} days ago`; };
function item(title, detail, go, href) { const n = document.createElement(href ? 'a' : 'button'); if (href) Object.assign(n, { href, target: '_blank', rel: 'noopener noreferrer' }); else { n.type = 'button'; n.onclick = go; } n.append(Object.assign(document.createElement('span'), { textContent: title }), Object.assign(document.createElement('em'), { textContent: detail })); return n; }
const safe = u => /^https?:\/\//.test(u) ? u : '#';
function newsList(list) { const d = document.createElement('div'); d.className = 'lv-list'; d.append(...list.map(a => item(a.title, [a.from, a.when && ago(a.when)].filter(Boolean).join(', '), null, safe(a.link)))); return d; }
function drawAround() {
  $('lv-planes-on').setAttribute('aria-pressed', planes.on); $('lv-stars-on').setAttribute('aria-pressed', look.stars); $('lv-lines-on').setAttribute('aria-pressed', look.lines > 0); $('lv-people-on').setAttribute('aria-pressed', peopleOn); if ($('lv-around').hidden) return;
  const above = [...planes.list.values()].filter(p => p.inside).sort((a, b) => planes.far(a) - planes.far(b)), c = sky3.count, night = sky3.night || 0;
  $('lv-planes').replaceChildren(...above.slice(0, 6).map(p => item(p.name, `${miles(planes.far(p))} ${astro.compass(Math.atan2(p.e, p.n) * 57.2958)}`, () => { if (!p.gone) { $('lv-around').hidden = true; drawBar(); about({ thing: p }); if (near) follow(p); } })));
  $('lv-skynote').textContent = !live() ? 'Turn on Live to see real planes, stars and satellites.' : [at !== null ? 'Planes show only for right now, not for later hours.' : !planes.on ? '' : planes.note || (above.length ? '' : 'No planes close by at the moment.'), sky3.sats.some(o => o.kind === 'starlink') ? `${c.above} Starlink satellites are above you${c.above ? night > .1 ? `, ${c.lit} of them in sunlight${sky3.faint < 5.2 ? ', though too faint to spot by eye from here' : ''}.` : '. It is too bright to see them.' : '.'}` : ''].filter(Boolean).join(' ');
  if (live() && sky3.moon) { const m = sky3.moon, dusk = (() => { let t = skyTime(); for (let i = 0; i < 96 && astro.look(astro.sun(t).at, t, place)[0] > -7; i++) t += 9e5; return t; })(), out = astro.planets(dusk).map(q => ({ ...q, s: astro.look(q.at, dusk, place) })).filter(q => q.s[0] > 8 && q.name !== 'Mercury').map(q => `${q.name} in the ${astro.compass(q.s[1])}`); $('lv-moon').textContent = `${m.name}, ${Math.round(m.lit * 100)}% lit${sky3.moonAt[0] > 0 ? `, ${Math.round(sky3.moonAt[0])}° up in the ${astro.compass(sky3.moonAt[1])}` : ', below the horizon'}. ${out.length ? `At dark: ${out.join(', ')}.` : 'No bright planets up at dark.'}${sky3.glow != null ? ` ${sky3.glow < .15 ? 'You are under a truly dark sky' : sky3.glow < 2 ? 'You are under a dark country sky' : sky3.glow < 6 ? 'Nearby towns light up some of your sky' : sky3.glow < 10 ? 'You are under a bright suburban sky' : 'You are under a bright city sky'}${night > .5 && sky3.visible ? `, with about ${sky3.visible < 100 ? sky3.visible : Math.round(sky3.visible / 50) * 50} stars bright enough to see` : ''}.` : ''}`; } else $('lv-moon').textContent = 'Needs Live.';
  if (live() && (!passList || Date.now() - passFor > 18e5) && passList !== 'busy') { passList = 'busy'; passFor = Date.now(); const spot = place; sky3.passes(Date.now()).then(l => { if (place !== spot) return; passList = l; drawAround(); }).catch(() => { passList = []; }); }
  $('lv-passes').replaceChildren(...(!live() ? [] : Array.isArray(passList) ? passList.length ? passList.map(p => { const w = wx.hourly, i = clamp(Math.round((p.best / 1000 - w.time[0]) / HOUR), 0, w.time.length - 1), cloud = w.cloud_cover[i]; return item(p.name, `${dayWord(p.start / 1000)}${clock(p.start / 1000)}, ${Math.max(1, Math.round((p.end - p.start) / 6e4))} min, from the ${astro.compass(p.rise)}, up to ${Math.round(p.high)}°${cloud > 70 ? ', likely cloudy' : ''}`, () => { goTo(p.start / 1000 + 20); $('lv-around').hidden = true; tags.picked = 's' + p.o.id; tags.sat = p.o; drawBar(); say(`${p.name} at ${clock(p.start / 1000)}, coming from the ${astro.compass(p.rise)}.`); }); }) : [Object.assign(document.createElement('p'), { textContent: 'No bright satellite passes in the next 24 hours.' })] : [Object.assign(document.createElement('p'), { textContent: 'Working out satellite passes…' })]));
  for (const b of SEE.children) b.setAttribute('aria-pressed', isForced(b.dataset.k)); const now = days.now.filter(k => !isForced(k)).map(k => EVENTS[k][0]); $('lv-season').textContent = now.length ? `Happening now: ${now.join(', ')}.` : 'Nothing special right now. Tap one to see it anyway.';
  $('lv-news-title').textContent = townName ? `News around ${townName}` : 'Local news'; const box = $('lv-news'); box.replaceChildren(...(newsNote ? [Object.assign(document.createElement('p'), { textContent: newsNote })] : []), ...newsList(news.filter(a => !a.place)).children, ...shakes.map(q => item(`Earthquake, magnitude ${q.mag.toFixed(1)}`, `${q.where}, ${ago(q.when)}. Tap to feel it.`, () => rig.shake(clamp((q.mag - 1) / 4, .2, 1.4))))); for (const a of news.filter(a => a.place)) box.prepend(item(a.title, `On the map at ${a.place.name}`, () => { const p = a.place; if (p.street) [p.x, p.y, p.z] = p.spots[0]; flyTo(p); $('lv-around').hidden = true; card(p); drawBar(); }));
}
$('lv-near').onclick = () => { const h = $('lv-around').hidden = !$('lv-around').hidden; if (!h) { say(''); $('lv-panel').hidden = $('lv-scenes').hidden = true; if (innerWidth <= 900) { closeRadar(); card(null, null); } if (place || town) gossip(place || town); else if (!newsNote) newsNote = 'Turn on Live or pick My area first.'; } drawBar(); drawScenes(); drawAround(); };
$('lv-planes-on').onclick = () => { planes.on = !planes.on; store.set('planes', planes.on); drawAround(); };
$('lv-stars-on').onclick = () => { setLook('stars', !look.stars); drawAround(); };
$('lv-lines-on').onclick = () => { setLook('lines', look.lines ? 0 : 1); setLook('figures', look.lines > 0); drawAround(); };
$('lv-people-on').onclick = () => { peopleOn = !peopleOn; if (streets) { streets.on = peopleOn; if (streets.group) streets.group.visible = peopleOn; } store.set('people', peopleOn); drawAround(); };
const SEE = document.createElement('div'); SEE.className = 'lv-picks'; $('lv-season').after(SEE);
for (const k in EVENTS) { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: EVENTS[k][0] }); b.dataset.k = k; b.onclick = () => showEvent(isForced(k) ? null : k); SEE.append(b); }
function showEvent(k) {                                               // try one out of season, and look at it
  force(k); days.read(); drawAround(); if (!k) return; if (k !== 'santa' && !(streets?.open && streets.group)) return void ($('lv-season').textContent = 'Pick Block, Neighborhood or City under Scene to see this one.'); if (k !== 'santa' && !peopleOn) $('lv-people-on').click();
  $('lv-around').hidden = true; drawBar(); if (k === 'santa') { santa.wait = 0; card(null, null); rig.preset?.('hero'); return; }
  setTimeout(() => {
    if (!isForced(k) || !streets?.open) return; const big = ['plow', 'icecream', 'school', 'trash', 'utility'].includes(k), near = Math.max(rig.limits.minRadius * (rig.fit || 1), Math.min(3.4, .5 + (big ? 26 : 16) * glass.desc.unit)), dir = P.copy(ctx.camera.position).sub(rig.target).normalize().toArray(), inner = p => Math.abs(p.x) < 5 && Math.abs(p.z) < 3.2, trees = [...(glass.desc.heroes || []), ...(glass.desc.trees || [])], blocked = p => { let n = glass.desc.index?.hidden([p.x, p.y + .02, p.z], { x: p.x + dir[0] * near, y: p.y + dir[1] * near, z: p.z + dir[2] * near }) ? 9 : 0; for (const [x, z, h] of trees) { const t = clamp((x - p.x) * dir[0] + (z - p.z) * dir[2], 0, near) / (1 - dir[1] ** 2 || 1); if (t <= near && Math.hypot(p.x + dir[0] * t - x, p.z + dir[2] * t - z) < h * .42 && dir[1] * t < h) n++; } return n; }, best = (l, at) => l.map(q => [blocked(at(q)), q]).sort((a, b) => a[0] - b[0])[0]?.[1];
    const all = [...streets.targets()].filter(p => (p.when === k || p.key === k) && inner(p.pos)), thing = best(all, p => p.pos), yards = streets.season.yards.map(y => ({ x: y[0], y: glass.height(y[0], y[1]), z: y[1] })).filter(inner), spot = thing?.pos || best(yards, p => p); if (!spot) return void say('Nothing in view just yet. Look around for it.');
    if (thing) about({ thing }); else card(null, null); rig.goalTarget.set(spot.x, spot.y, spot.z); rig.goal.radius = near / (rig.fit || 1); if (thing?.ride || thing?.kind === 'walk') follow(thing);
  }, 1400);
}
$('lv-fire').onclick = () => { fire.go(25); $('lv-around').hidden = true; drawBar(); };
setInterval(() => { if (!$('lv-around').hidden && !document.hidden && !$('lv-around').matches(':hover, :focus-within')) drawAround(); }, 5000);
// ---------- go anywhere ----------
let goRun = 0;
$('lv-go').onsubmit = async e => {
  e.preventDefault(); const q = $('lv-where').value.trim(), out = $('lv-spots'), id = ++goRun; if (!q) return; out.textContent = 'Looking…';
  try {
    const ask = async url => { const r = await fetch(url, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error(); return r.json(); };
    // Wikipedia knows which places are famous; the map search knows every street, shop and address.
    const [wiki, map] = await Promise.allSettled([ask(`https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&generator=prefixsearch&gpslimit=4&redirects=1&prop=coordinates%7Cdescription&coprop=type%7Cdim%7Cglobe&gpssearch=${encodeURIComponent(q)}`), ask(`https://photon.komoot.io/api/?limit=8&lang=en&q=${encodeURIComponent(q)}`)]);
    if (id !== goRun) return; if (map.status === 'rejected' && wiki.status === 'rejected') throw new Error();
    const plain = t => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), sizeOf = m => m > 1100 ? 'town' : m > 260 ? 'area' : 'block';
    const famous = (wiki.value?.query?.pages || []).sort((x, y) => x.index - y.index).filter(t => t.coordinates?.[0] && (t.coordinates[0].globe || 'earth') === 'earth' && (t.index === 1 || plain(t.title) === plain(q))).slice(0, 2).map(t => { const c = t.coordinates[0]; return { lat: c.lat, lon: c.lon, name: t.title, label: [t.title, t.description].filter(Boolean).join(': '), how: /city|adm|country|state/.test(c.type || '') ? 'area' : /isle|mountain|waterbody|glacier/.test(c.type || '') || /\b(island|atoll|archipelago|mountain|volcano|lake|canyon|national park|bay|bridge)\b/i.test((t.description || '').split(/ (in|of|on|near) /)[0]) ? 'town' : 'block' }; });
    const mapped = (map.value?.features || []).map(f => {
      const t = f.properties, [lon, lat] = f.geometry.coordinates, name = t.name || [t.housenumber, t.street].filter(Boolean).join(' ') || t.city, label = [...new Set([name, t.name && t.housenumber ? `${t.housenumber} ${t.street || ''}`.trim() : '', t.city, t.state, t.country].filter(Boolean))].join(', '), x = t.extent;
      const wide = x ? Math.max((x[2] - x[0]) * 111320 * Math.cos(lat * Math.PI / 180), (x[1] - x[3]) * 110540) : 0;
      return { lat, lon, name, label, how: /place|boundary/.test(t.osm_key) && !/^(island|islet|square)$/.test(t.osm_value) ? 'area' : sizeOf(wide) };
    }).filter(m => !famous.some(w => plain(w.name) === plain(m.name || '') && Math.hypot(w.lat - m.lat, w.lon - m.lon) < .02));
    const seen = new Set(), spots = [...famous, ...mapped].filter(s => s.name && Math.abs(s.lat) < 80 && !seen.has(s.label) && seen.add(s.label)).slice(0, 6);
    out.replaceChildren(...spots.map(s => { const b = document.createElement('button'); b.type = 'button'; b.textContent = s.label; b.onclick = () => { visit = { lat: s.lat, lon: s.lon, name: s.name, auto: true }; at = null; out.replaceChildren(); $('lv-where').value = ''; showScene('area', s.how); if (on) refresh(true); }; return b; }));
    if (!spots.length) out.textContent = 'Nothing found. Check the spelling, or add the city or country.';
  } catch { if (id === goRun) out.textContent = 'The place search did not answer. Try again in a minute.'; }
};
/** scenes that are not a place on the map: three distances to look from instead */
function standAt(k) {
  const v = glass.desc?.view || { theta: .3, phi: 1.2, radius: 16, target: [0, 1.4, 0] }, c = glass.desc?.closeUp, pet = terra?.pet?.pos, q = k === 'whole' ? { theta: .38, phi: 1.13, radius: 21.5, target: [0, 1.7, 0] } : k === 'middle' ? { ...v, radius: Math.min(v.radius, 14.5) } : c || (pet ? { theta: v.theta, phi: 1.2, radius: 5.4, target: pet.toArray() } : { ...v, radius: v.radius * .48 });
  follow(null); if ($('lv-watch')) $('lv-watch').textContent = 'Follow'; standing = k; Object.assign(rig.goal, { theta: q.theta, phi: q.phi, radius: q.radius }); rig.goalTarget.set(...q.target); posed = true; drawScenes();
}
let standing = '';
/** the scene list, sorted. A scene that is in none of these shows up under More */
const KINDS_OF = [
  ['Stories and games', ['arena', 'northpole', 'wizstation', 'wizalley', 'truman', 'waldo', 'spy']],
  ['Cities', ['times', 'tokyo', 'paris', 'venice', 'park', 'city']],
  ['National parks', ['grandcanyon', 'yellowstone', 'sequoia']],
  ['Coast and sea', ['cape', 'bay', 'island', 'hawaii', 'titanic']],
  ['Mountains and wild places', ['valley', 'jay', 'everest', 'iceland', 'antarctica', 'canyon', 'lake', 'amazon', 'serengeti', 'farm']],
  ['Wonders of the world', ['giza', 'gobekli', 'stonehenge', 'petra', 'colosseum', 'ellora', 'angkor', 'chichen', 'machu', 'moai', 'christ']],
  ['Fish and water', ['freshwater', 'saltwater', 'pond', 'hermit']],
  ['Reptiles, frogs and crawlers', ['terrarium', 'desert', 'snakes', 'frogs', 'spiders', 'scorpions']],
  ['Small worlds', ['hamsters', 'ants', 'worms', 'hive']],
  ['At home', ['garden', 'room']]];
const opened = new Set(), closed = new Set();
function drawScenes() {
  $('lv-area-name').textContent = visit && !visit.of ? visit.name : 'My area'; const real = scene === 'area' ? visit?.of : STYLES[scene] ? scene : null;
  $('lv-names-tools').hidden = building || glass.name !== 'area'; $('lv-names-on').setAttribute('aria-pressed', names.on); $('lv-lights-on').setAttribute('aria-pressed', lightsOn); $('lv-lights-on').hidden = !holidays() || glass.desc?.size === 'town';
  const b = (label, active, go) => { const n = document.createElement('button'); n.type = 'button'; n.textContent = label; n.setAttribute('aria-pressed', active); n.onclick = () => { $('lv-scenes').hidden = true; go(); }; return n; };
  $('lv-area').replaceChildren(...Object.entries(SIZES).map(([k, v]) => b(v[0], scene === 'area' && !visit?.of && size === k, () => { if (visit?.of) { visit = null; at = null; if (on) refresh(true); } showScene('area', k); })), ...(visit && !visit.of ? [b('Back to my area', false, () => { visit = null; at = null; showScene('area'); if (on) refresh(true); })] : []));
  const named = { valley: ['Original valley'], ...SCENES }, left = new Set(Object.keys(named)), here = k => scene === k || real === k, heap = document.createDocumentFragment();
  for (const [title, keys] of [...KINDS_OF, ['More', null]]) { const l = (keys || [...left]).filter(k => named[k] && left.delete(k)); if (!l.length) continue; const box = document.createElement('details'), head = document.createElement('summary'), row = document.createElement('div'), n = document.createElement('span'); box.open = opened.has(title) || l.some(here) && !closed.has(title); head.textContent = title; n.textContent = l.length; head.append(n); row.className = 'lv-picks'; row.append(...l.map(k => b(named[k][0], here(k), () => showScene(k)))); head.onclick = () => { if (box.open) { opened.delete(title); closed.add(title); } else { opened.add(title); closed.delete(title); } }; box.append(head, row); heap.append(box); }
  $('lv-looks').replaceChildren(heap);
  $('lv-views-name').hidden = $('lv-views').hidden = !real; if (real) { $('lv-views-name').textContent = MAPS[real].twin ? `A real place like it: ${MAPS[real].name}` : `${SCENES[real]?.[0] || MAPS[real].name}, from the real map`; $('lv-views').replaceChildren(...(real in REAL ? [] : [b('The scene', scene === real, () => showScene(real))]), ...Object.entries(viewNames(real)).map(([k, v]) => b(v, scene === 'area' && size === k, () => { if (visit?.of === real) showScene('area', k); else realView(real, k); }))); }
  else if (scene !== 'area' && glass.name === scene) { $('lv-views-name').hidden = $('lv-views').hidden = false; $('lv-views-name').textContent = 'Three views'; $('lv-views').replaceChildren(...[['close', 'Close'], ['middle', 'Middle'], ['whole', 'Whole']].map(([k, v]) => b(v, standing === k, () => standAt(k)))); }
  $('lv-scene-note').textContent = building ? stage : sceneNote;
  if (building && scene !== 'valley') { clearTimeout(msgTimer); $('lv-msg').textContent = stage; $('lv-msg').hidden = false; told = true; } else if (told) { told = false; say(''); }
  $('lv-scene').setAttribute('aria-expanded', !$('lv-scenes').hidden);
}
$('lv-scene').onclick = () => { $('lv-scenes').hidden = !$('lv-scenes').hidden; if (!$('lv-scenes').hidden) { say(''); $('lv-panel').hidden = $('lv-around').hidden = true; if (innerWidth <= 900) closeRadar(); } drawBar(); drawScenes(); };
drawScenes();
if (scene !== 'valley') showScene(scene in SCENES || scene === 'area' ? scene : 'valley');

// ---------- keep up with the clock ----------
setInterval(() => {
  if (!on || document.hidden) return;
  if (nowS() - fetchedAt > 600 && !busy) refresh(false);
  else if (at !== null && at < nowS()) goTo(null);
  else if (at === null && target) { target.t = nowS(); target.tod = sunClock(target.t); }
}, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && on && nowS() - fetchedAt > 600) refresh(false); });
drawBar();
if (store.get('on', false)) start();
// Install as an app: Android offers this once the page has an icon and works offline.
let offer = null; const add = $('lv-install');
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; add.hidden = false; });
addEventListener('appinstalled', () => { offer = null; add.hidden = true; });
add.onclick = async () => { const o = offer; offer = null; add.hidden = true; await o?.prompt(); };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('No offline copy:', e));

// ---------- real traffic, and how the app behaves as a display ----------
const roads = new Traffic(ctx, glass, { snow: street.snow, night: () => ctx.uniforms.uNight.value }); if (wg) wg.roads = roads;
setInterval(() => { if (!building && !replay && (at === null || !live())) roads.tick(home); if (glass.prints?.mesh) glass.prints.mesh.visible = !mine(scene, 'no tracks'); if (mine('app', 'no mist')) pane?.setCondensation?.(0); }, 1000);
let touched = performance.now(); const idle = () => (performance.now() - touched) / 1000, sheetOpen = () => SHEETS.some(i => $(i) && !$(i).hidden);
for (const e of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart']) addEventListener(e, () => { touched = performance.now(); document.body.classList.remove('lv-still-life'); }, { passive: true, capture: true });
setInterval(() => { document.body.classList.toggle('lv-still-life', look.idle && idle() > 8 && !sheetOpen() && !trails.ride); }, 500);
{ const turn = rig.update; rig.update = t => { if (look.turn && idle() > 5 && !following && !trails.ride && !sheetOpen()) rig.goal.theta += t * [0, .02, .06][look.turn]; turn(t); }; }
let lock = null; const wake = async () => { try { if (look.awake && !document.hidden && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } else if (!look.awake) await lock?.release(); } catch { /* the phone said no, for example with a low battery */ } }; onLook(k => { if (k === 'awake') wake(); }); document.addEventListener('visibilitychange', wake); wake();
let toured = performance.now(); setInterval(() => { if (!look.tour || document.hidden || building || idle() < 45 || sheetOpen() || trails.ride || replay || following) return; if (performance.now() - Math.max(toured, 0) < look.tour * 6e4) return; toured = performance.now(); const l = ['valley', ...Object.keys(SCENES)].filter(k => k !== 'garden'); showScene(l[(l.indexOf(key()) + 1) % l.length]); }, 5000); onLook(k => { if (k === 'tour') toured = performance.now(); });
/** jump to the next dark hour and look up */
async function tonight() {
  if (terra || glass.desc?.inside) return say('Pick an outdoor scene first.'); if (!on) start(); for (let i = 0; i < 60 && !(wx && place && target); i++) await new Promise(r => setTimeout(r, 250)); if (!live()) return say('The weather has to load first. Try again in a moment.');
  let t = Date.now(); for (let i = 0; i < 150 && astro.look(astro.sun(t).at, t, place)[0] > -14; i++) t += 6e5; goTo(Math.abs(t - Date.now()) < 6e5 ? null : t / 1000); if (!look.lines) setLook('lines', 1); if (!look.figures) setLook('figures', true); rig.goal.radius = Math.min(far.maxRadius || 15, 13.5 / (rig.fit || 1)); rig.goal.phi = 1.42; rig.goalTarget.set(0, 3.1, 0); say(`The sky at ${clock(target.t)}. Tap a star, a figure or a moving dot.`);
}
const inScene = () => { const s = new Set(); glass.group?.traverse?.(o => { if (o.userData.part) s.add(o.userData.part); }); if (glass.sails && ['venice', 'park', 'hawaii', 'amazon', 'paris'].includes(glass.name) || glass.sails && glass.desc?.style) s.add('boats'); return [...s]; };
// ---------- the menu button and the settings page ----------
const SHEETS = ['lv-trails', 'lv-panel', 'lv-scenes', 'lv-around', 'lv-plants', 'lv-terra', 'lv-card', 'lv-map-panel', 'lv-settings'];
menu({ stages: STAGES, look, setLook, mine: (k, u) => mine(key(), k, u), setMine: (k, v) => setMine(key(), k, v), appMine: (k, u) => mine('app', k, u), setApp: (k, v) => setMine('app', k, v), parts: inScene, tonight, planes: () => planes.on, flipPlanes: () => $('lv-planes-on').click(), live: () => on, outside: () => !terra && !glass.desc?.inside, resettle: () => { if (live()) { apply(false); settle(1); } }, roads: () => roads, saveView: () => setMine(key(), 'view', { theta: rig.goal.theta, phi: rig.goal.phi, radius: rig.goal.radius, at: rig.goalTarget.toArray() }), track, store, say, pane: ctx.renderer.domElement, scene: () => key(), isArea: () => glass.name === 'area', size: () => size, sizes: Object.entries(SIZES).map(([k, v]) => [k, v[0]]), setSize: k => { ownSize = null; showScene('area', k); }, rebuild: () => showScene(scene), redress: () => me?.redress(), me: () => me, unit: () => unit, flipUnit: () => $('lv-unit').click(), pick: f => { picking = f; },
  follow: () => { if (!me?.live || !me.group.visible) return say('You are not in this view. Open My area without a searched place.'); follow(me); },
  toggles: () => [['Business and street names', names.on, () => $('lv-names-on').click()], ['People and traffic', peopleOn, () => $('lv-people-on').click()], ['Real planes', planes.on, () => $('lv-planes-on').click()], ...(holidays() && size !== 'town' ? [['Holiday lights', lightsOn, () => $('lv-lights-on').click()]] : [])],
  coastal: () => coastal(spotKey()), shake: () => motion.shake(1), movable: movable(), askMotion: Motion.ask,
  sounds: () => sounds.on, setSounds: v => { sounds.on = v; store.set('sounds', v); if (!v) for (const b of Object.values(sounds.beds)) b.g.gain.value = 0; }, family, days: dayList, playDay, forgetDays, replaying: () => !!replay, stopDay: endDay, seeFamily: m => { follow(m); },
  closeAll: () => sheet.closeAll() });
const sheet = sheets({ ids: SHEETS, shut: { 'lv-map-panel': closeRadar, 'lv-card': () => card(null, null) }, pane: ctx.renderer.domElement, changed: () => drawBar(), menu: v => document.body.classList.toggle('lv-open', v) });
