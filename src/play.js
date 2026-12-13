import { id } from "./info.js";
import { kind, points, value } from "./rules.js";
import {
  caption,
  icon,
  board,
  pick,
  row,
  option,
  distinct,
  list,
  sum,
  delta,
  track,
} from "./pieces.js";
const hazard = id === 5,
  health = id === 6,
  coupled = id === 7;
export const objective = hazard
  ? "Reach 12 meter, clear hazards or last 8 loops."
  : health
    ? "Beat the target. Keep at least four kits."
    : "Score 25 by loop 6. Avoid a fourth breach.";
export const guide = [
  [
    "Choose a card",
    "Act on either of the first two cards. Store moves a card into your buffer. Passing sends it to the back. The loop marker advances automatically when it reaches the front.",
  ],
  ...(hazard
    ? [
        [
          "Store two types",
          "Store A and B engines to build a supply. Spend buffered cards to upgrade engines or suppress hazards. Higher upgrades earn meter. State 3 engines can only pass.",
        ],
        [
          "Keep hazards down",
          "Suppressing a hazard to level 0 gives one meter. Passing an active hazard raises its level. Passing level 3 costs one scar and resets it to 2. Four scars end your run.",
        ],
      ]
    : health
      ? [
          [
            "Use the buffer",
            "Spend α to deal double its value. Pay for upgrades with β in the payment. Use γ to reorder three cards or δ to restore a burned kit. If none are burned, δ deals its value in damage.",
          ],
          [
            "Face a strike",
            "A front strike must be paid. Any shortfall burns upcoming kits. If slot two holds a kit, you can delay once to use it, but the strike gains 1 attack. Lose below four kits or if burns cannot cover the shortfall.",
          ],
        ]
      : [
          [
            "Balance heat",
            "Storing adds threat. At 12, a breach empties the buffer, closes a slot forever and resets threat to 6. Cool & pass removes 1 threat.",
          ],
          [
            "Upgrade for points",
            "States 0, 1, 2 and 3 score 0, 1, 2 and 5 points. Upgrades cost 2, 3 and 4 yield. They add no threat. Maxed cards can only cool. All cards count, including stored cards.",
          ],
        ]),
  [
    "Check payments",
    "A low-cost payment is selected for you. Choose a different combination if needed. Spent cards cycle to the back and excess value is lost.",
  ],
];
const valve = { α: "Output", β: "Upgrade", γ: "Reorder", δ: "Restore" };
const marks = {
  α: "zap",
  β: "chevrons-up",
  γ: "shuffle",
  δ: "heart-pulse",
  A: "sun",
  B: "moon",
};
const attack = (s, c) =>
  [2, 2, 3, 4, 5][Number(c.slice(1)) - 1] +
  Number(s.delayed && s.stack[0] === c);
const total = (s, cards) => sum(cards.map((c) => value(s, c)));
const payCards = (s, payment) =>
  payment === "Flush all" ? s.buffer : payment.split(" + ");
const hazardCount = (s) =>
  Object.entries(s.level).filter(([c, l]) => c[0] === "H" && l).length;
export function stats(s) {
  const loop = [
    "Loop",
    Math.min(s.loop, hazard ? 8 : health ? s.loop : 6),
    hazard ? 8 : health ? 0 : 6,
    "repeat",
  ];
  if (hazard)
    return [
      loop,
      ["Meter", s.meter, 12, "gauge"],
      ["Hazards", hazardCount(s), 5, "flame"],
      ["Scars", s.scars, 4, "heart-crack", s.scars >= 3],
    ];
  if (health)
    return [
      loop,
      ["Target HP", Math.max(0, s.hp), 30, "focus"],
      ["Kits", 12 - s.burn.length, 12, "layers", s.burn.length >= 7],
    ];
  return [
    loop,
    ["Points", points(s), 25, "trophy"],
    ["Threat", s.threat, 12, "flame", s.threat >= 10],
  ];
}
export function ending(s) {
  if (hazard)
    return s.scars >= 4
      ? "The fourth scar ended your run. Suppress level 3 hazards before passing."
      : s.meter >= 12
        ? "Your meter reached the target."
        : hazardCount(s) === 0
          ? "All hazards are dormant."
          : "You survived eight loops.";
  if (health)
    return s.hp <= 0
      ? "The target fell. " + (12 - s.burn.length) + " kits survived."
      : "The strike exhausted your kits. Keep more value in reserve.";
  return s.cap === 0
    ? "The fourth breach closed your last slot."
    : `You finished six loops with ${points(s)} of 25 points.`;
}
function cardInfo(s, c) {
  const l = s.level[c];
  if (c === "LOOP") return ["Loop", "Automatic", "repeat", "marker"];
  if (c[0] === "H")
    return [
      "Hazard",
      l ? "Level " + l + (l === 3 ? " · Scar on pass" : "") : "Dormant",
      "flame",
      l ? "danger" : "",
    ];
  if (c[0] === "S")
    return ["Strike", "Attack " + attack(s, c), "cloud-lightning", "danger"];
  if (health)
    return [kind(c) + " " + valve[kind(c)], "Value " + l, marks[kind(c)], ""];
  if (coupled)
    return [
      ["Base", "Refined", "Optimized", "Maxed"][l],
      l === 3 ? "5 points" : `${value(s, c)} yield · +${l ? 1 : 2} threat`,
      "feather",
      "",
    ];
  return [
    "Engine " + kind(c),
    l === 3 ? "Maxed" : value(s, c) + " yield",
    marks[kind(c)],
    "",
  ];
}
const cost = (s, c) => {
  const l = s.level[c];
  if (health) return l + 1 + " incl. β";
  if (coupled) return l + 2 + " yield";
  if (c[0] === "H") return ["Dormant", "1 any", "1 A + 1 B", "3 any"][l];
  return ["2 any", "2 A + 1 B", "2 A + 2 B"][l];
};
function actionHint(s, c, mode) {
  const a = mode.replace("Delay & ", "").toLowerCase(),
    l = s.level[c];
  if (a === "store")
    return s.buffer.length >= s.cap
      ? "Buffer full"
      : `+${value(s, c)} ${health ? "defense" : hazard ? kind(c) : "yield"}`;
  if (a === "upgrade" || a === "suppress") return cost(s, c);
  if (a === "resolve strike") return "Cover " + attack(s, c);
  if (c[0] === "H")
    return l === 3 ? "Take 1 scar" : l ? "Level +1" : "No change";
  return coupled ? "−1 threat" : "To back";
}
export function view(s, m, d) {
  const front = s.stack[0],
    mandatory = front[0] === "S";
  const cards = s.stack.slice(0, 2);
  const c = d.card || cards.find((k) => m.some((a) => a[1] === k)) || m[0][1];
  const scenarios = m.filter((a) => a[1] === c),
    modes = distinct(scenarios.map((a) => a[0]));
  const mode =
    d.mode || modes.find((x) => /store|suppress|upgrade/i.test(x)) || modes[0];
  const options = scenarios.filter((a) => a[0] === mode);
  const paying = /strike|upgrade|suppress/i.test(mode);
  if (paying)
    options.sort(
      (a, b) =>
        total(s, payCards(s, a[2])) - total(s, payCards(s, b[2])) ||
        a[2].localeCompare(b[2]),
    );
  const action = options.find((a) => a[2] === d.choice) || options[0];
  const paid = paying ? payCards(s, action[2]) : [];
  const window = board(
    `<div class="window">${cards
      .map((item, i) => {
        const [title, detail, glyph, cls] = cardInfo(s, item);
        const can = m.some((a) => a[1] === item);
        const top =
          item === "LOOP"
            ? "Loop"
            : item[0] === "S"
              ? i
                ? "Upcoming"
                : "Required"
              : "Slot " + (i + 1);
        return pick(
          `<span class="cardtop">${top} <b>${item}</b></span><span class="etch">${icon(glyph)}</span><strong>${title}</strong><small>${detail}</small>${item !== "LOOP" && item[0] !== "S" ? track(s.level[item], 3) : ""}`,
          can ? { card: item } : null,
          item === c,
          "paper " + cls,
          `${top}, ${item}, ${title}, ${detail}${s.level[item] != null ? ", state " + s.level[item] : ""}`,
        );
      })
      .join("")}</div>`,
    "deck",
  );
  const buffer = `<div class="buffer">${caption("Buffer · " + s.buffer.length + "/" + s.cap, total(s, s.buffer) + (health ? " defense" : " yield"))}
 <div class="slots">${list(4, (i) => {
   const item = s.buffer[i];
   if (!item)
     return `<span class="slot empty">${i >= s.cap ? icon("lock-keyhole") : "–"}</span>`;
   const moves = m.filter((a) => a[1] === item);
   const label = option(
     (coupled ? "" : kind(item) + " ") + value(s, item),
     item + (health ? " " + valve[kind(item)] : ""),
   );
   return moves.length
     ? pick(label, { card: item }, item === c, "slot")
     : `<span class="slot ${paid.includes(item) ? "pay" : ""}">${label}</span>`;
 })}</div></div>`;
  const queue = `<details class="queue"><summary>Up next · ${s.stack.slice(2, 5).join(" · ") || "End"}</summary>${s.stack
    .slice(2)
    .map((k) => `<p>${k} · ${cardInfo(s, k).slice(0, 2).join(" · ")}</p>`)
    .join(
      "",
    )}${health ? `<p>Burned · ${s.burn.join(", ") || "None"}</p>` : ""}</details>`;
  const fromBuffer = s.buffer.includes(c),
    doingDelay = mandatory && front !== c;
  const level = s.level[c],
    h = c[0] === "H";
  let title = mandatory
    ? "Incoming strike"
    : fromBuffer
      ? "Use a valve"
      : h
        ? "Handle hazard"
        : coupled
          ? "Balance threat"
          : health
            ? "Manage kits"
            : "Manage engines";
  let prompt = mandatory
    ? s.delayed
      ? "Already delayed. Cover the attack or burn upcoming kits."
      : m.some((a) => a[0].startsWith("Delay"))
        ? "Cover the attack or tap slot 2 to delay and add 1 attack."
        : "Cover the attack. Unpaid damage burns upcoming kits."
    : hazard
      ? h
        ? "Suppress to lower the level. Passing an active hazard increases the danger."
        : "Store A and B to pay for upgrades and suppress hazards."
      : health
        ? "Store for defense. Tap α, γ or δ in the buffer to use it. Spend β on upgrades."
        : "Upgrade for points. At 12 threat, lose a slot.";
  const choices = [...modes];
  if (
    !fromBuffer &&
    !["S", "L"].includes(c[0]) &&
    level < 3 &&
    (h ? level > 0 : true)
  ) {
    const wanted = doingDelay ? "Delay & upgrade" : h ? "Suppress" : "Upgrade";
    if (!choices.includes(wanted)) choices.push(wanted);
    if (!h && !modes.some((a) => /store/i.test(a)))
      choices.push(doingDelay ? "Delay & store" : "Store");
  }
  choices.sort((a, b) => Number(/pass/i.test(a)) - Number(/pass/i.test(b)));
  let controls = caption(
    (fromBuffer ? "Valve " : "Selected ") + c,
    doingDelay
      ? "Delay · +1 attack"
      : h
        ? "Level " + level
        : level != null
          ? "State " + level
          : mode,
  );
  if (!fromBuffer)
    controls += row(
      ...choices.map((a) =>
        pick(
          option(
            a.replace("Delay & ", "").replace(/^./, (x) => x.toUpperCase()),
            actionHint(s, c, a),
          ),
          modes.includes(a) ? { card: c, mode: a } : null,
          a === mode,
          "mode",
        ),
      ),
    );
  if (paying) {
    const amount = total(s, paid);
    controls += caption(
      action[2] === "Flush all" ? "Flush entire buffer" : "Pay from buffer",
      amount + " value",
    );
    if (action[2] !== "Flush all")
      controls += `<div class="payments">${options.map((a) => pick(a[2], { card: c, mode, choice: a[2] }, a === action)).join("")}</div>`;
  } else if (mode === "Reorder" || (mode === "Restore" && s.burn.length)) {
    controls +=
      caption(
        mode === "Reorder" ? "New order · first to third" : "Restore to stack",
      ) +
      `<div class="payments">${options.map((a) => pick(a[2].replaceAll(" ", " → "), { card: c, mode, choice: a[2] }, a === action)).join("")}</div>`;
  } else if (fromBuffer) {
    controls += `<p class="note">Spend ${c} to deal ${value(s, c) * (mode === "Output" ? 2 : 1)} damage.</p>`;
  } else if (coupled)
    controls +=
      caption(
        "Threat · " + s.threat + "/12",
        "Points by state · 0 → 1 → 2 → 5",
      ) + track(s.threat, 12);
  else if (health)
    controls += caption(
      "Burned",
      s.burn.length + (s.burn.length === 1 ? " kit" : " kits"),
    );
  else
    controls += caption(
      "Buffered yield",
      ["A", "B"]
        .map(
          (t) =>
            t +
            " " +
            total(
              s,
              s.buffer.filter((k) => kind(k) === t),
            ),
        )
        .join(" · "),
    );
  const verb =
    (mode === "Restore" && !s.burn.length ? "Deal damage" : mode) + " · " + c;
  return {
    board: window + buffer + queue,
    title,
    prompt,
    controls,
    action,
    verb,
  };
}
export function describe(s, a, n) {
  const [mode, c, selection] = a;
  const lost = s.cap - n.cap;
  let danger = false,
    parts = [];
  const details = [];
  if (s.level[c] !== n.level[c])
    parts.push("State " + s.level[c] + " → " + n.level[c]);
  if (health) {
    if (s.hp !== n.hp) parts.push("Deal " + (s.hp - n.hp) + " damage");
    if (n.delayed) parts.push("Next attack " + attack(n, n.stack[0]));
    if (n.burn.length > s.burn.length) {
      parts.push("Burn " + n.burn.slice(s.burn.length).join(", "));
      danger = true;
    } else if (mode === "Resolve strike") parts.push("Strike covered");
    if (n.burn.length < s.burn.length) parts.push("Restore " + selection);
    if (mode === "Reorder") parts.push(selection.replaceAll(" ", " → "));
  } else if (hazard) {
    if (s.scars < n.scars) {
      danger = true;
      parts.push("+1 scar");
    }
    if (s.meter !== n.meter) parts.push("+" + (n.meter - s.meter) + " meter");
  } else {
    if (lost) {
      danger = true;
      parts.push("Breach! Buffer cleared · Lose one slot");
    } else if (s.threat !== n.threat)
      parts.push("Threat " + s.threat + " → " + n.threat);
    if (points(s) !== points(n))
      parts.push(delta(points(n) - points(s)) + " points");
  }
  if (n.buffer.length !== s.buffer.length && !lost)
    parts.push(
      total(n, n.buffer) +
        (health ? " defense" : " yield") +
        (n.buffer.length > s.buffer.length ? " stored" : " left"),
    );
  if (s.loop !== n.loop)
    parts.push(n.result ? "Loop complete" : "Loop " + n.loop);
  if (!parts.length) parts.push(c + " goes to the back");
  details.push(
    "Next window · " + n.stack.slice(0, 2).join(" · "),
    "Buffer · " + (n.buffer.join(", ") || "Empty"),
  );
  if (lost) details.push("Threat resets to 6. Remaining capacity · " + n.cap);
  if (health) details.push("Kits remaining · " + (12 - n.burn.length));
  if (mode === "Upgrade" || mode === "Suppress" || mode === "Delay & upgrade")
    details.push("Spent · " + selection + ". Excess value is lost.");
  return { summary: parts.join(" · "), details, danger };
}
