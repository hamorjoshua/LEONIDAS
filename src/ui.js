import "./style.css";
import { id, title, name, goal, accent } from "./info.js";
import * as gameRules from "./rules.js";
import { initRun, legalActions, simulateAction } from "./engine.js";
const rules = { ...gameRules };
const $ = (x) => document.querySelector(x),
  key = "buffer-as-health-stack-save-v1",
  ids = (n) => Array.from({ length: n }, (_, i) => i);
let state;
try {
  state = JSON.parse(localStorage.getItem(key));
} catch {}
state ??= initRun();
let options, action, next;
const graph = id >= 8,
  stack = id >= 5 && id <= 7;
document.documentElement.style.setProperty("--accent", accent);
function button(label, fn, cls = "") {
  const b = document.createElement("button");
  b.textContent = label;
  b.className = cls;
  b.onclick = fn;
  return b;
}
function dialog(title, text) {
  $("#dialog-title").textContent = title;
  $("#details").textContent = text;
  $("#modal").showModal();
}
function newRun() {
  state = initRun(1);
  save();
  load();
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    $("#save").textContent = "Storage unavailable";
  }
}
const labels = {
  hp: "Target HP",
  pool: "Scars left",
  meter: "Meter P",
  cap: "Capacity",
  home: "Anchor",
  enemy: "Target HP",
  integrity: "Integrity",
  shifts: "Shifts",
  Output: "Output",
  Capacity: "Capacity",
};
function stats(s) {
  const keys = [
    "turn",
    "round",
    "cycle",
    "loop",
    "score",
    "integrity",
    "enemy",
    "escalation",
    "hp",
    "threat",
    "meter",
    "currency",
    "shifts",
    "pips",
    "scars",
    "pool",
  ];
  let items = keys
    .filter((k) => typeof s[k] === "number")
    .map((k) => [labels[k] || k, s[k]]);
  if (graph) items.push(["Tokens", s.tokens.filter((n) => n >= 0).length]);
  if (id === 7) items.push(["Points", rules.points(s)]);
  if (id === 4) items.push(["Scarred", s.scars.filter(Boolean).length]);
  return items;
}
function summary(s) {
  if (id === 1)
    return (
      "Detonate " +
      s.ribbon[0] +
      "   /   Escalate " +
      s.ribbon[1] +
      "   /   Seed " +
      (s.deck[0] || "—") +
      "\nCooldown " +
      (s.cooldown.join(", ") || "—") +
      (s.lock ? "   /   Slow " + rules.slow[s.lock] : "")
    );
  if (id === 2)
    return (
      "Output " +
      (1 + s.Output) +
      "   /   Capacity " +
      [1, 2, 2, 3, 4][s.Capacity] +
      "   /   Ready " +
      (s.ready.join(" ") || "—") +
      "\nSpent " +
      (s.spent.join(" ") || "—") +
      "   /   Selected " +
      (s.selected.join(" ") || "—")
    );
  if (id === 3)
    return "Energy 3   /   Play limit 2   /   Reclaim 2 energy, 1 play\nPassives   αα +3 damage · γγ +3 block";
  if (id === 4)
    return (
      "Seed now   " +
      (s.queue[0] || []).map((n) => "R" + n).join(" + ") +
      "     /     Next   " +
      (s.queue[1] || []).map((n) => "R" + n).join(" + ")
    );
  if (stack)
    return (
      "Buffer   " +
      s.buffer.length +
      " / " +
      s.cap +
      "     " +
      s.buffer.map((c) => c + "·" + rules.value(s, c)).join("  ") +
      (id === 6 ? "\nBurned   " + (s.burn.join(" ") || "—") : "")
    );
  return (
    "Home N" +
    s.home +
    "   /   " +
    s.blockers.length +
    " blockers   /   " +
    s.acted.length +
    " acted\n● Token     × Blocker     ⌂ Anchor"
  );
}
function changeList(before, after, path = "") {
  if (JSON.stringify(before) === JSON.stringify(after)) return [];
  if (
    before &&
    after &&
    !Array.isArray(before) &&
    typeof before === "object" &&
    typeof after === "object"
  )
    return [
      ...new Set([...Object.keys(before), ...Object.keys(after)]),
    ].flatMap((k) =>
      changeList(before[k], after[k], path ? path + " " + k : k),
    );
  const show = (v) =>
    v === undefined
      ? "—"
      : typeof v === "object"
        ? JSON.stringify(v)
        : String(v);
  return [path + "   " + show(before) + " → " + show(after)];
}
function board(s) {
  const box = $("#board");
  box.replaceChildren();
  box.className = "";
  if (stack || id === 3) {
    box.className = stack ? "window" : "hand";
    const cs = stack ? s.stack.slice(0, 2) : ids(6);
    cs.forEach((c, i) => {
      const spent = id === 3 && s.spent.includes(i);
      let small, large, bottom;
      if (stack) {
        const level = s.level[c];
        small = "SLOT 0" + (i + 1);
        large = c;
        bottom =
          c === "LOOP"
            ? "Loop marker"
            : c[0] === "S"
              ? "Strike " +
                ([2, 2, 3, 4, 5][+c.slice(1) - 1] +
                  Number(i === 0 && s.delayed))
              : c[0] === "H"
                ? "Hazard · " + level
                : (id === 7 ? "Coupled" : rules.kind(c)) +
                  " · State " +
                  level +
                  (id === 6 || level < 3
                    ? " · Value " + rules.value(s, c)
                    : "");
      } else {
        const [tag, cost, damage, block] = rules.cards[i];
        small = "CARD 0" + (i + 1) + " · " + cost + "E";
        large = tag;
        bottom = spent
          ? "Spent"
          : [
              damage ? damage + " dmg" : "",
              block ? block + " block" : "",
              i === 5 ? "−1 atk" : "",
            ]
              .filter(Boolean)
              .join(" · ");
      }
      const b = button("", () => {
        const target = stack ? c : "Card " + (i + 1);
        const match =
          options.find((o) => o[0] === action[0] && o.includes(target)) ||
          options.find((o) => o.includes(target));
        if (match) {
          action = match;
          plan();
        }
      });
      b.innerHTML =
        "<small>" +
        small +
        "</small><strong>" +
        large +
        "</strong><span>" +
        bottom +
        "</span>";
      b.className = spent ? "spent" : "";
      box.append(b);
    });
    return;
  }
  box.className = "map";
  const coords = graph
    ? [
        [50, 13],
        [17, 36],
        [50, 36],
        [83, 36],
        [17, 59],
        [50, 59],
        [83, 59],
        [17, 84],
        [50, 84],
        [83, 84],
      ]
    : id === 2
      ? ids(9).map((n) => [18 + (n % 3) * 32, 17 + Math.floor(n / 3) * 33])
      : [
          [50, 50],
          [50, 15],
          [77, 32],
          [77, 68],
          [50, 85],
          [23, 68],
          [23, 32],
        ];
  const canvas = document.createElement("canvas");
  box.append(canvas);
  canvas.width = 800;
  canvas.height = 520;
  const ctx = canvas.getContext("2d");
  ctx.lineWidth = 3;
  const connected = graph ? rules.paths(s) : [];
  rules.edges.forEach((neighbors, i) =>
    neighbors
      .filter((j) => j > i)
      .forEach((j) => {
        ctx.strokeStyle =
          graph && (!connected.includes(i) || !connected.includes(j))
            ? "#504956"
            : "#657270";
        ctx.beginPath();
        ctx.moveTo(coords[i][0] * 8, coords[i][1] * 5.2);
        ctx.lineTo(coords[j][0] * 8, coords[j][1] * 5.2);
        ctx.stroke();
      }),
  );
  coords.forEach(([x, y], i) => {
    const prefix = id === 4 ? "R" : id === 1 ? "C" : "N",
      node = prefix + i;
    let mark, desc;
    if (graph) {
      mark =
        i === s.home
          ? "⌂"
          : s.blockers.includes(i)
            ? "×"
            : s.tokens.includes(i)
              ? "●"
              : "+" + s.yields[i];
      desc = s.tokens.includes(i) && i !== s.home ? "Token" : mark;
    } else if (id === 4) {
      mark = "S" + s.stage[i] + (s.scars[i] ? " ×" : "");
      desc = "Stage " + s.stage[i];
    } else {
      mark = s.threats[i].join("·") || "–";
      desc = "Threat tiers " + mark;
    }
    const b = button("", () => {
      let match =
        options.find((o) => o[0] === action[0] && o.includes(node)) ||
        options.find(
          (o) => o.includes(node) || o.some((x) => x.endsWith(" " + node)),
        );
      if (match) {
        action = match;
        plan();
      } else dialog(node, desc + "\n" + summary(state));
    });
    b.className =
      "node" +
      (graph && s.blockers.includes(i) ? " blocked" : "") +
      ((graph && s.tokens.includes(i)) ||
      (!graph && (s.stage?.[i] || s.threats?.[i]?.length))
        ? " occupied"
        : "");
    b.style.cssText = "left:" + x + "%;top:" + y + "%";
    b.innerHTML =
      "<small>" +
      node +
      (id === 1 ? " " + rules.zones[i] : "") +
      (id === 2 ? " ·" + s.presence[i] : "") +
      "</small><b>" +
      mark +
      "</b>";
    b.setAttribute("aria-label", node + " " + desc);
    box.append(b);
  });
}
function plan() {
  const fields = $("#fields");
  fields.replaceChildren();
  next = action && simulateAction(structuredClone(state), action);
  if (action)
    action.forEach((value, i) => {
      const matches = options.filter((o) =>
        action.slice(0, i).every((v, j) => o[j] === v),
      );
      const select = document.createElement("select");
      for (const v of new Set(matches.map((o) => o[i]).filter(Boolean)))
        select.add(new Option(v, v));
      select.value = value;
      select.setAttribute("aria-label", "Selection " + (i + 1));
      select.onchange = () => {
        action = matches.find((o) => o[i] === select.value);
        plan();
      };
      fields.append(select);
    });
  for (const [i, node] of [...document.querySelectorAll(".node")].entries()) {
    const pending = action?.some(
      (part) => part === node.querySelector("small").textContent.split(" ")[0],
    );
    node.classList.toggle("selected", !!pending);
    const reachable = graph && next && rules.paths(next).includes(i);
    node.classList.toggle(
      "cutoff",
      !!(graph && next?.tokens.includes(i) && !reachable),
    );
  }
  const diffs = next ? changeList(state, next) : [];
  const priority = diffs.filter((x) =>
    /^(result|enemy |integrity |scars |meter |score |threat |hp |currency |passives |stage |buffer |tokens |pool )/.test(
      x,
    ),
  );
  $("#forecast").textContent = (
    priority[0] ||
    diffs[0] ||
    state.result ||
    ""
  ).replace(/\s+/g, " ");
  $("#diff").onclick = () =>
    dialog(
      "Commit preview",
      diffs.join("\n\n") +
        (graph && next
          ? "\n\nReachable nodes   " +
            rules
              .paths(next)
              .map((n) => "N" + n)
              .join(" ")
          : ""),
    );
}
function load() {
  options = legalActions(state);
  action = options[0];
  $("#name").textContent = name;
  $("#title").textContent = title;
  $("#goal").textContent = goal;
  $("#phase").textContent =
    state.result ||
    state.phase ||
    (id === 4 ? "Allocation" : id === 3 ? "Planning" : "Action window");
  $("#stats").innerHTML = stats(state)
    .map(([k, v]) => "<div><small>" + k + "</small><b>" + v + "</b></div>")
    .join("");
  $("#summary").textContent = summary(state);
  board(state);
  plan();
  $("#commit").textContent = state.result ? "New run" : "Commit";
}
$("#commit").onclick = () => {
  if (state.result) newRun();
  else {
    state = next;
    save();
    load();
  }
};
$("#reset").onclick = () => {
  if (confirm("Start a new run and replace the saved board?")) newRun();
};
$("#rules").onclick = () =>
  dialog(title, document.querySelector("#rule-text").textContent);
$("#inspect").onclick = () =>
  dialog("Current state", JSON.stringify(state, null, 2));
$("#close").onclick = () => $("#modal").close();
load();
