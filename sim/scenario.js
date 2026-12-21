// The seed is used only here. Every subsequent position is public and deterministic.
export const commanders = ['Pursuer', 'Methodical', 'Manoeuvrist', 'Opportunist', 'Cautious'];
export const arms = ['grenadiers', 'pioneers', 'horse', 'line'];
export const enemies = ['screen', 'cavalry', 'infantry', 'flank', 'battery'];
export const ground = {
  ridge:    { cover: 1, flank: 0, guns: 1, horse: 0, width: 4 },
  orchard:  { cover: 0, flank: 1, guns: -1, horse: -1, width: 4 },
  village:  { cover: 1, flank: 1, guns: 0, horse: -1, width: 4 },
  plain:    { cover: 0, flank: 0, guns: 0, horse: 1, width: 4 },
  causeway: { cover: 0, flank: -1, guns: 1, horse: 0, width: 3 },
  ford:     { cover: 0, flank: 0, guns: 0, horse: 0, width: 3 },
  bridge:   { cover: 0, flank: -1, guns: 0, horse: 0, width: 4 },
};

function dice(seed) {
  let n = seed;
  return max => {
    n = (n + 0x6d2b79f5) >>> 0;
    let z = Math.imul(n ^ (n >>> 15), n | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return Math.floor((((z ^ (z >>> 14)) >>> 0) / 4294967296) * max);
  };
}

export function generate(seed) {
  if (!Number.isInteger(seed) || seed < 1 || seed > 0xffffffff) throw Error('Expected a positive uint32 seed');
  const rand = dice(seed);
  const pick = a => a[rand(a.length)];
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  // Every consecutive block of five assigns each commander once. Geography and
  // armies are drawn separately per seed, with no policy-dependent re-deals.
  const commander = commanders[(seed - 1) % commanders.length];
  const weather = pick(['dry', 'rain', 'fog']);
  const train = pick(['hospital', 'ordnance', 'baggage']);
  const roads = Array.from({length: 3}, () => {
    const a = pick(['plain', 'causeway', 'ford', 'ridge']);
    const b = pick(['village', 'orchard', 'ridge'].filter(t => t !== a));
    return [
      { type: a, extra: Number(a === 'ford' && weather === 'rain') },
      { type: b, extra: 1 + rand(3) + Number(train === 'ordnance' && weather === 'rain') },
    ];
  });
  const roster = shuffle([...arms, ...arms, ...Array.from({length:4}, () => pick(arms))]);
  const veterans = 3 + rand(4);
  const strength = shuffle(roster.map((_, i) => i < veterans ? 2 : 1));
  const host = shuffle([...enemies, ...Array.from({length: 2 + rand(3)}, () => pick(enemies))]);
  const enemy = host.map(kind => ({
    kind,
    force: ({ screen: 2, cavalry: 3, infantry: 4, flank: 3, battery: 5 })[kind] + rand(2),
    hp: (kind === 'battery' || kind === 'infantry' ? 3 : 2) + rand(2),
    interval: (kind === 'cavalry' || kind === 'flank' ? 1 : kind === 'battery' ? 3 : 2) + rand(2),
  }));
  const loads = [10, 10, 10].map((n,i) => n + rand(3) - 1 + Number(train === 'hospital' && i === 2));
  return { seed, commander, weather, train, roads, roster, strength, enemy, loads,
    headStart: rand(3), deadline: 19 + rand(4), bridgeWidth: 2 + rand(2) };
}
