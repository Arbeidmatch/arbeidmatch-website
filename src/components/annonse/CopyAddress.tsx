"use client";

import { useState } from "react";

/** The connection address with a Copy button; on a refused clipboard the button says to select it by hand. */
export default function CopyAddress({ url, copy, copied, fail }: { url: string; copy: string; copied: string; fail: string }) {
  const [label, setLabel] = useState(copy);
  return (
    <div className="aig-copy">
      <code>{url}</code>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setLabel(copied);
          } catch {
            setLabel(fail);
          }
          setTimeout(() => setLabel(copy), 2200);
        }}
      >
        {label}
      </button>
    </div>
  );
}
