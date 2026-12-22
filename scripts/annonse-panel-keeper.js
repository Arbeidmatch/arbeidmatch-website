// Added to the firm's panel (arbeidmatch.no/annonse/min-side) by
// scripts/build-annonse-form.mjs. Fills the approved panel with the signed-in
// firm's own adverts and advert bundles, and buys a bundle on "Ja, kjøp" for
// the Bransje the firm chose (its prices are that Bransje's tier). Signed out,
// the page goes to the advert form.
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
  let archiveOpen = false;
  let archived = [];
  let more = true;
  let working = false;
  let notice = "";
  const archiveView = () => {
    const link = 'style="background:none;border:0;color:inherit;font:inherit;font-weight:600;text-decoration:underline;cursor:pointer;min-height:44px;padding:0 6px"';
    const cards = archived.map((a) => {
      const when = date(a.live_until);
      return `<div class="dad" style="flex-wrap:wrap"><div class="dadt" style="min-width:120px;overflow-wrap:anywhere"><b>${esc(a.title || "Stilling")}</b><span>Annonse-ID ${esc(a.public_id)}${when ? " · Utløpt " + when : ""}</span></div>
        <button type="button" ${link} data-copy-ad="${esc(a.public_id)}" ${working ? "disabled" : ""}>Bruk som mal</button></div>`;
    });
    const loadMore = more && !working ? `<button type="button" data-more-ads ${link}>${archived.length ? "Vis flere" : "Prøv igjen"}</button>` : "";
    return `<div style="grid-column:1/-1">
      <button type="button" ${link} data-archive aria-expanded="${archiveOpen}">Arkiv ${archiveOpen ? "▴" : "▾"}</button>
      ${archiveOpen ? `<div>${cards.length ? "<p>Bruk en annonse som mal for et nytt utkast med ny annonse-ID.</p>" : ""}
        ${cards.join("")}<div role="status">${esc(notice || (working ? "Venter …" : !cards.length ? "Ingen arkiverte annonser." : ""))}</div>${loadMore}</div>` : ""}
    </div>`;
  };

  const showArchive = () => {
    const box = document.getElementById("am-archive");
    if (box) box.innerHTML = archiveView();
  };
  document.addEventListener("click", async (event) => {
    const action = event.target.closest("#am-archive button");
    if (!action || working) return;
    event.preventDefault();
    if (action.hasAttribute("data-archive")) {
      archiveOpen = !archiveOpen;
      if (!archiveOpen || archived.length || !more) return showArchive();
    }
    const source = action.dataset.copyAd;
    notice = "";
    working = true;
    showArchive();
    try {
      if (source) {
        const response = await fetch("/api/annonse/arkiv?mal=" + encodeURIComponent(source), {
          method: "POST", headers: { "x-annonse-action": "copy" },
        });
        const result = await response.json();
        if (!response.ok || !result.ok || !/^AM-\d{6}$/.test(result.number) || result.number === source) throw Error();
        window.top.location.assign("/annonse/skriv?kopi=" + result.number);
        return;
      }
      const response = await fetch("/api/annonse/arkiv?offset=" + archived.length, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.ok || !Array.isArray(result.adverts)) throw Error();
      archived = archived.concat(result.adverts);
      more = result.more;
    } catch {
      notice = source ? "Kunne ikke bekrefte kopien. Sjekk utkast før du prøver igjen." : "Kunne ikke hente arkivet. Prøv igjen.";
    }
    working = false;
    showArchive();
  });

  window.__PADS = () => {
    const rows = ads.filter((a) => !["expired", "archived"].includes(a.status)).map((a) => {
      const [label, cls] = STATUS[a.status] || [a.status, ""];
      const title = a.reusableDraft && a.status === "draft" ? `<a target="_top" href="/annonse/skriv?kopi=${encodeURIComponent(a.public_id)}" style="color:inherit">${esc(a.title || "Stilling")} · Fortsett</a>` : a.slug && cls === "on" ? `<a href="/jobb/${encodeURIComponent(a.slug)}" style="color:inherit">${esc(a.title || "Stilling")}</a>` : esc(a.title || "Stilling");
      const bits = [`Annonse-ID <code>${esc(a.public_id)}</code>`];
      if (a.package) bits.push(esc(PACK[a.package] || a.package) + (a.days ? `, ${a.days} dager` : ""));
      if (a.from_bundle) bits.push("fra pakken");
      if (cls === "on" && a.live_until) bits.push(`til ${date(a.live_until)}`);
      else if (a.sent_at) bits.push(`sendt ${date(a.sent_at)}`);
      return `<div class="dad"><div class="dadt"><b>${title}</b><span>${bits.join(" · ")}</span></div><span class="stt ${cls === "on" ? "paid" : cls}">${label}</span></div>`;
    });
    if (!rows.length) rows.push('<div class="dad"><div class="dadt"><b>Ingen aktive annonser</b><span>Annonsene dere sender, vises her.</span></div></div>');
    return `${rows.join("")}<div id="am-archive" style="grid-column:1/-1">${archiveView()}</div><div style="grid-column:1/-1;display:flex;justify-content:flex-end;margin:4px 0 8px"><a class="go" href="/annonse/skriv" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:auto;min-width:160px;height:44px;padding:0 22px">Ny annonse ›</a></div>`;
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
        // The Bransje the bundle is bought for: the one chosen before, else the server's default.
        const offers = (r.bundles && Array.isArray(r.bundles.offers) && r.bundles.offers) || [];
        if (!offers.some((o) => o.bransje === window.__PBR)) {
          const d = offers.find((o) => o.isDefault) || offers[0];
          window.__PBR = d ? d.bransje : "";
        }
        T.set(r.firm || {});
        B.set(r.bundles ? r.bundles.left : 0, r.bundles ? date(r.bundles.validUntil) : "");
      })
      .catch(() => {});

  const MSG = {
    price_changed: "Prisen er endret. Se den nye prisen og prøv igjen.",
    not_admin: "Bare en administrator i firmaet kan kjøpe pakker.",
    firm_blocked: "Firmaet kan ikke bestille nå. Skriv til post@arbeidmatch.no.",
    invalid: "Velg en bransje og prøv igjen.",
    limit: "For mange forsøk. Prøv igjen om litt.",
  };
  let busy = false;
  // Choosing the Bransje redraws the two bundles at its prices.
  window.addEventListener(
    "click",
    (e) => {
      const chip = e.target.closest("[data-pbr]");
      if (!chip) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (busy) return;
      window.__PBR = chip.dataset.pbr;
      T.set({});
    },
    true,
  );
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
      const offer = (pb.offers || []).find((o) => o.bransje === window.__PBR);
      busy = true;
      ok.disabled = true;
      const hint = ok.closest(".confsheet") && ok.closest(".confsheet").querySelector(".hint");
      fetch("/api/annonse/pakke", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          size,
          seenPrice: offer ? (size === 5 ? offer.price5 : offer.price10) : size === 5 ? pb.price5 : pb.price10,
          bransje: offer ? offer.bransje : "",
        }),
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
