import { ALERTS_SUBSCRIBED_KEY } from "@/lib/job-detail/leave-rules";

/**
 * ORDER 1308 (CP-3): every job alert sign-up of the site posts through here, so a sign-up anywhere (the job page,
 * the Job alerts sheet, the newsletter page) marks the visitor as subscribed and the job page's leave prompt stops
 * asking. /api/newsletter keeps one alert per e-mail: a new sign-up replaces the trade stored before.
 */

export type AlertSignup = {
  email: string;
  trade: string;
  notifyConsent: boolean;
  dataConsent: boolean;
  /** The honeypot field; a person leaves it empty. */
  website?: string;
};

type Deps = {
  fetch: typeof fetch;
  storage: Pick<Storage, "setItem"> | null;
  now: () => number;
};

function browserDeps(): Deps {
  let storage: Deps["storage"] = null;
  try {
    storage = window.localStorage;
  } catch {
    /* private mode: the prompt may show again, nothing else depends on it */
  }
  return { fetch: (...a) => window.fetch(...a), storage, now: () => Date.now() };
}

/** Marks this browser as subscribed to job alerts. */
export function rememberAlertsSubscribed(storage: Deps["storage"], now: number) {
  try {
    storage?.setItem(ALERTS_SUBSCRIBED_KEY, String(now));
  } catch {
    /* the prompt may show again; nothing else depends on it */
  }
}

/** Posts a sign-up to /api/newsletter. Resolves ok, or the reason to show. */
export async function signUpForAlerts(input: AlertSignup, deps: Deps = browserDeps()): Promise<{ ok: true } | { ok: false; error: string }> {
  const failed = "We could not confirm your signup. Please try again.";
  try {
    const res = await deps.fetch("/api/newsletter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: input.email.trim(),
        trade: input.trade,
        notifyConsent: input.notifyConsent,
        dataConsent: input.dataConsent,
        website: input.website ?? "",
      }),
      signal: AbortSignal.timeout(15000),
    });
    const body = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
    if (!res.ok || body.success !== true) return { ok: false, error: body.error || failed };
    rememberAlertsSubscribed(deps.storage, deps.now());
    return { ok: true };
  } catch {
    return { ok: false, error: failed };
  }
}
