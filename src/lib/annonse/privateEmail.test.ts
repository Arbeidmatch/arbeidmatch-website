import { describe, expect, it } from "vitest";
import { isPrivateEmail } from "./privateEmail";

describe("isPrivateEmail", () => {
  it("refuses free mail services", () => {
    for (const mail of ["ola@gmail.com", "Kari@Hotmail.no", "x@outlook.com", "y@online.no", "z@wp.pl"]) {
      expect(isPrivateEmail(mail)).toBe(true);
    }
  });
  it("accepts a firm's own domain", () => {
    for (const mail of ["post@bygg-as.no", "hr@firma.se", "kontakt@gmail.com.firma.no", ""]) {
      expect(isPrivateEmail(mail)).toBe(false);
    }
  });
});
