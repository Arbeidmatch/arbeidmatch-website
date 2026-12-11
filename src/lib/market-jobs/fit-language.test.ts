import { describe, expect, it } from "vitest";
import { fitQuestionsShown, fitWindowLang } from "./i18n";

const LANG = "Do you speak Norwegian or another Scandinavian language?";

describe("Check if I fit asks in one language (8 December 2026)", () => {
  const fit = [
    { id: "r1", text: "Fagbrev", textEn: "Trade certificate", textRo: null },
    { id: "r2", text: "God fysisk form", textEn: null, textRo: null },
    { id: "lang", text: LANG },
  ];

  it("asks in English when every question has its English", () => {
    const all = [{ ...fit[0] }, { ...fit[1], textEn: "Good physical fitness" }, fit[2]];
    expect(fitQuestionsShown({ fit: all }, "en")?.map((q) => q.text)).toEqual(["Trade certificate", "Good physical fitness", LANG]);
  });

  it("never mixes: one question without English makes all of them read as the advert wrote them", () => {
    expect(fitQuestionsShown({ fit }, "en")?.map((q) => q.text)).toEqual(["Fagbrev", "God fysisk form", "Snakker du norsk eller et annet skandinavisk språk?"]);
  });

  it("takes the English set when RecOS sends one", () => {
    const fitEn = [{ id: "er1", text: "Trade certificate" }, { id: "er2", text: "Good physical fitness" }];
    expect(fitQuestionsShown({ fit, fitEn }, "en")?.map((q) => q.id)).toEqual(["er1", "er2"]);
  });

  it("asks a Norwegian page as the advert wrote it", () => {
    expect(fitQuestionsShown({ fit }, "no")?.[0].text).toBe("Fagbrev");
  });

  it("the window speaks the language of its questions: Norwegian questions get Norwegian Yes and No (11 December 2026)", () => {
    const shown = fitQuestionsShown({ fit }, "en") ?? [];
    expect(fitWindowLang(shown, "en")).toBe("no");
    const all = [{ ...fit[0] }, { ...fit[1], textEn: "Good physical fitness" }, fit[2]];
    expect(fitWindowLang(fitQuestionsShown({ fit: all }, "en") ?? [], "no")).toBe("en");
    expect(fitWindowLang(fitQuestionsShown({ fit, fitEn: [{ id: "er1", text: "Trade certificate" }] }, "en") ?? [], "en")).toBe("en");
    expect(fitWindowLang([], "ro")).toBe("ro");
  });
});
