import { initial, choices, resolve } from "./rules.js";
export { initial as initRun };
export function legalActions(s) {
  return s.result ? [] : choices(s);
}
export function simulateAction(state, action) {
  const key = JSON.stringify(action);
  if (
    !legalActions(state).some((candidate) => JSON.stringify(candidate) === key)
  )
    throw Error("Illegal action");
  const next = structuredClone(state);
  resolve(next, action);
  return next;
}
