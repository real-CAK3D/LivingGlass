// What a height map cannot show on a high mountain: a glacier breaking into leaning towers of ice.
import { Stone, stoneSkin, lay } from './ashlar.js';
import { random, lerp, clamp } from './diorama.js';
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), SNOW = [.86, .9, .95], ICE = [.42, .64, .78], DEEP = [.16, .36, .5];
/** path: the middle of the glacier as points; from..to: which part of it breaks up; wide: half its width */
export function seracs(d, group, ground, path, { from, to, wide, seed = 9, count = 420 }) {
  const rnd = random(seed), s = new Stone(rnd), n = path.length - 1; for (let i = 0; i < count; i++) {
    const f = lerp(from, to, rnd()), k = f * n, j = Math.min(n - 1, k | 0), a = path[j], b = path[j + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, side = (rnd() + rnd() - 1) * wide, x = lerp(a[0], b[0], k - j) - dz / l * side, z = lerp(a[1], b[1], k - j) + dx / l * side, turn = Math.atan2(dz, dx) + Math.PI / 2 + (rnd() - .5) * .7, mid = 1 - Math.abs(side) / wide, big = (.25 + rnd() ** 2.2) * (.35 + mid * .65), h = .035 + big * .115, w = .035 + rnd() * .055, t = .018 + rnd() * .032, y = ground(x, z) - .03; if (Math.abs(x) > 5.8 || Math.abs(z) > 3.8) continue;
    // a tower in two or three breaks, each a little out of line, white on top and bluer towards its foot
    const parts = 2 + (rnd() * 2 | 0); let up = y, ox = x, oz = z; for (let p = 0; p < parts; p++) { const q = h / parts * (.8 + rnd() * .4) + (p ? 0 : .03), g = (p + 1) / parts; s.block(ox, up, oz, w * (1 - p * .16), q, t * (1 - p * .1), mix(mix(DEEP, ICE, clamp(g * 1.3, 0, 1)), SNOW, g * .75).map((v, i, a) => v * (a.k ??= .88 + rnd() * .2)), { turn: turn + (rnd() - .5) * .16, slope: .003 + rnd() * .005, rough: .0055, tilt: (rnd() - .5) * .5 }); up += q * .96; ox += (rnd() - .5) * .012; oz += (rnd() - .5) * .012; }
    s.block(ox, up - .002, oz, w * .8, .007, t * .86, SNOW, { turn, slope: .005, rough: .003 }); }
  lay(d, group, s, stoneSkin(d.T, { scale: 40, bump: .28, blotch: .12, rough: .42 }));
}
