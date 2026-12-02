import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Bell, Users, Check } from "lucide-react";
import JobNewsletterForm from "@/components/newsletter/JobNewsletterForm";
import { SUPPORT_LABEL, SUPPORT_PAGE_PATH } from "@/lib/supportPage";

export const metadata: Metadata = { title: "Job alerts and candidate updates", description: "Choose job alerts for your trade, or request candidate presentations matched to your company's hiring needs.", alternates: { canonical: "/newsletter" } };

/** ORDER 689: "Get new jobs by e-mail" on the job list carries the chosen trade (?trade=). */
export default async function NewsletterPage({ searchParams }: { searchParams: Promise<{ trade?: string | string[] }> }) {
  const raw = (await searchParams).trade;
  const trade = Array.isArray(raw) ? raw[0] : raw;
  return <div className="bg-[#0D1B2A] px-6 py-12 text-white md:py-20">
    <div className="mx-auto max-w-6xl">
      <div className="mb-10 max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C9A84C]">KEEP IN TOUCH WITH ARBEIDMATCH</p><h1 className="mt-5 text-4xl font-semibold tracking-tight text-white md:text-5xl">The right update.<br /><span className="text-[#C9A84C]">For your next step.</span></h1><p className="mt-5 text-base leading-relaxed text-white/75">Looking for work or looking for colleagues? Choose the updates that are useful to you.</p></div>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section id="candidates" className="scroll-mt-24 rounded-xl border border-white/15 bg-white/[0.035] p-6 md:p-9"><Bell className="mb-5 text-[#C9A84C]" size={27} aria-hidden /><p className="text-xs font-semibold uppercase tracking-widest text-[#C9A84C]">FOR CANDIDATES</p><h2 className="mt-3 text-2xl font-semibold tracking-tight text-white">New jobs in your trade.</h2><p className="mt-3 text-sm leading-relaxed text-white/75">Choose your trade and receive an email when a new matching job is published.</p><JobNewsletterForm defaultTrade={trade} /></section>
        <section id="employers" lang="nb" className="scroll-mt-24 rounded-xl bg-[#f8f7f3] p-6 text-[#0D1B2A] md:p-9"><Users className="mb-5 text-[#92752c]" size={27} aria-hidden /><p className="text-xs font-semibold uppercase tracking-widest text-[#856b29]">FOR BEDRIFTER</p><h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#0D1B2A]">Kandidater som passer bedriften deres.</h2><p className="mt-3 text-sm leading-relaxed text-[#53616c]">Fortell oss først hva dere trenger. Deretter kan dere velge å motta kandidatpresentasjoner som er relevante for forespørselen.</p><ol className="my-8 space-y-6">{[["Send en gratis forespørsel", "Fortell oss fag, ferdigheter, arbeidssted og når dere trenger noen."], ["Velg kandidatoppdateringer", "Kryss av for det valgfrie e-postvalget når dere fullfører forespørselen."], ["Motta relevante presentasjoner", "Vi sender presentasjoner når egnede kandidater er tilgjengelige, ikke umiddelbart etter forespørselen."]].map(([title, description], index) => <li key={title} className="flex gap-4"><span className="pt-1 text-xs font-semibold text-[#7F6000]">0{index + 1}</span><div><h3 className="text-sm font-semibold text-[#0D1B2A]">{title}</h3><p className="mt-2 text-sm leading-relaxed text-[#53616c]">{description}</p></div></li>)}</ol><Link href="/request" className="flex min-h-[50px] items-center justify-between gap-4 rounded-lg bg-[#0D1B2A] px-5 py-3 text-sm font-semibold text-white">Start en gratis forespørsel <ArrowUpRight size={20} aria-hidden /></Link><p className="mt-5 flex items-center gap-2 text-xs text-[#53616c]"><Check size={16} aria-hidden /> Gratis forespørsel. Ingen automatisk e-postabonnement.</p><p className="mt-4 text-xs leading-relaxed text-[#53616c]">Bare forespørselen er gratis. Eventuell rekruttering eller bemanning avtales separat. Dere kan stoppe kandidatoppdateringer ved å kontakte <Link href={SUPPORT_PAGE_PATH} className="font-semibold underline">{SUPPORT_LABEL.nb}</Link>.</p></section>
      </div>
    </div>
  </div>;
}
