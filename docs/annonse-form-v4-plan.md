# Advert form, new look (ORDER 1275 DO 7): build plan

Source: docs/mockups/annonse-form-2026-12-22/index.html, approved 22.12.2026, frozen
(sha256 def558... with CRLF, 940ee08d... with LF). Built by
scripts/build-annonse-form-v4.mjs into public/annonse-form/ny/, which nothing links to.
The live form (scripts/build-annonse-form.mjs from the 18.12 page) keeps serving
/annonse/skriv until every row below is wired; the switch is pointing the v4 build at
public/annonse-form/index.html.

The mockup is a demo: its code draws every screen, but sign-in, register, places,
questions, uploads, prices and sending are fake. Each increment replaces one fake part
with the live form's real behaviour, as a named patch, in the mockup's own look.

## What the server stores

Drafts, the send route, Min side copies (?kopi=), the assistant's drafts (form.ts FIELDS)
and the #utkast= parser all use the live page's state keys. The new page keeps its own
state S and converts at the edge: one function toContent(S) for saving and sending, one
fromContent(c) for loading. Nothing on the server changes.

| Live key (content) | Mockup S | Note |
|---|---|---|
| title | title | |
| industry [code], indQ | occ, dept | occ from the real list (form-data.json roles), dept by bransjeOf |
| type | type | same nine chips |
| extent, pct | ext | Stillingsprosent for Deltid: in TR only, no field drawn; add in the mockup's style under Deltid |
| count | n | |
| wdays, whours | days, tod | |
| arr | shift | live is many, mockup is one: keep as one-item list |
| start, startDate | start | "Velg dato" needs the date field |
| places [], city, postcode, street | place, street | "Legg til et sted til" button has no behaviour yet; real place list + postcodes |
| payKind Fast lønn/Fra-til, pay0, pay1, pay2, per time/måned | pay Fast lønn/Lønnsspenn, p0, p1, per Time/Måned | |
| tasks, who, offer | tasks, who, offer | |
| ben | perks | |
| wlang | slang | |
| req, lic, certs | req, lic, cert | |
| headline | head | |
| logo, photo (data URLs, kept in browser) | logo, img (flags) | upload with the live size limit |
| about, web, sector, social | about, web, sector, soc inputs | soc inputs not bound to S yet |
| apply, applyLink, applyMail, applyTel | apply, mail | link and phone fields missing in the mockup: same style as mail |
| deadline, deadlineDate | due | "Velg dato" needs the date field |
| pre, qs [{k,must}] | pre, (static) | question editor is static: build add/remove/Må, cap by package 3/6/10 |
| email, contact, phone, orgSel, invWay, invMail, invRef | cmail, cname, cphone, org, inv | register search /api/annonse/firma-sok; invRef in TR only |
| pk, days | pk, ddays, pkB | bundles b5/b10 |
| visible, visDate | from | "Fra en dato" needs the date field |
| terms, privacy, lawful | ok | mockup has one tick: the mockup wins, the send route takes consent:true |

## Increments

1. Done: frozen page, layout by width, chrome and captions hidden, fonts from this site.
2. Done: lists. Occupations found by title in the page language with the live ranking and
   aliases (every code, dept by depOf, "Annet" when nothing matches), places and postcodes
   (up to six; free text outside Norway), Stillingsprosent under Deltid, date fields under
   "Velg dato" and "Fra en dato". Lists load from public/annonse-form/ny/lists.json.
3. Done: keeper (scripts/annonse-form-v4-keeper.js): S kept in the browser and as a server
   draft (/api/annonse/utkast) with the advert number, ?kopi=, the request-wizard query,
   the live form's browser answers taken over once, "Utkast lagret" with the real time. Done already: toContent/fromContent
   (scripts/annonse-form-v4-map.mjs, inlined as window.__amMap; src/lib/annonse/ai/v4Map.test.ts).
4. Done: firm. Sign-in and registration with the 6-digit code (/api/annonse/kode, logg-inn,
   registrer; an address without a firm goes to registration after its code), register
   search, invoice reference, passkey login and offer, the signed-in firm from
   /api/annonse/meg shown on "Firmaet deres"; sending needs a signed-in firm.
5. Done: package and send. Live prices (/api/annonse/priser), the question editor (own
   questions and ones from the requirements, up to 10; the package carries 3/6/10 and the
   form says so before sending), logo and picture uploads (JPG, PNG or WebP under 2 MB:
   the mockup said "PNG eller SVG", the send route refuses SVG), send through
   /api/annonse/send; a bundle of 5 or 10 is bought first (/api/annonse/pakke) and the
   advert goes as Synlig 30 days, which the bundle pays at approval; Sendt shows the real
   number and time. Left: the "bundles left" line for a firm that already has one.
6. Done: assistant (scripts/annonse-form-v4-ai.js). #utkast= (read from the top page) and
   Lim inn through the live parser in the browser; a signed-in firm gets its assistant's
   connection steps (the mockup's HOW texts), the /mcp address and Tilkoblet from
   /api/annonse/ai?grants=1; a signed-out firm gets "Logg inn for å koble til
   assistenten"; after Åpne the page polls every 4 s and fills itself, then opens Pakke.
   The message is the mockup's, plus one line for a connected assistant. Left: a button
   to the assistant's add-connector page (its address not confirmed from the docs).
7. Languages NO/SE/DK/EN through the mockup's own TR, paired pictures mockup/live at
   1440 and 390 for every screen and popup, check:screens, then the switch.
