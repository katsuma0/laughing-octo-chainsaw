import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { party, until, crashes, stop } from '../scripts/party.js';
import { GAMES } from '../server/games/index.js';

after(stop);

// Rooms don't share anything, so every game can be played at once.
describe('every game, start to podium', { concurrency: true }, () => {
  for (const [i, g] of GAMES.entries()) {
    for (const n of [g.min, 5, 8]) {
      test(`${g.name} with ${n}`, async () => {
        const { tv, bots, end } = await party(n);
        tv.cmd('menu');
        await until(() => tv.stage.scene === 'menu', 5000, 'menu');
        tv.cmd('start', { i });
        // Bots guess at random, so once in a while a small room really does score nothing. Play again if so.
        for (let go = 1; ; go++) {
          await until(() => tv.stage.scene === 'podium', 60_000, 'podium');
          await until(() => bots.every((b) => b.pads.at(-1) === 'over'), 5000, 'phones to finish');
          if (tv.players.some((p) => p.score > 0)) break;
          assert.ok(go < 4, 'nobody ever scores');
          tv.cmd('again');
          await until(() => tv.stage.scene !== 'podium', 5000, 'another go');
        }
        assert.ok(tv.players.every((p) => Number.isInteger(p.score) && p.score >= 0));
        assert.ok(tv.players.some((p) => p.crowns === 1));
        end();
      });
    }

    test(`${g.name} survives two of four players dropping out`, async () => {
      const { tv, bots, end } = await party(4);
      tv.cmd('menu');
      await until(() => tv.stage.scene === 'menu', 5000, 'menu');
      tv.cmd('start', { i });
      await until(() => tv.stages.length > 6, 20_000, 'some play');
      bots[0].close();
      bots[2].close();
      await until(() => tv.stage.scene === 'podium', 60_000, 'podium');
      end();
    });
  }
});

test('nothing crashed along the way', () => assert.deepEqual(crashes, []));
