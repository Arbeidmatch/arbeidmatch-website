// Added to the form and the firm's panel by scripts/build-annonse-form.mjs (ORDER 1275).
// The message that opens in the firm's own assistant, in the language the page
// shows: the same text is shown in the AI sheet ("Meldingen som åpnes hos
// assistenten") and sent in the link that opens the assistant. With the
// ArbeidMatch connection the assistant saves the draft and it appears in the
// open form; without it the assistant gives the link «Åpne utkastet i skjemaet»
// (#utkast=) and the draft as one block the form reads in the browser.
(() => {
  const BLOCK = [
    "=== ARBEIDMATCH ===",
    "Land:",
    "Stillingstittel:",
    "Yrke:",
    "Arbeidssted:",
    "Ansettelse:",
    "Omfang:",
    "Antall stillinger:",
    "Oppstart:",
    "Lønn:",
    "Overskrift:",
    "Arbeidsoppgaver:",
    "Hvem vi ser etter:",
    "Vi tilbyr:",
    "Språk:",
    "Krav:",
    "Førerkort:",
    "Sertifikater:",
    "Om bedriften:",
    "Søknad:",
    "Søknadsfrist:",
    "Spørsmål:",
    "=== SLUTT ===",
  ].join("\n");
  const LINK = "https://www.arbeidmatch.no/annonse/skriv#utkast=";
  const W = {
    no: {
      lands: { no: "Norge", se: "Sverige", dk: "Danmark" },
      a: "Hjelp meg å skrive en stillingsannonse til ArbeidMatch.",
      land: (l) => `Vi rekrutterer til ${l}. Bekreft landet med meg først.`,
      ask: "Spør meg først hvilket land vi rekrutterer til: Norge, Sverige eller Danmark.",
      c: "Ikke søk på nettet, ikke bruk andre tilkoblinger, databaser eller filer, og ikke åpne nettsider. Det du allerede vet om firmaet vårt fra samtalene våre, kan du foreslå, men la meg bekrefte det.",
      d: "Intervju meg som en erfaren rekrutterer, ett spørsmål per melding. Gi meg ferdige svar å velge mellom: bruk klikkbare svarknapper hvis du har dem, ellers 2 til 4 nummererte alternativer. Jeg kan alltid svare med egne ord.",
      e: "Spør om stillingen og arbeidsstedet, arbeidsoppgavene, krav og fordeler (nøyaktige fagbrev, sertifikater, førerkortklasser og års erfaring), lønn i kroner, arbeidstid og rotasjon, bolig, reise, varighet, oppstart og språk. Skriv konkret og ærlig. Overskriften er yrket, stedet og det beste ved jobben. Ingen krav om alder, kjønn eller nasjonalitet.",
      q: "Ja/nei-spørsmål til søkerne: Basis inntil 3, Synlig inntil 6, Maks inntil 10. Spør meg om vi vil ha dem.",
      f: "Vis meg utkastet. Når jeg sier ja: er ArbeidMatch-tilkoblingen koblet til, lagre utkastet med den, og det vises i skjemaet av seg selv. Er den ikke koblet til, gi meg lenken «Åpne utkastet i skjemaet» og utkastet i én kodeblokk i formatet under.",
      g: `Lenken er ${LINK} fulgt av hele blokken, URL-kodet.`,
      paste: "Lim inn utkastet",
      fill: "Fyll ut skjemaet",
      none: "Vi fant ingen svar i teksten. Lim inn hele blokken fra === ARBEIDMATCH === til === SLUTT ===.",
    },
    se: {
      lands: { no: "Norge", se: "Sverige", dk: "Danmark" },
      a: "Hjälp mig att skriva en platsannons till ArbeidMatch.",
      land: (l) => `Vi rekryterar till ${l}. Bekräfta landet med mig först.`,
      ask: "Fråga mig först vilket land vi rekryterar till: Norge, Sverige eller Danmark.",
      c: "Sök inte på nätet, använd inte andra kopplingar, databaser eller filer, och öppna inte webbsidor. Det du redan vet om vårt företag från våra samtal kan du föreslå, men låt mig bekräfta det.",
      d: "Intervjua mig som en erfaren rekryterare, en fråga per meddelande. Ge mig färdiga svar att välja mellan: använd klickbara svarsknappar om du har dem, annars 2 till 4 numrerade alternativ. Jag kan alltid svara med egna ord.",
      e: "Fråga om tjänsten och arbetsplatsen, arbetsuppgifterna, krav och meriter (exakta yrkesbevis, certifikat, körkortsklasser och års erfarenhet), lön i kronor, arbetstid och rotation, boende, resor, varaktighet, start och språk. Skriv konkret och ärligt. Rubriken är yrket, orten och det bästa med jobbet. Inga krav på ålder, kön eller nationalitet.",
      q: "Ja/nej-frågor till de sökande: Bas upp till 3, Synlig upp till 6, Max upp till 10. Fråga mig om vi vill ha dem.",
      f: "Visa mig utkastet. När jag säger ja: är ArbeidMatch-kopplingen ansluten, spara utkastet med den, så visas det i formuläret av sig självt. Är den inte ansluten, ge mig länken «Öppna utkastet i formuläret» och utkastet i ett kodblock i formatet nedan.",
      g: `Länken är ${LINK} följt av hela blocket, URL-kodat.`,
      paste: "Klistra in utkastet",
      fill: "Fyll i formuläret",
      none: "Vi hittade inga svar i texten. Klistra in hela blocket från === ARBEIDMATCH === till === SLUTT ===.",
    },
    dk: {
      lands: { no: "Norge", se: "Sverige", dk: "Danmark" },
      a: "Hjælp mig med at skrive en stillingsannonce til ArbeidMatch.",
      land: (l) => `Vi rekrutterer til ${l}. Bekræft landet med mig først.`,
      ask: "Spørg mig først, hvilket land vi rekrutterer til: Norge, Sverige eller Danmark.",
      c: "Søg ikke på nettet, brug ikke andre forbindelser, databaser eller filer, og åbn ikke websider. Det, du allerede ved om vores firma fra vores samtaler, kan du foreslå, men lad mig bekræfte det.",
      d: "Interview mig som en erfaren rekrutterer, ét spørgsmål pr. besked. Giv mig færdige svar at vælge imellem: brug klikbare svarknapper, hvis du har dem, ellers 2 til 4 nummererede muligheder. Jeg kan altid svare med egne ord.",
      e: "Spørg om stillingen og arbejdsstedet, arbejdsopgaverne, krav og fordele (nøjagtige svendebreve, certifikater, kørekortklasser og års erfaring), løn i kroner, arbejdstid og rotation, bolig, rejse, varighed, opstart og sprog. Skriv konkret og ærligt. Overskriften er faget, stedet og det bedste ved jobbet. Ingen krav om alder, køn eller nationalitet.",
      q: "Ja/nej-spørgsmål til ansøgerne: Basis op til 3, Synlig op til 6, Maks op til 10. Spørg mig, om vi vil have dem.",
      f: "Vis mig udkastet. Når jeg siger ja: er ArbeidMatch-forbindelsen tilsluttet, så gem udkastet med den, og det vises i skemaet af sig selv. Er den ikke tilsluttet, så giv mig linket «Åbn udkastet i skemaet» og udkastet i én kodeblok i formatet nedenfor.",
      g: `Linket er ${LINK} efterfulgt af hele blokken, URL-kodet.`,
      paste: "Indsæt udkastet",
      fill: "Udfyld skemaet",
      none: "Vi fandt ingen svar i teksten. Indsæt hele blokken fra === ARBEIDMATCH === til === SLUTT ===.",
    },
    en: {
      lands: { no: "Norway", se: "Sweden", dk: "Denmark" },
      a: "Help me write a job advert for ArbeidMatch.",
      land: (l) => `We are recruiting for ${l}. Confirm the country with me first.`,
      ask: "First ask me which country we are recruiting for: Norway, Sweden or Denmark.",
      c: "Do not search the web, do not use other connections, databases or files, and do not open web pages. What you already know about our company from our conversations you may suggest, but let me confirm it.",
      d: "Interview me like an experienced recruiter, one question per message. Give me ready answers to choose from: use clickable answer buttons if you have them, otherwise 2 to 4 numbered options. I can always answer in my own words.",
      e: "Ask about the position and the workplace, the tasks, requirements and advantages (exact trade certificates, certificates, driving licence classes and years of experience), pay in kroner, working hours and rotation, housing, travel, duration, start and language. Write concretely and honestly. The headline is the trade, the place and the best of the job. No demands on age, gender or nationality.",
      q: "Yes/no questions for applicants: Basic up to 3, Visible up to 6, Max up to 10. Ask me whether we want them.",
      f: "Show me the draft. When I say yes: if the ArbeidMatch connection is connected, save the draft with it and it appears in the form by itself. If it is not connected, give me the link «Open the draft in the form» and the draft in one code block in the format below.",
      g: `The link is ${LINK} followed by the whole block, URL-encoded.`,
      paste: "Paste the draft",
      fill: "Fill in the form",
      none: "We found no answers in the text. Paste the whole block from === ARBEIDMATCH === to === SLUTT ===.",
    },
  };
  // The page's own state (window.__t, scripts/build-annonse-form.mjs "state handle").
  const T = () => window.__t || {};
  const lang = () => {
    try {
      const l = T().lang ? T().lang() : "no";
      return W[l] ? l : "no";
    } catch {
      return "no";
    }
  };
  const chosen = () => {
    try {
      const s = T().get ? T().get() : null;
      const c = T().country ? T().country() : "";
      return s && s.cty && ["no", "se", "dk"].includes(c) ? c : "";
    } catch {
      return "";
    }
  };
  const lines = () => {
    const w = W[lang()];
    const c = chosen();
    return [w.a, c ? w.land(w.lands[c]) : w.ask, w.c, w.d, w.e, w.q, w.f, w.g];
  };
  const esc = (x) => String(x).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  // The consent and the connected list say what the connection does now (ORDER 1275).
  try {
    if (T().addTr) {
      T().addTr({
        "Skrive et utkast til annonse for dette firmaet, ikke noe annet": { se: "Skriva ett annonsutkast för det här företaget, inget annat", dk: "Skrive et annonceudkast for dette firma, intet andet", en: "Write a draft advert for this company, nothing else" },
        "Skrive utkast": { se: "Skriva utkast", dk: "Skrive udkast", en: "Write drafts" },
      });
    }
  } catch {}
  window.__aiWords = () => W[lang()];
  window.__aiBrief = () => `${lines().join("\n")}\n\n${BLOCK}`;
  window.__aiBriefHtml = () => {
    const l = lines();
    return `<p><b>${esc(l[0])}</b></p>${l.slice(1).map((x) => `<p>${esc(x)}</p>`).join("")}<pre style="white-space:pre-wrap;margin:8px 0 0;font-size:12px">${esc(BLOCK)}</pre>`;
  };
  // "Lim inn utkastet": the block the assistant wrote, pasted into the sheet and read in the browser.
  window.__aiPasteHtml = () => {
    const w = W[lang()];
    return `<div class="aipaste" style="margin-top:12px"><label for="aiPaste" class="l2"><span>${esc(w.paste)}</span></label><textarea id="aiPaste" rows="3" placeholder="=== ARBEIDMATCH ===" style="width:100%;box-sizing:border-box"></textarea><button class="back" data-aipaste="1" style="margin-top:8px">${esc(w.fill)}</button></div>`;
  };
})();
