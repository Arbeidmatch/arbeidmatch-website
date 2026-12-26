// Added to the firm's panel by scripts/build-annonse-form.mjs (ORDER 1201).
// "AI-assistent": the firm's connected assistants with "Koble fra", and the
// approved sheet "<assistant> vil koble seg til ArbeidMatch" for the request an
// assistant opened (?koble=): "Tillat" sends the assistant back with its code,
// "Avbryt" with a no. A button for an assistant not yet connected opens the
// form's sheet, where the connection starts.
(() => {
  const A = window.__ai;
  if (!A) return;
  // The yes sheet's lines in the page's other languages (ORDER 1334).
  if (window.__t && window.__t.addTr) {
    window.__t.addTr({
      "Lagre utkast til annonser og forespørsler for firmaet": { se: "Spara utkast till annonser och förfrågningar för företaget", dk: "Gemme udkast til annoncer og forespørgsler for firmaet", en: "Save drafts of adverts and requests for the company" },
      "Se status, visninger og klikk på firmaets egne annonser": { se: "Se status, visningar och klick på företagets egna annonser", dk: "Se status, visninger og klik på firmaets egne annoncer", en: "See the status, views and clicks of the company's own adverts" },
      "Hente priser og regler": { se: "Hämta priser och regler", dk: "Hente priser og regler", en: "Look up prices and rules" },
      "Publisere, sende eller kjøpe noe": { se: "Publicera, skicka eller köpa något", dk: "Udgive, sende eller købe noget", en: "Publish, send or buy anything" },
      "Se kandidater, fakturaer eller andre firmaer": { se: "Se kandidater, fakturor eller andra företag", dk: "Se kandidater, fakturaer eller andre firmaer", en: "See candidates, invoices or other companies" },
    });
  }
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

  // On a phone the sheet stands at the end of a page longer than the screen: bring its buttons
  // into view, once the frame has grown to its new height.
  const showYes = () => {
    if (!koble) return;
    for (const wait of [50, 500]) setTimeout(() => document.querySelector(".aicons2 [data-aiok]")?.scrollIntoView({ block: "end" }), wait);
  };

  const loadGrants = () =>
    fetch("/api/annonse/ai?grants=1", { cache: "no-store" })
      .then((r) => r.json())
      .then((r) => {
        if (!r || !r.ok) return;
        window.__AIG = r.grants.map((g) => ({ id: g.id, kind: g.kind, name: g.name, date: day(g.created_at) }));
        A.setS([...new Set(r.grants.map((g) => g.kind))]);
        showYes();
      })
      .catch(() => {});
  loadGrants();

  if (koble) {
    fetch(`/api/annonse/ai?koble=${encodeURIComponent(koble)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((r) => {
        if (!r || !r.ok) return;
        A.co(r.kind);
        showYes();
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
