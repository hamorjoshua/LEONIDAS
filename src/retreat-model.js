// The only source of legal orders, their consequences and victory is the studied engine.
import {initial, legalOrders, orders, step, won, forecast, active} from '../sim/campaign.js';
import {skilled} from '../sim/bridge.js';
import audit from '../sim/results/audit.json' with {type:'json'};

export const pool=audit.playtestPool;
export const starter=638;
export const scenarios=[
  [starter,'The opening march','Meet all four arms on the ridge.'],
  [6546,'The silent bridge','A ferry in the fog. Timing is everything.'],
  [48,'The last pioneer','Bring a specialist to the final wave.'],
  [11,'Tools in the rain','Decide what equipment is worth carrying.'],
  [4146,'The gauntlet','A difficult ford under cavalry attack.'],
];
export const validSeed=n=>Number.isInteger(n) && n>=pool.firstSeed && n<=pool.lastSeed && !pool.exclude.includes(n);
export function randomSeed(current) {
  let offset=Math.floor(Math.random()*(pool.eligible-Number(validSeed(current))));
  for (let n=pool.firstSeed;n<=pool.lastSeed;n++) if (validSeed(n) && n!==current && offset--===0) return n;
  throw Error('No verified start');
}

export const arms={grenadiers:'Grenadiers',pioneers:'Pioneers',horse:'Cavalry',line:'Infantry'};
export const foes={infantry:'Infantry',cavalry:'Cavalry',flank:'Flankers',screen:'Skirmishers',battery:'Artillery'};
export const roadNames={ridge:'Ridge',plain:'Plain',village:'Village',orchard:'Orchard',causeway:'Causeway',ford:'Ford',bridge:'Bridge'};
export const jobs={stand:'Hold',delay:'Delay',yield:'Give ground',march:'March',reserve:'Reserve',volley:'Volley',
  counter:'Counter',sortie:'Sortie',equip:'Equip',works:'Dig in',burn:'Demolish',pontoon:'Pontoon',
  scout:'Scout',raid:'Raid',rally:'Rally',cross:'Cross',keep:'Hold back',light:'Light fuse',last:'Last wave'};
export const projects=['burn','works','equip','pontoon'];
export const weather={dry:'Clear',fog:'Fog',rain:'Rain'};
export const ordinal=n=>n+(['th','st','nd','rd'][n>10&&n<14?0:n%10]??'th');
export const nameOf=(s,i)=>ordinal(i+1)+' '+arms[s.map.roster[i]];
export const hasKit=(s,i)=>Boolean(s.tools & (1<<i));
export const same=(a,b)=>a&&b&&a.op===b.op && a.unit===b.unit && a.target===b.target && a.route===b.route;
export const queue=(s,f)=>s.ready.slice(f.capacity).concat(s.road.slice(f.arrived));
export const showCount=(n,str,plural=str+'s')=>n+' '+(n===1?str:plural);
export const ids=arr=>arr.map(i=>ordinal(i+1)).join(', ');
export const capitalize=str=>str[0].toUpperCase()+str.slice(1);
export const roadOrdinal=['I','II','III'];
export const endTitle=s=>won(s)?(s.safe.length===12?'A perfect retreat':'In good order'):
  ({routed:'The column breaks',captured:'The bridge falls',overtaken:'Overtaken',withdrawn:'Too few returned'})[s.result];
export const endReason=s=>({
  routed:'The guard could no longer absorb the attack or keep four regiments together.',
  captured:'The rear guard failed to hold the near bank. The enemy seized the crossing.',
  overtaken:'The deadline passed before the withdrawal was complete.',
  withdrawn:(s.foes.length?'The last party destroyed the bridge.':'The pursuit was destroyed and the road cleared.')+
    (won(s)?' Your army survives to fight again.':' Fewer than seven regiments made it home.'),
})[s.result];

export function explain(s,a,f) {
  const {unit:i,op,target:j}=a, n=s.strength[i];
  switch (op) {
    case 'stand': return 'Meet the attack in march order. Spent defenders rejoin the rear of the column.';
    case 'delay': return 'Bring up '+nameOf(s,queue(s,f)[0])+'. The enemy gains 1 attack.';
    case 'yield': return 'Move one extra section. The enemy gains 1 attack.';
    case 'march': return 'Send '+nameOf(s,i)+' to the convoy. Gain 1 section now and on the next two road orders.';
    case 'reserve': return 'Keep '+nameOf(s,i)+' out of line until a future attack would break the guard.';
    case 'volley': return 'Spend the guns to block 3 attack. You’ll need another battery to cover the fuse.';
    case 'counter': return 'Strike the attacking '+foes[f.kind].toLowerCase()+' for '+(n+Number(f.kind==='cavalry'))+' damage and weaken its attack.';
    case 'sortie': return 'Send '+nameOf(s,i)+' out of line to move the convoy '+(n*2)+' extra sections.';
    case 'equip': return 'Give '+nameOf(s,j)+' tools and +1 strength. They can rig the bridge or drop tools to avoid scattering.';
    case 'works': return 'Block 2 attack for the next '+(f.type==='village'?4:3)+' contacts. The builders miss the next one.';
    case 'burn': return 'Block '+(['causeway','ford'].includes(f.type)?5:3)+' attack and gain 2 arrivals next time. '+(s.scattered.length?'Abandon '+ids(s.scattered)+' permanently.':'Any stragglers would be lost.');
    case 'pontoon': return 'After two more road orders, a ferry takes one extra regiment each wave. Reach the river sooner and it is unfinished.';
    case 'scout': return 'Bring a strong regiment forward and gain 2 arrivals next time. Delay the next hostile unit if possible.';
    case 'raid': return 'Raid enemy '+foes[s.map.enemy[j].kind].toLowerCase()+' for '+(n+Number(s.map.enemy[j].kind==='battery'))+' damage. Riders miss the next contact.';
    case 'rally': return 'Bring up to '+(n+Number(s.map.train==='hospital'))+' scattered regiments to the rear at strength 1.';
    case 'cross': return 'Send the weakest across first. The strongest left on the bank must cover this wave.';
    case 'keep': return 'Set '+nameOf(s,i)+' aside for the next wave. They can neither defend nor cross this time.';
    case 'light': return nameOf(s,i)+' will light the fuse and cannot defend. '+(skilled(s,i)?'They can take a companion on the last wave.':'An improvised crew uses one crossing place for powder.');
    case 'last': return 'Bring the demolition party across and destroy the span. Everyone left on the near bank is lost.';
  }
}

// With a waiting column, the ferry takes a passenger automatically. When
// the column is empty, its extra place is included in the chosen number.
function crossingWave(s,a,log,rescued) {
  const capacity=a.op==='last'?1+Number(skilled(s,a.unit)):
    s.map.bridgeWidth-Number(a.op==='light'&&!log.trained);
  const ferry=log.ferry??(s.pontoon&&rescued.length>capacity?rescued.at(-1):undefined);
  const span=rescued.filter(id=>id!==ferry);
  return {capacity,span,ferry,automatic:log.ferry!==undefined,
    split:'Bridge '+span.length+(s.pontoon?' · Ferry '+Number(ferry!==undefined):'')};
}

export function planOperation(p,op) {
  const options=p.legal.filter(a=>a.op===op);
  if(p.s.leg===3){
    // Preserve the wave size when changing orders. Reserving a place for
    // the demolition party can lower the maximum by one.
    return options.find(a=>a.target===p.a.target)??options.at(-1);
  }
  return options.find(a=>a.unit===p.a.unit&&a.target===p.a.target)??options[0];
}

export function draft(s,requested,individual=false) {
  if (s.result) return null;
  const fronts=forecast(s);
  const f=fronts.find(x=>x.route===requested?.route)??fronts[0];
  const legal=orders(s,f,individual);
  // Switching roads can change who is in formation. Never reassign an
  // explicit order to another regiment or a different recipient.
  const match=legal.find(x=>x.op===requested?.op &&
    (requested.unit===undefined||x.unit===requested.unit) &&
    (requested.target===undefined||x.target===requested.target));
  let a=match??legal.find(x=>x.op==='cross'&&x.target===1)??legal[0];
  if (match && requested.defenders!==undefined) {
    if (!Array.isArray(requested.defenders)) throw Error('Invalid defence');
    a={...a,defenders:requested.defenders.slice()};
  }
  const change=requested?.op&&!match?jobs[requested.op]+' unavailable here. '+jobs[a.op]+' selected.':'';
  const log={};
  const next=step(s,a,log,individual);
  const moved=(before,after)=>after.filter(i=>!before.includes(i));
  const dispersed=moved(s.scattered,next.scattered);
  const losses=moved(s.lost,next.lost);
  const rescued=moved(s.safe,next.safe);
  const wave=s.leg===3?crossingWave(s,a,log,rescued):null;
  const events=[];
  if (dispersed.length) events.push('Scattered · '+ids(dispersed));
  if (losses.length) events.push('Lost · '+ids(losses));
  if (rescued.length) events.push('Safe · '+ids(rescued));
  if (wave?.ferry!==undefined) events.push('Ferry · '+nameOf(s,wave.ferry));
  if (log.discarded) events.push('Tools abandoned · '+ids(log.discarded));
  if (log.rejoined!==undefined) events.push(nameOf(s,log.rejoined)+' rejoined from cover');
  if (a.op==='rally') events.push('Rallied · '+ids(s.scattered.slice(0,s.strength[a.unit]+Number(s.map.train==='hospital'))));
  if (log.support) events.push('Battery covered the fuse');
  if (log.gunDelivered) events.push('One volley available from the far bank');
  if (log.bypassed!==undefined) events.push('Bypassed enemy '+foes[s.map.enemy[log.bypassed].kind].toLowerCase());
  if (log.killed) events.push('Attacking contingent destroyed');
  if (a.op==='raid' && !next.hp[a.target]) events.push('Raided contingent destroyed');
  if (next.pontoon && !s.pontoon) events.push('Pontoon completed');
  if (next.leg===3 && !next.result && s.leg<3) {
    if (!next.pontoon && (a.op==='pontoon'||s.posted.some(p=>p.job==='pontoon'))) events.push('Unfinished pontoon abandoned');
    events.push(next.grace?'First wave unopposed':'Enemy in contact at the river');
  }
  if (s.reserve>=0 && next.reserve<0 && next.leg!==3 && !next.result) events.push('Reserve committed');
  const outcome=next.result?endTitle(next):s.leg===3?(
    a.op==='light'?'Fuse lit':log.free?'Unopposed': 'Bank held'):log.broke?'Line breached':'Line holds';
  const advance=wave?showCount(rescued.length,'regiment')+' across':log.advance?'+'+showCount(log.advance,'section'):'No advance';
  const danger=next.result?!won(next):!!(log.broke || losses.length || (next.leg===3 && next.safe.length+active(next)<7));
  const description=individual&&a.op==='stand'?
    'Defenders rotate to the back. Unused regiments stay ready.':explain(s,a,f);
  return {s,fronts,f,legal,a,next,log,losses,dispersed,rescued,wave,outcome,advance,danger,events,change,
    description,following:forecast(next),individual};
}

// Saves are just a verified seed and a replayable sequence of legal orders.
// The screen never trusts stored HTML or mutable snapshots of the army.
export function restore(seed=starter,moves=[],individual=false) {
  if (!validSeed(seed) || !Array.isArray(moves) || moves.length>22) throw Error('Invalid record');
  const game={s:initial(seed),moves:[],journal:[],individual};
  for (const move of moves) commit(game,move);
  return game;
}
export function commit(game,order) {
  const s=game.s;
  const legal=legalOrders(s,game.individual).find(x=>same(x,order));
  if (!legal) throw Error('Order not legal in this position');
  const p=draft(s,order,game.individual);
  const {a,f,outcome,advance,events}=p;
  const entry={turn:s.turn+1,leg:s.leg,terrain:f.type,foe:f.kind,order:a,
    outcome,advance,events,split:p.wave?.split??null,remaining:p.next.left,active:active(p.next),safe:p.next.safe.length};
  if (game.individual && !p.wave) {
    entry.defenders=p.log.defenders;
    if (s.reserve>=0 && p.log.contact.line.includes(s.reserve)) entry.defenders=[s.reserve,...entry.defenders];
  }
  game.journal.push(entry);
  game.moves.push(a);
  game.s=p.next;
  return entry;
}
export const record=game=>({seed:game.s.map.seed,moves:game.moves});
