import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { JobBackLink } from "@/components/jobs/JobBack";
import { FirmApply } from "@/components/jobs/FirmApply";
import { ShareJobButton } from "@/components/jobs/ShareJobButton";
import { Icon } from "@/components/site/Icon";
import {
  applyWays,
  deadlineText,
  extentText,
  fetchFirmAdvert,
  firmAdvertPath,
  payText,
  pictureUrl,
  placeText,
  questionText,
  requirementPills,
  startText,
  workTimeText,
} from "@/lib/firm-adverts/board";
import { fitDescription, fitTitle } from "@/lib/seo/meta-length";
import { firmJobPosting } from "@/lib/seo/firm-job-posting";
import { ldJson } from "@/lib/seo/job-posting-shared";

/**
 * A firm's own advert (JobbOS), as the approved preview of 18 December 2026
 * shows it: the photo, the firm, the title and headline, the facts, the job,
 * what the firm offers, what it asks, the firm, and how to apply at the firm.
 * Only the public view is read (lib/firm-adverts/board.ts): nothing before the
 * launch, nothing of a test firm, never the firm's contact or invoicing.
 */

export const dynamic = "force-dynamic";

const SITE = "https://www.arbeidmatch.no";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const a = await fetchFirmAdvert(slug);
  if (!a) return { title: { absolute: "Stilling | ArbeidMatch" } };
  const c = a.content;
  const where = placeText(c);
  const title = fitTitle(`${c.title ?? "Stilling"}${where ? ` i ${where}` : ""}${a.firm ? ` - ${a.firm}` : ""} | ArbeidMatch`);
  const description = fitDescription(
    [c.headline, c.desc || c.tasks].map((x) => (x ?? "").trim()).filter(Boolean).join(". ") || `${c.title ?? "Stilling"} hos ${a.firm}.`,
  );
  const url = `${SITE}${firmAdvertPath(slug)}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website", images: c.photoPath ? [{ url: pictureUrl(slug, "photo") }] : undefined },
  };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card">
      <h2 className="h4">{title}</h2>
      {children}
    </div>
  );
}

const Text = ({ value }: { value?: string }) =>
  (value ?? "").trim() ? (
    <div className="am-prose">
      {(value as string)
        .trim()
        .split(/\n{2,}/)
        .map((p) => (
          <p key={p.slice(0, 40)}>{p}</p>
        ))}
    </div>
  ) : null;

export default async function FirmAdvertPage({ params }: Props) {
  const { slug } = await params;
  const a = await fetchFirmAdvert(slug);
  if (!a) notFound();
  const c = a.content;

  const facts = [
    ["Sted", placeText(c)],
    ["Lønn", payText(c)],
    ["Ansettelse", [c.type, extentText(c)].filter(Boolean).join(", ")],
    ["Oppstart", startText(c)],
    ["Arbeidstid", workTimeText(c)],
    ["Søknadsfrist", deadlineText(c)],
  ].filter(([, v]) => v) as Array<[string, string]>;
  const benefits = (c.ben ?? []).filter((x) => x && x !== "Annet");
  const reqs = requirementPills(c);
  const questions = c.pre === "Ja" ? (c.qs ?? []).map((q) => ({ text: questionText(q.k), must: Boolean(q.must) })) : [];
  const ways = applyWays(c);
  // Google for Jobs (23 December 2026): the advert as JobPosting, only when it is complete enough to be one.
  const posting = firmJobPosting(a);

  return (
    <article className="ams page jobpage" lang="nb">
      {posting ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(posting) }} /> : null}
      <section className="dark band">
        <div className="w">
          <JobBackLink className="crumb" href="/jobs">
            <Icon name="back" />
            Ledige jobber
          </JobBackLink>
          <div className="band-g">
            <div>
              <span className="eb">
                {c.logoPath ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={pictureUrl(slug, "logo")} alt="" width={28} height={28} style={{ borderRadius: 6, verticalAlign: "middle", marginRight: 8, objectFit: "contain", background: "#fff" }} />
                ) : null}
                {[a.firm, c.title].filter(Boolean).join(" · ")}
              </span>
              <h1>{(c.headline ?? "").trim() || c.title}</h1>
              {facts.length ? (
                <dl className="fgrid">
                  {facts.map(([label, value]) => (
                    <div key={label}>
                      <dt>
                        <span>{label}</span>
                      </dt>
                      <dd>
                        <b className={label === "Lønn" ? "gold" : undefined}>{value}</b>
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              <p className="fref">Annonse-ID {c.number}. Du søker direkte hos {a.firm || "arbeidsgiveren"}.</p>
              {/* His yes, 19 December 2026: a firm's advert is shared as every job is, with its text and the first comment. */}
              <ShareJobButton job={{ title: (c.title ?? "").trim() || "Stilling", url: `${SITE}${firmAdvertPath(slug)}`, place: placeText(c), pay: payText(c), lang: "no" }} />
            </div>
            {c.photoPath ? (
              <div className="jp-media">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="ph" style={{ aspectRatio: "4 / 3", objectPosition: "50% 40%" }} src={pictureUrl(slug, "photo")} alt="" />
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="w">
          <div className="advert">
            {(c.desc ?? "").trim() ? (
              <Section title="Om jobben">
                <Text value={c.desc} />
              </Section>
            ) : null}
            {(c.tasks ?? "").trim() ? (
              <Section title="Arbeidsoppgaver">
                <Text value={c.tasks} />
              </Section>
            ) : null}
            {(c.who ?? "").trim() ? (
              <Section title="Hvem vi ser etter">
                <Text value={c.who} />
              </Section>
            ) : null}
            {(c.offer ?? "").trim() || benefits.length ? (
              <Section title="Arbeidsgiveren tilbyr">
                <Text value={c.offer} />
                {benefits.length ? (
                  <ul className="chips">
                    {benefits.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                ) : null}
              </Section>
            ) : null}
            {reqs.length ? (
              <Section title="Krav">
                <ul className="chips">
                  {reqs.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </Section>
            ) : null}
            {(c.about ?? "").trim() ? (
              <Section title="Om bedriften">
                <Text value={c.about} />
              </Section>
            ) : null}
            <FirmApply ways={ways} questions={questions} />
            <p className="fref">
              Annonse-ID <b>{c.number}</b> ·{" "}
              <a href={`mailto:post@arbeidmatch.no?subject=${encodeURIComponent(`Rapporter annonse ${c.number ?? ""}`)}`}>Rapporter annonsen</a>
            </p>
          </div>
        </div>
      </section>
    </article>
  );
}
