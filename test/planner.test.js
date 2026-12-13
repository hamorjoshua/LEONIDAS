import test from "node:test";
import assert from "node:assert/strict";
import { initRun, legalActions, simulateAction } from "../src/engine.js";
import { view, describe } from "../src/play.js";

// Traverse only the drafts offered by the buttons, including choices that require multiple taps.
function checkPlans(state) {
  const original = structuredClone(state);
  const moves = legalActions(state);
  const expected = new Set(moves.map((a) => JSON.stringify(a)));
  const offered = new Set();
  const drafts = new Set(["{}"]);
  for (const key of drafts) {
    const { action, board, controls, verb } = view(
      state,
      moves,
      JSON.parse(key),
    );
    if (action) {
      assert.ok(expected.has(JSON.stringify(action)));
      assert.ok(verb && !verb.includes("undefined"));
      offered.add(JSON.stringify(action));
    }
    for (const [, encoded] of (board + controls).matchAll(
      /data-plan="([^"]+)"/g,
    )) {
      const json = encoded.replaceAll("&quot;", '"').replaceAll("&amp;", "&");
      const draft = JSON.parse(json);
      drafts.add(JSON.stringify(draft));
    }
  }
  assert.deepEqual(offered, expected);
  for (const move of moves) {
    const next = simulateAction(state, move);
    const report = describe(state, move, next);
    assert.ok(report.summary && !report.summary.includes("undefined"));
    assert.ok(Array.isArray(report.details));
  }
  assert.deepEqual(state, original);
}
test("all opening moves are reachable and previewable without mutating the run", () =>
  checkPlans(initRun()));

test("all valve, delay and forced strike payments are available", () => {
  let s = initRun();
  for (const card of ["K01", "K04"]) s = simulateAction(s, ["Store", card]);
  checkPlans(s);
  s = simulateAction(s, ["Store", "K07"]);
  checkPlans(s);
  checkPlans(simulateAction(s, ["Delay & store", "K10"]));
  checkPlans(simulateAction(s, ["Resolve strike", "S01", "K01 + K04"]));
});
