// Fill a room with pretend players: npm run bots -- CODE [how many] [http://localhost:3000]
import { bot } from './bot.js';

const [code, count = '3', url = 'http://localhost:3000'] = process.argv.slice(2);
if (!code) { console.log('Usage: npm run bots -- CODE [how many] [url]'); process.exit(1); }
const names = ['Biscuit', 'Moss', 'Pickle', 'Juno', 'Waffle', 'Otto', 'Clementine'];
for (const n of names.slice(0, Number(count))) bot(url, code.toUpperCase(), n, { pace: 2500 }).ws.on('error', (e) => { console.error(e.message); process.exit(1); });
console.log(`${Math.min(names.length, Number(count))} bots joining ${code.toUpperCase()}. Ctrl+C to remove them.`);
