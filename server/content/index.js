import { quips, finals } from './quips.js';
import { facts } from './facts.js';
import { quiz, stakes } from './quiz.js';
import { sorts } from './sorts.js';
import { blanks } from './blanks.js';
import { numbers } from './numbers.js';
import { drawWords, artTitles } from './drawing.js';
import { ducks } from './ducks.js';
import { minds } from './minds.js';
import { LISTS as lists } from '../lists.js';
import { likely } from './likely.js';
import { dilemmas } from './dilemmas.js';
import { ranks } from './ranks.js';
import { scales } from './scales.js';
import { starters } from './starters.js';
import { secrets } from './secrets.js';
import { pictures } from './pictures.js';
import { wires } from './wires.js';
import { places, openers } from './places.js';
import { atlas } from './atlas.js';
import { scripts, stills } from './scripts.js';

export const DECKS = {
  quips, blanks, facts, quiz, stakes, sorts, numbers, drawWords, artTitles, ducks, minds,
  lists, likely, dilemmas, ranks, scales, starters, secrets,
  pictures, wires, places, openers, atlas, scripts,
  lasts: [...stills.map((still) => ({ still })), ...finals.map((text) => ({ text }))], // Back Talk's last round: a picture or a prompt
};
