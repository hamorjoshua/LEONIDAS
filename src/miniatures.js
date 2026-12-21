// Both army views share the same four-column tray. Row two is the
// player-facing version of the regiments on row one.
export const rear={line:0,grenadiers:1,pioneers:2,horse:3};
export const opponent={cavalry:8,infantry:9,screen:10,flank:11,battery:12};
const terrain={ridge:0,plain:8,village:4,orchard:2,ford:3,causeway:12,bridge:12};
export function miniature(type,style='mark'){
  const landscape=Object.hasOwn(terrain,type);
  const tile=landscape?terrain[type]:opponent[type]??rear[type]+4;
  return '<span aria-hidden="true" class="mini '+style+(landscape?' scenery':'')+'" style="--x:'+tile%4+';--y:'+Math.floor(tile/4)+'"></span>';
}
