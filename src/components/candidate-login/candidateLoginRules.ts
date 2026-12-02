/**
 * The words and the addresses of the candidate's sign-in on the site
 * (ORDER 426), in English and Norwegian only. Pure, so the tests read them.
 */

export type LoginLang = "en" | "no";

/** RecOS, where the session opens; the handover and the Google and fingerprint starters live there. */
export const RECOS_BASE = "https://ats.arbeidmatch.no";
export const HANDOVER_ACTION = `${RECOS_BASE}/api/public/candidate-sign-in/handover`;

/** What the sign-in carries on from its own address to RecOS: never anything personal. */
const CARRIED = ["next", "invite", "gate", "source", "consent"] as const;

export function safeNext(value: string | null | undefined): string {
  const v = String(value ?? "");
  return v.startsWith("/candidate/") && !v.startsWith("//") && v.length <= 400 ? v : "";
}

/** RecOS's page that starts Google or the fingerprint, with what this visit carries. */
export function signInStartHref(method: "google" | "passkey", params: { get(name: string): string | null }): string {
  const q = new URLSearchParams({ with: method });
  for (const key of CARRIED) {
    const value = (params.get(key) ?? "").trim();
    if (!value || value.length > 400) continue;
    if (key === "next" && !safeNext(value)) continue;
    q.set(key, value);
  }
  return `${RECOS_BASE}/candidate/sign-in/start?${q.toString()}`;
}

export function langFrom(value: string | null | undefined): LoginLang {
  const v = String(value ?? "").toLowerCase();
  return v === "no" || v === "nb" || v === "nn" ? "no" : "en";
}

export const TEXTS = {
  en: {
    welcome: "Welcome back",
    welcomeSub: "Sign in to your candidate profile.",
    finishTitle: "Finish your profile",
    finishSub: "Sign in with the e-mail address the link was sent to.",
    createTitle: "Create your profile",
    createSub: "Free for you. Only people aged 18 or older can register.",
    tagline: "WORK IN NORWAY",
    google: "Continue with Google",
    passkey: "Use fingerprint or face",
    or: "or",
    email: "E-mail",
    sendCode: "Send me a code",
    sending: "Sending...",
    codeLabel: "6-digit code",
    codeSent: (email: string) => `We sent a code to ${email}. It works for 10 minutes.`,
    signIn: "Sign in",
    signingIn: "Signing in...",
    newCode: "Send a new code",
    newCodeIn: (clock: string) => `New code in ${clock}`,
    otherEmail: "Use another e-mail",
    fullName: "Full name",
    birth: "Date of birth",
    consent: "I consent to ArbeidMatch processing my personal data for recruitment, and I accept the",
    privacy: "Privacy Policy",
    and: "and the",
    terms: "Terms of Service",
    continue: "Continue",
    newHere: "New here?",
    createProfile: "Create my profile",
    haveProfile: "I already have a profile",
    citizenshipQ: "Are you an EU/EEA citizen, or do you hold a Norwegian work permit?",
    euEea: "EU/EEA citizen",
    workPermit: "Norwegian work permit",
    neither: "Neither",
    refused: "At this time, ArbeidMatch accepts candidate profiles only from EU/EEA citizens and holders of a Norwegian work permit.",
    gateConsentLabel: "I agree to how ArbeidMatch handles my data",
    adult: "You must be 18 or older.",
    createButton: "Create profile",
    checkMail: "Check your e-mail for the link that opens your profile.",
    again: (s: number) => `You can send another request in ${s}s.`,
    needBirth: "Give your date of birth.",
    underAge: "You must be 18 or older to create a profile.",
    badEmail: "Enter a valid e-mail address.",
    needConsent: "Tick the consent to continue.",
    needName: "Write your full name.",
    powered: "Powered by",
    tryAgain: "Please try again.",
    renewLink: "Send me a new link",
    yourEmail: (email: string) => `Your confirmed e-mail: ${email}`,
  },
  no: {
    welcome: "Velkommen tilbake",
    welcomeSub: "Logg inn på kandidatprofilen din.",
    finishTitle: "Fullfør profilen din",
    finishSub: "Logg inn med e-postadressen lenken ble sendt til.",
    createTitle: "Opprett profilen din",
    createSub: "Gratis for deg. Bare personer som er 18 år eller eldre, kan registrere seg.",
    tagline: "JOBB I NORGE",
    google: "Fortsett med Google",
    passkey: "Bruk fingeravtrykk eller ansikt",
    or: "eller",
    email: "E-post",
    sendCode: "Send meg en kode",
    sending: "Sender...",
    codeLabel: "Sekssifret kode",
    codeSent: (email: string) => `Vi har sendt en kode til ${email}. Den virker i 10 minutter.`,
    signIn: "Logg inn",
    signingIn: "Logger inn...",
    newCode: "Send en ny kode",
    newCodeIn: (clock: string) => `Ny kode om ${clock}`,
    otherEmail: "Bruk en annen e-post",
    fullName: "Fullt navn",
    birth: "Fødselsdato",
    consent: "Jeg samtykker i at ArbeidMatch behandler personopplysningene mine for rekruttering, og jeg godtar",
    privacy: "personvernerklæringen",
    and: "og",
    terms: "vilkårene for bruk",
    continue: "Fortsett",
    newHere: "Ny her?",
    createProfile: "Opprett profilen min",
    haveProfile: "Jeg har allerede en profil",
    citizenshipQ: "Er du EU/EØS-borger, eller har du norsk arbeidstillatelse?",
    euEea: "EU/EØS-borger",
    workPermit: "Norsk arbeidstillatelse",
    neither: "Ingen av delene",
    refused: "Foreløpig tar ArbeidMatch bare imot kandidatprofiler fra EU/EØS-borgere og personer med norsk arbeidstillatelse.",
    gateConsentLabel: "Jeg godtar hvordan ArbeidMatch behandler dataene mine",
    adult: "Du må være 18 år eller eldre.",
    createButton: "Opprett profil",
    checkMail: "Sjekk e-posten din for lenken som åpner profilen din.",
    again: (s: number) => `Du kan sende en ny forespørsel om ${s} s.`,
    needBirth: "Oppgi fødselsdatoen din.",
    underAge: "Du må være 18 år eller eldre for å opprette en profil.",
    badEmail: "Skriv inn en gyldig e-postadresse.",
    needConsent: "Kryss av for samtykket for å fortsette.",
    needName: "Skriv fullt navn.",
    powered: "Levert av",
    tryAgain: "Prøv igjen.",
    renewLink: "Send meg en ny lenke",
    yourEmail: (email: string) => `Din bekreftede e-post: ${email}`,
  },
} as const;

/**
 * EVERY REFUSAL HAS A SENTENCE (ORDER 672, F6, 2 December 2026). The sign-in
 * and the create routes answer with a code; the screen says it here, in the
 * person's language. A raw code, or RecOS's English under Norwegian, is never
 * shown: an unknown code gets the general line. The address-bar errors
 * RecOS's own redirects name are in the same table.
 */
type Sentence = string | ((n: number) => string);

const REFUSALS: Record<LoginLang, Record<string, Sentence>> = {
  en: {
    // address-bar errors from RecOS's redirects
    access_denied: "Sign-in was cancelled or the link expired.",
    no_candidate_profile: "No candidate profile exists for this e-mail. Use the same e-mail your recruiter has on file.",
    recruiter_account: "This e-mail belongs to a team account. Use the team sign-in page.",
    portal_linked_other: "This profile is already linked to another sign-in. Contact us and we will sort it out.",
    profile_needed: "Create your profile with a code by e-mail, then continue.",
    under_age: "You must be 18 or older to create a profile.",
    gate_needed: "Create your profile first.",
    gate_other_email: "Use the e-mail address the link was sent to.",
    bootstrap_failed: "Could not finish sign-in. Please try again or contact support.",
    link_invalid: "This sign-in link has expired or was already used. Sign in with a code instead.",
    handover_failed: "Could not finish sign-in. Ask for a new code and try again.",
    session_expired: "Your session has expired. Please sign in again.",
    too_many_attempts: "Too many attempts. Wait a few minutes and try again.",
    // the code
    invalid_email: "Enter a valid e-mail address.",
    email_no_mail: "This e-mail address cannot receive mail. Check it and try again.",
    code_too_soon: (s) => `A new code can be sent in ${s} seconds.`,
    code_too_many: (m) => `Too many codes were asked for this address. Try again in ${m} minutes.`,
    code_send_failed: "We could not send a code right now. Try again in a moment.",
    code_missing: "Enter the 6-digit code from the e-mail.",
    code_wrong: "That code is not right. Check the e-mail and try again.",
    code_spent: "That code no longer works. Ask for a new one.",
    ticket_expired: "This step took too long. Ask for a new code.",
    account_blocked: "This account cannot sign in right now. Contact us.",
    invite_invalid: "This invitation link no longer works. Create your profile instead.",
    failed: "We could not sign you in. Try again.",
    unavailable: "Sign-in is not available right now. Try again in a moment.",
    invalid_request: "Something went wrong. Reload the page and try again.",
    // why the create form is shown after a code
    gate_missing: "There is no profile for this e-mail yet. Answer the questions below to create one: your e-mail is already confirmed.",
    gate_expired: "The link you opened has expired: a link works for 7 days. We can make a new one for this e-mail.",
    gate_used: "The link you opened was already used. We can make a new one for this e-mail.",
    gate_invalid: "The link you opened does not work. Answer the questions below to create your profile: your e-mail is already confirmed.",
    gate_not_renewable: "That link cannot be renewed. Answer the questions below to create your profile.",
    // creating the profile
    invalid_birth_date: "Check your date of birth.",
    invalid_citizenship: "Choose your answer about citizenship.",
    consent_required: "Tick the consent to continue.",
    page_old: "This page is out of date. Reload it and try again.",
    citizenship: "At this time, ArbeidMatch accepts candidate profiles only from EU/EEA citizens and holders of a Norwegian work permit.",
    too_soon: (s) => `You can send another request in ${s} seconds.`,
    too_many_requests: "Too many requests for this e-mail or this network. Try again in an hour.",
    address_refused: "We could not send the link to that address. Check it and try again.",
    letter_failed: "We could not send the e-mail with your link. Try again.",
    mail_unavailable: "E-mail cannot be sent right now. Try again in a few minutes.",
    gate_unavailable: "We could not create your link right now. Try again in a few minutes.",
    general: "Something went wrong. Please try again.",
  },
  no: {
    access_denied: "Innloggingen ble avbrutt, eller lenken er utløpt.",
    no_candidate_profile: "Det finnes ingen kandidatprofil for denne e-posten. Bruk e-posten rekruttereren din har registrert.",
    recruiter_account: "Denne e-posten hører til en teamkonto. Bruk innloggingen for teamet.",
    portal_linked_other: "Denne profilen er allerede koblet til en annen innlogging. Kontakt oss, så ordner vi det.",
    profile_needed: "Opprett profilen din med en kode på e-post, og fortsett deretter.",
    under_age: "Du må være 18 år eller eldre for å opprette en profil.",
    gate_needed: "Opprett profilen din først.",
    gate_other_email: "Bruk e-postadressen lenken ble sendt til.",
    bootstrap_failed: "Innloggingen kunne ikke fullføres. Prøv igjen eller kontakt kundestøtte.",
    link_invalid: "Denne innloggingslenken er utløpt eller allerede brukt. Logg inn med en kode i stedet.",
    handover_failed: "Innloggingen kunne ikke fullføres. Be om en ny kode og prøv igjen.",
    session_expired: "Økten din er utløpt. Logg inn på nytt.",
    too_many_attempts: "For mange forsøk. Vent noen minutter og prøv igjen.",
    invalid_email: "Skriv inn en gyldig e-postadresse.",
    email_no_mail: "Denne e-postadressen kan ikke motta e-post. Sjekk den og prøv igjen.",
    code_too_soon: (s) => `En ny kode kan sendes om ${s} sekunder.`,
    code_too_many: (m) => `Det er bedt om for mange koder for denne adressen. Prøv igjen om ${m} minutter.`,
    code_send_failed: "Vi kunne ikke sende en kode akkurat nå. Prøv igjen om litt.",
    code_missing: "Skriv inn den sekssifrede koden fra e-posten.",
    code_wrong: "Koden er feil. Sjekk e-posten og prøv igjen.",
    code_spent: "Koden virker ikke lenger. Be om en ny.",
    ticket_expired: "Dette steget tok for lang tid. Be om en ny kode.",
    account_blocked: "Denne kontoen kan ikke logge inn akkurat nå. Kontakt oss.",
    invite_invalid: "Denne invitasjonslenken virker ikke lenger. Opprett profilen din i stedet.",
    failed: "Vi kunne ikke logge deg inn. Prøv igjen.",
    unavailable: "Innloggingen er ikke tilgjengelig akkurat nå. Prøv igjen om litt.",
    invalid_request: "Noe gikk galt. Last inn siden på nytt og prøv igjen.",
    gate_missing: "Det finnes ingen profil for denne e-posten ennå. Svar på spørsmålene nedenfor for å opprette en: e-posten din er allerede bekreftet.",
    gate_expired: "Lenken du åpnet, er utløpt: en lenke virker i 7 dager. Vi kan lage en ny for denne e-posten.",
    gate_used: "Lenken du åpnet, er allerede brukt. Vi kan lage en ny for denne e-posten.",
    gate_invalid: "Lenken du åpnet, virker ikke. Svar på spørsmålene nedenfor for å opprette profilen din: e-posten din er allerede bekreftet.",
    gate_not_renewable: "Den lenken kan ikke fornyes. Svar på spørsmålene nedenfor for å opprette profilen din.",
    invalid_birth_date: "Sjekk fødselsdatoen din.",
    invalid_citizenship: "Velg svaret ditt om statsborgerskap.",
    consent_required: "Kryss av for samtykket for å fortsette.",
    page_old: "Denne siden er utdatert. Last den inn på nytt og prøv igjen.",
    citizenship: "Foreløpig tar ArbeidMatch bare imot kandidatprofiler fra EU/EØS-borgere og personer med norsk arbeidstillatelse.",
    too_soon: (s) => `Du kan sende en ny forespørsel om ${s} sekunder.`,
    too_many_requests: "For mange forespørsler for denne e-posten eller dette nettverket. Prøv igjen om en time.",
    address_refused: "Vi kunne ikke sende lenken til den adressen. Sjekk den og prøv igjen.",
    letter_failed: "Vi kunne ikke sende e-posten med lenken din. Prøv igjen.",
    mail_unavailable: "E-post kan ikke sendes akkurat nå. Prøv igjen om noen minutter.",
    gate_unavailable: "Vi kunne ikke lage lenken din akkurat nå. Prøv igjen om noen minutter.",
    general: "Noe gikk galt. Prøv igjen.",
  },
};

/** Whether the table has a sentence for this code (the routes check what they pass on). */
export function knownRefusal(code: unknown): code is string {
  return typeof code === "string" && Object.prototype.hasOwnProperty.call(REFUSALS.en, code);
}

/** Every code the table says; the tests check both languages hold each one. */
export const REFUSAL_CODES = Object.keys(REFUSALS.en);

/**
 * The sentence for a refusal code. `n` fills a wait: seconds for the two
 * per-minute waits, minutes for code_too_many.
 */
export function refusalText(code: unknown, lang: LoginLang, n?: number): string {
  const entry = knownRefusal(code) ? REFUSALS[lang][code] : REFUSALS[lang].general;
  return typeof entry === "function" ? entry(Math.max(1, Math.ceil(Number(n) || 0))) : entry;
}

/** The line an address-bar error shows; RecOS's own redirects name these. */
export function errorText(code: string, lang: LoginLang): string | null {
  return code ? refusalText(code, lang) : null;
}

/** The code RecOS's answer means, when it did not carry one the page knows. */
export function codeForAnswer(status: number, answer: Record<string, unknown>): string | null {
  if (status >= 200 && status < 300) return null;
  if (knownRefusal(answer.code)) return answer.code;
  if (status === 429) return "too_many_attempts";
  if (answer.gate_needed === true) return "gate_needed";
  if (status === 400 || status === 403 || status === 404) return "unavailable";
  return "failed";
}
