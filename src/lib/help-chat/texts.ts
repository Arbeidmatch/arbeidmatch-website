import type { ChatLang } from "./language";

/**
 * ORDER 1287: the prepared sentences of the Help chat, in the five languages it answers in (DO 5).
 *
 * Every sentence says only what arbeidmatch.no publishes. A fact from the advert is put into a sentence here,
 * never translated by a service: when the advert's own words are English, they stay English inside the sentence.
 * His words of 23 December 2026 decide three of them: "Send us a message. fara a person answers", the language
 * rule for applications, and the one line for questions that have nothing to do with our jobs.
 */

export type ChatTexts = {
  offTopic: string;
  notOnSite: string;
  agreedPerJob: string;
  contact: string;
  /** Shown above an answer whose published text exists only in English. */
  englishOnly: string;
  greeting: string;
  langRule: string;
  advertNorwegian: string;
  advertEnglishWorks: string;
  staffing: string;
  recruitment: string;
  market: string;
  employerUnknown: string;
  salary: (pay: string) => string;
  salaryNone: string;
  salaryAgreed: string;
  housing: (fact: string) => string;
  housingNone: string;
  travel: (fact: string) => string;
  travelNone: string;
  hours: (fact: string) => string;
  where: (place: string) => string;
  start: (fact: string) => string;
  contract: (fact: string) => string;
  applyOwn: string;
  applyMarket: string;
  applyMarketUsOnly: string;
  family: string;
  seeAdvert: string;
  howItWorks: string;
  faqLink: string;
  guidesLink: string;
  salaryPages: string;
  forCandidates: string;
  rateLimited: string;
};

/** Said in English when the visitor writes in a language we have no prepared texts in. */
export const ENGLISH_FALLBACK_NOTE = "I have no prepared answers in your language yet, so I answer in English.";

export const CHAT_TEXTS: Record<ChatLang, ChatTexts> = {
  en: {
    offTopic: "I answer only questions about our jobs, applying and working in Norway with us.",
    notOnSite: "That is not on the site. Send us a message.",
    agreedPerJob: "That is agreed for each job and is not on the site. Send us a message.",
    contact: "Contact us",
    englishOnly: "",
    greeting: "Ask me about this job: the salary, housing, languages, who employs you or how to apply.",
    langRule: "Applications need English, Norwegian, Danish or Swedish, unless the advert explicitly asks for another European language.",
    advertNorwegian: "This advert asks for Norwegian.",
    advertEnglishWorks: "This advert says English works.",
    staffing: "This is a staffing job: ArbeidMatch employs you and places you with our client.",
    recruitment: "This is a recruitment job: we present you to our client, and the client employs you.",
    market: "This is an advert from another employer. Apply directly to them, or press Check fit and Recommend me to apply through us.",
    employerUnknown: "The advert does not say yet who employs you. Send us a message.",
    salary: (pay) => `The advert gives ${pay}.`,
    salaryNone: "The advert gives no salary. We present the conditions before any employment.",
    salaryAgreed: "The advert gives no salary. It says the salary is agreed with the employer.",
    housing: (fact) => `On housing, the advert says: ${fact}.`,
    housingNone: "The advert says nothing about housing.",
    travel: (fact) => `On travel, the advert says: ${fact}.`,
    travelNone: "The advert says nothing about travel.",
    hours: (fact) => `Working hours in the advert: ${fact}.`,
    where: (place) => `The job is in ${place}.`,
    start: (fact) => `The advert gives the start as: ${fact}.`,
    contract: (fact) => `Contract in the advert: ${fact}.`,
    applyOwn: "Press Apply at the bottom of the page. No profile yet? Create one, fill it in and send your application.",
    applyMarket: "Apply directly to the employer with Apply at the bottom of the page, or press Check fit and then Recommend me to apply through us.",
    applyMarketUsOnly: "Press Check fit at the bottom of the page and then Recommend me to apply through us.",
    family:
      "The site does not say this directly. If your partner also works in a trade, each of you creates a profile, and we present you for the right jobs. Family benefits in Norway are decided by NAV.",
    seeAdvert: "See it in the advert",
    howItWorks: "Read How it works",
    faqLink: "Questions and answers",
    guidesLink: "Life in Norway guides",
    salaryPages: "Salary pages",
    forCandidates: "For candidates",
    rateLimited: "You have asked many questions in a short time. Wait a minute and ask again.",
  },
  no: {
    offTopic: "Jeg svarer bare på spørsmål om jobbene våre, om å søke og om å jobbe i Norge gjennom oss.",
    notOnSite: "Det står ikke på nettstedet. Send oss en melding.",
    agreedPerJob: "Det avtales for hver jobb og står ikke på nettstedet. Send oss en melding.",
    contact: "Kontakt oss",
    englishOnly: "Dette svaret er publisert bare på engelsk.",
    greeting: "Spør meg om denne jobben: lønn, bolig, språk, hvem som ansetter deg eller hvordan du søker.",
    langRule: "Søknader krever engelsk, norsk, dansk eller svensk, med mindre annonsen uttrykkelig ber om et annet europeisk språk.",
    advertNorwegian: "Denne annonsen krever norsk.",
    advertEnglishWorks: "Denne annonsen sier at engelsk fungerer.",
    staffing: "Dette er en bemanningsjobb: ArbeidMatch ansetter deg og leier deg ut til kunden vår.",
    recruitment: "Dette er en rekrutteringsjobb: vi presenterer deg for kunden vår, og kunden ansetter deg.",
    market: "Dette er en annonse fra en annen arbeidsgiver. Søk direkte hos dem, eller trykk Check fit og Recommend me for å søke gjennom oss.",
    employerUnknown: "Annonsen sier ennå ikke hvem som ansetter deg. Send oss en melding.",
    salary: (pay) => `Annonsen oppgir ${pay}.`,
    salaryNone: "Annonsen oppgir ingen lønn. Vi presenterer vilkårene før en eventuell ansettelse.",
    salaryAgreed: "Annonsen oppgir ingen lønn. Den sier at lønnen avtales med arbeidsgiveren.",
    housing: (fact) => `Om bolig sier annonsen: ${fact}.`,
    housingNone: "Annonsen sier ingenting om bolig.",
    travel: (fact) => `Om reise sier annonsen: ${fact}.`,
    travelNone: "Annonsen sier ingenting om reise.",
    hours: (fact) => `Arbeidstid i annonsen: ${fact}.`,
    where: (place) => `Jobben er i ${place}.`,
    start: (fact) => `Annonsen oppgir oppstart: ${fact}.`,
    contract: (fact) => `Kontrakt i annonsen: ${fact}.`,
    applyOwn: "Trykk Apply nederst på siden. Har du ikke profil ennå? Lag en, fyll den ut og send søknaden.",
    applyMarket: "Søk direkte hos arbeidsgiveren med Apply nederst på siden, eller trykk Check fit og deretter Recommend me for å søke gjennom oss.",
    applyMarketUsOnly: "Trykk Check fit nederst på siden og deretter Recommend me for å søke gjennom oss.",
    family:
      "Nettstedet sier ikke dette direkte. Hvis partneren din også jobber i et fag, lager hver av dere en profil, og vi presenterer dere for de riktige jobbene. Familieytelser i Norge avgjøres av NAV.",
    seeAdvert: "Se det i annonsen",
    howItWorks: "Les hvordan det fungerer",
    faqLink: "Spørsmål og svar",
    guidesLink: "Guider om livet i Norge",
    salaryPages: "Lønnssider",
    forCandidates: "For kandidater",
    rateLimited: "Du har stilt mange spørsmål på kort tid. Vent et minutt og spør igjen.",
  },
  ro: {
    offTopic: "Răspund doar la întrebări despre joburile noastre, despre aplicare și despre munca în Norvegia prin noi.",
    notOnSite: "Asta nu este pe site. Trimite-ne un mesaj.",
    agreedPerJob: "Asta se stabilește pentru fiecare job și nu este pe site. Trimite-ne un mesaj.",
    contact: "Contactează-ne",
    englishOnly: "Acest răspuns este publicat doar în engleză.",
    greeting: "Întreabă-mă despre acest job: salariul, cazarea, limbile, cine te angajează sau cum aplici.",
    langRule: "Prin noi aplici doar dacă vorbești engleză, norvegiană, daneză sau suedeză, cu excepția cazului în care anunțul cere explicit altă limbă europeană.",
    advertNorwegian: "Acest anunț cere norvegiană.",
    advertEnglishWorks: "Acest anunț spune că engleza este suficientă.",
    staffing: "Acesta este un job de bemanning: ArbeidMatch te angajează și te plasează la clientul nostru.",
    recruitment: "Acesta este un job de recrutare: te prezentăm clientului nostru, iar clientul te angajează.",
    market: "Acesta este anunțul altui angajator. Aplică direct la el sau apasă Check fit și Recommend me ca să aplici prin noi.",
    employerUnknown: "Anunțul nu spune încă cine te angajează. Trimite-ne un mesaj.",
    salary: (pay) => `Anunțul oferă ${pay}.`,
    salaryNone: "Anunțul nu dă un salariu. Prezentăm condițiile înainte de orice angajare.",
    salaryAgreed: "Anunțul nu dă un salariu. Spune că salariul se stabilește cu angajatorul.",
    housing: (fact) => `Despre cazare, anunțul spune: ${fact}.`,
    housingNone: "Anunțul nu spune nimic despre cazare.",
    travel: (fact) => `Despre drum, anunțul spune: ${fact}.`,
    travelNone: "Anunțul nu spune nimic despre drum.",
    hours: (fact) => `Programul din anunț: ${fact}.`,
    where: (place) => `Jobul este în ${place}.`,
    start: (fact) => `Anunțul dă începerea: ${fact}.`,
    contract: (fact) => `Contractul din anunț: ${fact}.`,
    applyOwn: "Apasă Apply jos pe pagină. Nu ai încă profil? Creează unul, completează-l și trimite aplicarea.",
    applyMarket: "Aplică direct la angajator cu Apply jos pe pagină, sau apasă Check fit și apoi Recommend me ca să aplici prin noi.",
    applyMarketUsOnly: "Apasă Check fit jos pe pagină și apoi Recommend me ca să aplici prin noi.",
    family:
      "Site-ul nu spune asta direct. Dacă partenerul tău lucrează și el într-o meserie, fiecare își creează un profil, iar noi vă prezentăm pentru joburile potrivite. Ajutoarele pentru familie în Norvegia sunt decise de NAV.",
    seeAdvert: "Vezi în anunț",
    howItWorks: "Citește cum funcționează",
    faqLink: "Întrebări și răspunsuri",
    guidesLink: "Ghiduri despre viața în Norvegia",
    salaryPages: "Paginile de salarii",
    forCandidates: "Pentru candidați",
    rateLimited: "Ai pus multe întrebări într-un timp scurt. Așteaptă un minut și întreabă din nou.",
  },
  pl: {
    offTopic: "Odpowiadam tylko na pytania o nasze oferty pracy, o aplikowanie i o pracę w Norwegii przez nas.",
    notOnSite: "Tego nie ma na stronie. Wyślij nam wiadomość.",
    agreedPerJob: "To ustala się dla każdej oferty i nie ma tego na stronie. Wyślij nam wiadomość.",
    contact: "Skontaktuj się z nami",
    englishOnly: "Ta odpowiedź jest opublikowana tylko po angielsku.",
    greeting: "Zapytaj mnie o tę ofertę: wynagrodzenie, zakwaterowanie, języki, kto cię zatrudnia albo jak aplikować.",
    langRule: "Aplikacje wymagają znajomości angielskiego, norweskiego, duńskiego lub szwedzkiego, chyba że ogłoszenie wyraźnie prosi o inny język europejski.",
    advertNorwegian: "To ogłoszenie wymaga norweskiego.",
    advertEnglishWorks: "To ogłoszenie mówi, że angielski wystarczy.",
    staffing: "To praca w ramach bemanning: ArbeidMatch cię zatrudnia i kieruje do naszego klienta.",
    recruitment: "To praca rekrutacyjna: przedstawiamy cię naszemu klientowi, a klient cię zatrudnia.",
    market: "To ogłoszenie innego pracodawcy. Aplikuj bezpośrednio u niego albo naciśnij Check fit i Recommend me, aby aplikować przez nas.",
    employerUnknown: "Ogłoszenie nie mówi jeszcze, kto cię zatrudnia. Wyślij nam wiadomość.",
    salary: (pay) => `Ogłoszenie podaje ${pay}.`,
    salaryNone: "Ogłoszenie nie podaje wynagrodzenia. Warunki przedstawiamy przed zatrudnieniem.",
    salaryAgreed: "Ogłoszenie nie podaje wynagrodzenia. Mówi, że wynagrodzenie ustala się z pracodawcą.",
    housing: (fact) => `O zakwaterowaniu ogłoszenie mówi: ${fact}.`,
    housingNone: "Ogłoszenie nic nie mówi o zakwaterowaniu.",
    travel: (fact) => `O podróży ogłoszenie mówi: ${fact}.`,
    travelNone: "Ogłoszenie nic nie mówi o podróży.",
    hours: (fact) => `Godziny pracy w ogłoszeniu: ${fact}.`,
    where: (place) => `Praca jest w ${place}.`,
    start: (fact) => `Ogłoszenie podaje rozpoczęcie: ${fact}.`,
    contract: (fact) => `Umowa w ogłoszeniu: ${fact}.`,
    applyOwn: "Naciśnij Apply na dole strony. Nie masz jeszcze profilu? Utwórz go, uzupełnij i wyślij aplikację.",
    applyMarket: "Aplikuj bezpośrednio u pracodawcy przyciskiem Apply na dole strony albo naciśnij Check fit, a potem Recommend me, aby aplikować przez nas.",
    applyMarketUsOnly: "Naciśnij Check fit na dole strony, a potem Recommend me, aby aplikować przez nas.",
    family:
      "Strona nie mówi o tym wprost. Jeśli twój partner też pracuje w zawodzie, każde z was tworzy swój profil, a my przedstawiamy was do odpowiednich ofert. O świadczeniach rodzinnych w Norwegii decyduje NAV.",
    seeAdvert: "Zobacz w ogłoszeniu",
    howItWorks: "Przeczytaj, jak to działa",
    faqLink: "Pytania i odpowiedzi",
    guidesLink: "Poradniki o życiu w Norwegii",
    salaryPages: "Strony z wynagrodzeniami",
    forCandidates: "Dla kandydatów",
    rateLimited: "Zadajesz wiele pytań w krótkim czasie. Poczekaj minutę i zapytaj ponownie.",
  },
  lt: {
    offTopic: "Atsakau tik į klausimus apie mūsų darbo pasiūlymus, kaip kreiptis ir apie darbą Norvegijoje per mus.",
    notOnSite: "To svetainėje nėra. Parašykite mums žinutę.",
    agreedPerJob: "Tai sutariama dėl kiekvieno darbo ir svetainėje to nėra. Parašykite mums žinutę.",
    contact: "Susisiekite su mumis",
    englishOnly: "Šis atsakymas paskelbtas tik anglų kalba.",
    greeting: "Klauskite apie šį darbą: atlyginimą, apgyvendinimą, kalbas, kas jus įdarbina arba kaip kreiptis.",
    langRule: "Kreiptis galima mokant anglų, norvegų, danų arba švedų kalbą, nebent skelbime aiškiai prašoma kitos Europos kalbos.",
    advertNorwegian: "Šiame skelbime reikalaujama norvegų kalbos.",
    advertEnglishWorks: "Šiame skelbime nurodyta, kad pakanka anglų kalbos.",
    staffing: "Tai bemanning darbas: ArbeidMatch jus įdarbina ir siunčia dirbti pas mūsų klientą.",
    recruitment: "Tai įdarbinimo darbas: mes pristatome jus savo klientui, o klientas jus įdarbina.",
    market: "Tai kito darbdavio skelbimas. Kreipkitės tiesiogiai į jį arba paspauskite Check fit ir Recommend me, kad kreiptumėtės per mus.",
    employerUnknown: "Skelbime dar nenurodyta, kas jus įdarbins. Parašykite mums žinutę.",
    salary: (pay) => `Skelbime nurodyta ${pay}.`,
    salaryNone: "Skelbime atlyginimas nenurodytas. Sąlygas pristatome prieš bet kokį įdarbinimą.",
    salaryAgreed: "Skelbime atlyginimas nenurodytas. Jame sakoma, kad atlyginimas sutariamas su darbdaviu.",
    housing: (fact) => `Apie apgyvendinimą skelbime sakoma: ${fact}.`,
    housingNone: "Skelbime nieko nesakoma apie apgyvendinimą.",
    travel: (fact) => `Apie kelionę skelbime sakoma: ${fact}.`,
    travelNone: "Skelbime nieko nesakoma apie kelionę.",
    hours: (fact) => `Darbo laikas skelbime: ${fact}.`,
    where: (place) => `Darbo vieta: ${place}.`,
    start: (fact) => `Skelbime nurodyta pradžia: ${fact}.`,
    contract: (fact) => `Sutartis skelbime: ${fact}.`,
    applyOwn: "Paspauskite Apply puslapio apačioje. Dar neturite profilio? Susikurkite jį, užpildykite ir išsiųskite paraišką.",
    applyMarket: "Kreipkitės tiesiogiai į darbdavį mygtuku Apply puslapio apačioje arba paspauskite Check fit, tada Recommend me, kad kreiptumėtės per mus.",
    applyMarketUsOnly: "Paspauskite Check fit puslapio apačioje, tada Recommend me, kad kreiptumėtės per mus.",
    family:
      "Svetainėje to tiesiogiai nesakoma. Jei jūsų partneris taip pat dirba pagal profesiją, kiekvienas susikuria savo profilį, o mes pristatome jus tinkamiems darbams. Dėl šeimos išmokų Norvegijoje sprendžia NAV.",
    seeAdvert: "Žiūrėti skelbime",
    howItWorks: "Skaityti, kaip tai veikia",
    faqLink: "Klausimai ir atsakymai",
    guidesLink: "Gidai apie gyvenimą Norvegijoje",
    salaryPages: "Atlyginimų puslapiai",
    forCandidates: "Kandidatams",
    rateLimited: "Per trumpą laiką uždavėte daug klausimų. Palaukite minutę ir klauskite vėl.",
  },
};
