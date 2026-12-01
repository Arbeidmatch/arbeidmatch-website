"use client";

import Link from "next/link";

import type { AnswerMode } from "@/lib/pay-conditions";

import { serif, Tile, TileGrid, type Tone } from "./ui";

/**
 * Step 1, on the popup and at the top of /request (the owner, 5 November
 * 2026): a candidate on the role answers faster, a candidate on the details
 * takes longer. Choosing the details goes to the detailed form.
 */
export const ANSWER_MODE_OPTIONS: ReadonlyArray<{ mode: AnswerMode; label: string; sub: string }> = [
  { mode: "rolle", label: "Kandidat på rolle", sub: "Raskere svar" },
  { mode: "detaljer", label: "Kandidat på detaljer", sub: "Tar lengre tid" },
];

export const ANSWER_MODE_TITLE = "Hvordan vil dere ha svar?";

export default function AnswerModeStep({
  value,
  onChoose,
  tone = "light",
  titleId,
  onDetailed,
}: {
  value: AnswerMode | "";
  onChoose: (mode: AnswerMode) => void;
  tone?: Tone;
  titleId?: string;
  /** On the popup only (ORDER 596, the mockup): the gold link to the detailed request, where Tilbake would stand. */
  onDetailed?: () => void;
}) {
  return (
    <div>
      <h2
        id={titleId}
        tabIndex={-1}
        className={`${serif} text-[30px] leading-[1.1] outline-none sm:text-[36px] ${tone === "dark" ? "text-white" : "text-[#0D1B2A]"}`}
      >
        {ANSWER_MODE_TITLE}
      </h2>
      <div className="mt-5">
        <TileGrid>
          {ANSWER_MODE_OPTIONS.map((o) => (
            <Tile key={o.mode} tone={tone} sub={o.sub} selected={value === o.mode} onClick={() => onChoose(o.mode)}>
              {o.label}
            </Tile>
          ))}
        </TileGrid>
      </div>
      {onDetailed ? (
        <p className="mt-6">
          <Link
            href="/request"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              onDetailed();
            }}
            className="text-[14px] font-medium text-[#0D1B2A] underline decoration-[#C9A84C] underline-offset-4"
          >
            Detaljert forespørsel i stedet
          </Link>
        </p>
      ) : null}
    </div>
  );
}
