"use client";

import { useEffect } from "react";

/**
 * The approved advert form (and the firm's panel) inside the site's own header
 * and footer, so a visitor can always leave it (his ask, 19 December 2026:
 * "cine intra nu mai iese daca vrea"). The approved page runs unchanged in a
 * same-origin frame that fills the screen under the header; the footer follows.
 */
export default function AdvertFrame({ src, title }: { src: string; title: string }) {
  // The form locks this page's scroll while one of its sheets is open. If the
  // visitor leaves through the site header with a sheet open, the frame is gone
  // before it can unlock, so the lock is released here as well.
  useEffect(() => () => unlockHost(), []);
  return (
    <div className="ams am-frame">
      <iframe src={src} title={title} className="am-frame-f" />
    </div>
  );
}

function unlockHost() {
  const h = document.documentElement;
  const saved = h.dataset.amLock;
  if (!saved) return;
  let v: string[] = ["", "", ""];
  try {
    v = JSON.parse(saved);
  } catch {}
  delete h.dataset.amLock;
  h.style.overflow = v[0] || "";
  document.body.style.overflow = v[1] || "";
  h.style.overscrollBehavior = v[2] || "";
}
