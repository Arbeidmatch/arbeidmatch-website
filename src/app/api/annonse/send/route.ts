import { NextRequest } from "next/server";

import { cleanEmail, jobbos, sessionAccount } from "@/lib/annonse/firmAccount";
import { fileRecruitRequestInRecos } from "@/lib/annonse/recruitToRecos";
import { getRateLimitResult, noStoreJson } from "@/lib/apiSecurity";
import { createSmtpTransporter } from "@/lib/createSmtpTransporter";
import { firmAdvertOfficeLetter } from "@/lib/emails/letters";
import { notifyError } from "@/lib/errorNotifier";
import { logApiError } from "@/lib/secureLogger";
import { getSupabaseAdminClient } from "@/lib/supabaseAdmin";
import { isPrivateEmail } from "@/lib/annonse/privateEmail";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4 * 1024 * 1024;
const NUMBER = /^AM-\d{6}$/;
const BUCKET = "jobbos-advert-media";
const PICTURE_MAX = 2 * 1024 * 1024;
const PACKAGES = new Set(["basis", "synlig", "maks", "rek"]);
const DAYS = new Set([15, 30, 60, 90]);
/** Yes/no questions each package carries (his words, 22.12.2026: "la basic sa poata pune 3 intrebari, de da si nu, la synlig sa puna 6 si la maks 10"). */
const QUESTION_LIMIT: Record<string, number> = { basis: 3, synlig: 6, maks: 10, rek: 10 };

/** A picture from the form, as JPEG, PNG or WebP by its own first bytes. */
function picture(raw: unknown): { bytes: Buffer; type: string; ext: string } | null {
  const m = /^data:image\/[a-z+.-]+;base64,([A-Za-z0-9+/=]+)$/.exec(String(raw ?? ""));
  if (!m) return null;
  const bytes = Buffer.from(m[1], "base64");
  if (bytes.length === 0 || bytes.length > PICTURE_MAX) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { bytes, type: "image/jpeg", ext: "jpg" };
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { bytes, type: "image/png", ext: "png" };
  if (bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") return { bytes, type: "image/webp", ext: "webp" };
  return null;
}

const MESSAGES: Array<[RegExp, string, number]> = [
  [/advert not found/, "not_found", 404],
  [/already/, "already_sent", 409],
  [/price has changed/, "price_changed", 409],
  [/visible date has passed/, "visible_passed", 400],
  [/firm cannot publish/, "firm_blocked", 403],
  [/too long/, "too_long", 413],
  [/no title|choose a package|choose 15/, "invalid", 400],
];

/**
 * "Send til kontroll" on the advert form (jobbos migration 019): the advert the
 * signed-in firm wrote, its package, days and "Synlig fra", priced by its
 * Bransje's tier, with the one tick that accepts the terms for adverts. The
 * advert waits for the owner's approval in his RecOS bell; approved, it is
 * invoiced and published. "Vi rekrutterer for dere" is kept as a request.
 * The office gets a short notice of either.
 */
const FORM_ONLY = new Set(["logo", "photo", "terms", "privacy", "lawful", "pk", "days", "visible", "visDate", "placeQ", "indQ", "cty", "indAuto", "fbWhy"]);
const PRIVATE = new Set(["contact", "phone", "email", "invWay", "invMail", "invRef", "orgSel"]);

const APPLY_WAYS = new Set(["Ekstern lenke", "E-post", "Telefon", "SMS"]);

export async function POST(request: NextRequest) {
  const rate = getRateLimitResult(request, "annonse-send", 20, 30 * 60 * 1000);
  if (rate.limited) {
    return noStoreJson({ ok: false, error: "limit" }, { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } });
  }
  const account = await sessionAccount(request);
  if (!account) return noStoreJson({ ok: false, error: "signed_out" }, { status: 401 });

  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) return noStoreJson({ ok: false, error: "too_long" }, { status: 413 });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return noStoreJson({ ok: false }, { status: 400 });
  }
  const number = String(body.number ?? "");
  const pk = String(body.pk ?? "");
  const content = body.content && typeof body.content === "object" && !Array.isArray(body.content) ? (body.content as Record<string, unknown>) : null;
  const department = typeof body.department === "string" && body.department.trim() ? body.department.trim().slice(0, 80) : null;
  if (!NUMBER.test(number) || !PACKAGES.has(pk) || !content) return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });

  const db = jobbos();
  const admin = getSupabaseAdminClient();
  if (!db || !admin) return noStoreJson({ ok: false, error: "unavailable" }, { status: 503 });

  // The advert must be this account's firm's draft before anything is stored under its number.
  {
    const { data: advert } = await db.from("adverts").select("firm_id,created_by,status,content_format").eq("public_id", number).maybeSingle();
    const a = advert as { firm_id: string; created_by: string; status: string; content_format: string } | null;
    if (!a || a.content_format !== "firm-advert-v2") return noStoreJson({ ok: false, error: "not_found" }, { status: 404 });
    const { data: member } = await db.from("firm_members").select("role").eq("firm_id", a.firm_id).eq("account_id", account).maybeSingle();
    const role = (member as { role?: string } | null)?.role;
    if (!role || (role !== "admin" && a.created_by !== account)) return noStoreJson({ ok: false, error: "not_found" }, { status: 404 });
    if (pk !== "rek" && !["draft", "needs_fix"].includes(a.status)) return noStoreJson({ ok: false, error: "already_sent" }, { status: 409 });
  }

  // Never kept in the advert: the pictures (stored on their own below), the form's own
  // switches and, for an advert that goes public, the firm's contact and invoicing (the
  // account and the firm hold those; a recruit request keeps them so we can call).
  const answers: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(content)) {
    if (FORM_ONLY.has(k)) continue;
    if (pk !== "rek" && PRIVATE.has(k)) continue;
    answers[k] = v;
  }

  // The pictures, under the advert's number, before the advert leaves draft.
  for (const kind of ["logo", "photo"] as const) {
    if (content[kind] === undefined || content[kind] === null || content[kind] === "") continue;
    const pic = picture(content[kind]);
    if (!pic) return noStoreJson({ ok: false, error: "picture" }, { status: 400 });
    const path = `${number}/${kind}.${pic.ext}`;
    const up = await admin.storage.from(BUCKET).upload(path, pic.bytes, { contentType: pic.type, upsert: true });
    if (up.error) {
      logApiError("annonse-send/picture", up.error);
      return noStoreJson({ ok: false, error: "unavailable" }, { status: 502 });
    }
    answers[`${kind}Path`] = path;
  }

  let firmId: string;
  let order: string | null = null;
  let recruitment: { id: string; firm_id: string; department: string | null; content: Record<string, unknown>; account_id: string } | null = null;
  if (pk === "rek") {
    const r = await db.rpc("submit_recruit_request", {
      p_account: account,
      p_public_id: number,
      p_content: answers,
      p_department: department,
    });
    if (r.error) return refusal("annonse-send/recruit", r.error);
    // A retry returns the first saved request. Keep its original details.
    recruitment = r.data;
    if (!recruitment?.id || !recruitment.firm_id || !recruitment.content) {
      return noStoreJson({ ok: false, error: "unavailable" }, { status: 503 });
    }
    firmId = recruitment.firm_id;
  } else {
    if (body.consent !== true) return noStoreJson({ ok: false, error: "consent" }, { status: 400 });
    const days = Number(body.days);
    const seen = Number(body.seenPrice);
    if (!DAYS.has(days) || !Number.isFinite(seen)) return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
    const visible = body.visible === "Dato" && /^\d{4}-\d{2}-\d{2}$/.test(String(body.visDate ?? "")) ? String(body.visDate) : null;
    const apply = Array.isArray(content.apply) ? (content.apply as unknown[]).map(String) : [];
    if (!apply.length || apply.some((w) => !APPLY_WAYS.has(w))) return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
    // The owner's package rules (22.12.2026): a link to the firm's own form comes with
    // Synlig and Maks; yes/no screening questions come with every package, Basis up to 3,
    // Synlig up to 6, Maks up to 10 (ORDER 1275). The form says so before this; what is
    // kept in the advert (and shown on its public page) follows the same rule.
    if (pk === "basis" && apply.includes("Ekstern lenke")) return noStoreJson({ ok: false, error: "link_needs_synlig" }, { status: 400 });
    const questions = content.pre === "Ja" && Array.isArray(answers.qs) ? (answers.qs as unknown[]).length : 0;
    if (questions > QUESTION_LIMIT[pk]) return noStoreJson({ ok: false, error: "too_many_questions", limit: QUESTION_LIMIT[pk] }, { status: 400 });
    answers.apply = apply;
    if (!apply.includes("Ekstern lenke")) delete answers.applyLink;
    if (content.pre !== "Ja") delete answers.qs;
    // Applications go to the firm's own address, never a private one.
    // One plain address, checked and stored as parsed.
    const applyMail = apply.includes("E-post") ? cleanEmail(content.applyMail) : null;
    if (apply.includes("E-post")) {
      if (!applyMail) return noStoreJson({ ok: false, error: "invalid" }, { status: 400 });
      if (isPrivateEmail(applyMail)) return noStoreJson({ ok: false, error: "private_email" }, { status: 400 });
      answers.applyMail = applyMail;
    } else delete answers.applyMail;
    const r = await db.rpc("submit_firm_advert", {
      p_account: account,
      p_public_id: number,
      p_content: answers,
      p_department: department,
      p_package: pk,
      p_days: days,
      p_visible_from: visible,
      p_seen_price_nok: seen,
      p_apply_url: apply.includes("Ekstern lenke") ? String(content.applyLink ?? "").trim() || null : null,
      p_apply_email: applyMail,
    });
    if (r.error) return refusal("annonse-send/advert", r.error);
    firmId = String((r.data as { firm_id: string }).firm_id);
    order = `${pk[0].toUpperCase()}${pk.slice(1)}, ${days} dager, ${seen.toLocaleString("nb-NO")} kr eks. mva${visible ? `, synlig fra ${visible.split("-").reverse().join(".")}` : ""}`;
  }

  const { data: firm, error: firmError } = await db.from("firms").select("name,org_number").eq("id", firmId).maybeSingle();
  const f = firm as { name?: string; org_number?: string } | null;
  // A test firm (the TEST register list) never writes to the office inbox or to RecOS.
  const { data: testFirm, error: testError } = await db.from("test_org_numbers").select("org_number").eq("org_number", f?.org_number ?? "").maybeSingle();

  // "Vi rekrutterer for dere" is work for us: it becomes a client request in RecOS.
  if (recruitment && !testFirm) {
    try {
      if (firmError || !f?.org_number || testError) throw new Error("Cannot verify submitting firm");
      const { data: acc, error: accountError } = await db.from("accounts").select("email").eq("id", recruitment.account_id).maybeSingle();
      if (accountError || !acc?.email) throw new Error("Cannot verify submitting account");
      const filed = await fileRecruitRequestInRecos(admin, {
        number,
        recruitRequestId: recruitment.id,
        department: recruitment.department,
        content: recruitment.content,
        firm: { name: f?.name ?? "", orgNumber: f?.org_number ?? "" },
        accountEmail: (acc as { email?: string } | null)?.email ?? "",
      });
      if (!filed.created) return noStoreJson({ ok: true, number, sentAt: new Date().toISOString() });
    } catch (recosError) {
      logApiError("annonse-send/recos", recosError);
      await notifyError({ route: "/api/annonse/send (RecOS)", error: new Error("Recruit request handoff incomplete"), context: { number } });
      return noStoreJson({ ok: false, error: "recruit_pending" }, { status: 503 });
    }
  }

  // The office hears of it at once; the owner's card in RecOS follows from the review worker.
  try {
    const transporter = testFirm ? null : createSmtpTransporter();
    if (transporter) {
      const submitted = recruitment?.content ?? content;
      const places = Array.isArray(submitted.places) ? submitted.places.map(String) : [];
      const letter = firmAdvertOfficeLetter({
        kind: pk === "rek" ? "recruit" : "advert",
        number,
        title: String(submitted.title ?? ""),
        firm: f?.name ?? "",
        orgNumber: f?.org_number ?? "",
        department: recruitment ? recruitment.department : department,
        place: places.join(", ") || null,
        order,
      });
      await transporter.sendMail({
        from: '"ArbeidMatch" <no-reply@arbeidmatch.no>',
        to: "post@arbeidmatch.no",
        subject: letter.subject,
        html: letter.html,
      });
    }
  } catch (mailError) {
    // The advert is sent; the notice is a courtesy and its failure is logged.
    logApiError("annonse-send/office", mailError);
  }
  return noStoreJson({ ok: true, number, sentAt: new Date().toISOString() });
}

function refusal(where: string, error: { message?: string }) {
  const message = String(error.message ?? "");
  for (const [re, code, status] of MESSAGES) if (re.test(message)) return noStoreJson({ ok: false, error: code }, { status });
  logApiError(where, error);
  return noStoreJson({ ok: false, error: "unavailable" }, { status: 502 });
}
