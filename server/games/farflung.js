import { plus } from '../util.js';

const rad = (d) => (d * Math.PI) / 180;
/** Kilometres between two places, the way the crow flies. */
export function kmBetween(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const distanceScore = (km) => 10 * Math.round((1000 * Math.exp(-km / 2000) + (km < 150 ? 250 : 0)) / 10);
const far = (km) => (km < 10 ? 'Bang on' : `${Math.round(km).toLocaleString('en-US')} km away`);

export default {
  id: 'farflung', name: 'Far Flung', bg: 'pink', min: 2, mins: 5,
  tagline: 'Drop a pin on the map. Hope for the best.',
  how: ['Everyone gets the same place to find.', 'Drag the map on your phone and drop your pin.', 'The nearer you land, the more you score.'],

  async play(g) {
    const list = g.deal('atlas', 8);
    for (const [i, place] of list.entries()) {
      const last = i === list.length - 1;
      const mult = last ? 2 : 1;
      if (last) await g.card('Last trip', 'Double points');
      const base = { scene: 'atlas', sid: `atlas${i}`, name: place.name, kicker: last ? 'Double points. Find' : `${i + 1} of ${list.length}. Find` };
      const got = await g.ask({
        tv: base,
        ms: 35_000,
        pad: () => ({ type: 'map', title: place.name }),
        accept(p, v) {
          const [lat, lon] = [Number(v?.lat), Number(v?.lon)];
          return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { value: { lat, lon } } : null;
        },
        locked: () => ({ title: 'Pin dropped' }),
      });
      const pins = [...got].map(([id, at]) => { const km = kmBetween(at, place); return { id, ...at, km: Math.round(km), pts: g.award(id, distanceScore(km) * mult) }; }).sort((a, b) => a.km - b.km);
      g.pads((p) => { const mine = pins.find((x) => x.id === p.id); return mine ? { type: 'wait', mood: mine === pins[0] ? 'happy' : 'idle', title: far(mine.km), text: plus(mine.pts) } : g.idle('No pin, no points'); });
      await g.beat({ pins, at: { lat: place.lat, lon: place.lon }, note: place.note }, 5200 + pins.length * 450);
      if (i === 3) await g.scores();
    }
  },
};
