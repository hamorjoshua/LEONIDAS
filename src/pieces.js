import { glyphs } from "./glyphs.js";

export const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function icon(key) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">${glyphs[key] || ""}</svg>`;
}
export const list = (count, render) =>
  Array.from({ length: count }, (_, i) => render(i)).join("");
export const distinct = (items) => [...new Set(items)];
export function pick(label, draft, chosen = false, style = "", aria = "") {
  return `<button class="choice ${style} ${chosen ? "chosen" : ""}" ${draft ? 'data-plan="' + esc(JSON.stringify(draft)) + '"' : "disabled"} aria-pressed="${!!chosen}" ${aria ? 'aria-label="' + esc(aria) + '"' : ""}>${label}</button>`;
}
export const row = (...items) => `<div class="choices">${items.join("")}</div>`;
export const caption = (name, amount = "") =>
  `<div class="caption"><strong>${name}</strong><span>${amount}</span></div>`;
export const option = (name, detail, glyph) =>
  `${glyph ? icon(glyph) : ""}<span>${name}${detail ? `<small>${detail}</small>` : ""}</span>`;
export const track = (cur, total) =>
  `<div class="track" aria-hidden="true">${list(total, (i) => `<i class="${i < cur ? "fill" : ""}"></i>`)}</div>`;
export const sum = (values) => values.reduce((a, b) => a + b, 0);
export const delta = (n) => (n > 0 ? "+" + n : String(n));
export function status(entries) {
  return entries
    .map(
      ([label, num, limit, glyph, danger]) =>
        `<div class="metric ${danger ? "red" : ""}"><small>${icon(glyph)} ${label}</small><b>${num}${limit ? `<em> / ${limit}</em>` : ""}</b></div>`,
    )
    .join("");
}

export function board(content, cls = "") {
  return `<div class="scene ${cls}">${content}</div>`;
}
