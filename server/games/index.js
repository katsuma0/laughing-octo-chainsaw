import backtalk from './backtalk.js';
import baldfaced from './baldfaced.js';
import wetpaint from './wetpaint.js';
import knowitall from './knowitall.js';
import samebrain from './samebrain.js';
import butterfingers from './butterfingers.js';
import artfraud from './artfraud.js';
import ballpark from './ballpark.js';
import oddduck from './oddduck.js';

// Menu order, left to right, three to a row.
export const GAMES = [backtalk, baldfaced, wetpaint, knowitall, samebrain, butterfingers, artfraud, ballpark, oddduck];

export const gameCards = GAMES.map(({ id, name, tagline, min, bg, mins }) => ({ id, name, tagline, min, bg, mins }));
