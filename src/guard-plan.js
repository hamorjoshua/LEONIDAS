import {draft, nameOf} from './retreat-model.js';

// Only a complete order is passed to the simulator or recorded in the save.
// Picking up a piece and changing the payment are reversible planning steps.
export function guardPlan(s,requested) {
  const preview=draft(s,requested,true);
  if (!preview || preview.wave) return preview;
  const {f,a,legal}=preview;
  const lift=requested?.lift;
  if (f.ready.includes(lift) && legal.some(o=>o.unit===lift)) {
    const line=f.ready.filter(i=>i!==lift);
    let defence=f.defence-s.strength[lift];
    if (s.reserve>=0 && defence<f.power) {
      line.push(s.reserve);
      defence+=s.strength[s.reserve];
    }
    const contact={line,defence,attack:f.power};
    const risk=defence<f.power?'The remaining guard needs support.':'The remaining guard can hold.';
    return {...inProgress(preview,'Choose a duty'),lift,prior:requested.prior,log:{advance:0,contact},
      description:'Detaching the '+nameOf(s,lift)+' costs '+s.strength[lift]+' strength. '+risk};
  }

  const {contact,defenders}=preview.log;
  const line=contact.line.filter(id=>id!==s.reserve);
  const strength=id=>s.strength[id]+Number(a.op==='equip' && a.target===id);
  const reserve=contact.line.includes(s.reserve)?s.strength[s.reserve]:0;
  const required=Math.max(0,contact.attack-reserve);
  const available=contact.defence-reserve;
  const chosen=requested?.pick??defenders;
  const selected=line.filter(id=>chosen.includes(id));
  const total=selected.reduce((v,id)=>v+strength(id),0);
  const missing=Math.min(required,available)-total;
  const editable=required>0 && available>required && line.some(id=>available-strength(id)>=required);
  const payment={selected,required,total,strength,reserve,editable,manual:!!requested?.pick||!!a.defenders};
  let plan=preview;
  if (missing>0) {
    plan=inProgress(preview,'Commit '+missing+' more '+(missing===1?'point':'points')+' of strength');
  } else if (requested?.pick) {
    plan=draft(s,{...a,defenders:selected},true);
  }
  return {...plan,payment};
}

function inProgress(p,pending) {
  return {...p,pending,log:{...p.log,advance:0},following:[],next:null,
    losses:[],dispersed:[],events:[],outcome:pending,advance:'',danger:false};
}

// Looking at duties and putting the piece back should preserve even an
// unfinished selection. Choosing a new duty starts a fresh automatic defence.
export function pickUp(p,id) {
  const route=p.f.route;
  const prior=p.prior??(p.a.unit>=0?{route}:p.payment?.manual?
    {...baseOrder(p.a),pick:p.payment.selected}:p.a);
  if (id===(p.lift??p.a.unit)) return prior;
  return {route,lift:id,prior};
}

export function toggleDefender(p,id) {
  const {selected}=p.payment;
  const pick=selected.includes(id)?selected.filter(i=>i!==id):[...selected,id];
  return {...baseOrder(p.a),pick};
}

export function baseOrder({route,op,unit,target}) {
  return {route,op,unit,target};
}
