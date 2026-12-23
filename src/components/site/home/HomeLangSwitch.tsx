"use client";

import { setHomeLang, useHomeLang } from "./homeLang";

/** ORDER 1310: the front page's NO/EN switch, in the shared header (mockup of 23 December 2026). */
export default function HomeLangSwitch() {
  const lang = useHomeLang();
  return (
    <div className="hm-lang" role="group" aria-label={lang === "no" ? "Språk" : "Language"}>
      {(["no", "en"] as const).map((l) => (
        <button key={l} type="button" aria-pressed={lang === l} lang={l === "no" ? "nb" : "en"} onClick={() => setHomeLang(l)}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
