"use client";

import { useEffect } from "react";

import { PORTAL_DIALOG_CHANGED } from "@/lib/prosjekter/dialogs";

/**
 * ORDER 1028: /min-side without a session opens the sign-in form over the page
 * at once, so the visitor does not press "Logg inn" a second time. It does what
 * a link to #logg-inn does (PortalDialogs reads the hash); a visitor who already
 * asked for another dialog in the address keeps that one.
 */
export default function OpenLoginOnArrival() {
  useEffect(() => {
    if (window.location.hash) return;
    const { pathname, search } = window.location;
    window.history.replaceState(window.history.state, "", `${pathname}${search}#logg-inn`);
    window.dispatchEvent(new Event(PORTAL_DIALOG_CHANGED));
  }, []);
  return null;
}
