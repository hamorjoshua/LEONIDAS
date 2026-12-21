import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { controls, settings } from './controls.js';
import { play } from './play.js';
import { generate } from './scenario.js';
import { initial, legalOrders, step, won } from './campaign.js';
import { adaptive, doctrines, locked, generalist } from './players.js';

const seed=Number(process.argv[2] || 1);
const game=generate(seed);
if (process.argv[3]==='witness') {
  const file=new URL('./results/witnesses.csv.gz',import.meta.url);
  const row=gunzipSync(readFileSync(file)).toString().split('\n').find(x=>x.startsWith(seed+','));
  if (!row) throw Error('Seed is outside the reference study');
  const [,source,,letters]=row.split(',');
  const moves=[];
  let s=initial(game);
  for (const letter of letters) {
    const index='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.indexOf(letter);
    const order=legalOrders(s)[index];
    const log={};
    s=step(s,order,log);
    moves.push({turn:s.turn,order,...log,leg:s.leg,remaining:s.left,safe:s.safe,scattered:s.scattered,lost:s.lost});
  }
  console.log(JSON.stringify({game,source,moves,win:letters ? won(s) : null},null,2));
} else {
  const id=Number(process.argv[3] ?? '5');
  const policies=[...doctrines,adaptive,locked,generalist];
  if (!policies[id]) throw Error('Choose a policy ID from 0 to 7 or witness.');
  const control=process.argv[4];
  if (control && id!==5) throw Error('Only the adaptive policy supports named experiments.');
  if (control && !controls.includes(control)) throw Error('Choose one of '+controls.join(', '));
  const options=control ? settings(control) : {};
  console.log(JSON.stringify({ game, control, replay:play(game,policies[id],{trace:true,...options}) }, null, 2));
}
