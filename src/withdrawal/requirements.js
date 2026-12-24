import { contact } from './campaign.js';
import { finished, home } from '../../sim/withdrawal/model.js';

const foot = arm => arm==='line' || arm==='grenadiers';

// Explain why an order is missing from the hand. Check the requirements in
// the order a player would meet them. Conditions that no formation can fix
// come before the ones a move could satisfy. Call this only for orders the
// combat model has refused, so the last reason for each order is the remainder.
export function obstacle(s,f,op) {
  const { capacity,pressure,posture,road,front }=f;
  const [head,second]=s.column.slice(0,capacity).map(id=>s.map.arms[id]);
  const limit=road.friendly-Number(posture==='harass');
  const strength=n=>n>limit
    ? ['Too few can fight',`Only ${limit} can fight here, too few for this order.`]
    : [`Needs ${n} in line`,`Needs ${n} regiments in the fighting line.`];
  if (!capacity) return ['No guard ready','Every surviving regiment is resting.'];
  switch (op) {
    case 'defend': {
      if (!pressure) return ['No attack to meet','There is no attack to defend against.'];
      const least=Math.max(2,pressure-1);
      if (least>capacity) return strength(least);
      return ['Needs two foot together','Four can defend only with two infantry or grenadier regiments side by side.'];
    }
    case 'delay':
      if (s.delay) return ['Not twice in a row','You delayed last turn. Give another order first.'];
      if (!pressure && posture!=='regroup') return ['No enemy to delay','There is no enemy to delay.'];
      if (head!=='horse') return ['Needs cavalry first','Put cavalry first in the rear guard to delay.'];
      // However many are in line, only two regiments can delay.
      if (pressure>4) return ['Attack too strong','A delay can hold off an attack of 4 at most.'];
      return strength(2);
    case 'counter':
      if (!s.delay) return ['Follows a Delay','Delay this turn, then lead with grenadiers to counter.'];
      if (!front.length) return ['No enemy in contact','There is no enemy in contact to strike.'];
      if (head!=='grenadiers') return ['Needs grenadiers first','Put grenadiers first in the rear guard to counter.'];
      return ['Needs a larger guard','Too few regiments can fight to counter this attack.'];
    case 'obstruct':
      if (road.type==='plain') return ['Not on plains','Open plains cannot be obstructed.'];
      if (s.blocked) return ['Already in place','The road behind you is still obstructed.'];
      if (limit<2) return strength(2);
      if (!foot(head)) return ['Needs foot, then pioneers','Put infantry or grenadiers first and pioneers second.'];
      return ['Needs pioneers second','Put pioneers second in the rear guard, behind infantry or grenadiers.'];
  }
}

// The enemy's reply if the formation stays as it is. After crossing a fork,
// quote both roads because the player has yet to choose one.
export function aftermath(next) {
  if (finished(next)) return { end:home(next)?'home':'lost' };
  const lanes=next.route<0 ? [0,1] : [next.route];
  const attacks=lanes.map(lane=>contact(next,lane).f.pressure);
  return { resting:next.recovering.length, low:Math.min(...attacks), high:Math.max(...attacks) };
}
