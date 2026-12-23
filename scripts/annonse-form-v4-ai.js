// Added to the new look of the advert form by scripts/build-annonse-form-v4.mjs
// (ORDER 1275 DO 7, increment 6): the assistant window of the approved mockup with
// the live form's behaviour (scripts/annonse-form-ai.js).
//   - The assistant's link (#utkast=<block>) and "Lim inn utkastet" are read by the
//     existing parser (scripts/annonse-form-draft.mjs, window.__draftParse) in this
//     browser only; the text never goes to our server before the firm sends.
//   - A signed-in firm connects its assistant at arbeidmatch.no/mcp: the window shows
//     the assistant's own steps, the address and "Tilkoblet" from our server.
//   - After "Åpne <assistant>", a signed-in firm's page asks our server every 4 seconds
//     for the draft the assistant saved, and fills itself when it comes.
window.__v4ai = () => {
  const V = window.__v4;
  const S = window.__S();
  const map = window.__amMap;
  const K = window.__v4keep;
  if (!V || !S || !map || !K) return;

  const fold = (x) => String(x || "").toLocaleLowerCase("nb").normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
  // The occupation's name for a code: the one named like the title when there is one.
  const roleName = (code, title) => {
    const d = window.__amL;
    if (!d) return "";
    const li = ({ SE: 2, DK: 3, EN: 4 })[S.lang] || 1;
    const all = d.roles.filter((x) => x[0] === code);
    const r = all.find((x) => x.slice(1).some((n) => fold(n) === fold(title))) || all[0];
    return r ? r[li] || r[1] : "";
  };
  // What the parser asks: an occupation code for a trade, a place from the form's list.
  let occName = "";
  const look = {
    occupation(q) {
      const f = fold(q);
      const d = window.__amL;
      if (f.length < 2 || !d) return "";
      let best = null;
      for (const r of d.roles) {
        for (const n of r.slice(1)) {
          const g = fold(n);
          if (!g) continue;
          const rank = g === f ? 0 : g.startsWith(f) ? 1 : g.includes(f) ? 2 : 9;
          if (rank < 9 && (!best || rank < best[0] || (rank === best[0] && n.length < best[2].length))) best = [rank, r, n];
        }
      }
      if (!best) return "";
      occName = best[2];
      return String(best[1][0]);
    },
    place(q) {
      const f = fold(q);
      const d = window.__amL;
      if (!f || !d) return "";
      const hit = d.pl.find((r) => fold(r[0]) === f) || d.pl.find((r) => fold(r[1]) === f);
      return hit ? hit[0] : "";
    },
  };
  // The live form's answers (a parsed block, or the assistant's saved draft) as this page's state.
  const toState = (answers, country) => {
    if (answers.qs && answers.qs.length && !answers.pre) answers.pre = "Ja";
    const o = map.fromContent(answers, country);
    delete o.place;
    if (o.occCode) {
      o.occ = occName || o.occ || roleName(o.occCode, o.title) || "";
      o.dept = V.depOf(o.occCode);
    }
    return o;
  };
  window.__v4parse = (txt) => {
    const P = window.__draftParse;
    if (!P) return null;
    occName = "";
    const { country, answers } = P.parseDraftBlock(String(txt || ""), look);
    if (!Object.keys(answers).length) return null;
    const o = toState(answers, country);
    o.filled = Object.keys(o).length;
    return o;
  };

  // "Tilkoblet": the assistants this firm connected, from our server.
  const KIND = { Claude: "claude", ChatGPT: "chatgpt", Copilot: "copilot" };
  const loadGrants = () =>
    fetch("/api/annonse/ai?grants=1", { cache: "no-store" })
      .then((r) => r.json())
      .then((r) => {
        if (!r || !r.ok || !Array.isArray(r.grants)) return;
        const conn = {};
        for (const g of r.grants) {
          const name = Object.keys(KIND).find((k) => KIND[k] === g.kind);
          if (name) conn[name] = 1;
        }
        S.conn = conn;
        V.set({});
      })
      .catch(() => {});
  window.addEventListener("am-signed-in", loadGrants);

  // The draft the connected assistant saved: the page fills itself and opens the package.
  let poll = 0;
  const apply = (content, nr) => {
    occName = "";
    Object.assign(S, toState({ ...content }, ""));
    K.adopt(nr);
    S.ai = 0;
    S.aiDone = S.aiWho || "AI";
    V.toPakke();
  };
  const start = () => {
    if (!K.isSession()) return;
    const since = new Date(Date.now() - 5000).toISOString();
    clearInterval(poll);
    let tries = 0;
    poll = setInterval(async () => {
      if (++tries > 600) return clearInterval(poll);
      try {
        const r = await fetch(`/api/annonse/ai?siden=${encodeURIComponent(since)}`, { cache: "no-store" }).then((x) => x.json());
        if (!r || !r.ok || !r.number || r.number === K.number()) return;
        const d = await fetch(`/api/annonse/ai?utkast=${encodeURIComponent(r.number)}`, { cache: "no-store" }).then((x) => x.json());
        if (d && d.ok && d.content) {
          clearInterval(poll);
          apply(d.content, d.number);
        }
      } catch {}
    }, 4000);
  };

  window.addEventListener(
    "click",
    (e) => {
      const el = e.target instanceof Element ? e.target.closest("button,a") : null;
      if (!el) return;
      if (el.dataset.ai === "open" && K.isSession()) loadGrants();
      if (el.dataset.aiopen || (el.dataset.ai === "next" && el.getAttribute("aria-disabled") !== "true")) start();
      if (el.dataset.ai === "v4login") {
        e.preventDefault();
        e.stopImmediatePropagation();
        Object.assign(S, { ai: 0, aiBack: 1, acc: "login" });
        V.go(V.gi("Firmaet deres"));
      }
    },
    true,
  );

  return { check: loadGrants };
};
