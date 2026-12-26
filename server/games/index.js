import backtalk from './backtalk.js';
import baldfaced from './baldfaced.js';
import wetpaint from './wetpaint.js';
import knowitall from './knowitall.js';
import samebrain from './samebrain.js';
import butterfingers from './butterfingers.js';
import artfraud from './artfraud.js';
import ballpark from './ballpark.js';
import oddduck from './oddduck.js';
import popquiz from './popquiz.js';
import digdeep from './digdeep.js';
import shortfuse from './shortfuse.js';
import fingerpointing from './fingerpointing.js';
import toughcall from './toughcall.js';
import pantsonfire from './pantsonfire.js';
import peckingorder from './peckingorder.js';
import slidingscale from './slidingscale.js';
import letterrip from './letterrip.js';
import copycat from './copycat.js';
import squareeyes from './squareeyes.js';
import goldfish from './goldfish.js';
import crossedwires from './crossedwires.js';
import blowncover from './blowncover.js';
import farflung from './farflung.js';
import elbowroom from './elbowroom.js';
import lipservice from './lipservice.js';

// The menu, one page per group. Order here is order on screen.
export const GROUPS = [
  { name: 'Have a laugh', games: [backtalk, lipservice, baldfaced, pantsonfire, fingerpointing, artfraud, crossedwires] },
  { name: 'Read the room', games: [samebrain, blowncover, toughcall, oddduck, slidingscale, peckingorder, copycat] },
  { name: 'Big brains', games: [knowitall, farflung, ballpark, digdeep, squareeyes, goldfish, letterrip] },
  { name: 'Quick hands', games: [popquiz, elbowroom, shortfuse, wetpaint, butterfingers] },
];

export const GAMES = GROUPS.flatMap((g) => g.games);

export const gameCards = GROUPS.flatMap(({ name: group, games }) => games.map(({ id, name, tagline, min, bg, mins }) => ({ id, name, tagline, min, bg, mins, group })));
