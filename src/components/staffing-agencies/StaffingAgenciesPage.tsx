import Link from "next/link";

import { Icon, type IconName } from "@/components/site/Icon";
import { SITE_PATHS } from "@/components/site/siteNav";

/**
 * For recruitment and staffing agencies (ORDER 295, stage 6b template). Since
 * 23 December 2026 the offer to agencies is the job ad: it replaced sourcing,
 * which is no longer promoted. Prices and terms here follow the advert form
 * and the advert terms; the one action opens the advert form.
 */

const OFFERS = [
  "Annonse med logo og bilde, og ja/nei-spørsmål til søkerne: tre i Basis, seks i Synlig, ti i Maks",
  "Søknadene går direkte til dere, via e-post eller deres egen søknadslenke",
  "Anonym statistikk over visninger og klikk på søknadsknappen",
  "Pakker med fem eller ti Synlig-annonser gir lavere pris per annonse og gjelder i 12 måneder",
  "Annonsen gjennomgås før den publiseres",
] as const;

const CARDS: readonly { title: string; text: string; icon: IconName }[] = [
  {
    title: "Dere styrer søknadsprosessen",
    text: "Dere skriver annonsen, velger søknadskanal og mottar søknadene selv. ArbeidMatch mottar, lagrer eller videresender ikke søknader eller CV-er.",
    icon: "edit",
  },
  {
    title: "Tydelig pris per annonse",
    text: "Prisen avhenger av bransje og varighet. I bygg, håndverk og metall koster Basis i 30 dager 5 100 kr eks. mva.",
    icon: "file",
  },
  {
    title: "Mer synlighet ved behov",
    text: "Synlig gir sju dager fremhevet plass og en ekstern søknadslenke som sjekkes daglig. Maks legger til en ny runde etter 14 dager.",
    icon: "eye",
  },
];

export default function StaffingAgenciesPage() {
  return (
    <div className="ams page" lang="nb">
      <section className="dark band">
        <div className="w">
          <span className="eb">For rekrutterings- og bemanningsbyråer</span>
          <h1>Nå fagfolk fra EU/EØS med egne stillingsannonser.</h1>
          <p className="lede" style={{ maxWidth: 640 }}>
            Publiser stillingen hos ArbeidMatch. Søknadene går rett til dere, og dere styrer utvelgelsen selv.
          </p>
        </div>
      </section>

      <section className="sec">
        <div className="w">
          <span className="eb">Stillingsannonser</span>
          <h2 className="h2">Slik fungerer det</h2>
          <div className="three">
            {CARDS.map((card) => (
              <div key={card.title} className="card">
                <span className="ri">
                  <Icon name={card.icon} />
                </span>
                <h3 className="h4">{card.title}</h3>
                <p>{card.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="sec tight">
        <div className="w">
          <div className="card sage" style={{ maxWidth: 760 }}>
            <h2 className="h3">Dette får dere</h2>
            <ul className="chk">
              {OFFERS.map((line) => (
                <li key={line}>
                  <Icon name="check" />
                  {line}
                </li>
              ))}
            </ul>
            <div className="cta" style={{ marginTop: 16 }}>
              <Link className="btn gold" href={SITE_PATHS.advertForm}>
                Lag en stillingsannonse
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
