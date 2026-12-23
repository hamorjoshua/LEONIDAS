// Slots are the physical formation. The combat model reads a top-to-bottom,
// left-to-right view of the same regiments, skipping empty positions.
export const width=4;
export const depth=3;
export const rank=slot=>Math.floor(slot/width);
export const lineNames=['I','II','III'];
export const position=slot=>lineNames[rank(slot)]+' · '+(slot%width+1);
const occupied=id=>id!==null;
const group=(slots,row)=>slots.slice(row*width,(row+1)*width);

function arrange(s,slots) {
  return {...s,slots,column:slots.filter(occupied)};
}

export function deploy(s) {
  const slots=Array(width*depth).fill(null);
  slots.splice(0,s.column.length,...s.column);
  return arrange(s,slots);
}

export function firstLine(s) {
  const first=s.slots.findIndex(occupied);
  return first<0?0:rank(first);
}

export function guardSlots(s) {
  return group(s.slots,firstLine(s));
}

export function canMove(slots,from,to) {
  return Number.isInteger(from) && Number.isInteger(to) && from!==to &&
    slots[from]!=null && to>=0 && to<slots.length && Math.abs(rank(from)-rank(to))<=1;
}

export function moveUnit(s,move) {
  if (move===null) return s;
  const {from,to}=move;
  if (!canMove(s.slots,from,to)) throw RangeError('Choose another position at most one line away');
  const slots=s.slots.slice();
  // A gap moves back to the source just like a second regiment would.
  [slots[from],slots[to]]=[slots[to],slots[from]];
  return arrange(s,slots);
}

export function rotate(s,after) {
  // Remove committed regiments without closing holes in surviving lines.
  // Only whole empty lines rotate out at the end of an exchange.
  const remaining=new Set(after.column);
  const slots=s.slots.map(id=>remaining.has(id)?id:null);
  const lines=[];
  for (let i=0;i<depth;i++) {
    const line=group(slots,i);
    if (line.some(occupied)) lines.push(line);
  }
  const next=lines.flat();
  while (next.length<slots.length) next.push(null);
  // Rested troops join behind the last ready regiment when space permits.
  // If the back is full they fill the rearmost gaps, in order.
  const returning=s.recovering.filter(id=>remaining.has(id));
  const tail=next.findLastIndex(occupied)+1;
  const gaps=next.flatMap((id,i)=>id===null?[i]:[]);
  const atBack=gaps.filter(i=>i>=tail);
  const extra=returning.length-atBack.length;
  const places=extra>0 ? gaps.filter(i=>i<tail).slice(-extra).concat(atBack) : atBack;
  returning.forEach((id,i)=>{next[places[i]]=id;});
  return arrange(after,next);
}
