"use client";

import Link from "next/link";
import { useState } from "react";

import type { ApplyWay } from "@/lib/firm-adverts/board";

type Question = { text: string; must: boolean };

/**
 * How to apply on a firm advert, as the approved preview shows it: the firm's
 * questions first (yes or no), then its ways to apply. A "no" to a question the
 * firm marked as required shows what the job needs and other jobs instead. The
 * answers are not kept anywhere.
 */
export function FirmApply({ ways, questions }: { ways: ApplyWay[]; questions: Question[] }) {
  const [answers, setAnswers] = useState<Record<number, "ja" | "nei">>({});
  const failed = questions.filter((q, n) => q.must && answers[n] === "nei");
  const done = questions.every((_, n) => answers[n]);

  if (!ways.length) return null;
  if (failed.length) {
    return (
      <div className="card">
        <p>
          <b>Denne jobben krever:</b> {failed.map((q) => q.text.replace(/^.*?(du )/i, "").replace("?", "")).join(", ")}
        </p>
        <p>
          <Link href="/jobs">Se andre jobber på arbeidmatch.no/jobs</Link>
        </p>
      </div>
    );
  }
  if (questions.length && !done) {
    return (
      <div className="card">
        <h2 className="h4">Slik søker du</h2>
        <ul className="req">
          {questions.map((q, n) => (
            <li key={q.text} style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
              <span>
                {q.text}
                {q.must ? " *" : ""}
              </span>
              <span style={{ display: "flex", gap: 8 }}>
                {(["ja", "nei"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={answers[n] === v ? "btn gold" : "btn"}
                    aria-pressed={answers[n] === v}
                    onClick={() => setAnswers((a) => ({ ...a, [n]: v }))}
                  >
                    {v === "ja" ? "Ja" : "Nei"}
                  </button>
                ))}
              </span>
            </li>
          ))}
        </ul>
        <p>Svar på spørsmålene for å se hvordan du søker. Svarene lagres ikke.</p>
      </div>
    );
  }
  return (
    <div className="apply-row">
      {ways.map((w, i) => (
        <a
          key={w.kind}
          className={i === 0 ? "btn gold" : "btn"}
          href={w.href}
          {...(w.kind === "link" ? { target: "_blank", rel: "noopener nofollow" } : {})}
        >
          {w.label}
        </a>
      ))}
    </div>
  );
}
