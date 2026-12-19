// Added to the firm's panel (arbeidmatch.no/annonse/min-side) by
// scripts/build-annonse-form.mjs. Fills the approved panel with the signed-in
// firm's own adverts and advert bundles (prices at the firm's tier), and buys
// a bundle on "Ja, kjøp". Signed out, the page goes to the advert form.
(() => {
  const T = window.__t;
  const B = window.__b;
  const stage = document.getElementById("stage");
  if (!T || !B || !stage) return;

  const wide = window.matchMedia("(min-width: 900px)");
  const layout = () => {
    stage.classList.toggle("desk", wide.matches);
    T.set({});
  };
  wide.addEventListener("change", layout);
  stage.classList.toggle("desk", wide.matches);

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const date = (v) => {
    if (!v) return "";
    const d = new Date(String(v).length === 10 ? `${v}T12:00:00` : v);
    if (Number.isNaN(d.getTime())) return "";
    const p = new Intl.DateTimeFormat("nb-NO", { timeZone: "Europe/Oslo", day: "2-digit", month: "2-digit", year: "numeric" }).formatToParts(d);
    const g = (t) => (p.find((x) => x.type === t) || {}).value || "";
    return `${g("day")}.${g("month")}.${g("year")}`;
  };
  const STATUS = {
    draft: ["Utkast", ""],
    in_review: ["Til kontroll", "due"],
    needs_fix: ["Må rettes", "due"],
    approved: ["Godkjent", "paid"],
    paid_or_quota: ["Godkjent", "paid"],
    live: ["Publisert", "on"],
    expiring: ["Publisert", "on"],
    extended: ["Publisert", "on"],
    expired: ["Utløpt", ""],
    archived: ["Arkivert", ""],
    recruit: ["Sendt til oss", "due"],
  };
  const PACK = { basis: "Basis", synlig: "Synlig", maks: "Maks", rek: "Vi rekrutterer for dere" };

  let ads = [];
  window.__PADS = () => {
    const rows = ads.map((a) => {
      const [label, cls] = STATUS[a.status] || [a.status, ""];
      const title = a.slug && cls === "on" ? `<a href="/jobb/${encodeURIComponent(a.slug)}" style="color:inherit">${esc(a.title || "Stilling")}</a>` : esc(a.title || "Stilling");
      const bits = [`Annonse-ID <code>${esc(a.public_id)}</code>`];
      if (a.package) bits.push(esc(PACK[a.package] || a.package) + (a.days ? `, ${a.days} dager` : ""));
      if (a.from_bundle) bits.push("fra pakken");
      if (cls === "on" && a.live_until) bits.push(`til ${date(a.live_until)}`);
      else if (a.sent_at) bits.push(`sendt ${date(a.sent_at)}`);
      return `<div class="dad"><div class="dadt"><b>${title}</b><span>${bits.join(" · ")}</span></div><span class="stt ${cls === "on" ? "paid" : cls}">${label}</span></div>`;
    });
    if (!rows.length) rows.push('<div class="dad"><div class="dadt"><b>Ingen annonser ennå</b><span>Annonsene dere sender, vises her.</span></div></div>');
    return `${rows.join("")}<div style="grid-column:1/-1;display:flex;justify-content:flex-end;margin:4px 0 8px"><a class="go" href="/annonse/skriv" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:auto;min-width:160px;height:44px;padding:0 22px">Ny annonse ›</a></div>`;
  };

  const load = () =>
    fetch("/api/annonse/panel", { credentials: "same-origin", cache: "no-store" })
      .then((r) => {
        if (r.status === 401) {
          // Signed out: the form signs the firm in (an assistant's request waiting for its yes travels along).
          const k = new URLSearchParams(location.search).get("koble");
          (window.top || window).location.replace(`/annonse/skriv${k ? `?koble=${encodeURIComponent(k)}` : ""}`);
          return null;
        }
        return r.json();
      })
      .then((r) => {
        if (!r || !r.ok) return;
        ads = Array.isArray(r.adverts) ? r.adverts : [];
        window.__PB = r.bundles || null;
        T.set(r.firm || {});
        B.set(r.bundles ? r.bundles.left : 0, r.bundles ? date(r.bundles.validUntil) : "");
      })
      .catch(() => {});

  const MSG = {
    price_changed: "Prisen er endret. Se den nye prisen og prøv igjen.",
    not_admin: "Bare en administrator i firmaet kan kjøpe pakker.",
    firm_blocked: "Firmaet kan ikke bestille nå. Skriv til post@arbeidmatch.no.",
    limit: "For mange forsøk. Prøv igjen om litt.",
  };
  let busy = false;
  window.addEventListener(
    "click",
    (e) => {
      const ok = e.target.closest("[data-bundok]");
      if (!ok) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (busy) return;
      const size = B.open();
      const pb = window.__PB;
      if (!size || !pb) return;
      busy = true;
      ok.disabled = true;
      const hint = ok.closest(".confsheet") && ok.closest(".confsheet").querySelector(".hint");
      fetch("/api/annonse/pakke", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ size, seenPrice: size === 5 ? pb.price5 : pb.price10 }),
      })
        .then((r) => {
          if (r.status === 401) {
            location.replace("/annonse/skriv");
            return null;
          }
          return r.json().catch(() => ({ ok: false }));
        })
        .then((r) => {
          busy = false;
          if (!r) return;
          if (r.ok) {
            B.close();
            load();
            return;
          }
          ok.disabled = false;
          if (hint) hint.textContent = MSG[r.error] || "Noe gikk galt. Prøv igjen.";
          if (r.error === "price_changed") load();
        })
        .catch(() => {
          busy = false;
          ok.disabled = false;
          if (hint) hint.textContent = "Noe gikk galt. Prøv igjen.";
        });
    },
    true,
  );

  load();
})();
