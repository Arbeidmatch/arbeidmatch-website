// ORDER 690: opens every sheet of the site at 1440 and 390, in English and Norwegian, and fails when a visible text
// holds less than 4.5 to 1 against what is behind it. Usage: node scripts/check-sheet-contrast.mjs http://localhost:3000
import { chromium } from "playwright";

const base = process.argv[2] || "http://localhost:3000";
let failures = 0;
const ids = ["login","menu","cookies","notify","request","contact","alerts","register","message","access","invite","prices"];
const b = await chromium.launch();
const measure = () => {
  const root = document.querySelector("aside.sh, .sh, [role=dialog]:not(dialog)") ; 
  const parse = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => { const layers = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.length >= 3 && (c[3] ?? 1) > 0) { layers.push(c); if ((c[3] ?? 1) >= 1) break; } } let base = [10,16,24]; for (const c of layers.reverse()) { const a = c[3] ?? 1; base = base.map((v, i) => c[i] * a + v * (1 - a)); } return base; };
  if (!root) return null;
  const rows = []; const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; const seen = new Set();
  while ((n = walker.nextNode())) { const t = n.textContent.trim(); const el = n.parentElement; if (!t || seen.has(el) || ["SCRIPT","STYLE"].includes(el.tagName)) continue; seen.add(el);
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue; let vis = true; for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) { vis = false; break; } } if (!vis) continue;
    const cs = getComputedStyle(el); const fg = parse(cs.color); const a = (fg[3] ?? 1) * (+cs.opacity); const bg = bgOf(el); const fgc = fg.slice(0,3).map((v, i) => v * a + bg[i] * (1 - a));
    const L1 = lum(fgc), L2 = lum(bg); rows.push({ cr: +((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)).toFixed(2), t: t.slice(0, 48), c: cs.color }); }
  return rows;
};
for (const [name, w, h] of [["d", 1440, 900], ["m", 390, 844]]) {
  for (const lang of ["", "/no"]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  for (const id of ids) {
    const p = await ctx.newPage();
    await p.goto(base + (lang || "/"), { waitUntil: "networkidle" });
    await p.evaluate((id) => window.dispatchEvent(new CustomEvent("am:open-sheet", { detail: { id, preset: {} } })), id);
    await p.waitForTimeout(700);
    const rows = await p.evaluate(measure);
    if (!rows) { failures += 1; console.log(name, lang || "/", id, "NO SHEET"); await p.close(); continue; }
    const bad = rows.filter(r => r.cr < 4.5);
    failures += bad.length;
    console.log(name, lang||"/", id, "texts", rows.length, "below 4.5:", bad.length, bad.map(r => `${r.cr} "${r.t}" ${r.c}`).join(" | "));
    await p.close();
  }}
}
await b.close();
process.exit(failures ? 1 : 0);
