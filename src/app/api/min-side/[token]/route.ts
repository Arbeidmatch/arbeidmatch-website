import { NextRequest } from "next/server";

import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";
import { alertCitiesRequest, cityQuestionRequest, hiringRequest, isCityName, isHiringAction, isHiringPrefsAction, isProfileToken, isWhatsNewId, messageReadRequest } from "@/lib/min-side/profile";
import { alertSettingsRequest } from "@/lib/min-side/alert-settings";
import { needsFromRaw } from "@/lib/min-side/candidate-needs";
import { annonserFor, orgOf } from "@/lib/min-side/annonser-server";
import { isRecommendAction, recommendRequest } from "@/lib/min-side/recommend";
import { isSignoffAction, signoffRequest } from "@/lib/min-side/signoff";
import { callAts } from "@/lib/prosjekter/ats";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string }> };

const INVALID_LINK = "Lenken er ikke gyldig lenger.";
const BAD_REQUEST = "Ugyldig forespørsel.";
const TOO_MANY = "For mange forespørsler. Prøv igjen litt senere.";

/** A client's own page: what we hold about their firm and what was addressed to them. */
export async function GET(request: NextRequest, ctx: Ctx) {
  const { token } = await ctx.params;
  if (!isProfileToken(token)) return noStoreJson({ error: INVALID_LINK }, { status: 404 });
  const rate = getRateLimitResult(request, "min-side-get", 120, 10 * 60 * 1000);
  if (rate.limited) return noStoreJson({ error: TOO_MANY }, { status: 429 });
  const answer = await callAts(`/api/public/client-profile/${token}`, { method: "GET", visitorHeaders: request.headers });
  if (answer.status !== 200) return noStoreJson(answer.body, { status: answer.status });
  // ORDER 276: the firm's adverts on JobbOS, for the number the ATS gave for this key; absent while the owner switch is off.
  const annonser = await annonserFor(orgOf(answer.body));
  return noStoreJson({ ...answer.body, annonser }, { status: answer.status });
}

/**
 * One change from the page. Only the actions the ATS knows are passed on, with
 * the fields as plain values; the ATS decides what each may touch.
 */
export async function POST(request: NextRequest, ctx: Ctx) {
  const { token } = await ctx.params;
  if (!isProfileToken(token)) return noStoreJson({ error: INVALID_LINK }, { status: 404 });

  let raw: Record<string, unknown>;
  try {
    raw = (await request.json()) as Record<string, unknown>;
  } catch {
    return noStoreJson({ error: BAD_REQUEST }, { status: 400 });
  }
  if (!raw || typeof raw !== "object") return noStoreJson({ error: BAD_REQUEST }, { status: 400 });
  const action = raw.action;
  // ORDER 170: the hiring settings save on every change, so they count in a bucket of their own and
  // ordinary use of the settings never reaches the general limit of the page's other changes.
  // ORDER 181: so does the live count on "Bekreft og start", asked as the client picks.
  // ORDER 273: so do the alert settings, one field per change.
  const rate = isHiringPrefsAction(action) || action === "hiring_confirm_count" || action === "alert_settings" || action === "recommend_check"
    ? getRateLimitResult(request, "min-side-prefs", 120, 10 * 60 * 1000)
    : getRateLimitResult(request, "min-side-post", 30, 10 * 60 * 1000);
  if (rate.limited) return noStoreJson({ error: TOO_MANY }, { status: 429 });
  // ORDER 157: the hiring alerts and the account; each passed on with only its named fields, bounded.
  if (isHiringAction(action)) {
    const body = hiringRequest(raw);
    if (!body) return noStoreJson({ error: BAD_REQUEST }, { status: 400 });
    const answer = await callAts(`/api/public/client-profile/${token}`, { method: "POST", visitorHeaders: request.headers, body });
    return noStoreJson(answer.body, { status: answer.status });
  }
  // ORDER 508: naming the firm's signer and the signer's steps; each with only its named fields, bounded.
  if (isSignoffAction(action)) {
    const body = signoffRequest(raw);
    if (!body) return noStoreJson({ error: BAD_REQUEST }, { status: 400 });
    const answer = await callAts(`/api/public/client-profile/${token}`, { method: "POST", visitorHeaders: request.headers, body });
    return noStoreJson(answer.body, { status: answer.status });
  }
  // ORDER 236: Meldinger opened, one message or all of them read; nothing else is passed on.
  if (action === "message_read") {
    const body = messageReadRequest(raw);
    if (!body) return noStoreJson({ error: BAD_REQUEST }, { status: 400 });
    const answer = await callAts(`/api/public/client-profile/${token}`, { method: "POST", visitorHeaders: request.headers, body });
    return noStoreJson(answer.body, { status: answer.status });
  }
  // ORDER 273: one alert setting, checked field by field; the ATS checks it against the plan and its 30-day rules.
  if (action === "alert_settings") {
    const body = alertSettingsRequest(raw);
    if (!body) return noStoreJson({ error: BAD_REQUEST }, { status: 400 });
    const answer = await callAts(`/api/public/client-profile/${token}`, { method: "POST", visitorHeaders: request.headers, body });
    return noStoreJson(answer.body, { status: answer.status });
  }
  // ORDER 274: the recommendation popup; the addresses as plain text, at most five, the greeting at most 200 characters.
  if (isRecommendAction(action)) {
    const body = recommendRequest(raw);
    if (!body) return noStoreJson({ error: BAD_REQUEST }, { status: 400 });
    const answer = await callAts(`/api/public/client-profile/${token}`, { method: "POST", visitorHeaders: request.headers, body });
    return noStoreJson(answer.body, { status: answer.status });
  }
  // ORDER 773: who signs and who approves payment; four plain strings, bounded. The ATS checks them.
  if (action === "signer_payer") {
    const field = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
    const body = {
      action,
      signer_name: field(raw.signer_name, 120),
      signer_email: field(raw.signer_email, 254),
      approver_name: field(raw.approver_name, 120),
      approver_email: field(raw.approver_email, 254),
    };
    const answer = await callAts(`/api/public/client-profile/${token}`, { method: "POST", visitorHeaders: request.headers, body });
    return noStoreJson(answer.body, { status: answer.status });
  }
  // ORDER 273: Stopp varslene, "Senere" on the key dialog, and Sjekk firma: the action word alone.
  // ORDER 272: "Senere" on the Forsprang install prompt; the ATS keeps it away for thirty days.
  if (action === "alert_stop" || action === "passkey_prompt_dismiss" || action === "company_report" || action === "app_prompt_later") {
    const answer = await callAts(`/api/public/client-profile/${token}`, { method: "POST", visitorHeaders: request.headers, body: { action } });
    return noStoreJson(answer.body, { status: answer.status });
  }
  if (
    action !== "company" &&
    action !== "contact" &&
    action !== "remove_contact" &&
    action !== "start_free_alerts" &&
    action !== "whats_new" &&
    action !== "staffing_request" &&
    action !== "sourcing_request" &&
    action !== "alert_cities" &&
    action !== "city_question"
  )
    return noStoreJson({ error: BAD_REQUEST }, { status: 400 });
  // ORDER 101: the towns of the alerts, as a short list of plain names; the ATS checks them against the county and the 30-day rule.
  if (action === "alert_cities") {
    if (!Array.isArray(raw.cities) || raw.cities.length > 50 || !raw.cities.every(isCityName)) return noStoreJson({ error: BAD_REQUEST }, { status: 400 });
    const answer = await callAts(`/api/public/client-profile/${token}`, { method: "POST", visitorHeaders: request.headers, body: alertCitiesRequest(raw.cities) });
    return noStoreJson(answer.body, { status: answer.status });
  }
  // ORDER 101: the one-time question about the suggested town, yes or no.
  if (action === "city_question") {
    if (raw.answer !== "yes" && raw.answer !== "no") return noStoreJson({ error: BAD_REQUEST }, { status: 400 });
    const answer = await callAts(`/api/public/client-profile/${token}`, { method: "POST", visitorHeaders: request.headers, body: cityQuestionRequest(raw.answer) });
    return noStoreJson(answer.body, { status: answer.status });
  }
  // ORDER 100: "Planlegg bemanning med oss", passed on as plain short text; the ATS checks every field.
  // ORDER 476: "Be om kandidater", the same form for a recruitment or staffing firm, filed as sourcing.
  if (action === "staffing_request" || action === "sourcing_request") {
    const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : typeof v === "number" && Number.isFinite(v) ? String(v) : "");
    const body = { action, trade: text(raw.trade, 120), count: text(raw.count, 6), from: text(raw.from, 10), duration: text(raw.duration, 80), place: text(raw.place, 120), note: text(raw.note, 1000), ...needsFromRaw(raw) };
    const answer = await callAts(`/api/public/client-profile/${token}`, { method: "POST", visitorHeaders: request.headers, body });
    return noStoreJson(answer.body, { status: answer.status });
  }
  // U1b: a tick in the What's new window, an item id and whether it was tried.
  if (action === "whats_new") {
    if (!isWhatsNewId(raw.id)) return noStoreJson({ error: BAD_REQUEST }, { status: 400 });
    const answer = await callAts(`/api/public/client-profile/${token}`, { method: "POST", visitorHeaders: request.headers, body: { action, id: raw.id, tried: raw.tried === true } });
    return noStoreJson(answer.body, { status: answer.status });
  }

  const plain = (value: unknown): Record<string, string | boolean> => {
    const out: Record<string, string | boolean> = {};
    if (!value || typeof value !== "object") return out;
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (!/^[a-z_]{2,40}$/.test(k)) continue;
      if (typeof v === "boolean") out[k] = v;
      else if (typeof v === "string") out[k] = v.slice(0, 300);
    }
    return out;
  };
  const id = typeof raw.id === "string" && isProfileToken(raw.id) ? raw.id : undefined;
  const body = action === "start_free_alerts" ? { action } : action === "remove_contact" ? { action, id } : action === "contact" ? { action, id, details: plain(raw.details) } : { action, details: plain(raw.details) };

  const answer = await callAts(`/api/public/client-profile/${token}`, { method: "POST", visitorHeaders: request.headers, body });
  return noStoreJson(answer.body, { status: answer.status });
}
