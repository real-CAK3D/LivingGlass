// The cars and working vehicles for every scene with roads. The models are in models/cars.* and models/service.*; the rest is drawn in vehicles.js.
import { Diorama } from './diorama.js';
import { models } from './wild.js';
import { dressed, withKind, CAR } from './times.js';

/** what a scene's own traffic needs: how long each car is, its fine and its light shape, and the paint. Null while the models are missing */
export function carKit(d) {
  const cars = models('cars'), more = models('service'); if (!cars) return null; if (d.carKit?.group === d.group) return d.carKit;
  const skin = dressed(d, d.lampSheet, cars.shapes('sedan')[0][1], 'car-home', { ...CAR, warm: true, shine: 'roughnessFactor = vK > .5 && vK < 1.5 ? .2 : .55;' });
  return d.carKit = {
    group: d.group, skin, long: { sedan: 4.8, suv: 5, minivan: 5, hatchback: 4.2, wagon: 4.8, pickup: 5.5 },
    shape: n => withKind(cars.shapes(n)[0][0]), light: n => more ? withKind(more.shapes(n + '_far')[0][0]) : null,
    /** one working vehicle in metres, ready to be scaled to the scene; null when its model is missing */
    working(n, metres) { const from = more?.rig.still[n] ? more : cars.rig.still[n] ? cars : null; if (!from) return null; const g = withKind(from.shapes(n)[0][0]).clone(); g.scale(metres, metres, metres); return g; },
  };
}
Diorama.carKit = carKit;
