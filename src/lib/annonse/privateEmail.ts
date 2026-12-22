/**
 * A firm's e-mail is never a private address (the owner's rule, 22.12.2026):
 * the account, the invoice address and the address applications go to must
 * be on the firm's own domain. These are the free mail services seen in
 * Norway, Sweden, Denmark and the countries our candidates come from.
 */
const PRIVATE_DOMAINS = new Set([
  "gmail.com", "googlemail.com",
  "hotmail.com", "hotmail.no", "hotmail.se", "hotmail.dk", "hotmail.co.uk", "hotmail.de",
  "outlook.com", "outlook.no", "outlook.se", "outlook.dk",
  "live.com", "live.no", "live.se", "live.dk", "msn.com",
  "yahoo.com", "yahoo.no", "yahoo.se", "yahoo.dk", "yahoo.co.uk", "yahoo.de", "yahoo.ro", "ymail.com",
  "icloud.com", "me.com", "mac.com", "aol.com",
  "online.no", "telia.com", "frisurf.no",
  "gmx.com", "gmx.net", "gmx.de", "web.de", "t-online.de", "mail.com",
  "proton.me", "protonmail.com", "pm.me", "tutanota.com", "zoho.com", "yandex.com", "mail.ru",
  "wp.pl", "o2.pl", "interia.pl", "onet.pl",
]);

/** True when the address is on a free, personal mail service. */
export function isPrivateEmail(email: string | null | undefined): boolean {
  const domain = String(email ?? "").trim().toLowerCase().split("@")[1] ?? "";
  return PRIVATE_DOMAINS.has(domain);
}
