"use client";

import { useState } from "react";

import { Icon } from "@/components/site/Icon";
import { LIST_TEXTS, MARKET_TEXTS } from "@/lib/market-jobs/i18n";
import { Dialog } from "./MarketJobClient";
import { SharePanel, shareFromPhone, type ShareJob } from "./share-panel";

/**
 * A Share button for a page whose shares are not counted, as a firm's own
 * advert (/jobb/<slug>; his yes, 19 December 2026). The window and its words
 * are the one SharePanel every Share on the site uses.
 */
export function ShareJobButton({ job, className = "btn line" }: { job: ShareJob; className?: string }) {
  const t = LIST_TEXTS[job.lang];
  const m = MARKET_TEXTS[job.lang];
  const [open, setOpen] = useState(false);
  const [afterPhone, setAfterPhone] = useState(false);
  const none = () => {};
  return (
    <>
      <button
        type="button"
        className={className}
        aria-haspopup="dialog"
        onClick={async () => {
          // On a phone: the phone's own share sheet, then the first comment in our window.
          const result = await shareFromPhone(job);
          if (result === "dismissed") return;
          setAfterPhone(result === "shared");
          setOpen(true);
        }}
      >
        <Icon name="share" />
        {t.share}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t.shareTitle}>
        {afterPhone ? null : <p>{t.shareLead}</p>}
        {open ? <SharePanel job={job} onShare={none} afterPhone={afterPhone} /> : null}
        <div className="mj-dlg-a">
          <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
            {m.close}
          </button>
        </div>
      </Dialog>
    </>
  );
}
