import { describe, expect, it } from "vitest";

import { payMetadataFor } from "./metadata";
import type { PayPayload } from "./types";

const payload = (privateTest: boolean) =>
  ({ ok: true, privateTest, trades: [{ key: "tiler", labelEn: "Tiler", labelNo: "Flislegger" }, { key: "electrician", labelEn: "Electrician", labelNo: "Elektriker" }] }) as unknown as PayPayload;

// ORDER 1126: the layout adds " | ArbeidMatch" once, so a title here must not carry it.
describe("pay check metadata", () => {
  it("is indexed with a title the layout suffixes once while the pay check is public", () => {
    const m = payMetadataFor("en", null, payload(false));
    expect(m.robots).toEqual({ index: true, follow: true });
    expect(m.title).toBe("What is your salary in Norway?");
    expect(String(m.title)).not.toContain("ArbeidMatch");
    expect(m.alternates?.canonical).toBe("/info-salary");
    expect(m.description).toBeTruthy();
  });

  it("speaks Norwegian", () => {
    expect(payMetadataFor("no", null, payload(false)).title).toBe("Hva blir lønnen din i Norge?");
  });

  it("names the trade on a trade page, with its own canonical address", () => {
    const en = payMetadataFor("en", "tiler", payload(false));
    expect(en.title).toBe("What does a tiler earn in Norway?");
    expect(en.alternates?.canonical).toBe("/info-salary/tiler");
    expect(payMetadataFor("en", "electrician", payload(false)).title).toBe("What does an electrician earn in Norway?");
    expect(payMetadataFor("no", "tiler", payload(false)).title).toBe("Hva tjener en flislegger i Norge?");
  });

  it("stays noindex when there is no public answer or only a private test", () => {
    expect(payMetadataFor("en", null, null).robots).toEqual({ index: false, follow: false });
    expect(payMetadataFor("en", "tiler", payload(true)).robots).toEqual({ index: false, follow: false });
    expect(payMetadataFor("en", "tiler", null).alternates).toBeUndefined();
  });
});
