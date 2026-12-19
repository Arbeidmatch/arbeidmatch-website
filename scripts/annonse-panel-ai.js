// Added to the firm's panel by scripts/build-annonse-form.mjs (ORDER 1201).
// "AI-assistent": the firm's connected assistants with "Koble fra", and the
// approved sheet "<assistant> vil koble seg til ArbeidMatch" for the request an
// assistant opened (?koble=): "Tillat" sends the assistant back with its code,
// "Avbryt" with a no. A button for an assistant not yet connected opens the
// form's sheet, where the connection starts.
(() => {
  const A = window.__ai;
  if (!A) return;
  const top = window.top || window;
  const koble = new URLSearchParams(location.search).get("koble");
  const day = (v) => {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? "" : `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
  };
  const post = (body) =>
    fetch("/api/annonse/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then((r) => r.json())
      .catch(() => ({ ok: false }));

  const loadGrants = () =>
    fetch("/api/annonse/ai?grants=1", { cache: "no-store" })
      .then((r) => r.json())
      .then((r) => {
        if (!r || !r.ok) return;
        window.__AIG = r.grants.map((g) => ({ id: g.id, kind: g.kind, name: g.name, date: day(g.created_at) }));
        A.setS([...new Set(r.grants.map((g) => g.kind))]);
      })
      .catch(() => {});
  loadGrants();

  if (koble) {
    fetch(`/api/annonse/ai?koble=${encodeURIComponent(koble)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((r) => {
        if (r && r.ok) A.co(r.kind);
      })
      .catch(() => {});
  }

  let busy = false;
  window.addEventListener(
    "click",
    (e) => {
      const el = e.target instanceof Element ? e.target : null;
      if (!el) return;
      const stop = () => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };
      const answer = (allow) => {
        stop();
        if (busy) return;
        busy = true;
        post({ koble, allow }).then((r) => {
          busy = false;
          if (r && r.ok && r.redirect) top.location.assign(r.redirect);
          else A.co(null);
        });
      };
      if (koble && el.closest("[data-aiok]")) return answer(true);
      if (koble && el.closest("[data-aix]")) return answer(false);
      const co = el.closest("[data-aico]");
      if (co && !koble) {
        stop();
        top.location.assign(`/annonse/skriv?ai=${encodeURIComponent(co.dataset.aico)}`);
        return;
      }
      const off = el.closest("[data-aioff]");
      if (off) {
        stop();
        post({ revoke: off.dataset.aioff }).then(loadGrants);
      }
    },
    true,
  );
})();
