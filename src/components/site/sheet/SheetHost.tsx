"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";

import { siteLang, sitePath, type SiteLang } from "@/components/site/siteNav";
import { MARKETING_COOKIE_SETTINGS_EVENT } from "@/lib/marketing-cookie-consent";

import { DRAFT_NUMBER } from "./requestDraft";
import { CookiesSheet, LoginSheet, MenuSheet, NotifySheet, PricesSheet } from "./sheets";

/**
 * ORDER 713: the form sheets (request, contact, access, invite and the candidate
 * ones) are some 2,300 lines that every page shipped and ran before its first
 * paint, although they render only when opened; on a phone that work is what
 * held the largest text back. They load on demand now, and are fetched as soon
 * as the browser is idle after the page has loaded, so a press still opens one
 * at once. The menu, login and cookie sheets are small and stay in the page.
 */
const loadAccess = () => import("./AccessSheet");
const loadCandidate = () => import("./CandidateSheets");
const loadContact = () => import("./ContactSheet");
const loadInvite = () => import("./InviteSheet");
const loadRequest = () => import("./RequestSheet");

const AccessSheet = dynamic(() => loadAccess().then((m) => m.AccessSheet), { ssr: false });
const AlertsSheet = dynamic(() => loadCandidate().then((m) => m.AlertsSheet), { ssr: false });
const MessageSheet = dynamic(() => loadCandidate().then((m) => m.MessageSheet), { ssr: false });
const RegisterSheet = dynamic(() => loadCandidate().then((m) => m.RegisterSheet), { ssr: false });
const ContactSheet = dynamic(() => loadContact().then((m) => m.ContactSheet), { ssr: false });
const InviteSheet = dynamic(() => loadInvite().then((m) => m.InviteSheet), { ssr: false });
const RequestSheet = dynamic(() => loadRequest().then((m) => m.RequestSheet), { ssr: false });

function prefetchSheetsWhenIdle(): () => void {
  let idle: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fetchAll = () => {
    for (const load of [loadRequest, loadContact, loadCandidate, loadAccess, loadInvite]) void load().catch(() => {});
  };
  const schedule = () => {
    if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(fetchAll, { timeout: 4000 });
    else timer = setTimeout(fetchAll, 1500);
  };
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
  return () => {
    window.removeEventListener("load", schedule);
    if (idle !== undefined) window.cancelIdleCallback?.(idle);
    if (timer !== undefined) clearTimeout(timer);
  };
}

/**
 * Opens the site's sheets over any page (ORDER 295). A page asks for one with
 * useSheets().open(id), or, from a server component, with a plain element
 * carrying data-sheet="<id>" and optionally data-sheet-set="key=value;key=value"
 * to preset its rows. Only one sheet is open at a time.
 */

export type SheetId = "login" | "menu" | "cookies" | "notify" | "request" | "contact" | "alerts" | "register" | "message" | "access" | "invite" | "prices";

/** Opens a sheet from code outside the host's tree (the request links of ORDER 224): detail { id, preset }. */
export const OPEN_SHEET_EVENT = "am:open-sheet";
export type SheetPreset = Record<string, string>;
export type SheetProps = { lang: SiteLang; preset: SheetPreset; open: boolean; close: () => void; openSheet: (id: SheetId, preset?: SheetPreset) => void };

const SHEETS: Record<SheetId, ComponentType<SheetProps> | ((p: SheetProps) => ReactNode)> = {
  login: LoginSheet,
  menu: MenuSheet,
  cookies: CookiesSheet,
  notify: NotifySheet,
  request: RequestSheet,
  contact: ContactSheet,
  alerts: AlertsSheet,
  register: RegisterSheet,
  message: MessageSheet,
  access: AccessSheet,
  invite: InviteSheet,
  prices: PricesSheet,
};

type Ctx = { open: (id: SheetId, preset?: SheetPreset) => void; close: () => void };
const SheetContext = createContext<Ctx>({ open: () => {}, close: () => {} });

export function useSheets(): Ctx {
  return useContext(SheetContext);
}

export function parsePreset(raw: string | null | undefined): SheetPreset {
  const out: SheetPreset = {};
  for (const part of String(raw ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

export function SheetHost({ children }: { children?: ReactNode }) {
  const pathname = sitePath(usePathname());
  const lang = siteLang(pathname);
  const [state, setState] = useState<{ id: SheetId; preset: SheetPreset; n: number } | null>(null);
  const [shown, setShown] = useState(false);

  const open = useCallback((id: SheetId, preset: SheetPreset = {}) => {
    setState((s) => ({ id, preset, n: (s?.n ?? 0) + 1 }));
    setShown(true);
  }, []);
  const close = useCallback(() => setShown(false), []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.("[data-sheet]");
      if (!el) return;
      const id = el.getAttribute("data-sheet") as SheetId;
      if (!(id in SHEETS)) return;
      e.preventDefault();
      open(id, parsePreset(el.getAttribute("data-sheet-set")));
    };
    const onCookieSettings = () => open("cookies");
    const onOpenSheet = (e: Event) => {
      const detail = (e as CustomEvent<{ id?: string; preset?: SheetPreset }>).detail;
      if (detail?.id && detail.id in SHEETS) open(detail.id as SheetId, detail.preset ?? {});
    };
    document.addEventListener("click", onClick);
    window.addEventListener(MARKETING_COOKIE_SETTINGS_EVENT, onCookieSettings);
    window.addEventListener(OPEN_SHEET_EVENT, onOpenSheet);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener(MARKETING_COOKIE_SETTINGS_EVENT, onCookieSettings);
      window.removeEventListener(OPEN_SHEET_EVENT, onOpenSheet);
    };
  }, [open]);

  useEffect(() => prefetchSheetsWhenIdle(), []);

  // A sheet never outlives the page it was opened on.
  useEffect(() => {
    setShown(false);
  }, [pathname]);

  // The link of a request the firm's assistant drafted (ORDER 1334): /?foresporsel=FO-123456.
  useEffect(() => {
    const draft = new URLSearchParams(window.location.search).get("foresporsel") ?? "";
    if (DRAFT_NUMBER.test(draft)) open("request", { draft });
  }, [open]);

  const ctx = useMemo(() => ({ open, close }), [open, close]);
  const Sheet = state ? SHEETS[state.id] : null;

  return (
    <SheetContext.Provider value={ctx}>
      {children}
      {Sheet && state ? <Sheet key={state.n} lang={lang} preset={state.preset} open={shown} close={close} openSheet={open} /> : null}
    </SheetContext.Provider>
  );
}
