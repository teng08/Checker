import { describe, expect, it } from "vitest";
import { validateDocx } from "@/lib/parsers/docx-parser";
import { demoTemplate } from "@/lib/templates/default-template";
import { buildDocx } from "./fixtures/docx-factory";

const status = async (options: Parameters<typeof buildDocx>[0], ruleId: string) => {
  const results = await validateDocx(await buildDocx(options), demoTemplate);
  return results.find((item) => item.ruleId === ruleId)?.status;
};

describe("DOCX deterministic validation", () => {
  it("passes a correctly formatted inherited-style document", async () => {
    const results = await validateDocx(await buildDocx(), demoTemplate);
    expect(results.filter((item) => item.status === "FAILED")).toEqual([]);
    expect(results.find((item) => item.ruleId === "body.font")?.status).toBe("PASSED");
  });

  it.each([
    ["incorrect margins", { marginLeft: 1440 }, "margin.left"],
    ["incorrect paper size", { widthTwips: 12240 }, "page.size"],
    ["incorrect font family", { font: "Arial" }, "body.font"],
    ["incorrect font size", { fontSizeHalfPoints: 22 }, "body.fontSize"],
    ["incorrect paragraph alignment", { alignment: "left" }, "body.alignment"],
    ["incorrect line spacing", { lineSpacing: 360 }, "body.lineSpacing"],
    ["incorrect indentation", { firstLineIndent: 0 }, "body.firstLineIndent"],
    ["incorrect paragraph spacing", { spacingAfter: 120 }, "body.spacingAfter"],
  ] as const)("detects %s", async (_name, options, ruleId) => {
    expect(await status(options, ruleId)).toBe("FAILED");
  });

  it("detects a missing manuscript section", async () => {
    expect(await status({ missingSection: "Methodology" }, "section.methodology")).toBe("FAILED");
  });

  it("detects direct formatting overrides", async () => {
    expect(await status({ directFontOverride: "Calibri" }, "body.font")).toBe("FAILED");
  });

  it("reports multiple simultaneous violations", async () => {
    const results = await validateDocx(await buildDocx({ marginLeft: 1440, font: "Arial", lineSpacing: 240 }), demoTemplate);
    expect(results.filter((item) => item.status === "FAILED").length).toBeGreaterThanOrEqual(3);
  });

  it("checks every document section independently", async () => {
    const results = await validateDocx(await buildDocx({ secondSectionLeftMargin: 1440 }), demoTemplate);
    const margin = results.find((item) => item.ruleId === "margin.left");
    expect(margin?.status).toBe("FAILED");
    expect(margin?.documentLocation).toContain("Section 1");
  });

  it("rejects corrupted documents", async () => {
    await expect(validateDocx(new TextEncoder().encode("not a docx").buffer, demoTemplate)).rejects.toThrow(/signature/i);
  });
});
