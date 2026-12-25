import type { NextConfig } from "next";

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  // 'self' on every page, not only /jobs: moving inside the site keeps the policy of the page first opened, so a
  // visitor who came to /jobs from the home page or /info-salary had Glimt's Check my pay blocked (DEV-6756ZB).
  "frame-src 'self' https://challenges.cloudflare.com",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://challenges.cloudflare.com`,
  // The pageview beacon is same-origin now (/api/track). ats.arbeidmatch.no was listed for
  // BeforeYouGo.tsx, removed with the orphan components (ORDER 295 stage 7); it stays until no browser call is left.
  "connect-src 'self' https://data.brreg.no https://challenges.cloudflare.com https://ats.arbeidmatch.no",
  // ORDER 426: the candidate's sign-in posts its one-time handover to RecOS, which opens the session there.
  "form-action 'self' https://www.arbeidmatch.no https://ats.arbeidmatch.no",
].join("; ");

const projectMapPolicy = contentSecurityPolicy.replace("connect-src 'self'", "connect-src 'self' https://tiles.maps.eox.at https://cache.kartverket.no") + "; worker-src 'self' blob:";

/** /info-salary may be framed by this site only (Glimt's Check my pay). */
const payPolicy = contentSecurityPolicy.replace("frame-ancestors 'none'", "frame-ancestors 'self'");

const nextConfig: NextConfig = {
  // ORDER 1301: since 16.4 the build checks types with tsc over the whole project, test files included, and 15 old type
  // errors in tests stopped it. This keeps the check the site has always had: every file the site ships, tests left out.
  experimental: { useTypeScriptCli: false },
  // Keep the immersive document independent of the agency navigation and page scroll.
  async rewrites() {
    return [
      { source: "/recos", destination: "/recos-experience/index.html" },
    ];
  },
  async redirects() {
    return [
      // ORDER 1126 (his words, 17 December 2026): the pay check lives at /info-salary; every old /pay address goes there for good, query kept.
      { source: "/pay", destination: "/info-salary", permanent: true },
      // No staffing or recruitment in health and care (his words, 22.12.2026); firms may still advertise.
      { source: "/bemanning-helse", destination: "/for-employers", permanent: true },
      { source: "/pay/:trade", destination: "/info-salary/:trade", permanent: true },
      // The old advert form gave way to the form of 18 December 2026 (his order, 19 December 2026);
      // the request wizard's prefill (?title=&city=&name=&email=&phone=) travels with it.
      { source: "/annonse/ny", destination: "/annonse/skriv", permanent: false },
      // The profile page was renamed on 15 September 2026: candidates register, they do not
      // "request". The old address is already in Messenger replies, emails and Facebook posts.
      { source: "/candidate-request", destination: "/candidate-register", permanent: true },
      // Legal review, 25 September 2026: we recruit EU/EEA citizens only, so the page for
      // workers from outside the EU/EEA and its waitlist are gone. Old links land on the
      // candidate page, which states the rule. Stored rows were kept.
      { source: "/outside-eu-eea", destination: "/for-candidates", permanent: true },
      // HIS INSTRUCTION, 3 November 2026: every address a candidate receives is on
      // arbeidmatch.no, never on the ATS subdomain. The sign-in door is
      // arbeidmatch.no/sign-in (and /logg-inn); it forwards to the candidate login in
      // the ATS, query string included, so the ATS keeps the session and the codes.
      // Temporary (307) on purpose: a browser must not cache where the door leads.
      // ORDER 426: the sign-in itself is on the site now, /candidate-login.
      { source: "/sign-in", destination: "/candidate-login", permanent: false },
      { source: "/sign-in/:path*", destination: "/candidate-login", permanent: false },
      { source: "/logg-inn", destination: "/candidate-login", permanent: false },
      { source: "/logg-inn/:path*", destination: "/candidate-login", permanent: false },
      // ORDER 295, stage 4: the old project-alerts address answered 404; Forsprang lives at /prosjekter. Only the bare
      // address: the recommendation links under /prosjektvarsler/anbefalt/ stay pages of their own.
      { source: "/prosjektvarsler", destination: "/prosjekter", permanent: true },
      // ORDER 295, stage 5: the five /premium articles are the Life in Norway guides for candidates. Each old
      // address goes to its guide; /premium/success stays, it is where a payment returns.
      { source: "/premium", destination: "/for-candidates/life-in-norway", permanent: true },
      { source: "/premium/browse", destination: "/for-candidates/life-in-norway", permanent: true },
      { source: "/premium/article/:slug", destination: "/for-candidates/life-in-norway/:slug", permanent: true },
      // Pages that left the site and the sitemap go to the closest live page. The one blog article for firms keeps
      // its own address, out of the menu.
      { source: "/blog", destination: "/for-employers", permanent: true },
      { source: "/download", destination: "/", permanent: true },
      { source: "/partners", destination: "/about", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Resource-Policy", value: "same-site" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains; preload" },
        ],
      },
      {
        source: "/prosjekter/:path*",
        headers: [
          { key: "Content-Security-Policy", value: projectMapPolicy },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      // DEV-SBY7V8: Glimt on /jobs opens Check my pay as /info-salary in a frame of its own, so /info-salary accepts this site's frames.
      {
        source: "/info-salary/:path*",
        headers: [
          { key: "Content-Security-Policy", value: payPolicy },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
      // The advert form and the firm's panel run framed by /annonse/skriv and /annonse/min-side (site header and footer).
      {
        source: "/annonse-form/index.html",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy.replace("frame-ancestors 'none'", "frame-ancestors 'self'") },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Robots-Tag", value: "noindex" },
        ],
      },
      {
        source: "/annonse-panel/index.html",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy.replace("frame-ancestors 'none'", "frame-ancestors 'self'") },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Robots-Tag", value: "noindex" },
        ],
      },
      {
        source: "/recos-experience/product-preview.html",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy.replace("frame-ancestors 'none'", "frame-ancestors 'self'") },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Robots-Tag", value: "noindex" },
        ],
      },
    ];
  },
};

export default nextConfig;
