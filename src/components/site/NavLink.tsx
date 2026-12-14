"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";

/**
 * ORDER 1067: a header or footer link that loads its page in advance only when
 * the visitor shows intent - a hover, a touch or the keyboard's focus - never
 * because it came into view.
 *
 * Measured on 14 December 2026: opening /jobs on a computer sent about 35
 * requests for other pages' data within 1.3 to 2.1 s (the front page, the
 * candidate pages, contact, login, several times each), because every link in
 * the header is in view the moment the page opens. On mobile data that is
 * bandwidth taken from the page being opened. Navigation itself is unchanged:
 * it is still a client-side move, and a hovered link is as quick as before.
 */
export function NavLink({ href, onMouseEnter, onTouchStart, onFocus, ...rest }: ComponentProps<typeof Link>) {
  const router = useRouter();
  const target = typeof href === "string" ? href : null;
  const warm = () => {
    if (target && target.startsWith("/")) router.prefetch(target);
  };
  return (
    <Link
      href={href}
      prefetch={false}
      onMouseEnter={(e) => (warm(), onMouseEnter?.(e))}
      onTouchStart={(e) => (warm(), onTouchStart?.(e))}
      onFocus={(e) => (warm(), onFocus?.(e))}
      {...rest}
    />
  );
}
