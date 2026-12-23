import {ico} from './insignia.js';
import {miniature} from './miniatures.js';
import {arms,foes,hasKit,jobs,nameOf,ordinal,roadNames} from './retreat-model.js';

function card(p,id) {
  const {a,f,legal,s,payment}=p;
  const arm=s.map.roster[id];
  const lifted=p.lift===id;
  const assigned=a.unit===id;
  const chosen=lifted||assigned;
  const power=payment?.strength(id)??s.strength[id];
  const canAssign=legal.some(x=>x.unit===id);
  const defending=payment?.selected.includes(id);
  const role=lifted?'Selected':assigned?jobs[a.op]:!payment?'In line':defending?'Defend':'Ready';
  const label=nameOf(s,id)+', strength '+power;
  const equipped=hasKit(s,id)||(a.op==='equip'&&a.target===id);
  const action=canAssign?'lift':'unit';
  const title=chosen?'Return to line':canAssign?'Choose a duty':f.ready.includes(id)?'Details':'Reinforcement';
  const control=chosen||!payment||!payment.editable?
    `<span class="duty ${defending?'fighting':''}">${defending?ico('stand'):''}${role}</span>`:
    `<button class="duty ${defending?'fighting':''}" data-do="defend" data-n="${id}"
      aria-label="Defend with ${label}" aria-pressed="${defending}">${ico('stand')}${role}</button>`;
  return `<div class="guard-slot ${chosen?'chosen':''}">
    <button data-do="${action}" data-n="${id}" class="regiment ${arm}" aria-label="${title} · ${label}${equipped?', equipped':''}" ${canAssign?'aria-pressed="'+chosen+'"':''}>
      <span class="face">${miniature(arm,'portrait')}
        <span class="serial">${ordinal(id+1)}</span><span class="power">${power}</span>
        ${equipped?'<i class="tool">'+ico('equip')+'</i>':''}
      </span>
      <span class="rank">${arms[arm]}</span>
    </button>${control}
  </div>`;
}

export function formation(p,v) {
  const {s,f,payment}=p;
  const slots=v.slots.filter(id=>id!==s.reserve);
  const count=payment?payment.total+payment.reserve:0;
  const difference=(payment?.manual?count:v.defence)-v.attack;
  const balance=difference<0?(-difference)+' short':difference===0?'Even':
    difference+(payment?.manual?' extra':' spare');
  const reserve=v.line.includes(s.reserve);
  return `<div class="guard-balance">
      <span>${ico('stand')} ${payment?.manual?'Defence':'Guard'} <b>${payment?.manual?count:v.defence}</b></span>
      <span class="bad">${foes[f.kind]} <b>${v.attack}</b></span>
      <span class="${difference<0?'bad':'good'}">${balance}</span>
    </div>
    <div class="guard" role="group" aria-label="Rear guard">
      ${[0,1,2,3].map(k=>k<slots.length?card(p,slots[k]):
        `<span class="empty">${k>=f.capacity?ico('lock-keyhole'):'<i>+</i>'}<small>${k>=f.capacity?'Narrow':'Vacant'}</small></span>`).join('')}
    </div>
    <div class="payment">
      <span class="${payment&&count<v.attack?'bad':''}">${payment?`Committed <b>${count} / ${v.attack}</b>`:'Guard −'+s.strength[p.lift]}${reserve?' · Reserve +'+s.strength[s.reserve]:''}</span>
      ${payment?.manual?`<button data-do="auto" class="link">${ico('rotate-ccw')} Auto defence</button>`:
        payment?.editable?'<span>Tap shields to choose defenders</span>':payment?'<span>'+(!v.attack?'No attack':payment.required?'All needed':'Reserve covers attack')+'</span>':''}
    </div>`;
}

const sequence=['stand','delay','yield','volley','counter','sortie','scout','raid','rally','works','burn','equip','pontoon','march','reserve'];
export function assignments(p) {
  const {a,legal,s}=p;
  const unit=p.lift??a.unit;
  const duties=legal.filter(order=>order.unit===unit);
  const options=sequence.map(op=>duties.find(x=>x.op===op)).filter(Boolean);
  const targets=duties.filter(x=>x.op==='equip');
  return `<div class="duty-title">
      <b>${unit>=0?nameOf(s,unit):'Line orders'}</b>
      ${unit>=0?'<button class="link" data-do="return">'+ico('rotate-ccw')+' Return to line</button>':legal.some(x=>x.unit>=0)?'<span>Tap a regiment for duties</span>':''}
    </div>
    <div class="ops guard-ops" role="group" aria-label="Orders" style="--choices:${options.length>4?3:options.length}">
      ${options.map(x=>`<button data-do="select" data-n="${legal.indexOf(x)}" data-op="${x.op}" aria-pressed="${a.op===x.op}">${ico(x.op)}<span>${jobs[x.op]}</span></button>`).join('')}
    </div>
    ${a.op==='equip'&&targets.length>1?`<div class="picker"><span>Equip</span><div>${targets.map(x=>
      `<button data-do="select" data-n="${legal.indexOf(x)}" aria-pressed="${a.target===x.target}" aria-label="Equip ${nameOf(s,x.target)}">${miniature(s.map.roster[x.target])}${ordinal(x.target+1)}</button>`).join('')}</div></div>`:''}`;
}

export function nextGuard(p) {
  const {following,next}=p;
  if (!following.length) return '';
  return `<div class="next-guard">${following.map(f=>{
    const title=following.length>1?roadNames[f.type]:next.leg===3?'First wave':'Next guard';
    return `<button data-do="forecast" aria-label="${title} · ${f.ready.map(id=>nameOf(next,id)).join(', ')}. Full forecast">
      <span class="next-label"><b>${title}</b><small>${next.grace?'Unopposed':foes[f.kind]+' '+f.power}</small></span>
      <span class="next-pieces">${f.ready.map(id=>`<span class="next-piece" title="${nameOf(next,id)}">
        ${miniature(next.map.roster[id])}<span>${ordinal(id+1)}</span><b>${next.strength[id]}</b></span>`).join('')}</span>
      <span class="next-total">${ico('stand')} ${f.defence}</span>${ico('chevron-right')}
    </button>`;
  }).join('')}</div>`;
}
