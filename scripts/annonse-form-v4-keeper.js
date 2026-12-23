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
  const PASSING = new Set(["ai", "aiStep", "off", "pkOpen", "pkStage", "pkSel", "plist", "x8", "xm", "xp", "copied", "aiBad", "aiPaste", "aiCode", "nf", "code", "rate", "logged", "acc", "free", "aiBack", "aiDone", "conn"]);
  const answers = () => {
    const out = {};
    for (const [k, v] of Object.entries(S)) if (!PASSING.has(k)) out[k] = v;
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
    if (!draftId || claimed) return;
    post("/api/annonse/meg", { draft: draft() }).then((r) => {
      if (!r.ok) return;
      claimed = true;
      if (r.number) number = r.number;
      keepLocal();
    });
  };

  // For sign-in, sending and the assistant (the next increments).
  window.__v4keep = {
    post,
    draft,
    number: () => number,
    isSession: () => session || claimed,
    signedIn: (r) => {
      claimed = true;
      if (r && r.number) number = r.number;
      keepLocal();
    },
    adopt: (nr) => {
      number = nr;
      claimed = true;
      draftId = null;
      keepLocal();
    },
    sent: () => {
      done = true;
      try {
        store().removeItem(KEY);
        if (!copy) localStorage.removeItem(OLD_KEY);
      } catch {}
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
