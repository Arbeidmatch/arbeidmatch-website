# The firm's own assistant writes the advert (ORDER 1201)

Built 19.12.2026 on the laptop, from the approved mockup of 18.12.2026
(docs/mockups/firm-advert-2026-12-18.html). We run no model ourselves: the
firm connects its own assistant (Claude, ChatGPT, Copilot or any that takes an
MCP connection) and it fills the form through our connection.

## How a connection runs

1. On /annonse/skriv the firm presses "La AI-en deres skrive annonsen" (or
   says yes to the offer after the first step), picks its assistant and signs
   in inside the sheet (6-digit code). "Registrer" goes to "Firmaet deres"
   and the sheet comes back once the firm exists.
2. "Åpne <assistant>" opens the assistant with the brief (the mockup's nine
   points) and the address https://www.arbeidmatch.no/mcp, which the firm adds
   as a connector there.
3. The assistant finds us through /.well-known/oauth-protected-resource,
   registers itself at /mcp/register and sends the firm to /mcp/authorize.
   That request waits 10 minutes and opens /annonse/min-side?koble=<id>,
   where the approved sheet "<assistant> vil koble seg til ArbeidMatch" asks
   Tillat / Avbryt (signed out, the form signs the firm in first).
4. Tillat gives the assistant a one-time code (60 s, PKCE S256), which it
   trades at /mcp/token for an access token (1 h) and a refresh token (90
   days, rotated on every use; a reused one ends the grant).
5. The assistant calls the tools at POST /mcp (src/lib/annonse/ai/tools.ts): the eight of the approved page, plus get_advert_stats (views and apply clicks of the firm's own sent adverts) and get_bundle (adverts left in its bundles). save_draft with use_bundle: true sets Synlig, 30 days so the advert takes one from the bundle once the firm sends it and it is approved; the assistant never buys or sends.
   save_draft writes a draft advert of that firm only and answers its AM
   number and the link /annonse/skriv?utkast=AM-xxxxxx. Nothing is published
   or sent: the firm opens the draft, picks the package and sends it.
6. While the sheet waits it asks /api/annonse/ai?siden= every 4 s; when the
   draft appears, "Se utkastet" opens it in the form.

## Where things are

- Tables: jobbos migration 026 (ai_clients, ai_grants, ai_requests, ai_tokens;
  codes and tokens as sha256 only). jobbos.purge_ai_tokens() clears old rows and
  ends grants unused for 90 days.
- Server: src/lib/annonse/ai/ (oauth.ts, tools.ts, form.ts, rules.ts,
  form-data.json made by scripts/build-annonse-form.mjs from the mockup's own
  lists), src/app/mcp/*, src/app/.well-known/*, src/app/api/annonse/ai.
- Page: scripts/annonse-form-ai.js and scripts/annonse-panel-ai.js, added by
  the build script with named patches.

## Revoking

The firm presses "Koble fra" in Min side, AI-assistent: the grant ends and
every token of it stops at once. By hand: update jobbos.ai_grants set
revoked_at = now() where id = '<grant>'; delete from jobbos.ai_tokens where
grant_id = '<grant>'.

## Checking it

BASE=https://www.arbeidmatch.no AM_FIRM=<a TEST firm's session token> node scripts/mcp-check.mjs
