import "./style.css";
import "./game.css";
import { name } from "./info.js";
import { initRun, legalActions, simulateAction } from "./engine.js";
import { icon, esc, status } from "./pieces.js";
import { view, guide, objective, describe, stats, ending } from "./play.js";

const $ = (selector) => document.querySelector(selector);
const key = "buffer-as-health-stack-save-v1";
const title = name[0] + name.slice(1).toLowerCase();
let state,
  moves,
  draft = {},
  next,
  plan,
  report,
  records = [],
  saved = true;
try {
  const cache = localStorage.getItem(key);
  // Saved positions contain game identifiers and numbers, never HTML markup.
  const stored = cache && !/[<>&]/.test(cache) ? JSON.parse(cache) : null;
  if (
    stored &&
    (["Victory", "Defeat"].includes(stored.result) ||
      legalActions(stored).length)
  ) {
    stats(stored);
    if (!stored.result) view(stored, legalActions(stored), {});
    state = stored;
  }
} catch {
  saved = false;
}
state ??= initRun();
const modal = $("dialog");
const nav = (cmd, glyph, label) =>
  `<button data-cmd="${cmd}" aria-label="${label}">${icon(glyph)}<span>${label}</span></button>`;
$("header").innerHTML =
  `<div class="brand"><span class="seal" aria-hidden="true">${icon("shield")}</span><h1>${title}</h1></div><nav>${nav("guide", "book-open", "How to play")}${nav("menu", "menu", "Menu")}</nav>`;
$("#close").innerHTML = icon("x");
function show(label, body) {
  $("#heading").textContent = label;
  $("#body").innerHTML = body;
  if (!modal.open) modal.showModal();
  $("#body").scrollTop = 0;
  $("#close").focus();
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
    saved = true;
  } catch {
    saved = false;
  }
}
const details = (r) =>
  `<p class="intro">${esc(r.summary)}</p>${r.details.map((d) => `<p class="event">${esc(d)}</p>`).join("")}`;
const label = (a) =>
  a
    .filter(
      (x) =>
        ![
          "Resolve",
          "Here",
          "Finish selection",
          "Finish",
          "End cycle",
        ].includes(x),
    )
    .join(" · ") || a.at(-1);
function render() {
  const focused = document.activeElement;
  const focusIdx = [...document.querySelectorAll("main button")].indexOf(
    focused,
  );
  const keyboard = focused?.matches(":focus-visible");
  $("#stats").innerHTML = status(stats(state));
  $("#goal").innerHTML = icon("target") + esc(objective);
  $("#storage").textContent = saved
    ? ""
    : "Device storage unavailable. Keep this page open to continue.";
  const done = state.result;
  const game = $("#game");
  if (done) {
    plan = next = report = null;
    game.className = "complete";
    game.innerHTML = `<section class="final"><div class="scene"><span class="medal">${icon(done === "Victory" ? "trophy" : "flag")}</span></div><h2 tabindex="-1">${done}</h2><p>${ending(state)}</p>
     <button class="primary" data-cmd="new">Play again ${icon("rotate-ccw")}</button>
     <button class="text" data-cmd="review">Review run</button></section>`;
    $("#spoken").textContent = done + " " + ending(state);
    return;
  }
  const p = view(state, moves, draft);
  plan = p.action;
  next = plan ? simulateAction(state, plan) : null;
  report = next ? describe(state, plan, next) : null;
  const ready = !!next;
  const result = next?.result;
  const caution =
    result === "Defeat" || (result !== "Victory" && report?.danger);
  game.className = "";
  game.innerHTML = `<section class="table" aria-label="Game board">${p.board}</section>
 <section class="planner" aria-label="Plan a move">
 <div class="planTop"><div class="headline"><h2>${p.title}</h2>${Object.keys(draft).length ? `<button class="text" data-cmd="clear">${icon("undo-2")} Reset plan</button>` : ""}</div>
 <p class="prompt">${p.prompt}</p></div>
 <div class="controls">${p.controls || ""}</div>
 <div class="dock ${caution ? "caution" : ""}">
 ${report ? `<button class="outlook" data-cmd="preview" aria-label="Preview move. ${esc(report.summary)}">${icon(caution ? "triangle-alert" : "eye")}<span>${result ? `<b>${result} · </b>` : ""}${esc(report.summary)}</span>${icon("chevron-right")}</button>` : ""}
 <button class="primary" id="commit" data-cmd="commit" ${ready ? "" : "disabled"}>${ready ? p.verb : p.missing || "Choose a move"} ${icon(ready ? "arrow-right" : "lock-keyhole")}</button></div></section>`;
  if (records.length) {
    const last = document.createElement("button");
    last.className = "recap";
    last.dataset.cmd = "review";
    last.innerHTML =
      icon("history") + " Last move · " + esc(records[0].summary);
    game.append(last);
  }
  $("#spoken").textContent = [
    p.title,
    $(".prompt").textContent,
    result,
    report?.summary,
  ]
    .filter(Boolean)
    .join(". ");
  if (keyboard && focusIdx >= 0 && focused.id !== "commit") {
    const byLabel = focused.getAttribute("aria-label");
    const all = [...document.querySelectorAll("main button")];
    const dest =
      (byLabel && all.find((b) => b.getAttribute("aria-label") === byLabel)) ||
      all[focusIdx];
    (dest && !dest.disabled
      ? dest
      : document.querySelector("main button:not(:disabled)")
    )?.focus({ preventScroll: true });
  }
}
function refresh() {
  draft = {};
  moves = legalActions(state);
  render();
}
function commit() {
  if (!next || !plan) return;
  const changes = [...document.querySelectorAll(".metric b")].map(
    (b) => b.textContent,
  );
  records.unshift({ label: label(plan), ...report });
  records.length = Math.min(records.length, 50);
  state = next;
  save();
  refresh();
  window.scrollTo(0, 0);
  document.querySelectorAll(".metric b").forEach((b, i) => {
    if (b.textContent !== changes[i])
      b.closest(".metric").classList.add("changed");
  });
  if (state.result) $("#game h2").focus({ preventScroll: true });
}
function restart() {
  modal.close();
  state = initRun(1);
  records = [];
  save();
  refresh();
  window.scrollTo(0, 0);
}
const commands = {
  guide() {
    show(
      "How to play",
      `<p class="intro">${esc(objective)}</p>${guide.map(([name, text], i) => `<div class="step"><span>${i + 1}</span><div><h3>${esc(name)}</h3><p>${esc(text)}</p></div></div>`).join("")}
 <p class="event">Try a plan freely. Tap the forecast above the arrow to inspect the outcome. Only the large arrow button makes your move.</p>
 <button class="wide" data-cmd="rules">Full rules ${icon("chevron-right")}</button>`,
    );
  },
  rules() {
    show("Full rules", "<pre></pre>");
    $("#body pre").textContent = $("#rule-text").textContent.trim();
  },
  menu() {
    show(
      title,
      `<div class="menu">${nav("guide", "book-open", "How to play") + nav("rules", "scroll-text", "Full rules") + nav("review", "history", "Review run") + nav("inspect", "scan", "Inspect saved position") + nav("restart", "rotate-ccw", "Restart run")}</div><p class="foot">${saved ? "Moves save automatically on this device." : "Storage unavailable."}</p>`,
    );
  },
  review() {
    show(
      "Review run",
      records.length
        ? `<p class="foot">Latest moves in this session, newest first</p>` +
            records
              .map(
                (r) =>
                  `<details><summary>${esc(r.label)}</summary>${details(r)}</details>`,
              )
              .join("")
        : "<p>No moves yet in this session.</p>",
    );
  },
  inspect() {
    show("Current position", "<pre></pre>");
    $("#body pre").textContent = JSON.stringify(state, null, 2);
  },
  preview() {
    if (next)
      show(
        "Move preview",
        `<h3>${esc(label(plan))}</h3>${details(report)}${next.result ? `<strong>${next.result} · ${ending(next)}</strong>` : ""}<details><summary>Projected position</summary><pre>${esc(JSON.stringify(next, null, 2))}</pre></details>`,
      );
  },
  clear() {
    draft = {};
    render();
  },
  commit() {
    if (next?.result === "Defeat")
      show(
        "This ends the run",
        `<p>${ending(next)}</p><button class="wide" data-cmd="close">Revise plan</button><button class="primary" data-cmd="accept">Accept defeat</button>`,
      );
    else commit();
  },
  accept() {
    modal.close();
    commit();
  },
  restart() {
    show(
      "Restart this run?",
      `<p>Your saved position will be replaced.</p><button class="wide" data-cmd="close">Keep playing</button><button class="primary" data-cmd="new">Restart run</button>`,
    );
  },
  new: restart,
  close() {
    modal.close();
  },
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || b.disabled) return;
  if (b.dataset.plan) {
    draft = JSON.parse(b.dataset.plan);
    render();
  } else if (b.dataset.cmd) commands[b.dataset.cmd]();
});
refresh();
