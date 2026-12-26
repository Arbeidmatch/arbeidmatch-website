/**
 * The firm's guide to writing an advert with its own AI assistant (his ask,
 * 20 December 2026: "fa-mi un ghid pentru clienti" and "pune-l pe site in toate
 * limbile"), in the four languages of the advert form. The button and screen
 * names are the form's own words in each language.
 */
export type GuideLang = "no" | "en" | "se" | "dk";

export const GUIDE_LANGS: { code: GuideLang; label: string }[] = [
  { code: "no", label: "Norsk" },
  { code: "en", label: "English" },
  { code: "se", label: "Svenska" },
  { code: "dk", label: "Dansk" },
];

export function guideLang(raw: unknown): GuideLang {
  return raw === "en" || raw === "se" || raw === "dk" ? raw : "no";
}

type Step = [title: string, text: string];

export type GuideText = {
  htmlLang: string;
  nav: string;
  title: string;
  lead: string;
  facts: [string, string][];
  phone: { eu: string; q: string; ai: string; aiText: string; countries: string[] };
  links: string[];
  s1: { title: string; sub: string; steps: Step[]; copy: string; copied: string; copyFail: string };
  s2: { title: string; sub: string; steps: Step[]; example: string; exampleNote: string };
  s3: { title: string; sub: string; steps: Step[] };
  after: { title: string; sub: string; items: Step[] };
  safe: { title: string; sub: string; items: Step[] };
  start: string;
};

export const GUIDE: Record<GuideLang, GuideText> = {
  no: {
    htmlLang: "nb",
    nav: "Språk",
    title: "Skriv stillingsannonsen med deres egen AI",
    lead: "Dere forteller om jobben med egne ord. Assistenten deres fyller ut annonsen hos ArbeidMatch, og dere leser den og sender den selv. Assistenten kan aldri publisere noe.",
    facts: [["Ca. 3 minutter", " i stedet for 20"], ["", "Claude, ChatGPT, Copilot eller en annen assistent"], ["", "Ingen ekstra kostnad hos oss"]],
    phone: { eu: "EU/EØS", q: "Hvilket land rekrutterer dere til?", ai: "La AI-en deres skrive annonsen", aiText: "Fortell om jobben med egne ord. Skjemaet fylles ut av seg selv.", countries: ["Norge", "Sverige", "Danmark"] },
    links: ["1. Koble til", "2. Skriv annonsen", "3. Send til kontroll", "Etterpå", "Trygt for dere"],
    s1: {
      title: "1. Koble til assistenten, én gang",
      sub: "Dette gjør dere bare første gang. Etterpå husker assistenten koblingen.",
      steps: [
        ["Åpne annonseskjemaet", "Gå til arbeidmatch.no/annonse/skriv og trykk «La AI-en deres skrive annonsen»."],
        ["Velg assistenten deres", "Claude, ChatGPT, Copilot eller «Annen assistent». Kopier adressen under."],
        ["Legg til adressen i assistenten", "Åpne assistentens innstillinger for koblinger (connectors, MCP) og legg til en ny kobling med adressen."],
        ["Logg inn", "Assistenten sender dere til oss. Logg inn med koden dere får på e-post, eller registrer firmaet hvis dere er nye."],
        ["Trykk «Tillat»", "På siden der assistenten ber om tilgang, trykker dere Tillat. Nå er assistenten koblet til firmaets konto."],
      ],
      copy: "Kopier adressen",
      copied: "Kopiert",
      copyFail: "Marker og kopier",
    },
    s2: {
      title: "2. Fortell om jobben, assistenten skriver",
      sub: "Skriv eller si det som dere ville sagt det til en kollega. Assistenten følger reglene våre og spør hvis noe mangler.",
      steps: [
        ["Fortell hva dere trenger", "Yrke, sted, lønn, arbeidstid, oppstart og krav som førerkort eller sertifikater."],
        ["Assistenten fyller ut", "Den finner riktig yrke og sted i våre lister og svarer på spørsmålene i skjemaet."],
        ["Teksten blir sjekket", "Krav som ikke er lov i en annonse, for eksempel kjønn eller alder, blir rettet før utkastet er ferdig."],
        ["Dere sier ja", "Assistenten viser dere utkastet og lagrer det først når dere har sagt ja. Det får et nummer, AM-xxxxxx."],
      ],
      example: "Skriv en stillingsannonse hos ArbeidMatch: vi trenger to tømrere i Drammen fra 1. mars, 230 kr timen, førerkort B.",
      exampleNote: "Eksempel på hva dere kan skrive.",
    },
    s3: {
      title: "3. Dere leser og sender til kontroll",
      sub: "Bare dere kan sende annonsen. Assistenten kan ikke publisere, sende eller kjøpe noe.",
      steps: [
        ["Åpne utkastet", "Utkastet ligger klart i skjemaet. Les det og endre det dere vil."],
        ["Velg pakke og send", "Velg hvor synlig annonsen skal være, og trykk «Send til kontroll»."],
        ["Vi kontrollerer", "Vi går gjennom annonsen og godkjenner den. Først da brukes en annonse fra pakken deres."],
      ],
    },
    after: {
      title: "Etterpå: spør assistenten",
      sub: "Når annonsen er ute, kan dere spørre assistenten i stedet for å lete selv.",
      items: [
        ["Visninger og klikk", "Hvor mange som har sett annonsen og trykket på søk, totalt og de siste 7 dagene."],
        ["Status og pris", "Om annonsen er til kontroll eller ute, og hva en ny annonse koster."],
        ["Be om kandidater", "Assistenten kan lagre et utkast til en forespørsel om rekruttering. Dere åpner det, leser det og sender det selv."],
        ["Min side", "Der ser dere hvilke assistenter som er koblet til, og kan koble dem fra med «Koble fra»."],
      ],
    },
    safe: {
      title: "Trygt for dere",
      sub: "Dere bestemmer hele veien.",
      items: [
        ["Bare utkast", "Assistenten lager og endrer utkast. Den kan ikke publisere, sende til kontroll eller kjøpe."],
        ["Bare deres firma", "Koblingen ser bare deres egne annonser, ingen andres."],
        ["Ingen ekstra kostnad", "Dere bruker deres eget AI-abonnement. Hos oss koster koblingen ingenting."],
        ["Koble fra når dere vil", "Ett trykk på Min side, så har assistenten ikke lenger tilgang. Tilgangen stopper også av seg selv etter 90 dager uten bruk."],
      ],
    },
    start: "Åpne annonseskjemaet",
  },
  en: {
    htmlLang: "en",
    nav: "Language",
    title: "Write your job advert with your own AI",
    lead: "You describe the job in your own words. Your assistant fills in the advert at ArbeidMatch, and you read it and send it yourselves. The assistant can never publish anything.",
    facts: [["About 3 minutes", " instead of 20"], ["", "Claude, ChatGPT, Copilot or another assistant"], ["", "No extra cost with us"]],
    phone: { eu: "EU/EEA", q: "Which country are you recruiting for?", ai: "Let your AI write the advert", aiText: "Describe the job in your own words. The form fills itself in.", countries: ["Norway", "Sweden", "Denmark"] },
    links: ["1. Connect", "2. Write the advert", "3. Send for review", "Afterwards", "Safe for you"],
    s1: {
      title: "1. Connect your assistant, once",
      sub: "You only do this the first time. After that the assistant remembers the connection.",
      steps: [
        ["Open the advert form", "Go to arbeidmatch.no/annonse/skriv and tap “Let your AI write the advert”."],
        ["Choose your assistant", "Claude, ChatGPT, Copilot or “Other assistant”. Copy the address below."],
        ["Add the address to your assistant", "Open your assistant's settings for connections (connectors, MCP) and add a new connection with the address."],
        ["Log in", "The assistant sends you to us. Log in with the code you get by e-mail, or register your company if you are new."],
        ["Tap “Allow”", "On the page where your assistant asks for access, tap Allow. Your assistant is now connected to your company's account."],
      ],
      copy: "Copy the address",
      copied: "Copied",
      copyFail: "Select and copy",
    },
    s2: {
      title: "2. Describe the job, the assistant writes",
      sub: "Write or say it the way you would tell a colleague. The assistant follows our rules and asks if something is missing.",
      steps: [
        ["Say what you need", "Job title, place, pay, working hours, start date and requirements such as a driving licence or certificates."],
        ["The assistant fills it in", "It finds the right job title and place in our lists and answers the questions in the form."],
        ["The text is checked", "Requirements that are not allowed in an advert, such as gender or age, are corrected before the draft is finished."],
        ["You say yes", "The assistant shows you the draft and saves it only after you have said yes. It gets a number, AM-xxxxxx."],
      ],
      example: "Write a job advert at ArbeidMatch: we need two carpenters in Drammen from 1 March, NOK 230 an hour, driving licence B.",
      exampleNote: "An example of what you can write.",
    },
    s3: {
      title: "3. You read it and send it for review",
      sub: "Only you can send the advert. The assistant cannot publish, send or buy anything.",
      steps: [
        ["Open the draft", "The draft is ready in the form. Read it and change whatever you like."],
        ["Choose a package and send", "Choose how visible the advert should be, and tap “Send for review”."],
        ["We review it", "We go through the advert and approve it. Only then is an advert taken from your package."],
      ],
    },
    after: {
      title: "Afterwards: ask the assistant",
      sub: "Once the advert is out, you can ask the assistant instead of looking it up yourselves.",
      items: [
        ["Views and clicks", "How many people have seen the advert and tapped apply, in total and over the last 7 days."],
        ["Status and price", "Whether the advert is in review or live, and what a new advert costs."],
        ["Ask for candidates", "The assistant can save a draft of a recruitment request. You open it, read it and send it yourselves."],
        ["My page", "There you see which assistants are connected, and can remove them with “Disconnect”."],
      ],
    },
    safe: {
      title: "Safe for you",
      sub: "You decide all the way.",
      items: [
        ["Only drafts", "The assistant creates and edits drafts. It cannot publish, send for review or buy."],
        ["Only your company", "The connection sees only your own adverts, nobody else's."],
        ["No extra cost", "You use your own AI subscription. The connection costs nothing with us."],
        ["Disconnect whenever you like", "One tap on My page and the assistant no longer has access. Access also stops by itself after 90 days without use."],
      ],
    },
    start: "Open the advert form",
  },
  se: {
    htmlLang: "sv",
    nav: "Språk",
    title: "Skriv platsannonsen med er egen AI",
    lead: "Ni berättar om jobbet med egna ord. Er assistent fyller i annonsen hos ArbeidMatch, och ni läser den och skickar den själva. Assistenten kan aldrig publicera något.",
    facts: [["Ca. 3 minuter", " i stället för 20"], ["", "Claude, ChatGPT, Copilot eller en annan assistent"], ["", "Ingen extra kostnad hos oss"]],
    phone: { eu: "EU/EES", q: "Vilket land rekryterar ni till?", ai: "Låt er AI skriva annonsen", aiText: "Berätta om jobbet med egna ord. Formuläret fylls i av sig självt.", countries: ["Norge", "Sverige", "Danmark"] },
    links: ["1. Koppla", "2. Skriv annonsen", "3. Skicka för granskning", "Efteråt", "Tryggt för er"],
    s1: {
      title: "1. Koppla er assistent, en gång",
      sub: "Det här gör ni bara första gången. Sedan kommer assistenten ihåg kopplingen.",
      steps: [
        ["Öppna annonsformuläret", "Gå till arbeidmatch.no/annonse/skriv och tryck på ”Låt er AI skriva annonsen”."],
        ["Välj er assistent", "Claude, ChatGPT, Copilot eller ”Annan assistent”. Kopiera adressen nedan."],
        ["Lägg till adressen i assistenten", "Öppna assistentens inställningar för kopplingar (connectors, MCP) och lägg till en ny koppling med adressen."],
        ["Logga in", "Assistenten skickar er till oss. Logga in med koden ni får via e-post, eller registrera företaget om ni är nya."],
        ["Tryck på ”Tillåt”", "På sidan där assistenten ber om åtkomst trycker ni på Tillåt. Nu är assistenten kopplad till företagets konto."],
      ],
      copy: "Kopiera adressen",
      copied: "Kopierad",
      copyFail: "Markera och kopiera",
    },
    s2: {
      title: "2. Berätta om jobbet, assistenten skriver",
      sub: "Skriv eller säg det som ni skulle säga det till en kollega. Assistenten följer våra regler och frågar om något saknas.",
      steps: [
        ["Berätta vad ni behöver", "Yrke, ort, lön, arbetstid, start och krav som körkort eller certifikat."],
        ["Assistenten fyller i", "Den hittar rätt yrke och ort i våra listor och svarar på frågorna i formuläret."],
        ["Texten kontrolleras", "Krav som inte är tillåtna i en annons, till exempel kön eller ålder, rättas innan utkastet är klart."],
        ["Ni säger ja", "Assistenten visar er utkastet och sparar det först när ni har sagt ja. Det får ett nummer, AM-xxxxxx."],
      ],
      example: "Skriv en platsannons hos ArbeidMatch: vi behöver två snickare i Drammen från 1 mars, 230 kr i timmen, körkort B.",
      exampleNote: "Exempel på vad ni kan skriva.",
    },
    s3: {
      title: "3. Ni läser och skickar för granskning",
      sub: "Bara ni kan skicka annonsen. Assistenten kan inte publicera, skicka eller köpa något.",
      steps: [
        ["Öppna utkastet", "Utkastet ligger klart i formuläret. Läs det och ändra det ni vill."],
        ["Välj paket och skicka", "Välj hur synlig annonsen ska vara och tryck på ”Skicka för granskning”."],
        ["Vi granskar", "Vi går igenom annonsen och godkänner den. Först då används en annons från ert paket."],
      ],
    },
    after: {
      title: "Efteråt: fråga assistenten",
      sub: "När annonsen är ute kan ni fråga assistenten i stället för att leta själva.",
      items: [
        ["Visningar och klick", "Hur många som har sett annonsen och tryckt på sök, totalt och de senaste 7 dagarna."],
        ["Status och pris", "Om annonsen granskas eller är ute, och vad en ny annons kostar."],
        ["Be om kandidater", "Assistenten kan spara ett utkast till en förfrågan om rekrytering. Ni öppnar det, läser det och skickar det själva."],
        ["Min sida", "Där ser ni vilka assistenter som är kopplade och kan koppla från dem med ”Koppla från”."],
      ],
    },
    safe: {
      title: "Tryggt för er",
      sub: "Ni bestämmer hela vägen.",
      items: [
        ["Bara utkast", "Assistenten skapar och ändrar utkast. Den kan inte publicera, skicka för granskning eller köpa."],
        ["Bara ert företag", "Kopplingen ser bara era egna annonser, ingen annans."],
        ["Ingen extra kostnad", "Ni använder ert eget AI-abonnemang. Hos oss kostar kopplingen ingenting."],
        ["Koppla från när ni vill", "Ett tryck på Min sida, så har assistenten inte längre åtkomst. Åtkomsten stoppar också av sig själv efter 90 dagar utan användning."],
      ],
    },
    start: "Öppna annonsformuläret",
  },
  dk: {
    htmlLang: "da",
    nav: "Sprog",
    title: "Skriv stillingsannoncen med jeres egen AI",
    lead: "I fortæller om jobbet med egne ord. Jeres assistent udfylder annoncen hos ArbeidMatch, og I læser den og sender den selv. Assistenten kan aldrig udgive noget.",
    facts: [["Ca. 3 minutter", " i stedet for 20"], ["", "Claude, ChatGPT, Copilot eller en anden assistent"], ["", "Ingen ekstra omkostninger hos os"]],
    phone: { eu: "EU/EØS", q: "Hvilket land rekrutterer I til?", ai: "Lad jeres AI skrive annoncen", aiText: "Fortæl om jobbet med egne ord. Formularen udfyldes af sig selv.", countries: ["Norge", "Sverige", "Danmark"] },
    links: ["1. Forbind", "2. Skriv annoncen", "3. Send til kontrol", "Bagefter", "Trygt for jer"],
    s1: {
      title: "1. Forbind jeres assistent, én gang",
      sub: "Det gør I kun første gang. Derefter husker assistenten forbindelsen.",
      steps: [
        ["Åbn annonceskemaet", "Gå til arbeidmatch.no/annonse/skriv, og tryk på »Lad jeres AI skrive annoncen«."],
        ["Vælg jeres assistent", "Claude, ChatGPT, Copilot eller »Anden assistent«. Kopiér adressen herunder."],
        ["Tilføj adressen i assistenten", "Åbn assistentens indstillinger for forbindelser (connectors, MCP), og tilføj en ny forbindelse med adressen."],
        ["Log ind", "Assistenten sender jer til os. Log ind med koden, I får på e-mail, eller registrer firmaet, hvis I er nye."],
        ["Tryk på »Tillad«", "På siden, hvor assistenten beder om adgang, trykker I på Tillad. Nu er assistenten forbundet til firmaets konto."],
      ],
      copy: "Kopiér adressen",
      copied: "Kopieret",
      copyFail: "Markér og kopiér",
    },
    s2: {
      title: "2. Fortæl om jobbet, assistenten skriver",
      sub: "Skriv eller sig det, som I ville sige det til en kollega. Assistenten følger vores regler og spørger, hvis noget mangler.",
      steps: [
        ["Fortæl, hvad I har brug for", "Stilling, sted, løn, arbejdstid, start og krav som kørekort eller certifikater."],
        ["Assistenten udfylder", "Den finder den rigtige stilling og det rigtige sted i vores lister og svarer på spørgsmålene i skemaet."],
        ["Teksten bliver tjekket", "Krav, der ikke er tilladt i en annonce, for eksempel køn eller alder, bliver rettet, før udkastet er færdigt."],
        ["I siger ja", "Assistenten viser jer udkastet og gemmer det først, når I har sagt ja. Det får et nummer, AM-xxxxxx."],
      ],
      example: "Skriv en stillingsannonce hos ArbeidMatch: vi har brug for to tømrere i Drammen fra 1. marts, 230 kr. i timen, kørekort B.",
      exampleNote: "Eksempel på, hvad I kan skrive.",
    },
    s3: {
      title: "3. I læser og sender til kontrol",
      sub: "Kun I kan sende annoncen. Assistenten kan ikke udgive, sende eller købe noget.",
      steps: [
        ["Åbn udkastet", "Udkastet ligger klar i skemaet. Læs det, og ret det, I vil."],
        ["Vælg pakke og send", "Vælg, hvor synlig annoncen skal være, og tryk på »Send til kontrol«."],
        ["Vi kontrollerer", "Vi gennemgår annoncen og godkender den. Først da bruges en annonce fra jeres pakke."],
      ],
    },
    after: {
      title: "Bagefter: spørg assistenten",
      sub: "Når annoncen er ude, kan I spørge assistenten i stedet for selv at lede.",
      items: [
        ["Visninger og klik", "Hvor mange der har set annoncen og trykket på ansøg, i alt og de seneste 7 dage."],
        ["Status og pris", "Om annoncen er til kontrol eller ude, og hvad en ny annonce koster."],
        ["Bed om kandidater", "Assistenten kan gemme et udkast til en forespørgsel om rekruttering. I åbner det, læser det og sender det selv."],
        ["Min side", "Der ser I, hvilke assistenter der er forbundet, og kan fjerne dem med »Afbryd«."],
      ],
    },
    safe: {
      title: "Trygt for jer",
      sub: "I bestemmer hele vejen.",
      items: [
        ["Kun udkast", "Assistenten laver og retter udkast. Den kan ikke udgive, sende til kontrol eller købe."],
        ["Kun jeres firma", "Forbindelsen ser kun jeres egne annoncer, ingen andres."],
        ["Ingen ekstra omkostninger", "I bruger jeres eget AI-abonnement. Hos os koster forbindelsen ingenting."],
        ["Afbryd, når I vil", "Ét tryk på Min side, så har assistenten ikke længere adgang. Adgangen stopper også af sig selv efter 90 dage uden brug."],
      ],
    },
    start: "Åbn annonceskemaet",
  },
};
