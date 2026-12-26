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
5. The assistant calls the tools at POST /mcp (src/lib/annonse/ai/tools.ts), as
   far as the firm's yes goes (ai_grants.scopes, ORDER 1334):
   - adverts: get_rules, find_occupation, find_place, get_form_questions,
     check_advert, save_draft. A yes given before 26.12.2026 covers only these.
   - insight: get_ad_price (the rows the send route charges from) and
     get_advert_status (the firm's own adverts, their status and clicks).
   - requests: save_request_draft (a draft of "Be om kandidater").
   Pressing Tillat again gives a connected assistant all three. The tools
   get_firm, find_firm_in_register, get_advert_stats and get_bundle are gone
   and refused by name. The assistant never publishes, sends or buys.
   save_draft writes a draft advert of that firm only and answers its AM
   number and the link /annonse/skriv?utkast=AM-xxxxxx. Nothing is published
   or sent: the firm opens the draft, picks the package and sends it.
6. While the sheet waits it asks /api/annonse/ai?siden= every 4 s; when the
   draft appears, "Se utkastet" opens it in the form.

7. save_request_draft answers a number (FO-xxxxxx) and the link
   /?foresporsel=FO-xxxxxx. It opens the site's request sheet: signed out, the
   firm signs in there first; another firm gets "not found". The person reads
   the request, fills in their own details and sends it the usual way, which
   marks the draft sent. Nothing reaches RecOS before that. A draft lives 30 days.

An assistant on the person's own machine (http on localhost, 127.0.0.1 or
[::1]) may come back on any port of the address it registered (RFC 8252 7.3).

## Where things are

- Tables: jobbos migration 026 (ai_clients, ai_grants, ai_requests, ai_tokens;
  codes and tokens as sha256 only) and 031 (scopes, ai_request_drafts).
  jobbos.purge_ai_tokens() clears old rows, expired request drafts and
  ends grants unused for 90 days.
- Server: src/lib/annonse/ai/ (oauth.ts, tools.ts, insight.ts, requestDraft.ts, form.ts, rules.ts,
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
