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

  // The brief goes in the language the firm chose on the page, and tells the
  // assistant to use the ArbeidMatch connection only: an assistant with other
  // connections (a database, a drive) must not go looking there.
  const ONLY = "Bruk bare ArbeidMatch-tilkoblingen (https://www.arbeidmatch.no/mcp) til dette: firmaprofilen, de tidligere annonsene, reglene og utkastet ligger der. Ikke søk i andre tilkoblinger, databaser eller filer, og ikke bruk nettleseren. Utkastet lagres med ArbeidMatch-tilkoblingen og åpnes av seg selv i skjemaet. Er ArbeidMatch ikke koblet til, si det til meg og stopp.";
  try {
    if (T.addTr) {
      T.addTr({ [ONLY]: {
        no: ONLY,
        se: "Använd bara ArbeidMatch-kopplingen (https://www.arbeidmatch.no/mcp) till detta: företagsprofilen, de tidigare annonserna, reglerna och utkastet finns där. Sök inte i andra kopplingar, databaser eller filer, och använd inte webbläsaren. Utkastet sparas med ArbeidMatch-kopplingen och öppnas av sig självt i formuläret. Är ArbeidMatch inte kopplat, säg det till mig och stanna.",
        dk: "Brug kun ArbeidMatch-forbindelsen (https://www.arbeidmatch.no/mcp) til dette: firmaprofilen, de tidligere annoncer, reglerne og udkastet ligger der. Søg ikke i andre forbindelser, databaser eller filer, og brug ikke browseren. Udkastet gemmes med ArbeidMatch-forbindelsen og åbner af sig selv i skemaet. Er ArbeidMatch ikke forbundet, så sig det til mig og stop.",
        en: "Use only the ArbeidMatch connection (https://www.arbeidmatch.no/mcp) for this: the company profile, earlier adverts, the rules and the draft are there. Do not search other connections, databases or files, and do not use the browser. The draft is saved through the ArbeidMatch connection and opens by itself in the form. If ArbeidMatch is not connected, tell me and stop.",
      } });
    }
  } catch {}
  try {
    if (T.addTr) T.addTr({["Ja/nei-spørsmål som siler søkerne, finnes bare i pakken Maks. Spør meg om vi vil ha dem. Bare hvis jeg sier ja, foreslå 3 til 5 korte spørsmål ut fra kravene."] : {"no": "Ja/nei-spørsmål som siler søkerne, finnes bare i pakken Maks. Spør meg om vi vil ha dem. Bare hvis jeg sier ja, foreslå 3 til 5 korte spørsmål ut fra kravene.", "se": "Ja/nej-frågor som sållar de sökande finns bara i paketet Maks. Fråga mig om vi vill ha dem. Bara om jag säger ja, föreslå 3 till 5 korta frågor utifrån kraven.", "dk": "Ja/nej-spørgsmål, der sorterer ansøgerne, findes kun i pakken Maks. Spørg mig, om vi vil have dem. Kun hvis jeg siger ja, så foreslå 3 til 5 korte spørgsmål ud fra kravene.", "en": "Yes/no questions that screen applicants are only in the Maks package. Ask me whether we want them. Only if I say yes, suggest 3 to 5 short questions based on the requirements."}});
  } catch {}
  const LINES = [
    "Hent firmaprofilen vår, de tidligere annonsene våre og reglene for landet jobben er i. Mangler profilen, finn firmaet i det offentlige registeret.",
    "Intervju meg som en erfaren rekrutterer, ett spørsmål om gangen: hva gjør personen en vanlig dag, på hvilket prosjekt, med hvilke maskiner, verktøy og materialer, og i hvilket team?",
    "Skill mellom krav og fordel. Spør etter de nøyaktige navnene på fagbrev, sertifikater og førerkort, for eksempel sveisesertifikat etter EN ISO 9606, og hvor mange års erfaring som trengs.",
    "Få fram det fagfolk vil vite først, med tall: lønn i kroner, overtidstillegg, arbeidstid og rotasjon, bolig, reise, varighet og oppstart.",
    "Beskriv arbeidsdagen slik den er, også det krevende, for eksempel utendørs arbeid om vinteren. Da søker de som passer.",
    "Lag en overskrift med yrke, sted og det som gjør jobben attraktiv. Bruk konkrete ord i stedet for tomme fraser som «dynamisk miljø».",
    "Ja/nei-spørsmål som siler søkerne, finnes bare i pakken Maks. Spør meg om vi vil ha dem. Bare hvis jeg sier ja, foreslå 3 til 5 korte spørsmål ut fra kravene.",
    "Skriv på norsk, og på engelsk hvis vi tar imot søkere på engelsk. Velg yrket fra listen, finn stedet, sjekk teksten mot reglene og fyll ut hvert felt i skjemaet.",
    "Vis meg utkastet, og lagre det hos ArbeidMatch først når jeg sier ja.",
  ];
  const tr = (x) => {
    try {
      return T.tr ? T.tr(x) : x;
    } catch {
      return x;
    }
  };
  const brief = () =>
    [tr("Hjelp meg å skrive en stillingsannonse på ArbeidMatch som får de beste fagfolkene til å søke."), tr(ONLY), ...LINES.map((x, n) => `${n + 1}. ${tr(x)}`)].join("\n");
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
