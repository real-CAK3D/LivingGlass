// What the houseplants say, to you and to each other. Every line comes from something true: the watering log, the air of the room, the weather outside, the photo each was seen in.
import { KINDS, kindOf } from './water.js';
export const TONES = { dry: ['#ff6a4d', 'Thirsty'], soon: ['#ffc53d', 'Soon'], fine: ['#5fd07a', 'Fine'], jar: ['#58b8f5', 'In water'], new: ['#b9b2a6', 'No notes yet'] };
/** how a plant is doing, from its watering estimate */
export const toneOf = q => q.wet && (!q.known || q.left >= .5) ? 'jar' : !q.known ? 'new' : q.left < .5 ? 'dry' : q.left < 3 ? 'soon' : 'fine';
const any = l => l[Math.floor(Math.random() * l.length)], n = v => Math.max(1, Math.round(v)), days = v => `${n(v)} day${n(v) === 1 ? '' : 's'}`;
export const nameOf = q => q.p.name.replace(/^Wall (top|middle|bottom) \d: /, '').replace(/, maybe .*$/, '').replace(/^./, c => c.toUpperCase());
/** lines one plant could say to you now. env: { air: {t, h, real}, deg(t), out: {t, rain, snow} or null, hour, light: last watering was a light one } */
export function lines(q, env) {
  const k = kindOf(q.p), tone = toneOf(q), out = [], a = env.air, s = q.p.state || '', add = (w, ...t) => t.forEach(x => out.push([w, x])), ago = q.last ? (Date.now() - q.last) / 864e5 : null;
  if (tone === 'dry') { add(5, 'I think I am ready for a drink. Feel my soil?', `Finger test, please. ${KINDS[k].how}`); if (env.light) add(5, `That was only a sip ${days(ago)} ago. I could use a proper drink.`); if (k === 'nerve') add(6, 'If I faint, it is not for attention. Well, mostly not.'); if (k === 'peace') add(6, 'I am about to droop. You will notice.'); }
  if (tone === 'soon') add(3, `Not yet. Check on me in about ${days(q.left)}.`, `I am good for ${days(q.left)} more, I think.`);
  if (tone === 'fine') { add(2, `No water for me yet. Maybe in ${days(q.left)}.`); if (k === 'snake') add(3, `Leave me be for ${days(q.left)}. Too much water is what gets us.`, 'I like being ignored. It is nothing personal.'); if (k === 'euphorbia') add(3, 'Water? I hardly know the word.'); if (k === 'holiday') add(2, 'I am a cactus from the jungle. I do get thirsty, just slowly.'); if (k === 'pothos') add(2, 'I could grow all the way around this room, you know.'); }
  if (tone === 'jar') add(3, 'I live in water. Fresh water once a week keeps my roots happy.', /cloudy/.test(s) ? 'My water looked cloudy in the photo. Could I have fresh?' : 'Just top me up and I am happy.');
  if (tone === 'new') add(3, 'Tell me when you water me and I will keep count.');
  if (a?.real) { if (a.h < 35) add(2, `${Math.round(a.h)}% humidity. My leaf tips can feel it.`); else if (a.h > 50 && k !== 'snake' && k !== 'euphorbia') add(1, `${Math.round(a.h)}% humidity in here. Lovely.`); if (a.t < 18.5) add(2, `${env.deg(a.t)} in here. I drink slower when it is cool.`); else if (a.t > 26) add(2, `${env.deg(a.t)}! I will be thirsty sooner.`); }
  if (env.light_) { const l = env.light_; if (l.tone === 'dim') add(3, `Only ${Math.round(l.day)} lux on average today. Could I sit closer to the window?`); if (l.tone === 'good') add(2, 'Good light today. I am stretching.'); if (l.now < 3 && env.hour >= 9 && env.hour < 17) add(2, 'Who turned the lights off? It is daytime.'); }
  if (/yellow/.test(s)) add(1, 'I had some yellow leaves in my photo. Too much water can do that.'); if (/brown tips/.test(s)) add(1, 'My tips were brown in the photo. Dry air, or salts in the soil.'); if (/crust/.test(s)) add(1, 'There is a pale crust on my soil. A good rinse through would help.'); if (/bare/.test(s)) add(1, 'My vines are mostly bare. A trim would make me bushier.'); if (/drooping/.test(s)) add(1, 'I was drooping in my photo. How do I look now?'); if (/standing in the saucer/.test(s)) add(2, 'Could you empty my saucer? I do not like wet feet.'); if (/crowded/.test(s)) add(1, 'It is getting crowded in this pot.');
  if (env.out?.rain) add(2, 'I can hear rain. Typical, and me stuck in here.'); if (env.out?.snow) add(2, 'Is that snow out there? I will stay inside, thanks.'); if (env.hour >= 22 || env.hour < 6) add(3, 'Shh. I am breathing.', 'Lights out. Good night.'); else if (env.hour < 9) add(1, 'Morning. Which way is the sun?');
  return out;
}
/** a short exchange between two plants: [[0 or 1, text], …] */
export function chat(a, b, env) {
  const A = toneOf(a), B = toneOf(b), ka = kindOf(a.p), kb = kindOf(b.p), out = [];
  if (A === 'dry' && kb === 'snake') out.push([[0, 'I am so thirsty.'], [1, `Try being me. I have ${days(b.left)} to go.`], [0, 'Show-off.']]);
  if (A === 'dry' && B === 'dry') out.push([[0, 'Are you dry too?'], [1, 'Down to the last inch.'], [0, 'Look thirsty. Someone is watching.']]);
  if (A === 'dry' && B !== 'dry') out.push([[0, 'Did you get more water than me?'], [1, B === 'jar' ? 'I am sitting in it.' : `Bigger pot. I am fine for ${days(b.left)}.`]]);
  if (B === 'jar' && A !== 'jar') out.push([[0, 'What is it like, living in water?'], [1, 'Never thirsty. A little chilly.']]);
  if (ka === 'pothos' && kb === 'pothos') out.push([[0, `How long are your vines now?`], [1, b.p.vineFt ? `${Math.max(...[].concat(b.p.vineFt))} feet.` : 'Working on it.'], [0, a.p.vineFt ? `${Math.max(...[].concat(a.p.vineFt))} feet here.` : 'I will catch up.']]);
  if (ka === 'holiday' && kb === 'holiday') out.push([[0, 'Are you going to flower this year?'], [1, 'Long nights and a cool room. Then we will see.']]);
  if (A === 'soon' && B === 'soon') out.push([[0, `I have about ${days(a.left)} left.`], [1, `${n(b.left) === n(a.left) ? 'Same here' : `${days(b.left)} for me`}. We could go together.`]]);
  if (env.out?.rain) out.push([[0, 'Hear that rain?'], [1, 'Do not. It is cruel.']]);
  if (env.air?.real) out.push([[0, `${env.deg(env.air.t)} and ${Math.round(env.air.h)}% in here.`], [1, env.air.h > 50 ? 'Feels like home.' : env.air.h < 35 ? 'A bit dry for my taste.' : 'I have had worse.']]);
  return out.length ? any(out) : null;
}
export const thanks = (k, light) => any(light ? ['A little sip. Thank you.', 'That takes the edge off.'] : ['Ahh. Thank you.', 'That hits the spot.', k === 'nerve' ? 'I live again!' : 'Right down to the roots.']);
/** Keeps the talk going. h: { talk, due(), garden(), env(q), open(id) } */
export class Chatter {
  constructor(h) { this.h = h; this.wait = 6; this.queue = []; this.said = []; }
  spot(q) { const s = this.h.garden()?.spots.get(q.id); return s ? () => [s.x, (s.hung ? s.y + s.h : s.soil + .32), s.z] : null; }
  say(q, text) { const at = this.spot(q); if (at) this.h.talk.say(at, text, { who: nameOf(q), tone: TONES[toneOf(q)][0], tap: () => this.h.open(q.id) }); }
  watered(ids, light) { const l = this.h.due(), q = l.find(q => q.id === ids[0]); if (!q) return; this.queue = [[1.2, q, thanks(kindOf(q.p), light)]]; const jealous = l.find(o => o.id !== q.id && toneOf(o) === 'dry' && o.p.room === q.p.room && this.spot(o)); if (ids.length === 1 && jealous) this.queue.push([3.2, jealous, any(['Me next?', 'I saw that.', 'Over here!'])]); this.wait = 16; }
  update(dt) {
    if (!this.h.garden() || !this.h.talk.on) { this.queue = []; return; }
    if (this.queue.length) { if ((this.queue[0][0] -= dt) < 0) { const [, q, t] = this.queue.shift(); this.say(q, t); } return; }
    if ((this.wait -= dt) > 0) return; this.wait = (11 + Math.random() * 13) / (this.h.pace?.() || 1);
    const all = this.h.due().filter(q => this.spot(q)); if (!all.length) return; const dry = all.filter(q => toneOf(q) === 'dry'), q = dry.length && Math.random() < .4 ? any(dry) : any(all), env = this.h.env(q);
    if (Math.random() < .42) { const near = all.filter(o => o !== q && o.p.room === q.p.room), b = near.length && any(near), c = b && chat(q, b, env); if (c) { this.queue = c.map(([w, t], i) => [i ? 2.7 : 0, w ? b : q, t]); return; } }
    const l = lines(q, env).filter(([, t]) => !this.said.includes(t)); if (!l.length) return; let r = Math.random() * l.reduce((s, [w]) => s + w, 0); const pick = l.find(([w]) => (r -= w) < 0) || l[0]; this.said = [...this.said.slice(-14), pick[1]]; this.say(q, pick[1]);
  }
}
