// Added to the approved form by scripts/build-annonse-form.mjs.
// Lays the form out for the screen it is on, and keeps the answers: in this
// browser, and as a draft on our server under a secret only this browser holds
// (the server stores its sha256). The draft gets the advert number AM-xxxxxx.
(() => {
  const T = window.__t;
  const stage = document.getElementById("stage");
  if (!T || !stage) return;
  const KEY = "am-annonse-ny-v1";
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
      return JSON.parse(localStorage.getItem(KEY) || "null") || {};
    } catch {
      return {};
    }
  };
  const saved = read();
  const secret = (() => {
    if (typeof saved.secret === "string" && /^[0-9a-f]{64}$/.test(saved.secret)) return saved.secret;
    const b = new Uint8Array(32);
    crypto.getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  })();
  let draftId = typeof saved.draftId === "string" ? saved.draftId : null;
  let number = typeof saved.number === "string" ? saved.number : "";
  if (number) window.__setAdvertNumber(number);

  stage.classList.toggle("desk", wide.matches);
  if (typeof saved.country === "string") T.setCountry(saved.country);
  if (saved.S && typeof saved.S === "object") T.set(saved.S);
  if (Number.isInteger(saved.step) && saved.step > 0 && saved.step <= 18) T.go(saved.step);
  else T.set({});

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
    const S = T.get();
    const pics = {};
    for (const k of ["logo", "photo"]) if (typeof S[k] === "string" && S[k].length <= IMG_MAX) pics[k] = S[k];
    const data = { secret, draftId, number, step: T.step(), country: T.country(), S: { ...answers(), ...pics } };
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      try {
        localStorage.setItem(KEY, JSON.stringify({ ...data, S: answers() }));
      } catch {}
    }
  };

  let lastSent = "";
  let sending = false;
  const keepOnServer = async () => {
    const S = T.get();
    if (sending || !String(S.title || "").trim()) return;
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
})();
