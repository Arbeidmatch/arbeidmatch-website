// Added to the approved form by scripts/build-annonse-form.mjs.
// Lays the form out for the screen it is on, and keeps the answers: in this
// browser, and as a draft on our server under a secret only this browser holds
// (the server stores its sha256). The draft gets the advert number AM-xxxxxx.
// Signs the firm in, or registers it from the register, with a 6-digit code
// sent by e-mail; the draft then becomes the firm's draft advert.
(() => {
  window.__amQuery = location.search;
  const T = window.__t;
  const stage = document.getElementById("stage");
  if (!T || !stage) return;
  const copyNumber = new URLSearchParams(location.search).get("kopi");
  const copy = /^AM-\d{6}$/.test(copyNumber || "") ? copyNumber : "";
  const KEY = copy ? "am-annonse-kopi-" + copy : "am-annonse-ny-v1";
  let loadingCopy = Boolean(copy);
  if (copy) {
    stage.inert = true;
    stage.hidden = true;
    window.__amQuery = "";
  }
  const copyError = () => {
    stage.inert = false;
    stage.hidden = false;
    stage.innerHTML = '<p role="alert" style="padding:24px">Kunne ikke åpne utkastet. <a href="/annonse/min-side" target="_top">Tilbake til Mine annonser</a></p>';
  };
  const IMG_MAX = 1_500_000;

  // Phone layout below 900 px, desktop layout from there.
  const wide = window.matchMedia("(min-width: 900px)");
  const layout = () => {
    stage.classList.toggle("desk", wide.matches);
    T.set({});
  };
  wide.addEventListener("change", layout);

  const read = () => {
    try {
      return JSON.parse((copy ? sessionStorage : localStorage).getItem(KEY) || "null") || {};
    } catch {
      return {};
    }
  };
  const saved = copy ? {} : read();
  const secret = (() => {
    if (typeof saved.secret === "string" && /^[0-9a-f]{64}$/.test(saved.secret)) return saved.secret;
    const b = new Uint8Array(32);
    crypto.getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  })();
  let draftId = typeof saved.draftId === "string" ? saved.draftId : null;
  // Once the firm signed in, the draft belongs to it and is no longer saved as a draft.
  let claimed = saved.claimed === true;
  // Once sent, this browser starts a new advert next time.
  let done = false;
  // The session cookie signs a firm in: a new draft becomes the firm's at once.
  let session = false;
  let number = typeof saved.number === "string" ? saved.number : "";
  if (number) window.__setAdvertNumber(number);

  stage.classList.toggle("desk", wide.matches);
  if (typeof saved.country === "string") T.setCountry(saved.country);
  if (saved.S && typeof saved.S === "object") T.set(saved.S);
  if (Number.isInteger(saved.step) && saved.step > 0 && saved.step <= 18) T.go(saved.step);
  else T.set({});

  // The request wizard sends what the client already told us (?title=&city=&name=&email=&phone=),
  // for a new advert only; the address is cleaned at once so it is not kept in the history.
  {
    const q = new URLSearchParams(location.search);
    const v = (k) => (q.get(k) || "").trim().slice(0, 200);
    if (!copy && q.toString()) {
      const S0 = T.get();
      if (!S0.title) {
        const o = {};
        if (v("title")) o.title = v("title");
        if (v("city")) {
          o.city = v("city");
          o.places = [v("city")];
        }
        if (v("name")) o.contact = v("name");
        if (v("phone")) o.phone = v("phone");
        if (v("email")) o.email = v("email").toLowerCase();
        if (Object.keys(o).length) T.set(o);
      }
      history.replaceState(null, "", location.pathname);
    }
  }

  // The answers without the pictures (pictures stay in this browser only).
  const answers = () => {
    const out = {};
    for (const [k, v] of Object.entries(T.get())) {
      if (k === "logo" || k === "photo") continue;
      out[k] = v;
    }
    return out;
  };

  const keepLocal = () => {
    if (done || loadingCopy) return;
    const S = T.get();
    const pics = {};
    for (const k of ["logo", "photo"]) if (typeof S[k] === "string" && S[k].length <= IMG_MAX) pics[k] = S[k];
    const data = { secret, draftId, number, claimed, step: T.step(), country: T.country(), S: { ...answers(), ...pics } };
    try {
      (copy ? sessionStorage : localStorage).setItem(KEY, JSON.stringify(data));
    } catch {
      try {
        (copy ? sessionStorage : localStorage).setItem(KEY, JSON.stringify({ ...data, S: answers() }));
      } catch {}
    }
  };

  let lastSent = "";
  let sending = false;
  const keepOnServer = async () => {
    const S = T.get();
    if (loadingCopy || sending || claimed || !String(S.title || "").trim()) return;
    const content = answers();
    const body = JSON.stringify({ id: draftId, secret, step: Math.min(T.step(), 21), country: T.country() || "no", content });
    if (body === lastSent) return;
    sending = true;
    try {
      const res = await fetch("/api/annonse/utkast", { method: "POST", headers: { "Content-Type": "application/json" }, body });
      if (res.ok) {
        const r = await res.json();
        if (r && r.ok) {
          lastSent = body;
          draftId = r.id;
          if (r.number && r.number !== number) {
            number = r.number;
            window.__setAdvertNumber(number);
          }
          keepLocal();
          if (session && !claimed) claimForSession();
        }
      } else if (res.status === 404 && draftId) {
        // The draft is gone (taken or past its 30 days): the next save starts a new one.
        draftId = null;
        number = "";
        window.__setAdvertNumber("");
      }
    } catch {
      // Offline or the server is busy: the browser copy holds; the next change tries again.
    } finally {
      sending = false;
    }
  };

  let localTimer = 0;
  let serverTimer = 0;
  const changed = () => {
    clearTimeout(localTimer);
    clearTimeout(serverTimer);
    localTimer = setTimeout(keepLocal, 400);
    serverTimer = setTimeout(keepOnServer, 2500);
  };
  for (const ev of ["input", "change", "click"]) document.addEventListener(ev, changed, true);
  window.addEventListener("pagehide", keepLocal);

  // ---- Sign-in and registration ----
  const MSG = {
    wrong_code: "Koden er feil eller utløpt.",
    cooldown: "Vent et minutt før du ber om en ny kode.",
    limit: "For mange forsøk. Prøv igjen senere.",
    no_firm: "Ingen firma er knyttet til denne e-posten. Registrer firmaet i stedet.",
    not_open: "Registreringen for arbeidsgivere åpner snart.",
    taken: "Firmaet er allerede registrert. Logg inn med e-posten som eier kontoen.",
    closed: "Firmaet er slettet eller under avvikling i registeret.",
    missing: "Vi fant ikke firmaet i registeret.",
    register_down: "Registeret svarer ikke akkurat nå. Prøv igjen om litt.",
    country: "Foreløpig kan bare norske firmaer registreres.",
    mail: "Vi kunne ikke sende koden. Prøv igjen.",
    invalid: "Sjekk feltene og prøv igjen.",
    private_email: "Bruk firmaets egen e-post, ikke en privat adresse som Gmail eller Outlook.",
    signed_out: "Logg inn på nytt for å sende annonsen.",
    already_sent: "Annonsen er allerede sendt.",
    recruit_pending: "Forespørselen er lagret. Vi kunne ikke bekrefte at rekrutteringsteamet har mottatt den. Trykk på send igjen.",
    price_changed: "Prisen er endret. Se den nye prisen og send igjen.",
    visible_passed: "Datoen for «Synlig fra» har passert. Velg en ny dato.",
    picture: "Et bilde kan ikke brukes. Bruk JPG, PNG eller WebP under 2 MB.",
    firm_blocked: "Firmaet kan ikke publisere nå. Kontakt oss.",
    not_found: "Vi fant ikke annonsen. Last inn siden på nytt.",
    too_long: "Annonsen eller bildene er for store.",
    consent: "Kryss av for å sende.",
    unknown_key: "Fingeravtrykket er ikke koblet til en konto her. Logg inn med koden.",
    refused: "Det gikk ikke. Prøv igjen, eller logg inn med koden.",
    expired: "Det tok for lang tid. Prøv igjen.",
    link_needs_synlig: "Lenke krever Synlig eller Maks.",
    draft_empty: "Vi fant ingen svar i teksten. Lim inn hele blokken fra === ARBEIDMATCH === til === SLUTT ===.",
    too_many_questions: "For mange spørsmål for pakken. Basis: inntil 3 spørsmål. Synlig: inntil 6. Maks: inntil 10.",
  };
  const fail = (after, key) => {
    const anchor = [].concat(after).map((id) => (id instanceof Element ? id : document.getElementById(id) || document.querySelector(id))).find(Boolean);
    if (!anchor) return;
    let p = document.querySelector("[data-am-err]");
    if (!p) {
      p = document.createElement("p");
      p.className = "vmiss";
      p.setAttribute("data-am-err", "1");
      p.setAttribute("role", "alert");
    }
    p.textContent = MSG[key] || "Noe gikk galt. Prøv igjen.";
    p.hidden = false;
    anchor.insertAdjacentElement("afterend", p);
  };
  const clearFail = () => document.querySelector("[data-am-err]")?.remove();
  const post = async (url, body) => {
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return await res.json().catch(() => ({ ok: false }));
    } catch {
      return { ok: false };
    }
  };
  const mailOk = (v) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(v || "").trim());
  // A sheet can be drawn again between typing and the press (the field's blur
  // redraws the page), so the last typed values are kept here.
  const typed = {};
  document.addEventListener(
    "input",
    (e) => {
      const t = e.target;
      if (t instanceof HTMLInputElement && ["lmail", "lcode", "vcode"].includes(t.id)) typed[t.id] = t.value;
    },
    true,
  );
  const val = (id) => {
    const el = document.getElementById(id);
    return String(el && el.value ? el.value : typed[id] || "");
  };
  let busy = false;
  const hold = async (button, work) => {
    if (busy) return;
    busy = true;
    button?.setAttribute("aria-busy", "true");
    try {
      await work();
    } finally {
      busy = false;
      button?.removeAttribute("aria-busy");
    }
  };
  const signedIn = (r) => {
    claimed = true;
    if (r.number) {
      number = r.number;
      window.__setAdvertNumber(number);
    }
    document.body.classList.add("am-in");
    T.login(r.firm);
    keepLocal();
  };
  const draft = () => (draftId ? { id: draftId, secret } : null);

  // Passkeys ("Logg inn med fingeravtrykk"), checked by our server (src/lib/annonse/webauthn.ts).
  const pkOk = typeof window.PublicKeyCredential === "function" && !!navigator.credentials;
  if (pkOk) document.body.classList.add("am-pk");
  const unb = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
  const enb = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const pkOptions = async (purpose) => {
    try {
      const res = await fetch(`/api/annonse/passkey?for=${purpose}`, { cache: "no-store" });
      return await res.json();
    } catch {
      return { ok: false };
    }
  };
  const pkLogin = async () => {
    const o = await pkOptions("login");
    if (!o.ok) return o;
    let cred;
    try {
      cred = await navigator.credentials.get({ publicKey: { ...o.options, challenge: unb(o.options.challenge) } });
    } catch {
      return { ok: false, error: "cancelled" };
    }
    if (!cred) return { ok: false, error: "cancelled" };
    return post("/api/annonse/passkey", {
      for: "login",
      id: cred.id,
      clientDataJSON: enb(cred.response.clientDataJSON),
      authenticatorData: enb(cred.response.authenticatorData),
      signature: enb(cred.response.signature),
      draft: draft(),
    });
  };
  const pkRegister = async () => {
    const o = await pkOptions("register");
    if (!o.ok) return o;
    let cred;
    try {
      cred = await navigator.credentials.create({
        publicKey: { ...o.options, challenge: unb(o.options.challenge), user: { ...o.options.user, id: unb(o.options.user.id) } },
      });
    } catch {
      return { ok: false, error: "cancelled" };
    }
    if (!cred) return { ok: false, error: "cancelled" };
    return post("/api/annonse/passkey", {
      for: "register",
      clientDataJSON: enb(cred.response.clientDataJSON),
      attestationObject: enb(cred.response.attestationObject),
    });
  };

  // On the window, so it runs before the page's own sign-in handler (a capture listener on the document).
  window.addEventListener(
    "click",
    (e) => {
      const el = e.target instanceof Element ? e.target : null;
      if (!el) return;
      const stop = () => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };

      // "Ja, send": the advert, its package and the tick go to our server.
      const confok = el.closest("[data-confok]");
      if (confok) {
        const S = T.get();
        if (S.pk !== "rek" && !(S.terms && S.privacy && S.lawful)) return; // the page shakes the tick
        stop();
        hold(confok, async () => {
          clearFail();
          if (!number) return fail([".confsheet .calfoot"], "not_found");
          const r = await post("/api/annonse/send", {
            number,
            pk: S.pk,
            days: S.days,
            visible: S.visible,
            visDate: S.visDate,
            seenPrice: T.priceNow(),
            department: T.dept(),
            consent: S.pk === "rek" ? undefined : true,
            content: S,
          });
          if (r.ok) {
            done = true;
            try {
              (copy ? sessionStorage : localStorage).removeItem(KEY);
            } catch {}
            T.sent();
          } else {
            if (r.error === "price_changed") loadPrices();
            fail([".confsheet .calfoot"], r.error);
          }
        });
        return;
      }
      // Login sheet: "Logg inn med fingeravtrykk".
      const lfp = el.closest("[data-lfp]");
      if (lfp) {
        stop();
        if (!pkOk) return;
        hold(lfp, async () => {
          clearFail();
          const r = await pkLogin();
          if (r.ok && r.firm) signedIn(r);
          else if (r.error !== "cancelled") fail(lfp, r.error);
        });
        return;
      }
      // "Kontoen er opprettet": "Slå på" makes the passkey; "Ikke nå" is the page's own.
      const pk2 = el.closest('[data-pk2="1"]');
      if (pk2) {
        stop();
        hold(pk2, async () => {
          clearFail();
          const r = await pkRegister();
          if (r.ok || r.error === "cancelled") T.pkClose();
          else fail(".confsheet .calfoot", r.error);
        });
        return;
      }
      // Login sheet: send the code.
      const lsend = el.closest("[data-lsend]");
      if (lsend) {
        const email = val("lmail").trim();
        if (!mailOk(email)) return; // the page marks the field itself
        stop();
        hold(lsend, async () => {
          clearFail();
          const r = await post("/api/annonse/kode", { email, purpose: "login" });
          if (r.ok) {
            T.set({ email });
            T.lsent();
          } else fail("lmail", r.error);
        });
        return;
      }
      // Login sheet: the code.
      const lok = el.closest("[data-lok]");
      if (lok) {
        const code = val("lcode").replace(/\D/g, "");
        if (code.length !== 6) return;
        stop();
        hold(lok, async () => {
          clearFail();
          const r = await post("/api/annonse/logg-inn", { email: T.get().email || val("lmail"), code, draft: draft() });
          if (r.ok && r.firm) signedIn(r);
          else fail("lcode", r.error);
        });
        return;
      }
      // "Firmaet deres": Next sends the code that confirms the login address.
      const next = el.closest('[data-n="1"]');
      if (next && T.step() === 16 && !T.logged() && T.miss() === 0) {
        stop();
        hold(next, async () => {
          const r = await post("/api/annonse/kode", { email: T.get().email, purpose: "register" });
          if (r.ok) T.verOpen();
          else {
            fail(["email", "phone", "contact"], r.error);
          }
        });
        return;
      }
      const vre = el.closest("[data-vre]");
      if (vre) {
        stop();
        hold(vre, async () => {
          clearFail();
          const r = await post("/api/annonse/kode", { email: T.get().email, purpose: "register" });
          const h = document.getElementById("vsent");
          if (r.ok && h) h.hidden = false;
          else if (!r.ok) fail("vcode", r.error);
        });
        return;
      }
      // The code: the account and the firm are created, the firm is signed in.
      const vok = el.closest("[data-vok]");
      if (vok) {
        const code = val("vcode").replace(/\D/g, "");
        if (code.length !== 6) return;
        stop();
        hold(vok, async () => {
          clearFail();
          const S = T.get();
          const org = Array.isArray(S.orgSel) ? S.orgSel[1] : "";
          const r = await post("/api/annonse/registrer", {
            email: S.email,
            code,
            org,
            contact: S.contact,
            phone: S.phone,
            invWay: S.invWay,
            invMail: S.invMail,
            invRef: S.invRef,
            country: T.country(),
            draft: draft(),
          });
          if (r.ok && r.firm) {
            signedIn(r);
            // The account is new: offer the fingerprint on this device (the mockup's sheet).
            if (pkOk) T.pkOffer();
          } else fail("vcode", r.error);
        });
      }
    },
    true,
  );

  // The register search of "Firmaet deres": hits from the Norwegian register.
  let searchTimer = 0;
  let lastQ = "";
  document.addEventListener(
    "input",
    (e) => {
      if (!(e.target instanceof HTMLInputElement) || e.target.id !== "org") return;
      const q = e.target.value.trim();
      const firms = T.firms()[T.country()] || [];
      clearTimeout(searchTimer);
      if (T.country() !== "no" || q.length < 2) return;
      const digits = q.replace(/\D/g, "");
      // A number is looked up when it is whole; until then nothing is said.
      if (/^[\d\s-]+$/.test(q) && digits.length < 9) {
        setTimeout(() => {
          const r = document.getElementById("orgres");
          if (r) r.innerHTML = "";
        }, 0);
        return;
      }
      searchTimer = setTimeout(async () => {
        if (q === lastQ) return;
        lastQ = q;
        try {
          const res = await fetch(`/api/annonse/firma-sok?q=${encodeURIComponent(q)}`);
          const r = await res.json();
          if (!r || !Array.isArray(r.hits)) return;
          firms.length = 0;
          for (const h of r.hits) firms.push(h);
          if (document.getElementById("org")?.value.trim() === q) T.orgRefresh();
        } catch {}
      }, 300);
    },
    true,
  );

  // The live price list (the page starts with the copy it was built with).
  const loadPrices = () =>
    fetch("/api/annonse/priser")
      .then((r) => r.json())
      .then((r) => {
        if (r && r.ok) window.__setPrices(r.prices, r.depts);
      })
      .catch(() => {});
  loadPrices();

  // A signed-in firm's new draft goes straight into the firm.
  const claimForSession = () => {
    if (!draftId || claimed) return;
    post("/api/annonse/meg", { draft: draft() }).then((r) => {
      if (!r.ok) return;
      claimed = true;
      if (r.number) {
        number = r.number;
        window.__setAdvertNumber(number);
      }
      keepLocal();
    });
  };

  // For the assistant connection (annonse-form-ai.js).
  window.__keep = {
    post,
    fail,
    clearFail,
    hold,
    mailOk,
    signedIn: (r) => signedIn(r),
    isSession: () => session || claimed,
    adopt: (nr) => {
      number = nr;
      claimed = true;
      draftId = null;
      window.__setAdvertNumber(nr);
      keepLocal();
    },
  };

  // On every load: still signed in while the session cookie lives.
  fetch("/api/annonse/meg")
    .then((r) => r.json())
    .then(async (r) => {
      if (copy) {
        if (!r?.signedIn) return copyError();
        const response = await fetch("/api/annonse/arkiv?utkast=" + copy, { cache: "no-store" });
        const result = await response.json();
        if (!response.ok || !result.ok || !result.content) return copyError();
        const previous = read();
        if (previous.number === copy && previous.claimed) Object.assign(saved, previous);
        number = copy;
        claimed = true;
        window.__setAdvertNumber(copy);
        T.set(saved.S || result.content);
        loadingCopy = false;
        stage.hidden = false;
        stage.inert = false;
      }
      if (r && r.signedIn) {
        session = true;
        document.body.classList.add("am-in");
        window.dispatchEvent(new Event("am-signed-in"));
        if (window.__b && r.bundlesLeft) window.__b.set(r.bundlesLeft, "");
        const step = Number.isInteger(saved.step) && saved.step >= 0 && saved.step <= 20 ? saved.step : T.step();
        T.login(r.firm || {}, claimed ? Math.max(step, 1) : step);
        if (!claimed) claimForSession();
      } else if (claimed) {
        claimed = false;
        keepLocal();
      }
    })
    .catch(() => { if (copy) copyError(); });
})();
