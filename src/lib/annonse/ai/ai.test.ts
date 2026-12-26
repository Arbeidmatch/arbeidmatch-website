import { createHash } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabaseAdmin", () => ({ getSupabaseAdminClient: () => null }));

import { cleanAnswers, findOccupation, findPlace, missingFields } from "./form";
import { metadata } from "./http";
import { clientById, clientKey, documentClientUrl, kindOf, pkceOk, readClientDocument, redirectAllowed, validRedirect } from "./oauth";
import { checkText, rulesFor } from "./rules";
import { TOOLS } from "./tools";

describe("assistant connection: OAuth pieces", () => {
  it("checks PKCE S256 and refuses a wrong verifier", () => {
    const verifier = "a".repeat(43) + "-._~xyz";
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    expect(pkceOk(verifier, challenge)).toBe(true);
    expect(pkceOk(verifier + "b", challenge)).toBe(false);
    expect(pkceOk("short", challenge)).toBe(false);
  });

  it("takes https, local http and app schemes as redirect addresses, never javascript or other http", () => {
    expect(validRedirect("https://claude.ai/api/mcp/auth_callback")).toBeTruthy();
    expect(validRedirect("http://localhost:6274/callback")).toBeTruthy();
    expect(validRedirect("com.example.app:/cb")).toBeTruthy();
    expect(validRedirect("http://evil.example/cb")).toBeNull();
    expect(validRedirect("javascript:alert(1)")).toBeNull();
    expect(validRedirect("https://x.example/cb#frag")).toBeNull();
  });

  it("takes any port on a loopback address, and nothing else that differs", () => {
    const reg = ["http://localhost/callback", "http://127.0.0.1/callback?a=1", "https://claude.ai/cb"];
    expect(redirectAllowed(reg, "http://localhost:53124/callback")).toBe(true);
    expect(redirectAllowed(reg, "http://127.0.0.1:8080/callback?a=1")).toBe(true);
    expect(redirectAllowed(["http://[::1]:9/cb"], "http://[::1]:4000/cb")).toBe(true);
    expect(redirectAllowed(reg, "https://claude.ai/cb")).toBe(true);
    for (const bad of [
      "http://localhost:53124/other", "http://127.0.0.1:8080/callback", "http://[::1]:8080/callback", "https://localhost:53124/callback",
      "http://evil.example:53124/callback", "http://localhost.evil.example/callback", "http://localhost@evil.example/callback", "http://u:p@localhost:1/callback",
      "https://claude.ai:8443/cb", "http://localhost:1/callback#x", "http://localhost:1/callback?b=2", "",
    ]) expect(redirectAllowed(reg, bad), bad).toBe(false);
  });

  it("names the assistant from its registration", () => {
    expect(kindOf("Claude", ["https://claude.ai/api/mcp/auth_callback"])).toBe("claude");
    expect(kindOf("", ["https://chatgpt.com/connector_platform_oauth_redirect"])).toBe("chatgpt");
    expect(kindOf("Gemini", ["https://x.example/cb"])).toBe("other");
    // A name is never trusted: only where the assistant sends the firm back.
    expect(kindOf("Claude", ["https://evil.example/cb"])).toBe("other");
    expect(kindOf("ChatGPT", ["https://chatgpt.com.evil.example/cb"])).toBe("other");
  });

  it("takes a client named by its own document's address, only on the assistants' hosts", () => {
    const claude = "https://claude.ai/oauth/mcp-oauth-client-metadata";
    expect(documentClientUrl(claude)).toBeTruthy();
    expect(documentClientUrl("https://chatgpt.com/oauth/client.json")).toBeTruthy();
    for (const bad of ["http://claude.ai/x", "https://claude.ai/", "https://claude.ai.evil.example/x", "https://claude.ai:8443/x", "https://u:p@claude.ai/x", "https://claude.ai/x#f", "https://169.254.169.254/latest", "amc_" + "0".repeat(32)])
      expect(documentClientUrl(bad)).toBeNull();
    // The table keeps amc_ ids: the same address always gets the same key, a registered id stays itself.
    expect(clientKey(claude)).toMatch(/^amc_[0-9a-f]{32}$/);
    expect(clientKey(claude)).toBe(clientKey(claude));
    expect(clientKey("amc_" + "1".repeat(32))).toBe("amc_" + "1".repeat(32));
  });

  it("reads a client document only when it names itself and lists good redirect addresses", () => {
    const id = "https://claude.ai/oauth/mcp-oauth-client-metadata";
    const doc = { client_id: id, client_name: "Claude", redirect_uris: ["https://claude.ai/api/mcp/auth_callback"] };
    const read = readClientDocument(id, doc);
    expect(read).toEqual({ name: "Claude", redirect_uris: ["https://claude.ai/api/mcp/auth_callback"] });
    expect(kindOf(read!.name, read!.redirect_uris)).toBe("claude");
    expect(readClientDocument(id, { ...doc, client_id: "https://claude.ai/other" })).toBeNull();
    expect(readClientDocument(id, { ...doc, redirect_uris: ["javascript:alert(1)"] })).toBeNull();
    expect(readClientDocument(id, { ...doc, redirect_uris: [] })).toBeNull();
    expect(readClientDocument(id, null)).toBeNull();
  });

  it("never fetches an address outside the assistants' hosts", async () => {
    const spy = vi.spyOn(globalThis, "fetch");
    expect(await clientById("https://evil.example/client.json")).toBeNull();
    expect(await clientById("not-a-client")).toBeNull();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("says in its metadata that client documents and refresh are supported", () => {
    const m = metadata("https://www.arbeidmatch.no").server as Record<string, unknown>;
    expect(m.client_id_metadata_document_supported).toBe(true);
    expect(m.scopes_supported).toContain("offline_access");
    expect(m.registration_endpoint).toBe("https://www.arbeidmatch.no/mcp/register");
  });
});

describe("assistant connection: the form's lists and checks", () => {
  it("finds the occupation and its bransje", () => {
    const hits = findOccupation("tømrer");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((h) => h.code === "7115" && h.bransje === "Bygg og anlegg")).toBe(true);
  });

  it("finds a place by name and by postcode", () => {
    expect(findPlace("7010")[0]).toMatchObject({ place: "Trondheim", municipality: "Trondheim", postcode: "7010" });
    expect(findPlace("Trondheim")[0].place).toBe("Trondheim");
  });

  it("keeps only the form's keys and fills city and postcode from the first place", () => {
    const a = cleanAnswers({ title: "Tømrer", places: ["Trondheim"], count: 2, secret: "x", qs: [{ k: "req:Fagbrev", must: true }] });
    expect(a).toMatchObject({ title: "Tømrer", places: ["Trondheim"], city: "Trondheim", count: 2, pre: "Ja" });
    expect(a).not.toHaveProperty("secret");
    // Chip values the page draws as they are: only the form's own.
    const b = cleanAnswers({ wdays: ["Ukedager", "<img src=x onerror=alert(1)>"], lic: ["B", "<b>"], type: "<script>", industry: ["7115", "x<"], places: ["Trondheim", "<i>"] });
    expect(b).toMatchObject({ wdays: ["Ukedager"], lic: ["B"], industry: ["7115"], places: ["Trondheim"] });
    expect(b).not.toHaveProperty("type");
  });

  it("names what the form still misses", () => {
    expect(missingFields({ title: "Tømrer" })).toEqual(expect.arrayContaining(["industry", "type", "payKind", "headline", "apply", "deadline"]));
    const full = {
      title: "Tømrer", industry: ["7115"], type: "Fast stilling", extent: "Heltid", count: 2, wdays: ["Ukedager"], whours: ["Dagtid"],
      start: "Snarest", places: ["Trondheim"], payKind: "Fast lønn", pay0: "285", per: "time", tasks: "Bygge", who: "Tømrer med fagbrev",
      offer: "Fast jobb", wlang: ["Norsk"], headline: "Tømrer i Trondheim", about: "Byggfirma", apply: ["E-post"], applyMail: "jobb@firma.no", deadline: "4 uker",
    };
    expect(missingFields(full)).toEqual([]);
  });

  it("finds gender and age demands and leaves lawful ones alone", () => {
    const p = checkText({ who: "Bare menn under 40. Må ha fagbrev og rett til å jobbe i Norge." });
    expect(p.map((x) => x.problem)).toEqual(expect.arrayContaining(["gender", "age"]));
    expect(checkText({ who: "Fagbrev som tømrer og EU/EØS statsborger." })).toEqual([]);
    expect(rulesFor("no")).toMatch(/age/);
  });
});

describe("assistant connection: the tools", () => {
  it("are the six of ORDER 1275 and the three of ORDER 1334, and only the two drafts write", () => {
    expect(TOOLS.map((t) => t.name)).toEqual(["get_rules", "find_occupation", "find_place", "get_form_questions", "check_advert", "save_draft", "get_ad_price", "get_advert_status", "save_request_draft"]);
    expect(TOOLS.filter((t) => t.annotations.readOnlyHint === false).map((t) => t.name)).toEqual(["save_draft", "save_request_draft"]);
  });
});
