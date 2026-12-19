// arbeidmatch.no/annonse/skriv: how the form behaves around its steps.
// - The phone's back button and the browser's back arrow go one step back,
//   close an open window first, and leave the form only from the first step.
// - "Tilbake" on the first step leaves the form instead of doing nothing.
// - Coming back to a step shows the options already chosen, without scrolling.
// - Number fields keep digits only.
(() => {
  const T = () => window.__t;
  const step = () => (T() ? T().step() : 0);
  const sheetOpen = () =>
    [...document.querySelectorAll(".confsheet, .sheet[role=dialog]")].some(
      (e) => e.getBoundingClientRect().height > 0,
    );
  const closeSheet = () => {
    const s = [...document.querySelectorAll(".confsheet, .sheet[role=dialog]")].find(
      (e) => e.getBoundingClientRect().height > 0,
    );
    if (!s) return false;
    const x =
      s.querySelector("button.shx") ||
      s.querySelector(".calfoot .back") ||
      s.querySelector("button.back");
    if (x) {
      x.click();
      return true;
    }
    const scrim = document.querySelector(".scrim");
    if (scrim) scrim.click();
    return true;
  };
  const navBack = () =>
    [...document.querySelectorAll(".nav .back")].find((e) => e.getBoundingClientRect().height > 0);

  // Leave the form: the page the visitor came from, else the firm page.
  const leave = () => {
    let to = "/";
    try {
      const ref = window.top.document.referrer;
      if (ref && new URL(ref).origin === location.origin && !/\/annonse\/skriv/.test(ref)) to = ref;
    } catch {}
    try {
      window.top.location.href = to;
    } catch {
      location.href = to;
    }
  };

  // History: one entry per step moved forward, one per window opened.
  let fromPop = false;
  let last = null;
  let lastSheet = false;
  try {
    history.replaceState({ am: 1, s: step() }, "");
  } catch {}
  const watch = () => {
    const s = step();
    const sh = sheetOpen();
    if (last === null) last = s;
    if (s !== last) {
      try {
        if (fromPop || s < last) history.replaceState({ am: 1, s }, "");
        else history.pushState({ am: 1, s }, "");
      } catch {}
      fromPop = false;
      const was = last;
      last = s;
      if (s !== was) setTimeout(showChosen, 380);
    }
    if (sh && !lastSheet) {
      try {
        history.pushState({ am: 1, s, sheet: 1 }, "");
      } catch {}
    }
    lastSheet = sh;
  };
  let raf = 0;
  new MutationObserver(() => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      watch();
    });
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "aria-pressed", "aria-checked"] });

  addEventListener("popstate", () => {
    if (sheetOpen()) {
      lastSheet = false;
      closeSheet();
      return;
    }
    if (step() <= 0) {
      // Nothing earlier in the form: keep going back, out of the form.
      try {
        history.back();
      } catch {}
      return;
    }
    const b = navBack();
    if (b && !b.disabled) {
      fromPop = true;
      b.click();
    }
  });

  // "Tilbake" on the first step leaves the form.
  document.addEventListener(
    "click",
    (e) => {
      const b = e.target.closest && e.target.closest(".nav .back");
      if (!b || sheetOpen() || step() !== 0) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      leave();
    },
    true,
  );

  // Options already chosen are shown when a step opens, not below the fold.
  function showChosen() {
    // The package step opens at its top: what is left in the bundle is said there.
    if (step() === 19) return;
    const card = [...document.querySelectorAll(".card")]
      .filter((c) => c.getBoundingClientRect().height > 0)
      .pop();
    if (!card || card.scrollHeight <= card.clientHeight + 4 || card.scrollTop > 0) return;
    const on = card.querySelector(".chips [aria-pressed=true], [role=radiogroup] [aria-checked=true], .cty [aria-checked=true]");
    if (!on) return;
    const cr = card.getBoundingClientRect();
    const dock = card.querySelector(".dock");
    const bottom = cr.bottom - (dock ? dock.getBoundingClientRect().height : 0);
    const r = on.getBoundingClientRect();
    if (r.bottom <= bottom - 8) return;
    card.scrollTo({ top: card.scrollTop + (r.bottom - (bottom - 12)), behavior: "smooth" });
  }

  // Number fields: digits only, whatever the keyboard.
  document.addEventListener(
    "input",
    (e) => {
      const el = e.target;
      if (!el || el.tagName !== "INPUT" || el.getAttribute("inputmode") !== "numeric") return;
      const v = el.value.replace(/[^\d]/g, "");
      if (v !== el.value) el.value = v;
    },
    true,
  );
})();
