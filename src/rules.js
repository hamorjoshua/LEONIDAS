import { range, sum, take } from "./util.js";
import { id } from "./info.js";
const hazard = id === 5,
  health = id === 6;
const orders = {
  5: "E01 E07 H01 E02 E03 H02 E08 E04 H03 E09 E05 H04 E10 E06 H05 LOOP",
  6: "K01 K04 K07 S01 K10 K02 K05 S02 K08 K11 K03 S03 K06 K09 S04 K12 S05 LOOP",
  7:
    range(14)
      .map((i) => "C" + String(i + 1).padStart(2, "0"))
      .join(" ") + " LOOP",
};
export const kind = (c) =>
  health
    ? "αβγδ"[Math.floor((+c.slice(1) - 1) / 3)]
    : +c.slice(1) <= 6
      ? "A"
      : "B";
export const value = (s, c) =>
  health
    ? s.level[c]
    : hazard
      ? s.level[c]
        ? 2
        : 1
      : s.level[c] === 2
        ? 3
        : 2;
export const points = (s) =>
  sum(Object.values(s.level).map((l) => [0, 1, 2, 5][l]));
export function initial(seed = 1) {
  const stack = orders[id].split(" ");
  return {
    seed,
    stack,
    level: Object.fromEntries(
      stack
        .filter((c) => !["S", "L"].includes(c[0]))
        .map((c) => [c, Number(health || c[0] === "H")]),
    ),
    loop: 1,
    buffer: [],
    cap: 4,
    ...(health
      ? { hp: 30, burn: [], delayed: false }
      : hazard
        ? { scars: 0, meter: 0 }
        : { threat: 0 }),
  };
}
function subsets(cards) {
  return cards
    .reduce((sets, c) => [...sets, ...sets.map((x) => [...x, c])], [[]])
    .slice(1);
}
const strike = (c) => [2, 2, 3, 4, 5][+c.slice(1) - 1];
export function choices(s) {
  const out = [],
    sets = subsets(s.buffer),
    total = (a) => sum(a.map((c) => value(s, c))),
    front = s.stack[0],
    mandatory = front[0] === "S";
  if (mandatory) {
    const dmg = strike(front) + Number(s.delayed);
    if (total(s.buffer) < dmg) out.push(["Resolve strike", front, "Flush all"]);
    else
      for (const set of sets.filter((set) => total(set) >= dmg))
        out.push(["Resolve strike", front, set.join(" + ")]);
    if (s.delayed || s.stack[1][0] !== "K") return out;
  }
  for (const c of s.stack.slice(mandatory ? 1 : 0, 2)) {
    if (c === "LOOP" || c[0] === "S") continue;
    const l = s.level[c],
      h = c[0] === "H";
    out.push([
      mandatory ? "Delay & pass" : id === 7 ? "Cool & pass" : "Pass",
      c,
    ]);
    if (!h && (health || l < 3) && s.buffer.length < s.cap)
      out.push([mandatory ? "Delay & store" : "Store", c]);
    for (const set of sets) {
      const t = total(set),
        a = sum(set.filter((x) => kind(x) === "A").map((x) => value(s, x))),
        b = t - a;
      const ok = health
        ? l < 3 && set.some((x) => kind(x) === "β") && t >= l + 1
        : h
          ? [false, t >= 1, a >= 1 && b >= 1, t >= 3][l]
          : hazard
            ? [t >= 2, a >= 2 && b >= 1, a >= 2 && b >= 2, false][l]
            : l < 3 && t >= l + 2;
      if (ok)
        out.push([
          h ? "Suppress" : mandatory ? "Delay & upgrade" : "Upgrade",
          c,
          set.join(" + "),
        ]);
    }
  }
  if (health && !mandatory)
    for (const c of s.buffer) {
      if (kind(c) === "α") out.push(["Output", c]);
      if (kind(c) === "δ")
        for (const b of s.burn.length ? s.burn : ["Damage"])
          out.push(["Restore", c, b]);
      if (kind(c) === "γ") {
        const first = s.stack.slice(0, 3);
        for (const i of first)
          for (const j of first.filter((x) => x !== i))
            out.push([
              "Reorder",
              c,
              [i, j, ...first.filter((x) => x !== i && x !== j)].join(" "),
            ]);
      }
    }
  return out;
}
function spend(s, c) {
  take(s.buffer, c);
  s.stack.push(c);
}
export function resolve(s, [action, c, selection]) {
  let a = action;
  if (a.startsWith("Delay & ")) {
    s.delayed = true;
    a = a.slice(8);
    a = a[0].toUpperCase() + a.slice(1);
  }
  const set = selection?.split(" + ") || [],
    l = s.level[c];
  if (a === "Resolve strike") {
    let remaining = strike(c) + Number(s.delayed);
    const paid = selection === "Flush all" ? [...s.buffer] : set;
    take(s.stack, c);
    const eligible = s.stack.filter((x) => x[0] === "K");
    for (const x of paid) {
      remaining -= value(s, x);
      spend(s, x);
    }
    while (remaining > 0 && eligible.length) {
      const x = s.stack.shift();
      if (x[0] === "K") {
        remaining -= value(s, x);
        s.burn.push(x);
        take(eligible, x);
      } else s.stack.push(x);
    }
    if (remaining > 0) s.result = "Defeat";
    s.delayed = false;
    s.stack.push(c);
  } else if (["Output", "Reorder", "Restore"].includes(a)) {
    if (a === "Output") s.hp -= 2 * l;
    if (a === "Reorder") s.stack.splice(0, 3, ...selection.split(" "));
    if (a === "Restore") {
      if (selection === "Damage") s.hp -= l;
      else {
        take(s.burn, selection);
        s.level[selection] = 1;
        s.stack.push(selection);
      }
    }
    spend(s, c);
  } else {
    take(s.stack, c);
    if (a === "Store") {
      s.buffer.push(c);
      if (id === 7) {
        s.threat += l ? 1 : 2;
        if (s.threat >= 12) {
          s.threat = 6;
          for (const x of [...s.buffer]) spend(s, x);
          s.cap--;
        }
      }
    } else {
      if (a === "Upgrade" || a === "Suppress") {
        for (const x of set) spend(s, x);
        s.level[c] += a === "Upgrade" ? 1 : -1;
        if (hazard)
          s.meter += a === "Suppress" ? Number(l === 1) : [0, 1, 2][l];
      }
      if (a === "Pass" && c[0] === "H") {
        if (l === 3) {
          s.scars++;
          s.level[c] = 2;
        } else if (l) s.level[c]++;
      }
      if (a === "Cool & pass") s.threat = Math.max(0, s.threat - 1);
      s.stack.push(c);
    }
  }
  if (health && s.hp <= 0) s.result = "Victory";
  else if ((health && 12 - s.burn.length < 4) || s.scars >= 4 || s.cap === 0)
    s.result = "Defeat";
  else if (
    hazard &&
    (s.meter >= 12 ||
      s.stack.filter((x) => x[0] === "H").every((x) => !s.level[x]))
  )
    s.result = "Victory";
  if (!s.result && s.stack[0] === "LOOP") {
    s.loop++;
    s.stack.push(s.stack.shift());
    if (hazard && s.loop > 8) s.result = "Victory";
    if (id === 7 && s.loop > 6)
      s.result = points(s) >= 25 ? "Victory" : "Defeat";
  }
}
