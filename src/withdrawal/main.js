import './style.css';
import './formation.css';
import { ico, finishes, crest } from '../insignia.js';
import { miniature } from '../miniatures.js';
import { roadsFor } from '../march-map.js';
import { finished, home } from '../../sim/withdrawal/model.js';
import { names, actions, ground, roads, postures, ordinal, name, miles, shortest, distance,
  contact, preview, fresh, enableLines, reconstruct, issue, editFormation, reorganize, undo } from './campaign.js';
import { firstLine, guardSlots, lineNames, width, position, canMove } from './lines.js';
import { compareFormations, unlocks } from './formation.js';
import { obstacle, aftermath } from './requirements.js';
import { bindMovement } from './movement.js';
import { drawField, overview, roadAt } from './field.js';

const $ = id => document.getElementById(id);
const ledger = $('ledger');
const key = 'leonidas.withdrawal.v1';
const icon = { defend:'stand', withdraw:'march', delay:'delay', obstruct:'works', counter:'counter' };
const foe = { line:'infantry', horse:'cavalry', guns:'battery' };
const intent = {
  press:'The enemy presses', harass:'Cavalry harass', regroup:'The enemy regroups',
  reinforce:'Reserves arrive', assault:'The enemy assaults'
};
const effect = {
  press:'The pursuers advance in line.',
  harass:'One fewer position. Withdraw loses a mile.',
  regroup:'No attack this turn. A full line forms next.',
  reinforce:'An extra enemy joins. Gain one more mile.',
  assault:'Attack rises by one. All attackers retire after contact.'
};
let storage = true;
function resume() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Number.isInteger(saved?.seed) && saved.seed >= 1 && saved.seed <= 999999) {
      const current=enableLines(saved);
      reconstruct(current);
      return current;
    }
  } catch { storage = false; }
  return enableLines(fresh());
}
let record = resume(), state = reconstruct(record), game;
let lane, order, count, asked, pick, inspecting = false;
// Has the player taken a road at the current fork? It can change until an order.
let settled = false;
function save(next) {
  state = reconstruct(next);
  record = next;
  try { localStorage.setItem(key,JSON.stringify(record)); storage = true; }
  catch { storage = false; }
}
function update(next, choice) {
  save(next);
  lane = choice?.route;
  order = choice?.op;
  count = choice?.commit;
  settled = choice?.route !== undefined;
  inspecting = false;
  asked = undefined;
  if (ledger.open) ledger.close();
  render();
  if (window.scrollY > 0) window.scrollTo(0,0);
}

function revise(moves,keyboard) {
  save(editFormation(record,moves));
  render();
  if (keyboard) (document.querySelector('.position.occupied:enabled') ?? document.querySelector('[data-act="confirm"]')).focus();
}

const tile = (id, style) => miniature(game.map.arms[id],style);
const roll = ids => ids.map(id=>name(game.map,id)).join(', ') || 'None';
const small = (label, value) => `<span><small>${label}</small><b>${value}</b></span>`;
const pressed = bool => `aria-pressed="${bool}"`;
const cost = (loss,gain) => `${loss} lost · ${gain} mi`;
const turn = s => `Turn ${s.turn+1}`;
const roadTitle = (s,l) => `Road ${roads[s.leg]} · ${ground[s.map.roads[s.leg][l].type]}`;
const away = (s,route) => s.leg===roads.length ? (home(s)?'Across the river':'At the crossing') : roadTitle(s,route);
function masthead({s,route}) {
  return `${finishes}<div class="bar">
    <button data-act="army" class="counter">${miniature('line')}<span>${s.map.arms.length-s.lost.length}<small>Regiments</small></span></button>
    <button data-act="campaign" class="title">${crest}<span>In Good Order</span>${crest}</button>
    <button data-act="map" class="counter"><span>${distance(s,route)}<small>Miles to safety</small></span>${ico('flag')}</button>
  </div>`;
}

const trait = {
  plain:'Withdraw 3 mi · no Obstruct', ridge:'Includes −1 for high ground',
  forest:'Counter grazes their whole line', village:'Counter hits their whole line',
  pass:'Counter drives a unit back', ford:'Counter drives a unit back'
};

// The road is a step of its own. Pressing one takes it. Only a road the
// player has come back to change is marked.
function crossroads({s,taken}) {
  const pair = roadsFor(s.map)[s.leg].sort((a,b)=>a.side-b.side);
  return `<h2 class="sr">Choose road ${roads[s.leg]}</h2>
    ${s.turn ? '' : '<p class="aim">Get as many regiments across the river as you can.</p>'}
    <div class="fork">${pair.map(({lane:i,side,type})=>{
      const r=s.map.roads[s.leg][i];
      return `<button data-act="lane" data-id="${i}"${taken===i?' aria-current="true"':''}>
        <strong><span class="direction ${side<0?'left':'right'}">${ico('arrow-right')}</span>${ground[type]} · ${r.length} mi</strong>
        <span>Attack <b>${contact(s,i).f.pressure}</b> · ${r.friendly} against ${r.enemy}</span>
        <em>${trait[type]}</em></button>`;
    }).join('')}</div>`;
}

function itinerary({s,route,phase}) {
  const open = s.route<0 && phase!=='end';
  const left = phase==='end' ? (home(s)?'Retreat complete':'Column lost') : open ? 'Change' :
    `${s.map.roads[s.leg][route].length-s.offset} mi to ${s.leg===2?'safety':'the fork'}`;
  return `<button class="itinerary" data-act="${open?'survey':'map'}">${ico(open?'route':'map')}
    <strong>${away(s,route)}</strong><span>${left}</span></button>`;
}

function hint({a,f,next}) {
  if (home(next)) return 'Every surviving regiment crosses the river.';
  if (finished(next)) return 'Your last regiments will be overrun.';
  if (!a.commit) return 'Everyone is resting. The convoy moves alone.';
  switch (a.op) {
    case 'defend': return 'Drive the entire enemy line back into reserve.';
    case 'delay': return 'Block one arrival. Lead with grenadiers to counter.';
    case 'obstruct': return 'Block one enemy arrival on each of the next two turns.';
    case 'counter': return `Hit ${a.hits.length===1?'one regiment':a.hits.length+' regiments'} first. Attack ${f.pressure===a.pressure?'stays at '+a.pressure:f.pressure+' → '+a.pressure}.`;
    case 'withdraw':
      if (a.loss>f.capacity) return 'Gaps expose the reserves. Also lost · '+roll(game.line.slice(f.capacity,a.loss))+'.';
      return a.loss ? 'Trade the exposed rear guard for distance.' : 'Gain ground without losing a regiment.';
  }
}
function guard({f,a,next}) {
  if (!f.capacity) return `<div class="empty">No guard available · ${next.lost.length-game.s.lost.length} at risk</div>`;
  return `<div class="guard">${guardSlots(game.s).map(id=>{
    if (id===null) return `<button class="guard-gap" data-act="army">Gap</button>`;
    const i=game.line.indexOf(id);
    const status = i<a.loss ? 'Lost' : home(next) ? 'Safe' : i>=f.capacity ? 'Reserve' : i<a.commit ? 'Rest' : 'Ready';
    return `<button data-act="army" aria-label="${name(game.map,id)}, ${status}. View army">
      <span class="number">${ordinal(id)}</span>
      <b>${names[game.map.arms[id]]}</b><span class="status ${status}">${status}</span></button>`;
  }).join('')}</div>`;
}

function outcome(p) {
  if (finished(p.next)) return home(p.next)?'Safety reached':'Column destroyed';
  return p.next.column.length ? `Next line · ${roll(guardSlots(p.next).filter(id=>id!==null))}` : 'No guard next turn';
}
const attackRange = ({low,high}) => low===high ? low : `${low} or ${high}`;
function nextLine(p) {
  const known=!finished(p.next) && p.next.column.length;
  const gaps=known ? guardSlots(p.next).filter(id=>id===null).length : 0;
  const title=known ? `Next line${gaps ? ` · ${gaps} ${gaps===1?'gap':'gaps'}` : ''}` : outcome(p);
  const units=known ? `<span class="next-line">${guardSlots(p.next).map(id=>id===null ? '<span class="open">Gap</span>' :
    `<span>${ordinal(id)} <b>${names[p.next.map.arms[id]]}</b></span>`).join('')}</span>` : '';
  return `<button class="tomorrow" data-act="army"><span>${ico('people')} ${title} ${ico('chevron-right')}</span>${units}</button>`;
}

function consequence(next) {
  const after=aftermath(next);
  if (after.end) return `<span class="then ${after.end}">${after.end==='home'?'Reach safety':'Army destroyed'}</span>`;
  return `<span class="then">${after.resting} rest<span>Next attack <b>${attackRange(after)}</b></span></span>`;
}

function orders({s,p}) {
  const { f, a, options, group, gain }=p;
  const choices = Object.keys(actions).map(op=>{
    const title=`<strong>${actions[op]}</strong>`;
    if (!options.some(x=>x.op===op)) return `<button class="locked" data-act="locked" data-id="${op}" aria-label="${actions[op]}, unavailable. ${obstacle(s,f,op)[1]}">
      ${title}<span>${obstacle(s,f,op)[0]}</span></button>`;
    const x=op===a.op ? p : preview(s,f.route,op);
    return `<button data-act="order" data-id="${op}" ${pressed(x===p)}>
      <span class="corner toll">${x.a.loss}<span class="sr"> lost,</span></span>
      <span class="corner gain">${x.gain}<span class="sr"> ${x.gain===1?'mile':'miles'} gained.</span></span>
      ${title}${consequence(x.next)}</button>`;
  }).join('');
  const note = !f.pressure && f.posture==='press' ? 'The road is clear. Withdraw without losses.' :
    f.posture==='press' && s.massing ? 'A fresh enemy line returns.' : effect[f.posture];
  return `<button class="intent" data-act="enemy">
      <span><small>${turn(s)} · ${ground[f.road.type]}</small><h2>${!f.pressure && f.posture==='press'?'No contact':intent[f.posture]}</h2></span>
      <span class="attack"><b>${f.pressure}</b> Attack ${ico('chevron-right')}</span>
    </button>
    <div class="note${f.posture!=='press' || !f.pressure?' important':''}">${note}</div>
    <div class="decision">
      <h3 class="sr">Your orders</h3>
      <div class="choices">${choices}</div>
      <p class="hint" role="status">${asked ? `<b>${actions[asked]}</b> · ${obstacle(s,f,asked)[1]}` : hint(p)}</p>
    </div>
    <div class="formation">
      <div class="section-title"><h3>Rear guard · ${f.capacity}</h3><div class="commit">
        ${group.length>1 ? `<span>Commit</span>${group.map(x=>`<button data-act="count" data-id="${x.commit}" aria-label="Commit ${x.commit} regiments" ${pressed(a===x)}>${x.commit}</button>`).join('')}` : `<span>${a.commit} committed</span>`}
      </div></div>
      ${guard(p)}
      ${nextLine(p)}
    </div>
    <div class="send"><div class="forecast">${small('Regiments',`${12-s.lost.length} → ${12-p.next.lost.length}`)}
      ${small('Miles left',`${distance(s,f.route)} → ${distance(s,f.route)-gain}`)}</div>
      <button class="primary" data-act="issue">${ico('flag')} Issue order</button></div>`;
}

function result(p) {
  const loss = p.casualties.length ? `Lost ${roll(p.casualties)}.` : 'No losses.';
  return `<h2>${actions[p.a.op]} · ${miles(p.gain)} gained</h2><p>${loss}</p>`;
}
function lineStatus(group,cap,exposed) {
  if (cap && exposed) return `${cap} in contact · gaps expose ${exposed} more`;
  if (cap) return `Rear guard · ${cap} in contact`;
  const present=group.filter(id=>id!==null).length;
  return present ? `Reserve · ${present}` : 'Open line';
}
function roster({s,plan,p,line,moved,available,openings}) {
  const slots=plan?.selected.slots ?? s.slots;
  const front=firstLine({slots});
  const engaged=(p ?? plan.selected).f.capacity;
  const exposed=plan?.selected.exposed ?? 0;
  const rows=lineNames.map((label,row)=>{
    const group=slots.slice(row*width,(row+1)*width);
    const cap=row===front ? engaged : 0;
    const positions=group.map((id,col)=>{
      const i=row*width+col;
      const location=`Line ${label}, position ${col+1}`;
      if (id===null) {
        return `<button disabled class="position gap" aria-label="${location}, vacant">
          <span>${ico('plus')}</span><b>Gap</b></button>`;
      }
      const fighting=line.indexOf(id)<engaged;
      const done=moved.has(id);
      const status=done?', already moved':!p && !available.has(id)?', no legal move':'';
      const offers=[...new Set(openings.filter(x=>x.unit===id).map(x=>actions[x.op]))];
      const offer=offers.length ? ` data-unlocks="+ ${offers[0]}"` : '';
      const promise=offers.length ? `, can unlock ${offers.join(' or ')}` : '';
      return `<button class="position occupied${done?' moved':''}${fighting?' fighting':''}"${offer}
        data-unit="${name(s.map,id)}" aria-label="${location}, ${name(s.map,id)}${fighting?', rear guard':''}${status}${promise}"
        ${available.has(id)?'aria-pressed="false"':'disabled'}>
        <span class="ordinal">${ordinal(id)}</span>
        <span class="figures">${tile(id).repeat(s.map.arms[id]==='horse'?2:3)}</span>
        <b>${names[s.map.arms[id]]}</b></button>`;
    }).join('');
    return `<section class="rank${cap?' front':''}" aria-label="Line ${label}">
      <small>Line ${label}<span>${lineStatus(group,cap,exposed)}</span></small><div>${positions}</div></section>`;
  }).join('');
  return `<div class="files" aria-label="Army lines">${rows}</div>`;
}

function recovery({s,p}) {
  if (!s.recovering.length) return '';
  const units=s.recovering.map(id=>`<div>${tile(id)}<span>${ordinal(id)} <b>${names[s.map.arms[id]]}</b></span></div>`);
  return `<div class="recovery"><div><small>Resting · ${units.length}</small>
    <span>${p?'Return after this turn':'Rejoin at the back after next turn'}</span></div>
    <div class="resting-units">${units.join('')}</div></div>`;
}

function nextOrder(op,{selected,differences},openings) {
  const title=`<strong>${ico(icon[op])}${actions[op]}</strong>`;
  const { before,after,change }=differences.find(d=>d.op===op) ?? {};
  if (!after) {
    const [reason]=selected.locks[op];
    if (before) return `<div class="projection lost">${title}<em>${reason}</em></div>`;
    // Among equally cheap moves, point to a regiment whose badge agrees.
    const ways=openings.filter(x=>x.op===op && x.loss===openings.find(y=>y.op===op).loss);
    const way=ways.find(x=>openings.find(y=>y.unit===x.unit)===x) ?? ways[0];
    return way ? `<button class="projection locked" data-act="suggest" data-id="${way.from}">
        ${title}<em>Try the ${name(game.map,way.unit)} <span>${way.loss} lost</span></em></button>` :
      `<div class="projection locked">${title}<em>${reason}</em></div>`;
  }
  let detail=`${after.commit} committed`;
  if (op==='withdraw' && selected.exposed) detail=`${selected.exposed} from reserve`;
  if (change==='new') detail=`New · ${after.commit} committed`;
  if (change==='changed') detail=before.loss!==after.loss || before.gain!==after.gain ?
    'Was '+cost(before.loss,before.gain) : `${before.commit} → ${after.commit} committed`;
  return `<div class="projection ${change}" data-order="${op}">
    ${title}<span>${cost(after.loss,after.gain)}</span><em>${detail}</em></div>`;
}

function outlook(plan,openings,previewing=false) {
  const {base,selected,differences}=plan;
  const { f }=selected;
  const pressure=base.f.pressure===f.pressure ? f.pressure : `${base.f.pressure} → ${f.pressure}`;
  const unchanged=base!==selected && differences.every(d=>d.change==='same') && base.f.pressure===f.pressure;
  const heading=unchanged?'Same orders':previewing?'Order preview':'Next orders';
  return `<button class="next-enemy" data-act="enemy"><small>${heading}</small>
    <span>${ground[f.road.type]} · ${pressure} attack ${ico('chevron-right')}</span></button>
    <div class="projections">${Object.keys(actions).map(op=>nextOrder(op,plan,previewing?[]:openings)).join('')}</div>`;
}

function inspection({s,p}) {
  const {a,f,casualties,next}=p;
  const labels=(heading,ids)=>ids.length?`<small>${heading}</small><p>${roll(ids)}</p>`:'';
  return `<div class="outlook inspection">
    <small>Turn ${s.turn+1} · ${ground[f.road.type]}</small>
    <h3>${ico(icon[a.op])} ${actions[a.op]}</h3>
    <p>${a.commit} committed · ${miles(p.gain)}</p>
    ${labels('Would be lost',casualties)}
    ${home(next)?'<p>All survivors reach safety.</p>':labels('Would rest',next.recovering)}
    ${!finished(next)?`<p class="unchanged">${outcome(p)}</p>`:''}
    ${!finished(next)?'<p>After the order, each ready regiment can move once.</p>':''}
  </div>`;
}

function armyBoard(view) {
  const {s,line,log,p,draft,moved,available,openings}=view;
  let instruction=openings.length ? 'Each can move once · + shows new orders' : 'Tap or drag · Each regiment can move once';
  if (p) instruction='Fight from left to right in the first occupied line';
  else if (!line.length) instruction='No ready regiments';
  else if (moved.size) instruction=`✓ ${moved.size} moved · ${available.size ? available.size+' can still move' : 'No moves left'}`;
  const last=log.at(-1);
  const receipt=p?'':`<button class="receipt" data-act="log">
    ${ico(icon[last.a.op])}<span><strong>Turn ${s.turn} · ${actions[last.a.op]} · ${miles(last.gain)} gained</strong>
    ${last.casualties.length ? `Lost ${roll(last.casualties)}` : 'No losses'}</span>${ico('chevron-right')}</button>`;
  const controls=p?`<button class="primary" data-act="return">${ico('map')} Back to ${s.route<0 && !settled?'the map':'orders'}</button>`:
    `${draft.length?`<button class="secondary" data-act="back">${ico('undo-2')} Undo move</button>`:''}
    ${draft.length>1?'<button class="secondary" data-act="clear">Reset</button>':''}
    <button class="${!draft.length && openings.length?'secondary':'primary'}" data-act="confirm">${draft.length?'Confirm':'Keep formation'} ${ico('arrow-right')}</button>`;
  return `<div class="reform-title"><div><h2>${p?'Army formation':'Reorganize'}</h2>
      <span role="status">${instruction}</span></div>
      <button data-act="losses">${s.lost.length} lost ${ico('chevron-right')}</button></div>
    ${receipt}
    ${!p && s.route<0?itinerary(view):''}
    ${roster(view)}
    ${p?inspection(view):`<div class="outlook hand" aria-live="polite" aria-atomic="true">${outlook(view.plan,openings)}</div>`}
    ${recovery(view)}
    <div class="reform-actions">${controls}</div>`;
}

function end({s,log}) {
  return `<section class="finish">${crest}
    <small>${s.turn} turns · ${miles(log.reduce((n,x)=>n+x.gain,0))} marched</small>
    <h1>${home(s)?'Across the river':'Overrun'}</h1>
    <div class="score">${12-s.lost.length} <span>/ 12</span></div>
    <h3>Regiments saved</h3>
    <p>${home(s)?'The survivors have reached safety.':distance(s)===0?'Your last regiment fell at the crossing.':`The column fell ${miles(distance(s))} short of safety.`}</p>
    <button class="text" data-act="log">${ico('book')} Review the march</button>
    <button class="primary" data-act="retry">${ico('rotate-ccw')} Replay this march</button>
    <button class="secondary" data-act="new">New campaign</button>
  </section>`;
}

function render() {
  const {s,phase,moved}=state;
  const route = lane ?? shortest(s);
  const p = phase==='order' ? preview(s,route,order,count) : null;
  const draft=record.entries.at(-1)?.draft ?? [];
  const plan=phase==='reform' ? compareFormations(state.log.at(-1).next,s,route) : null;
  const available=new Set();
  if (plan) s.slots.forEach((id,from)=>{
    if (s.slots.some((_,to)=>canMove(s.slots,from,to,moved))) available.add(id);
  });
  const forecast=plan?.selected;
  const openings=plan ? unlocks(s,route,moved) : [];
  const charting=s.route<0 && phase!=='end' && !settled && !inspecting;
  game={...state,charting,taken:lane,route,p,plan,forecast,draft,available,openings,line:s.column};
  $('header').innerHTML=masthead(game);
  const showArmy=!charting && (phase==='reform' || inspecting);
  document.querySelector('main').classList.toggle('army-view',showArmy);
  document.querySelector('main').classList.toggle('chart-view',charting);
  $('routes').innerHTML=showArmy || charting?'':itinerary(game);
  $('orders').className=charting?'crossroads':showArmy?'reform':phase;
  $('orders').setAttribute('aria-label',charting?'Choose a road':showArmy?'Army formation':'Orders');
  $('orders').innerHTML=charting?crossroads(game):showArmy?armyBoard(game):phase==='order'?orders(game):end(game);
  if (showArmy && available.size) {
    const hand=document.querySelector('.hand');
    const ranks=document.querySelectorAll('.files .rank');
    pick=bindMovement(document.querySelector('.files'),document.querySelector('.reform-title span'),{
      s,route,moved,
      // Keep the board and its pointer capture intact as the hand changes.
      showHand(candidate) {
        const current=candidate ?? plan;
        hand.innerHTML=outlook(current,openings,!!candidate);
        const {slots,f,exposed}=current.selected;
        const front=firstLine({slots});
        ranks.forEach((rank,row)=>{
          const cap=row===front?f.capacity:0;
          rank.classList.toggle('front',cap>0);
          rank.querySelector('small span').textContent=lineStatus(slots.slice(row*width,(row+1)*width),cap,exposed);
        });
      },
      propose(choice) {
        revise([...draft,choice],document.activeElement?.matches('.position:focus-visible'));
      }
    });
  }
  const armyLink=showArmy?['map','map','Map']:['army','people','Army'];
  $('tools').innerHTML=[['campaign','menu','Campaign'],armyLink,['log','book','Journal'],['undo','undo-2','Undo'],['guide','book-open','Guide']]
    .map(([act,i,title])=>`<button data-act="${act}" ${act==='undo'&&(!s.turn || charting&&draft.length)?'disabled':''}>${ico(i)} ${title}</button>`).join('');
  $('map').setAttribute('aria-label',`${away(s,route)}, ${miles(distance(s,route))} to safety`);
  $('announce').textContent=`${12-s.lost.length} regiments, ${miles(distance(s,route))} to safety. `+
    (charting?`Choose road ${roads[s.leg]}.`:p?`${actions[p.a.op]}, ${cost(p.a.loss,p.gain)}. ${outcome(p)}.`:phase==='reform'?
      $('orders').querySelector('.reform-title span').textContent+'. '+$('orders').querySelector('.outlook').innerText:'Campaign over.');
  drawField(game);
}


function army({s,line,p}) {
  const roster = (ids,active=false) => ids.map((id,i)=>{
    let note = i===0?'Leads':'In column';
    if (p && i<p.f.capacity) note=i<p.a.loss?'Will be lost':home(p.next)?'Safe':i<p.a.commit?'Will rest':'Ready';
    return `<li>${tile(id)} <b>${name(s.map,id)}</b> ${active?`<span>${note}</span>`:''}</li>`;
  }).join('');
  if (finished(s)) return `<h3>Saved · ${line.length+s.recovering.length}</h3><ul>${roster(line.concat(s.recovering))}</ul>
    <h3>Lost · ${s.lost.length}</h3><ul>${roster(s.lost)}</ul>`;
  return `<p>Regiments fight in order from the head of the column. Each survivor you commit rests next turn and then joins the back.</p>
    <h3>Ready · ${line.length}</h3><ol>${roster(line,true)}</ol>
    <h3>Resting · ${s.recovering.length}</h3><ul>${roster(s.recovering)}</ul>
    <h3>Lost · ${s.lost.length}</h3><ul>${roster(s.lost)}</ul>`;
}
function enemyLine({s,p}) {
  const f=p?.f ?? game.forecast?.f ?? s;
  const units = list => list.map(u=>{
    const hit=p?.a.hits.find(h=>h.id===u.id);
    const dots = '●'.repeat(u.hp)+'○'.repeat((u.arm==='guns'?3:2)-u.hp);
    return `<li>${miniature(foe[u.arm])}<b>${ordinal(u.id)} ${names[u.arm]}</b>
      <span>${hit?hit.repel?'Repelled':hit.hp?'Hit':'Destroyed':u.age?'Tired':''} <em aria-label="${u.hp} strength">${dots}</em></span></li>`;
  }).join('');
  return `${f.posture?`<h3>${postures[f.posture]} · ${f.pressure} attack</h3><p>${effect[f.posture]}</p>`:''}
    <p>Two strength points give one attack, rounded up. A ridge reduces attack by one, down to a minimum of one while engaged.</p>
    <h3>In contact · ${f.front.length}</h3><ul>${units(f.front)}</ul>
    <p>After two exchanges, tired regiments rotate out. A successful defense sends the whole line to the back.</p>
    <h3>In reserve</h3><ul>${units(f.queue)}</ul>
    <p>Destroyed regiments are replaced at the back. You can slow the pursuit, but their reserves never run out.</p>`;
}
function movementEntry({next,exchange,steps}) {
  const {map,column}=next;
  // Older journals store the first index of an adjacent pair.
  if (typeof exchange==='number' && exchange>=0)
    return `<p>Swapped ${name(map,column[exchange])} and ${name(map,column[exchange+1])}.</p>`;
  const heading=exchange===null && steps.length ? '<p><b>Proposed formation</b></p>' : '';
  return heading+steps.map(({from,to,unit,other})=>other===null
    ? `<p>Moved ${name(map,unit)} from ${position(from)} to ${position(to)}.</p>`
    : `<p>Swapped ${name(map,unit)} and ${name(map,other)}.</p>`).join('');
}
function historyPage({log}) {
  return log.slice().reverse().map(p=>`<article><small>${turn(p.before)} · ${ground[p.f.road.type]} · ${postures[p.f.posture]} ${p.f.pressure}</small>
    ${result(p)}<p>${p.a.commit} committed. ${p.next.recovering.length} resting. ${miles(distance(p.next))} left.</p>
    ${movementEntry(p)}</article>`).join('') || '<p>Your orders, losses and movements will be recorded here after each exchange.</p>';
}
function fullMap({s,route}) {
  return `<p><b>${miles(distance(s,route))} to safety.</b> The count follows your selected road, then the shortest way at each future fork. A longer detour adds miles.</p>
    <canvas id="whole-map" aria-label="Three forks leading to the river crossing"></canvas>
    <p>Choose a road before issuing your first order at each fork. Each side can deploy only so many regiments at once on a given road.</p>`;
}
function guide() {
  return `<h3>Save as many of the twelve as you can</h3>
    <p>Reach the river with at least one regiment to escape. Every survivor counts, even if resting. There is no turn limit. The enemy has endless reserves.</p>
    <h3>Each turn</h3>
    <p>The enemy acts first. At a fork, compare the distance and the pursuit you’ll face, then tap a road to take it. You can change it until you give an order.</p>
    <p>Your first occupied line fights left to right, limited by the road width. Choose an order and how many regiments to commit. Losses are exact. <b>Lost</b> is permanent. <b>Rest</b> means sitting out one exchange before returning to the back. <b>Ready</b> stays in the column. <b>Reserve</b> is beyond the fighting width of this road or engagement.</p>
    <p>After an order you can move as many ready regiments as you like, <b>once each</b>. Stay in the same line or go one line forward or back. Fill a gap or swap with another regiment. A swap uses both regiments’ moves. A check mark shows who has moved. Another regiment can fill a gap you leave behind.</p>
    <p>Drag to preview next turn’s orders, or tap a regiment and its destination. Green orders are new. Crossed-out orders would become unavailable. A <b>+</b> on a regiment names an order it can unlock with one move, and tapping that order picks the regiment up. <b>Undo move</b> takes back the last move or swap. <b>Reset</b> clears all changes this turn. Confirm when your formation is ready.</p>
    <p>Gaps stay open until filled. Empty lines rotate out after an order. Resting regiments return at the back after the next exchange. Next turn’s costs assume the largest legal commitment. At forks you can compare roads before committing. Without a ready guard, any attack destroys the column.</p>
    <h3>Orders</h3>
    <p><b>Defend</b> moves one mile and sends all attackers back. You lose at least one. A larger guard can reduce losses. Four require two neighboring infantry or grenadier regiments. Commit at least two. Attack cannot exceed your commitment by more than one.</p>
    <p><b>Withdraw</b> moves two miles, three on plains. Lose one ready regiment per point of attack up to the road width. Any gaps can expose troops in reserve. Leading cavalry shelter one on the plain unless harassed.</p>
    <p><b>Delay</b> requires cavalry first. Block one arrival and open a counterattack next turn. No consecutive delays. Commit at least one regiment per two attack.</p>
    <p><b>Counter</b> requires grenadiers first after a delay with an enemy in contact. Strike before losses. Villages hit the whole line hard, forests lightly. Passes and fords repel a unit. Elsewhere strike one for two damage.</p>
    <p><b>Obstruct</b> needs infantry or grenadiers first, pioneers second. Block one enemy arrival for each of two turns. Unavailable on plains or while already obstructed.</p>
    <h3>The pursuit</h3>
    <p>The enemy weighs continuing the attack against falling back to regroup and returning in force. Tap the red map label to inspect enemy strength and reserves.</p>
    <p>On each order, the red corner is the number of regiments lost and the green corner is the miles gained. Dimmed orders are unavailable. Tap one to see what it needs. <b>Next attack</b> on each order is the enemy’s reply if you keep the formation it leaves. Reorganizing can change it. Near a fork it covers both roads.</p>
    <p>Each order travels one mile unless withdrawing or gaining a bonus when the enemy reinforces. Any extra miles carry through the next fork.</p>`;
}
function campaign() {
  return `<p>Lead as many of your twelve regiments as possible across the river. Every survivor counts.</p>
    <h3>Campaign № ${record.seed}</h3>
    <p>${storage?'Orders are saved automatically on this device.':'Storage unavailable. Your game lasts until you close this page.'}</p>
    <button class="primary" data-act="close">Continue</button>
    <button class="secondary" data-act="retry">Restart this march</button>
    <button class="secondary" data-act="new">New campaign</button>`;
}
function openPage(title,body) {
  ledger.innerHTML=`<div class="spine"><h2 id="heading">${title}</h2>
    <button data-act="close" aria-label="Close">${ico('x')}</button></div>
    <div class="pages">${body}</div>`;
  if (!ledger.open) ledger.showModal();
  ledger.scrollTop=0;
}
function losses({s}) {
  return s.lost.length ? `<ul>${s.lost.map(id=>`<li>${tile(id)} <b>${name(s.map,id)}</b></li>`).join('')}</ul>` :
    '<p>All twelve regiments are still with the column.</p>';
}
const pages = { army:['Army roll',army], losses:['Regiments lost',losses], enemy:['The pursuit',enemyLine], map:['Marching map',fullMap],
  log:['Campaign journal',historyPage], guide:['Field guide',guide], campaign:['In Good Order',campaign] };

function takeRoad(road,keyboard) {
  if (lane!==road) order=count=asked=undefined;
  lane=road;
  settled=true;
  render();
  window.scrollTo(0,0);
  if (keyboard) document.querySelector('[data-act="survey"]').focus();
}

document.addEventListener('click',e=>{
  if(e.target===ledger) {
    const r=ledger.getBoundingClientRect();
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) ledger.close();
    return;
  }
  if (game.charting && $('pins').parentElement.contains(e.target) && !e.target.closest('button')) {
    const road=roadAt(e.clientX,e.clientY);
    if (road!==undefined) takeRoad(road);
    return;
  }
  const button=e.target.closest('button[data-act]');
  if (!button || button.disabled) return;
  const {act,id}=button.dataset;
  if ((act==='army' && state.phase==='order' && !inspecting) || act==='return') {
    inspecting=act==='army';
    render();
    window.scrollTo(0,0);
    if (e.detail===0) document.querySelector(inspecting?'[data-act="return"]':'#tools [data-act="army"]').focus();
    return;
  }
  if (Object.hasOwn(pages,act)) {
    const [title,content]=pages[act];
    openPage(title,content(game));
    if (act==='map') overview($('whole-map'));
    return;
  }
  switch (act) {
    case 'close': return ledger.close();
    case 'suggest': return pick(+id);
    case 'locked': asked=id; break;
    case 'new': case 'retry': {
      const seed = act==='retry'?record.seed:(record.seed+Math.floor(Math.random()*999998))%999999+1;
      if (state.phase==='end' || !state.s.turn) return update(enableLines(fresh(seed)));
      return openPage(act==='retry'?'Restart this march?':'Start a new march?',
        `<p>Your current campaign will be replaced.</p>
        <button class="primary" data-act="replace" data-id="${seed}">Start over</button>
        <button class="secondary" data-act="close">Cancel</button>`);
    }
    case 'replace': return update(enableLines(fresh(+id)));
    case 'lane': return takeRoad(+id,e.detail===0);
    case 'survey':
      lane=game.route;
      settled=false;
      render();
      window.scrollTo(0,0);
      if (e.detail===0) $('orders').querySelector('[aria-current]').focus();
      return;
    case 'order': order=id; count=asked=undefined; break;
    case 'count': order=game.p.a.op; count=+id; asked=undefined; break;
    case 'issue': return update(issue(record,game.p));
    case 'undo': case 'back':
      if (game.draft.length) return revise(game.draft.slice(0,-1),e.detail===0);
      return update(undo(record),record.entries.at(-1));
    case 'clear': return revise([],e.detail===0);
    case 'confirm': return update(reorganize(record),{route:game.route});
    default: return;
  }
  render();
  if (e.detail===0) {
    const selector=`[data-act="${act}"][data-id="${id}"]`;
    document.querySelector(selector)?.focus();
  }
});
render();
