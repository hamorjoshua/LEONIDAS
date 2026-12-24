import { scenario, start, responses, resolve, finished, swap } from '../../sim/withdrawal/model.js';
import { enemy } from '../../sim/withdrawal/play.js';
import { deploy, guardSlots, playMoves, rotate } from './lines.js';

export const rules = { opportunity: true };
export const starter = 80;
export const names = { line:'Infantry', horse:'Cavalry', grenadiers:'Grenadiers', pioneers:'Pioneers', guns:'Artillery' };
export const ground = { ridge:'Ridge', village:'Village', plain:'Plain', pass:'Pass', forest:'Forest', ford:'Ford' };
export const actions = { defend:'Defend', withdraw:'Withdraw', delay:'Delay', counter:'Counter', obstruct:'Obstruct' };
export const postures = { press:'Press', regroup:'Regroup', reinforce:'Reinforce', harass:'Harass', assault:'Assault' };
export const roads = ['I','II','III'];
export const ordinal = id => (id + 1) + (['st','nd','rd'][id] ?? 'th');
export const name = (map,id) => ordinal(id)+' '+names[map.arms[id]];
export const miles = n => n+(n===1?' mile':' miles');

export function shortest(s) {
  if (s.route >= 0) return s.route;
  const choices = s.map.roads[s.leg];
  return choices ? Number(choices[1].length < choices[0].length) : -1;
}

// The selected lane is binding only once an order is issued. Until later
// forks are decided, the counter always quotes the shortest remaining way.
export function distance(s, route = shortest(s)) {
  if (s.leg >= s.map.roads.length) return 0;
  let total = s.map.roads[s.leg][route].length - s.offset;
  for (let leg = s.leg + 1; leg < s.map.roads.length; leg++)
    total += Math.min(...s.map.roads[leg].map(r => r.length));
  return total;
}

export function contact(s, route) {
  if (finished(s) || ![0,1].includes(route) || (s.route >= 0 && route !== s.route))
    throw Error('Road is unavailable');
  const f = enemy(s, route, rules);
  if (!s.slots) return { f, options: responses(s, f, rules) };
  // Only this line can form a defence. A withdrawal exposes the column
  // behind its gaps as well, up to the original width of the road.
  const formed = { ...f, capacity:Math.min(f.capacity,guardSlots(s).filter(id=>id!==null).length) };
  const options = responses(s,formed,rules);
  if (formed.capacity < f.capacity) {
    options[options.findIndex(a=>a.op==='withdraw')]=responses(s,f,rules).find(a=>a.op==='withdraw');
  }
  return { f:formed,options };
}

export function preview(s, route, op, commit) {
  const { f, options } = contact(s, route);
  const kind = [op,'defend','withdraw'].find(k => options.some(a => a.op === k));
  const group = options.filter(a => a.op === kind);
  const a = group.find(x => x.commit === commit) ?? group.at(-1);
  const after = resolve(s, f, a);
  const next = s.slots ? rotate(s,after) : after;
  return { f, options, a, group, next, casualties: next.lost.slice(s.lost.length),
    gain: distance(s, route) - distance(next) };
}

export function fresh(seed = starter) {
  return { seed, entries: [] };
}

// Preserve orders and swaps from the original queue up to the exact turn
// where the player first opens a saved campaign with the new formation.
export function enableLines(record) {
  // An unfinished exchange still needs its gaps. Deploy immediately before
  // that order so the result, journal and undo all share the same formation.
  const pending=record.entries.at(-1)?.swap===null;
  return { ...record, linesFrom:record.linesFrom ?? (record.entries.length - Number(pending)) };
}

// A null swap leaves reorganization open. Replay its draft or the confirmed
// moves, including older saves with a single move or a numeric queue swap.
export function reconstruct(record) {
  const { seed, entries } = record;
  const map = scenario(seed);
  let s = start(map), pending = false;
  let moved=new Set();
  if (record.linesFrom===0) s=deploy(s);
  const routes = [], log = [];
  if (!Array.isArray(entries) || entries.length > 24) throw Error('Invalid journal');
  for (const e of entries) {
    if (pending || finished(s)) throw Error('Turn already resolved');
    const p = preview(s,e.route,e.op,e.commit);
    if (p.a.op !== e.op || p.a.commit !== e.commit) throw Error('Invalid order');
    routes[s.leg] = e.route;
    const turn={ ...p, before:s, exchange:e.swap, steps:[] };
    log.push(turn);
    s = p.next;
    pending = e.swap === null;
    if (finished(s) && e.swap !== -1) throw Error('Retreat is over');
    if (s.slots && e.swap!==-1) {
      const moves=pending ? e.draft ?? [] : e.swap;
      const result=playMoves(s,Array.isArray(moves) ? moves : [moves]);
      s=result.s;
      turn.steps=result.steps;
      if (pending) moved=result.moved;
    } else if (!pending && e.swap!==-1) s=swap(s,e.swap);
    if (s.turn===record.linesFrom) s=deploy(s);
  }
  return { s, map, routes, log, moved, phase: finished(s) ? 'end' : pending ? 'reform' : 'order' };
}

export function issue(record, p) {
  const e = { route:p.f.route, op:p.a.op, commit:p.a.commit, swap:finished(p.next) ? -1 : null };
  return { ...record, entries: record.entries.concat(e) };
}

export function editFormation(record,moves) {
  const last = record.entries.at(-1);
  if (last?.swap!==null || record.linesFrom===undefined || !Array.isArray(moves))
    throw Error('No formation to edit');
  return { ...record, entries:record.entries.slice(0,-1).concat({...last,draft:moves}) };
}

export function reorganize(record, move) {
  const last = record.entries.at(-1);
  if (last?.swap !== null) throw Error('No swap due');
  const {draft,...order}=last;
  return { ...record, entries:record.entries.slice(0,-1).concat({...order,swap:move ?? draft ?? -1}) };
}

export function undo(record) {
  const earlier={ ...record, entries:record.entries.slice(0,-1) };
  if (earlier.linesFrom!==undefined) earlier.linesFrom=Math.min(earlier.linesFrom,earlier.entries.length);
  return earlier;
}
