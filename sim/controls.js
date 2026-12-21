// Change only the named decision. River controls keep the road planner intact,
// including its expectations, then substitute the captain on arrival.
export const omissions={
  upgrades:['equip'], rally:['rally'], fortification:['works'], demolition:['burn'],
  offensive:['counter','raid'], transport:['march'], pontoon:['pontoon'],
  cavalry:['scout','raid'], reserve:['reserve'], sorties:['sortie'],
  withdrawal:['yield'], straightOnly:['detourRoad'], detourOnly:['directRoad'],
};
export const experiments={
  long:{horizon:6},
  longNoEquip:{horizon:6,bans:['equip']},
  longNoPontoon:{horizon:6,bans:['pontoon']},
  shortBridge:{bridgeDepth:2},
  noKeep:{keepCrew:false},
};
export const controls=[...Object.keys(omissions),...Object.keys(experiments)];
export function settings(name) {
  if (!controls.includes(name)) throw Error('Unknown experiment '+name);
  const {bans=[],...options}=experiments[name]??{};
  return {...options,banned:new Set(omissions[name]??bans)};
}
export const column=name=>omissions[name] ? 'without_'+name : name;
