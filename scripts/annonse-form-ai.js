// Added to the approved form by scripts/build-annonse-form.mjs (ORDER 1201).
// "La AI-en deres skrive annonsen": the firm signs in inside the sheet (the
// same 6-digit code), opens its own assistant with the brief, connects it at
// arbeidmatch.no/mcp, and the draft the assistant saves opens here with every
// answer in place. The firm reads it, chooses a package and sends it itself.
(() => {
  const T = window.__t;
  const A = window.__ai;
  const K = window.__keep;
  if (!T || !A || !K) return;

  // The brief (scripts/annonse-form-brief.js, ORDER 1275) goes in the language the
  // page shows and asks the country first unless the firm chose it in the form.
  const brief = () => (window.__aiBrief ? window.__aiBrief() : "");
  const SITE = { claude: "https://claude.ai/new?q=", chatgpt: "https://chatgpt.com/?q=", copilot: "https://copilot.microsoft.com/?q=" };

  let poll = 0;
  const stopPoll = () => {
    clearInterval(poll);
    poll = 0;
  };
  const loadDraft = async (nr) => {
    try {
      const r = await fetch(`/api/annonse/ai?utkast=${encodeURIComponent(nr)}`, { cache: "no-store" }).then((x) => x.json());
      if (!r || !r.ok || !r.content) return false;
      window.__aiDraft = r.content;
      K.adopt(r.number);
      return true;
    } catch {
      return false;
    }
  };

  // "Åpne Claude" (the page calls this inside the press, so the new tab is allowed).
  window.__aiOpen = (kind) => {
    const since = new Date(Date.now() - 5000).toISOString();
    if (SITE[kind]) window.open(SITE[kind] + encodeURIComponent(brief()), "_blank", "noopener");
    stopPoll();
    let tries = 0;
    poll = setInterval(async () => {
      if (!A.state().run || ++tries > 600) return stopPoll();
      try {
        const r = await fetch(`/api/annonse/ai?siden=${encodeURIComponent(since)}`, { cache: "no-store" }).then((x) => x.json());
        if (r && r.ok && r.number && (await loadDraft(r.number))) {
          stopPoll();
          A.ready(r.number);
        }
      } catch {}
    }, 4000);
  };

  // Sign-in inside the sheet ("Assistenten kobles til kontoen deres").
  const typed = {};
  document.addEventListener(
    "input",
    (e) => {
      const t = e.target;
      if (t instanceof HTMLInputElement && (t.id === "email" || t.id === "aiCode")) typed[t.id] = t.value;
    },
    true,
  );
  const val = (id) => {
    const el = document.getElementById(id);
    return String(el && el.value ? el.value : typed[id] || "");
  };
  let reopen = false;
  window.addEventListener(
    "click",
    (e) => {
      const el = e.target instanceof Element ? e.target : null;
      if (!el) return;
      const stop = () => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };
      // "Registrer": the firm is registered where the form registers it ("Firmaet deres"), then the sheet comes back.
      if (el.closest('[data-aiauth="reg"]')) {
        stop();
        reopen = true;
        A.close();
        T.go(16);
        return;
      }
      const go = el.closest("[data-aicode]");
      if (go && A.state().auth === "login") {
        stop();
        K.hold(go, async () => {
          K.clearFail();
          const email = val("email").trim().toLowerCase();
          if (!K.mailOk(email)) return K.fail("email", "invalid");
          if (!A.state().ast) {
            const r = await K.post("/api/annonse/kode", { email, purpose: "login" });
            if (!r.ok) return K.fail("email", r.error);
            T.set({ email });
            A.auth("login", 1);
            setTimeout(() => document.getElementById("aiCode")?.focus(), 60);
            return;
          }
          const code = val("aiCode").replace(/\D/g, "");
          if (code.length !== 6) return K.fail("aiCode", "wrong_code");
          const r = await K.post("/api/annonse/logg-inn", { email, code, draft: null });
          if (!r.ok || !r.firm) return K.fail("aiCode", r.error);
          const step = T.step();
          K.signedIn(r);
          T.go(step);
          A.auth(null, 0);
          A.open();
        });
      }
    },
    true,
  );
  // After registering the firm for the assistant, the sheet opens again.
  const back = () => {
    if (reopen && T.logged()) {
      reopen = false;
      A.open();
    }
  };
  document.addEventListener("click", () => setTimeout(back, 300), true);

  // ?ai=claude opens the sheet with that assistant chosen (from Min side);
  // ?utkast=AM-123456 opens the assistant's draft (the link save_draft answers).
  const q = new URLSearchParams(window.__amQuery || "");
  const ai = q.get("ai");
  const nr = q.get("utkast");
  // ?koble=: an assistant waits for the firm's yes on Min side; signed out, the sheet signs the firm in first.
  const koble = q.get("koble");
  const toPanel = () => top.location.assign(`/annonse/min-side?koble=${encodeURIComponent(koble)}`);
  if (koble) {
    fetch(`/api/annonse/ai?koble=${encodeURIComponent(koble)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((r) => {
        if (!r || !r.ok) return;
        A.open(r.kind);
        const wait = setInterval(() => {
          if (T.logged()) {
            clearInterval(wait);
            toPanel();
          }
        }, 500);
      })
      .catch(() => {});
  }
  // Without the connection: the assistant's link (#utkast=<block>) or the block pasted
  // into the sheet ("Lim inn utkastet") fills the form here, in the browser. The text
  // never goes to our server before the firm sends the advert (ORDER 1275).
  const P = window.__draftParse;
  const fold = (x) => String(x || "").toLocaleLowerCase("nb").normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
  const look = {
    occupation(q) {
      const f = fold(q);
      const ROLE = T.roles ? T.roles() : null;
      if (f.length < 2 || !ROLE) return "";
      let best = null;
      for (const r of ROLE) {
        const n = fold(r[1]);
        const rank = n === f ? 0 : n.startsWith(f) ? 1 : n.includes(f) ? 2 : 9;
        if (rank < 9 && (!best || rank < best[0] || (rank === best[0] && r[1].length < best[1][1].length))) best = [rank, r];
      }
      return best ? String(best[1][0]) : "";
    },
    place(q) {
      const f = fold(q);
      const PL = T.placeList ? T.placeList() : null;
      if (!f || !PL) return "";
      const rows = PL.map((x) => (Array.isArray(x) ? x : String(x).split("|")));
      const hit = rows.find((r) => fold(r[0]) === f) || rows.find((r) => fold(r[1]) === f);
      return hit ? hit[0] : "";
    },
  };
  const fillFrom = (text) => {
    if (!P || !T.aiShow) return false;
    const { country, answers } = P.parseDraftBlock(text, look);
    if (!Object.keys(answers).length) return false;
    if (answers.places && answers.places.length) answers.city = answers.places[0];
    if (answers.qs && answers.qs.length && !answers.pre) answers.pre = "Ja";
    if (country && T.setCountry) {
      T.setCountry(country);
      answers.cty = true;
    }
    T.aiShow(answers);
    return true;
  };
  try {
    const h = top.location.hash || "";
    if (/(^#|&)utkast=/.test(h)) {
      const text = P ? P.decodeDraftHash(h) : "";
      top.history.replaceState(null, "", top.location.pathname + top.location.search);
      if (text) setTimeout(() => fillFrom(text), 300);
    }
  } catch {}
  window.addEventListener(
    "click",
    (e) => {
      const el = e.target instanceof Element ? e.target.closest("[data-aipaste]") : null;
      if (!el) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const box = document.getElementById("aiPaste");
      const text = box ? box.value : "";
      if (!fillFrom(text) && K.fail) K.fail("aiPaste", "draft_empty");
    },
    true,
  );

  const start = async () => {
    if (nr && /^AM-\d{6}$/.test(nr)) {
      if (await loadDraft(nr)) {
        T.aiShow ? T.aiShow(window.__aiDraft) : (A.open(), A.ready(nr));
      }
    } else if (ai && ["claude", "chatgpt", "copilot", "other"].includes(ai)) A.open(ai);
  };
  if (nr || ai) {
    let started = false;
    const once = () => {
      if (started) return;
      started = true;
      start();
    };
    window.addEventListener("am-signed-in", once);
    // Signed out: the sheet still opens (it asks for the sign-in); a draft needs the sign-in first.
    setTimeout(() => {
      if (!started && ai && !nr) once();
    }, 1500);
  }
})();
