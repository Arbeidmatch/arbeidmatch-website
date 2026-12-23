import Link from "next/link";

import { Icon } from "@/components/site/Icon";
import { SITE_PATHS } from "@/components/site/siteNav";

import { ForsprangCount, ForsprangMinimap } from "./ForsprangLive";
import HomeTop from "./HomeTop";

/**
 * The front page of the mockup approved on 15 November 2026 (ORDER 295): general,
 * with no job details, two doors (firms in Norwegian, candidates in English),
 * everything we offer with the Forsprang card and its live count, the two
 * products coming, and a short word about us.
 *
 * ORDER 1310 (mockup approved 23 December 2026): the top is HomeTop (a company
 * opens the request sheet in one press, an agency gets its own AI step, a
 * candidate goes to /jobs); the job ads have their own card, first in the row;
 * "Kort om oss" is gone.
 */
export default function SiteHome() {
  return (
    <div className="ams page">
      <HomeTop />

      <section className="sec">
        <div className="w">
          <span className="eb">Hva vi tilbyr</span>
          <h2 className="h2">Tjenester og produkter</h2>
          <div className="three hm-four">
            <Link className="card" href={SITE_PATHS.advertForm}>
              <span className="eb">Tjeneste</span>
              <h3 className="h4">Stillingsannonser for bedrifter</h3>
              <p>{"Annonser ledige stillinger hos oss. Fra 2 400 kr eks. mva."}</p>
              <span className="more">
                Publiser annonse
                <Icon name="arrow" />
              </span>
            </Link>
            <Link className="card" href={SITE_PATHS.firms}>
              <span className="eb">Tjeneste</span>
              <h3 className="h4">Bemanning og rekruttering</h3>
              <p>Fagfolk til prosjektet, eller en fast ansatt til teamet.</p>
              <span className="more">
                For bedrifter
                <Icon name="arrow" />
              </span>
            </Link>
            <Link className="card night" href={SITE_PATHS.forsprang}>
              <ForsprangMinimap />
              <span className="eb">
                Produkt<i className="bt">Beta</i>
              </span>
              <h3 className="h4">Forsprang</h3>
              <p>Kart og varsler over bygg- og anleggsprosjekter i hele Norge.</p>
              <ForsprangCount />
              <span className="more">
                Kun med invitasjon
                <Icon name="arrow" />
              </span>
            </Link>
            <Link className="card" href={SITE_PATHS.flislegger}>
              <span className="eb">Fagavdeling</span>
              <h3 className="h4">Flislegging i Trondheim</h3>
              <p>Vi tar ansvar for hele flisprosjektet, fra første befaring til siste fuge.</p>
              <span className="more">
                Til flisleggerne
                <Icon name="arrow" />
              </span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
