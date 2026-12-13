// Map the engine's four original identifiers at the presentation boundary.
const tagNames = { α: "A", β: "B", γ: "C", δ: "D" };
export const tagLabel = (tag) => tagNames[tag] ?? tag;
const marks = {
  A: '<circle cx="24" cy="24" r="19" fill="#ff825e"/><circle cx="24" cy="24" r="8" fill="var(--paper)"/>',
  B: '<rect x="6" y="6" width="36" height="36" rx="3" fill="#74b9ff"/><path d="M6 24H42M24 6V42"/>',
  C: '<path d="M24 4 45 41H3Z" fill="#6dd6b5"/><path d="M14 22H34"/>',
  D: '<path d="M24 3 45 24 24 45 3 24Z" fill="#b69af6"/><path d="M24 3V45M3 24H45"/>',
  hazard:
    '<path d="M24 3 46 43H2Z" fill="#ff8a71"/><path d="M24 16V29M24 35v1" stroke-width="4"/>',
  strike:
    '<path d="M15 4H33L44 15V33L33 44H15L4 33V15Z" fill="#ff9371"/><path d="M13 13 35 35M13 35 35 13" stroke-width="4"/>',
  yield:
    '<path d="M3 31 24 19 45 31 24 43Z" fill="#ff906d"/><path d="M3 23 24 11 45 23 24 35Z" fill="#ffcd51"/><path d="M3 15 24 3 45 15 24 27Z" fill="var(--tint)"/>',
};
export function symbol(key) {
  return `<svg aria-hidden="true" class="symbol" viewBox="0 0 48 48" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${marks[key]}</svg>`;
}
