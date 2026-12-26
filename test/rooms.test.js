import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { party, until, crashes, stop, url, bot, WebSocket } from '../scripts/party.js';
import { same } from '../server/util.js';
import { GAMES } from '../server/games/index.js';

const game = (id) => GAMES.findIndex((g) => g.id === id);

after(stop);

test('names, seats and room limits', async () => {
  const { tv, bots, end } = await party(8);
  const ninth = bot(url, tv.code, 'Ninth');
  await until(() => ninth.errors.length, 3000, 'full');
  assert.match(ninth.errors[0], /full/);
  const lost = bot(url, 'AAAA', 'Lost');
  await until(() => lost.errors.length, 3000, 'bad code');
  tv.send({ t: 'kick', id: bots[7].id });
  await until(() => tv.players.length === 7, 3000, 'kick');
  const twin = bot(url, tv.code, 'p1');
  await until(() => twin.errors.length, 3000, 'same name');
  // Dropping and coming back under the same name returns the same seat.
  bots[3].close();
  await until(() => tv.players.some((p) => !p.on), 3000, 'drop');
  const back = bot(url, tv.code, 'P4');
  await until(() => back.id, 3000, 'return');
  assert.equal(back.id, bots[3].id);
  [ninth, lost, twin, back].forEach((b) => b.close());
  end();
});

test('needs enough players, and only the first player can drive', async () => {
  const { tv, bots, end } = await party(2);
  bots[1].send({ t: 'cmd', c: 'menu' });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(tv.stage.scene, 'lobby');
  bots[0].send({ t: 'cmd', c: 'menu' });
  await until(() => tv.stage.scene === 'menu', 3000, 'menu');
  tv.cmd('start', { i: game('backtalk') }); // needs three
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(tv.stage.scene, 'menu');
  end();
});

test('pause, laptop refresh and quitting', async () => {
  const { tv, end, bots } = await party(3, { pace: 1e6 });
  tv.cmd('menu');
  tv.cmd('start', { i: game('knowitall') });
  await until(() => tv.stage.timer, 5000, 'question');
  tv.cmd('pause');
  await until(() => tv.paused, 1000, 'pause');
  const key = tv.stage.key;
  await new Promise((r) => setTimeout(r, 500));
  assert.equal(tv.stage.key, key, 'clock is stopped');
  // Refresh the TV: same room, same question.
  tv.ws.close();
  const ws = new WebSocket(`${url.replace('http', 'ws')}/ws`);
  let stage;
  let code;
  ws.on('message', (raw) => { const m = JSON.parse(raw); if (m.t === 'hosting') code = m.code; if (m.t === 'stage') stage = m; });
  await new Promise((r) => ws.once('open', r));
  ws.send(JSON.stringify({ t: 'host', code: tv.code, token: tv.token, origin: 'http://localhost:1' }));
  await until(() => stage, 2000, 'stage back');
  assert.equal(code, tv.code);
  assert.equal(stage.key, key);
  ws.send(JSON.stringify({ t: 'cmd', c: 'quit' }));
  await until(() => stage.scene === 'menu', 2000, 'menu after quitting');
  assert.ok(bots.length);
  ws.close();
  end();
});

test('junk messages never take the server down', async () => {
  const { tv, bots, end } = await party(2);
  for (const junk of ['{', 'null', '[]', '{"t":"in","v":{"start":{"p":"x"}}}', '{"t":"avatar","a":"zz"}', '{"t":"cmd","c":"pick","i":999}', '{"t":"__proto__"}']) bots[0].ws.send(junk);
  await new Promise((r) => setTimeout(r, 50));
  bots[0].send({ t: 'cmd', c: 'menu' });
  await until(() => tv.stage.scene === 'menu', 2000, 'still alive');
  const r = await fetch(`${url}/..%2f..%2fpackage.json`);
  assert.equal(r.status, 404);
  end();
});

test('answers match sensibly', () => {
  assert.ok(same('The Unicorns', 'unicorn'));
  assert.ok(same('strawbery', 'strawberry'));
  assert.ok(!same('81', '82'));
  assert.ok(!same('cat', 'bat'));
});

test('nothing crashed along the way', () => assert.deepEqual(crashes, []));
