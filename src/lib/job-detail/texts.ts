/**
 * ORDER 1285: the words of the job detail page that are new with the approved mockup of 23 December 2026.
 * Our job pages speak English (with the advert's Norwegian half one press away); a market page speaks the
 * language its advert is shown in (en, no or ro), so the market words come in all three.
 */

export type JdLang = "en" | "no" | "ro";

export const OWN_HOW_STEPS = {
  staffing: {
    en: [
      "Press Apply.",
      "No profile yet? Create one.",
      "Fill in your profile and send your application.",
      "We read every application and contact those who fit the job.",
      "We arrange an interview.",
      "If you are chosen, you receive a job offer.",
      "We send you the employment contract.",
      "We send you the arrival details and you confirm them.",
      "You start work.",
    ],
    no: [
      "Trykk på Apply.",
      "Har du ingen profil ennå? Lag en.",
      "Fyll ut profilen din og send søknaden.",
      "Vi leser alle søknadene og kontakter dem som passer til jobben.",
      "Vi avtaler et intervju.",
      "Blir du valgt, får du et jobbtilbud.",
      "Vi sender deg arbeidskontrakten.",
      "Vi sender deg detaljene for ankomsten, og du bekrefter dem.",
      "Du starter i jobben.",
    ],
  },
  recruitment: {
    en: [
      "Press Apply.",
      "No profile yet? Create one.",
      "Fill in your profile and send your application.",
      "We check your profile and your references.",
      "We present your profile to our client without your name or contact details.",
      "If the client is interested, we arrange an interview with them.",
      "The employer sends you a job offer and the employment contract.",
      "We help you with the details of your arrival.",
      "You start work.",
    ],
    no: [
      "Trykk på Apply.",
      "Har du ingen profil ennå? Lag en.",
      "Fyll ut profilen din og send søknaden.",
      "Vi sjekker profilen din og referansene dine.",
      "Vi presenterer profilen din for kunden vår uten navn eller kontaktopplysninger.",
      "Hvis kunden er interessert, avtaler vi et intervju med dem.",
      "Arbeidsgiveren sender deg et jobbtilbud og arbeidskontrakten.",
      "Vi hjelper deg med detaljene for ankomsten din.",
      "Du starter i jobben.",
    ],
  },
} as const;

export const MARKET_HOW = {
  en: {
    direct: "Apply directly to the employer",
    directSteps: ["Press Apply at the employer.", "Follow the employer's original advert on how to apply.", "The interview, the job offer and the contract come from the employer."],
    us: "Apply through us",
    usSteps: ["Press Check fit.", "Answer the questions. We show what fits and what is missing.", "Add what is missing, if anything.", "Press Recommend me.", "We contact you with the next steps."],
  },
  no: {
    direct: "Søk direkte hos arbeidsgiveren",
    directSteps: ["Trykk på Søk hos arbeidsgiveren.", "Følg arbeidsgiverens egen annonse for hvordan du søker.", "Intervjuet, jobbtilbudet og kontrakten kommer fra arbeidsgiveren."],
    us: "Søk gjennom oss",
    usSteps: ["Trykk på Sjekk om jeg passer.", "Svar på spørsmålene. Vi viser hva som passer og hva som mangler.", "Legg til det som mangler, hvis noe.", "Trykk på Anbefal meg.", "Vi kontakter deg med de neste stegene."],
  },
  ro: {
    direct: "Aplici direct la angajator",
    directSteps: ["Apeși Aplică la angajator.", "Urmezi anunțul original al angajatorului despre cum aplici.", "Interviul, oferta de muncă și contractul vin de la angajator."],
    us: "Aplici prin noi",
    usSteps: ["Apeși Verifică dacă mă potrivesc.", "Răspunzi la întrebări. Îți arătăm ce se potrivește și ce lipsește.", "Adaugi ce lipsește, dacă e cazul.", "Apeși Recomandă-mă.", "Te contactăm cu pașii următori."],
  },
} as const;

export const JD_TEXTS = {
  en: {
    viewMore: "View more",
    viewLess: "View less",
    loadFailed: "The rest of the advert could not be loaded. Press View more to try again.",
    howItWorks: "How it works",
    whereTitle: "Where the job is",
    openMap: "Open in maps",
    mapNote: "The pin marks the place named in the advert.",
    mapAlt: (place: string) => `Map of ${place} with a pin on the town`,
    jobDetails: "Job details",
    aboutPosition: "About the position",
    notSpecified: "Not specified in the advert",
    seeOnMap: "See on the map",
    alerts: "Get job alerts",
    alertsLabel: "Get job alerts by e-mail",
    back: "Back",
    backLabel: "Back to open jobs",
    helpChat: "Help chat",
  },
  no: {
    viewMore: "Vis mer",
    viewLess: "Vis mindre",
    loadFailed: "Resten av annonsen kunne ikke lastes. Trykk på Vis mer for å prøve igjen.",
    howItWorks: "Slik går det til",
    whereTitle: "Hvor jobben er",
    openMap: "Åpne i kart",
    mapNote: "Nålen viser stedet annonsen nevner.",
    mapAlt: (place: string) => `Kart over ${place} med en nål på stedet`,
    jobDetails: "Om jobben",
    aboutPosition: "Om stillingen",
    notSpecified: "Ikke oppgitt i annonsen",
    seeOnMap: "Se på kartet",
    alerts: "Få jobbvarsler",
    alertsLabel: "Få jobbvarsler på e-post",
    back: "Tilbake",
    backLabel: "Tilbake til ledige jobber",
    helpChat: "Hjelp-chat",
  },
  ro: {
    viewMore: "Vezi mai mult",
    viewLess: "Vezi mai puțin",
    loadFailed: "Restul anunțului nu s-a putut încărca. Apasă Vezi mai mult ca să încerci din nou.",
    howItWorks: "Cum funcționează",
    whereTitle: "Unde este jobul",
    openMap: "Deschide în hărți",
    mapNote: "Acul arată locul numit în anunț.",
    mapAlt: (place: string) => `Harta ${place} cu un ac pe localitate`,
    jobDetails: "Detaliile jobului",
    aboutPosition: "Despre post",
    notSpecified: "Nu este specificat în anunț",
    seeOnMap: "Vezi pe hartă",
    alerts: "Alerte de joburi",
    alertsLabel: "Primește alerte de joburi pe e-mail",
    back: "Înapoi",
    backLabel: "Înapoi la joburi",
    helpChat: "Chat de ajutor",
  },
} as const;

export function jdTexts(lang: string | null | undefined) {
  return lang === "no" ? JD_TEXTS.no : lang === "ro" ? JD_TEXTS.ro : JD_TEXTS.en;
}
