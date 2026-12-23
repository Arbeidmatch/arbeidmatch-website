// Added to the new look of the advert form by scripts/build-annonse-form-v4.mjs
// (ORDER 1275 DO 7, increment 3). Keeps the answers as the live form's keeper
// (scripts/annonse-form-keeper.js) does: in this browser, and as a draft on our
// server under a secret only this browser holds (the server stores its sha256),
// with the advert number AM-xxxxxx. The server gets the live form's keys
// (window.__amMap.toContent), so nothing on the server changes.
// Also: ?kopi=AM-xxxxxx opens a signed-in firm's earlier advert as a copy, and the
// request wizard's ?title=&city=&name=&email=&phone= starts a new advert.
// Runs inside the page's start, before the first drawing and before #utkast= is read.
window.__v4keeper = () => {
  const V = window.__v4;
  const S = window.__S();
  const map = window.__amMap;
  if (!V || !S || !map) return;
  // The address as it came (the assistant window reads ?utkast=, ?ai= and ?koble= after it is cleaned).
  window.__v4query = location.search;
  const q = new URLSearchParams(location.search);
  const copyNumber = q.get("kopi");
  const copy = /^AM-\d{6}$/.test(copyNumber || "") ? copyNumber : "";
  const KEY = copy ? "am-annonse-v4-kopi-" + copy : "am-annonse-v4";
  const OLD_KEY = "am-annonse-ny-v1";
  const store = () => (copy ? sessionStorage : localStorage);
  let loadingCopy = Boolean(copy);
  const frame = document.getElementById("frame");
  if (copy && frame) {
    frame.inert = true;
    frame.style.visibility = "hidden";
  }
  const copyError = () => {
    if (!frame) return;
    frame.inert = false;
    frame.style.visibility = "";
    frame.innerHTML = '<p role="alert" style="padding:24px">Kunne ikke åpne utkastet. <a href="/annonse/min-side" target="_top">Tilbake til Mine annonser</a></p>';
  };

  // What the page keeps for itself and never stores: the open sheets and passing flags.
  const PASSING = new Set(["ai", "aiStep", "off", "pkOpen", "pkStage", "pkSel", "plist", "x8", "xm", "xp", "copied", "aiBad", "aiPaste", "aiCode", "nf", "code", "rate", "logged", "acc", "free", "aiBack", "aiDone", "conn", "orgHits", "ferr", "regOk", "upErr", "qmNew", "sentAt", "sentNo"]);
  // Pictures stay in this browser (never in the server draft), each when small enough to keep.
  const IMG_MAX = 1_500_000;
  const answers = () => {
    const out = {};
    for (const [k, v] of Object.entries(S)) if (!PASSING.has(k)) out[k] = v;
    for (const k of ["logoData", "photoData"]) if (typeof out[k] === "string" && out[k].length > IMG_MAX) out[k] = "";
    return out;
  };
  const read = (key) => {
    try {
      return JSON.parse(store().getItem(key) || "null") || {};
    } catch {
      return {};
    }
  };

  let saved = copy ? {} : read(KEY);
  // The live form's answers in this browser, written before the new look: taken over once.
  if (!copy && !saved.S) {
    try {
      const old = JSON.parse(localStorage.getItem(OLD_KEY) || "null");
      if (old && old.S && typeof old.S === "object") {
        saved = { secret: old.secret, draftId: old.draftId, number: old.number, claimed: old.claimed, S: map.fromContent(old.S, old.country) };
      }
    } catch {}
  }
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
  let session = false;
  let number = typeof saved.number === "string" ? saved.number : "";

  // "Utkast lagret 12:41" in the mockup: the real time of the last save, nothing before it.
  const savedAt = (d) => {
    const el = document.querySelector("#frame .sv");
    if (!el) return;
    el.textContent = d ? "Utkast lagret " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") : "";
  };
  savedAt(null);

  if (saved.S && typeof saved.S === "object") Object.assign(S, saved.S);
  if (Number.isInteger(saved.step) && saved.step > 0 && saved.step < V.n() - 1) V.at(saved.step);

  // The request wizard sends what the client already told us, for a new advert only;
  // the address is cleaned at once so it is not kept in the history.
  if (!copy && q.toString()) {
    const v = (k) => (q.get(k) || "").trim().slice(0, 200);
    if (!S.title) {
      if (v("title")) S.title = v("title");
      if (v("city")) S.places = [v("city")];
      if (v("name")) S.cname = v("name");
      if (v("phone")) S.cphone = v("phone");
      if (v("email")) S.cmail = v("email").toLowerCase();
    }
    history.replaceState(null, "", location.pathname + location.hash);
  }

  const keepLocal = () => {
    if (done || loadingCopy) return;
    const data = { secret, draftId, number, claimed, step: V.step(), S: answers() };
    try {
      store().setItem(KEY, JSON.stringify(data));
    } catch {}
  };

  let lastSent = "";
  let sending = false;
  const keepOnServer = async () => {
    if (loadingCopy || sending || claimed || done || !String(S.title || "").trim()) return;
    const { country, content } = map.toContent(S);
    const body = JSON.stringify({ id: draftId, secret, step: Math.min(V.step(), 21), country: country || "no", content });
    if (body === lastSent) return;
    sending = true;
    try {
      const res = await fetch("/api/annonse/utkast", { method: "POST", headers: { "Content-Type": "application/json" }, body });
      if (res.ok) {
        const r = await res.json();
        if (r && r.ok) {
          lastSent = body;
          draftId = r.id;
          if (r.number) number = r.number;
          keepLocal();
          savedAt(new Date());
          if (session && !claimed) claimForSession();
        }
      } else if (res.status === 404 && draftId) {
        // The draft is gone (taken or past its 30 days): the next save starts a new one.
        draftId = null;
        number = "";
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

  const post = async (url, body) => {
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return await res.json().catch(() => ({ ok: false }));
    } catch {
      return { ok: false };
    }
  };
  const draft = () => (draftId ? { id: draftId, secret } : null);

  // A signed-in firm's new draft goes straight into the firm.
  const claimForSession = () => {
    if (!draftId || claimed) return Promise.resolve();
    return post("/api/annonse/meg", { draft: draft() }).then((r) => {
      if (!r.ok) return;
      claimed = true;
      if (r.number) number = r.number;
      keepLocal();
    });
  };

  // ---- Sign-in and registration (increment 4) ----
  // The firm as the server knows it fills the firm's fields; the page counts it as signed in.
  const firmIn = (f) => {
    S.logged = 1;
    S.acc = "login";
    S.nf = 0;
    if (!f) return;
    if (Array.isArray(f.orgSel) && f.orgSel[0]) S.orgSel = f.orgSel;
    if (f.contact) S.cname = f.contact;
    if (f.phone) S.cphone = f.phone;
    if (f.email) S.cmail = f.email;
    if (f.invWay === "EHF" || f.invWay === "E-post") S.inv = f.invWay;
    if (f.invRef) S.invRef = f.invRef;
  };
  const signedIn = (r) => {
    claimed = true;
    if (r && r.number) number = r.number;
    firmIn(r && r.firm);
    keepLocal();
  };
  let busy = false;
  const hold = async (work) => {
    if (busy) return;
    busy = true;
    try {
      await work();
    } finally {
      busy = false;
    }
  };
  const after = (title) => V.go(Math.min(V.n() - 1, V.gi(title) + 1));
  const failWith = (key) => {
    S.ferr = key || "x";
    V.set({});
  };
  const purpose = () => (S.acc === "new" ? "register" : "login");
  // "Neste" on "Firmaet deres": our server sends the code to the address.
  const firmNext = () =>
    hold(async () => {
      S.ferr = "";
      if (S.acc === "new" && S.cty && S.cty !== "Norge") return failWith("country");
      const r = await post("/api/annonse/kode", { email: String(S.cmail || "").trim(), purpose: purpose() });
      if (!r.ok) return failWith(r.error);
      S.code = "";
      S.regOk = 0;
      V.go(V.gi("Bekreft e-posten"));
    });
  // The 6 digits: signs the firm in, or creates the account and the firm.
  const code = () =>
    hold(async () => {
      const c = String(S.code || "").replace(/\D/g, "");
      if (c.length !== 6) return;
      S.ferr = "";
      const email = String(S.cmail || "").trim();
      if (S.acc === "new") {
        const r = await post("/api/annonse/registrer", {
          email,
          code: c,
          org: Array.isArray(S.orgSel) ? S.orgSel[1] : "",
          contact: S.cname,
          phone: S.cphone,
          invWay: S.inv,
          invMail: S.inv === "E-post" ? email : "",
          invRef: S.invRef || "",
          country: map.toContent(S).country || "no",
          draft: draft(),
        });
        S.code = "";
        if (!(r.ok && r.firm)) return failWith(r.error);
        signedIn(r);
        S.regOk = 1;
        if (S.aiBack && !S.ai) {
          S.aiBack = 0;
          S.ai = 1;
          S.aiStep = 1;
        }
        V.set({});
        return;
      }
      const r = await post("/api/annonse/logg-inn", { email, code: c, draft: draft() });
      S.code = "";
      if (r.ok && r.firm) {
        signedIn(r);
        if (S.aiBack && !S.ai) {
          S.aiBack = 0;
          S.ai = 1;
          S.aiStep = 1;
        }
        return after("Bekreft e-posten");
      }
      if (r.error === "no_firm") {
        // The address has no firm yet: the firm registers (the mockup's "Vi fant ingen konto").
        S.acc = "new";
        S.nf = 1;
        return V.go(V.gi("Firmaet deres"));
      }
      failWith(r.error);
    });

  // Passkeys ("Logg inn med fingeravtrykk"), checked by our server (src/lib/annonse/webauthn.ts).
  const pkOk = typeof window.PublicKeyCredential === "function" && !!navigator.credentials;
  const unb = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
  const enb = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const pkOptions = async (p) => {
    try {
      const res = await fetch(`/api/annonse/passkey?for=${p}`, { cache: "no-store" });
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

  // The register search of "Firmaet deres": hits from the Norwegian register.
  let searchTimer = 0;
  let lastQ = "";
  document.addEventListener(
    "input",
    (e) => {
      if (!(e.target instanceof HTMLInputElement) || e.target.id !== "i-org") return;
      S.orgSel = null;
      const q = e.target.value.trim();
      clearTimeout(searchTimer);
      if (q.length < 2 || (S.cty && S.cty !== "Norge")) {
        S.orgHits = [];
        return;
      }
      const digits = q.replace(/\D/g, "");
      // A number is looked up when it is whole; until then nothing is said.
      if (/^[\d\s-]+$/.test(q) && digits.length < 9) {
        S.orgHits = [];
        return;
      }
      searchTimer = setTimeout(async () => {
        if (q === lastQ) return;
        lastQ = q;
        try {
          const res = await fetch(`/api/annonse/firma-sok?q=${encodeURIComponent(q)}`);
          const r = await res.json();
          if (!r || !Array.isArray(r.hits)) return;
          S.orgHits = r.hits;
          if (String(S.org || "").trim() === q) V.live();
        } catch {}
      }, 300);
    },
    true,
  );

  window.addEventListener(
    "click",
    (e) => {
      const el = e.target instanceof Element ? e.target.closest("button,a") : null;
      if (!el) return;
      const stop = () => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };
      if (el.dataset.orgp !== undefined) {
        stop();
        const h = (S.orgHits || [])[+el.dataset.orgp];
        if (h) {
          S.orgSel = h;
          S.org = h[0];
          S.orgHits = [];
          V.set({});
        }
        return;
      }
      if (el.dataset.resend) {
        stop();
        hold(async () => {
          const r = await post("/api/annonse/kode", { email: String(S.cmail || "").trim(), purpose: purpose() });
          failWith(r.ok ? "resent" : r.error);
        });
        return;
      }
      if (el.dataset.pklogin) {
        stop();
        if (!pkOk) return;
        hold(async () => {
          S.ferr = "";
          const r = await pkLogin();
          if (r.ok && r.firm) {
            signedIn(r);
            after("Bekreft e-posten");
          } else if (r.error !== "cancelled") failWith(r.error);
        });
        return;
      }
      if (el.dataset.pkon || el.dataset.pkno) {
        stop();
        const next = () => after("Bekreft e-posten");
        if (el.dataset.pkno || !pkOk) return next();
        hold(async () => {
          const r = await pkRegister();
          if (r.ok || r.error === "cancelled") next();
          else failWith(r.error);
        });
      }
    },
    true,
  );

  // ---- Package and send (increment 5) ----
  const loadPrices = () =>
    fetch("/api/annonse/priser")
      .then((r) => r.json())
      .then((r) => {
        if (r && r.ok) V.prices(r.prices, r.depts);
      })
      .catch(() => {});
  loadPrices();

  // Logo and picture: JPG, PNG or WebP under 2 MB, as the send route takes them.
  const upload = (kind) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp";
    input.addEventListener("change", () => {
      const file = input.files && input.files[0];
      if (!file) return;
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
        S.upErr = 1;
        return V.set({});
      }
      const fr = new FileReader();
      fr.onload = () => {
        S.upErr = 0;
        if (kind === "logo") Object.assign(S, { logo: 1, logoData: String(fr.result) });
        else Object.assign(S, { img: 1, photoData: String(fr.result) });
        V.set({});
        changed();
      };
      fr.readAsDataURL(file);
    });
    input.click();
  };

  // The yes/no questions the firm writes (k "own:<text>"), or adds from its requirements.
  const qs = () => (Array.isArray(S.qs) ? S.qs : (S.qs = []));
  const addQuestion = (k, must) => {
    if (!k || qs().length >= 10 || qs().some((q) => q.k === k)) return;
    qs().push({ k, must: !!must });
    S.qmNew = 0;
    V.set({});
    setTimeout(() => document.getElementById("i-qnew")?.focus(), 0);
  };
  const newQuestion = (el) => {
    const v = String(el.value || "").trim().slice(0, 200);
    if (v) addQuestion("own:" + v, S.qmNew);
  };
  document.addEventListener(
    "input",
    (e) => {
      const el = e.target;
      if (el instanceof HTMLInputElement && el.dataset.qi !== undefined) {
        const q = qs()[+el.dataset.qi];
        if (q) q.k = "own:" + el.value.slice(0, 200);
      }
    },
    true,
  );
  document.addEventListener(
    "change",
    (e) => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement)) return;
      if (el.dataset.qnew) return newQuestion(el);
      if (el.dataset.qmnew) S.qmNew = el.checked ? 1 : 0;
      if (el.dataset.qm !== undefined && qs()[+el.dataset.qm]) qs()[+el.dataset.qm].must = el.checked;
      if (el.dataset.qi !== undefined && !el.value.trim()) {
        qs().splice(+el.dataset.qi, 1);
        V.set({});
      }
    },
    true,
  );
  document.addEventListener(
    "keydown",
    (e) => {
      const el = e.target;
      if (e.key === "Enter" && el instanceof HTMLInputElement && el.dataset.qnew) {
        e.preventDefault();
        newQuestion(el);
      }
    },
    true,
  );

  const when = (d) => {
    const p = (n) => String(n).padStart(2, "0");
    return p(d.getDate()) + "." + p(d.getMonth() + 1) + "." + d.getFullYear() + " kl. " + p(d.getHours()) + ":" + p(d.getMinutes());
  };
  // "Send annonsen": the firm's own press. A bundle of 5 or 10 is bought first, then the
  // advert goes as Synlig, 30 days (the bundle pays it when we approve it).
  const send = () =>
    hold(async () => {
      S.ferr = "";
      V.set({});
      if (!number) {
        await keepOnServer();
        if (session && !claimed) await claimForSession();
      }
      if (!number || !claimed) return failWith(session || claimed ? "not_found" : "signed_out");
      const bundle = V.bundle();
      if (bundle) {
        const b = await post("/api/annonse/pakke", { size: bundle.size, seenPrice: bundle.price, bransje: V.dept() });
        if (!b.ok) {
          if (b.error === "price_changed") loadPrices();
          return failWith(b.error);
        }
        // Bought: a retry sends the advert only.
        S.pk = "synlig";
        S.ddays = 30;
        keepLocal();
      }
      const pk = S.pk;
      const { content } = map.toContent(S);
      if (S.logoData) content.logo = S.logoData;
      if (S.photoData) content.photo = S.photoData;
      const r = await post("/api/annonse/send", {
        number,
        pk,
        days: S.ddays,
        visible: content.visible,
        visDate: content.visDate,
        seenPrice: V.price(),
        department: V.dept(),
        consent: pk === "rek" ? undefined : true,
        content,
      });
      if (!r.ok) {
        if (r.error === "price_changed") loadPrices();
        return failWith(r.error);
      }
      done = true;
      try {
        store().removeItem(KEY);
        if (!copy) localStorage.removeItem(OLD_KEY);
      } catch {}
      S.sentNo = r.number || number;
      S.sentAt = when(r.sentAt ? new Date(r.sentAt) : new Date());
      V.sent();
    });

  window.addEventListener(
    "click",
    (e) => {
      const el = e.target instanceof Element ? e.target.closest("button,a") : null;
      if (!el) return;
      if (el.dataset.qx !== undefined) {
        e.stopImmediatePropagation();
        qs().splice(+el.dataset.qx, 1);
        V.set({});
      } else if (el.dataset.qadd) {
        e.stopImmediatePropagation();
        addQuestion(el.dataset.qadd, true);
      } else if (el.dataset.seead) {
        e.stopImmediatePropagation();
        document.getElementById("pvbtn")?.click();
      }
    },
    true,
  );

  // For the assistant (the next increment).
  window.__v4keep = {
    post,
    draft,
    firmNext,
    code,
    upload,
    send,
    number: () => number,
    isSession: () => session || claimed,
    signedIn,
    adopt: (nr) => {
      number = nr;
      claimed = true;
      draftId = null;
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
        const previous = read(KEY);
        number = copy;
        claimed = true;
        V.set(previous.number === copy && previous.S ? previous.S : map.fromContent(result.content, result.country));
        loadingCopy = false;
        if (frame) {
          frame.inert = false;
          frame.style.visibility = "";
        }
      }
      if (r && r.signedIn) {
        session = true;
        firmIn(r.firm);
        V.set({});
        window.dispatchEvent(new Event("am-signed-in"));
        if (!claimed) claimForSession();
      } else if (claimed) {
        claimed = false;
        keepLocal();
      }
    })
    .catch(() => {
      if (copy) copyError();
    });
};
