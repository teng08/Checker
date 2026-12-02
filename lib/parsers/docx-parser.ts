import JSZip from "jszip";
import { DOMParser } from "@xmldom/xmldom";
import type {
  FormattingTemplate,
  ParagraphAlignment,
  ValidationResult,
} from "@/types";
import {
  closeTo,
  halfPointsToPt,
  normalizeFont,
  normalizeText,
  rule,
  twipsToMm,
} from "./common";

const MAX_ARCHIVE_ENTRIES = 500;
const MAX_XML_BYTES = 15 * 1024 * 1024;

interface RunFormat {
  fontFamily?: string;
  fontSizePt?: number;
  bold?: boolean;
}

interface ParagraphFormat {
  alignment?: ParagraphAlignment;
  lineSpacing?: number;
  firstLineIndentMm?: number;
  spacingBeforePt?: number;
  spacingAfterPt?: number;
  outlineLevel?: number;
}

interface StyleDefinition {
  id: string;
  type: string;
  name: string;
  basedOn?: string;
  paragraph: ParagraphFormat;
  run: RunFormat;
}

interface ParagraphRecord {
  index: number;
  text: string;
  styleId?: string;
  styleName: string;
  paragraph: ParagraphFormat;
  runs: RunFormat[];
  headingLevel: number | null;
}

interface SectionRecord {
  index: number;
  widthMm: number | null;
  heightMm: number | null;
  orientation: "portrait" | "landscape" | null;
  topMm: number | null;
  bottomMm: number | null;
  leftMm: number | null;
  rightMm: number | null;
}

interface DocxInspection {
  paragraphs: ParagraphRecord[];
  sections: SectionRecord[];
}

function children(element: Element, localName: string): Element[] {
  const result: Element[] = [];
  for (let node = element.firstChild; node; node = node.nextSibling) {
    if (node.nodeType === 1 && (node as Element).localName === localName) {
      result.push(node as Element);
    }
  }
  return result;
}

function child(element: Element | null | undefined, localName: string): Element | null {
  return element ? children(element, localName)[0] ?? null : null;
}

function descendants(element: Element, localName: string): Element[] {
  return Array.from(element.getElementsByTagNameNS("*", localName));
}

function attr(element: Element | null | undefined, name: string): string | undefined {
  if (!element) return undefined;
  return element.getAttribute(`w:${name}`) ?? element.getAttribute(name) ?? undefined;
}

function onOff(element: Element | null): boolean | undefined {
  if (!element) return undefined;
  const value = attr(element, "val");
  return value === undefined || !["0", "false", "off", "none"].includes(value.toLowerCase());
}

function parseXml(xml: string, filename: string): Document {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) {
    throw new Error(`${filename} contains a prohibited XML document type or entity declaration.`);
  }
  const errors: string[] = [];
  const document = new DOMParser({
    errorHandler: {
      warning: () => undefined,
      error: (message) => errors.push(message),
      fatalError: (message) => errors.push(message),
    },
  }).parseFromString(xml, "application/xml");
  if (errors.length || document.documentElement.localName === "parsererror") {
    throw new Error(`Could not parse ${filename}.`);
  }
  return document;
}

function parseRunProperties(rPr: Element | null): RunFormat {
  const fonts = child(rPr, "rFonts");
  const fontFamily =
    attr(fonts, "ascii") ?? attr(fonts, "hAnsi") ?? attr(fonts, "eastAsia") ?? attr(fonts, "cs");
  return {
    ...(fontFamily ? { fontFamily } : {}),
    ...(child(rPr, "sz") ? { fontSizePt: halfPointsToPt(attr(child(rPr, "sz"), "val")) ?? undefined } : {}),
    ...(child(rPr, "b") ? { bold: onOff(child(rPr, "b")) } : {}),
  };
}

function parseParagraphProperties(pPr: Element | null): ParagraphFormat {
  const spacing = child(pPr, "spacing");
  const indentation = child(pPr, "ind");
  const lineValue = Number(attr(spacing, "line"));
  const lineRule = attr(spacing, "lineRule") ?? "auto";
  const alignment = attr(child(pPr, "jc"), "val") as ParagraphAlignment | undefined;
  return {
    ...(alignment && ["left", "center", "right", "both"].includes(alignment)
      ? { alignment }
      : {}),
    ...(Number.isFinite(lineValue) && lineRule === "auto" ? { lineSpacing: lineValue / 240 } : {}),
    ...(attr(indentation, "firstLine") !== undefined
      ? { firstLineIndentMm: twipsToMm(attr(indentation, "firstLine")) ?? undefined }
      : {}),
    ...(attr(spacing, "before") !== undefined
      ? { spacingBeforePt: Number(attr(spacing, "before")) / 20 }
      : {}),
    ...(attr(spacing, "after") !== undefined
      ? { spacingAfterPt: Number(attr(spacing, "after")) / 20 }
      : {}),
    ...(attr(child(pPr, "outlineLvl"), "val") !== undefined
      ? { outlineLevel: Number(attr(child(pPr, "outlineLvl"), "val")) }
      : {}),
  };
}

function merge<T extends object>(...items: Array<T | undefined>): T {
  return Object.assign({}, ...items);
}

function parseStyles(document: Document): {
  styles: Map<string, StyleDefinition>;
  defaultParagraph: ParagraphFormat;
  defaultRun: RunFormat;
} {
  const root = document.documentElement;
  const styles = new Map<string, StyleDefinition>();
  const defaults = child(root, "docDefaults");
  const defaultRun = parseRunProperties(child(child(defaults, "rPrDefault"), "rPr"));
  const defaultParagraph = parseParagraphProperties(child(child(defaults, "pPrDefault"), "pPr"));

  for (const node of children(root, "style")) {
    const id = attr(node, "styleId");
    if (!id) continue;
    styles.set(id, {
      id,
      type: attr(node, "type") ?? "paragraph",
      name: attr(child(node, "name"), "val") ?? id,
      basedOn: attr(child(node, "basedOn"), "val"),
      paragraph: parseParagraphProperties(child(node, "pPr")),
      run: parseRunProperties(child(node, "rPr")),
    });
  }
  return { styles, defaultParagraph, defaultRun };
}

function resolveStyle(
  id: string | undefined,
  styles: Map<string, StyleDefinition>,
  seen = new Set<string>(),
): { paragraph: ParagraphFormat; run: RunFormat; name: string } {
  if (!id || seen.has(id)) return { paragraph: {}, run: {}, name: id ?? "Normal" };
  const style = styles.get(id);
  if (!style) return { paragraph: {}, run: {}, name: id };
  seen.add(id);
  const base = resolveStyle(style.basedOn, styles, seen);
  return {
    paragraph: merge(base.paragraph, style.paragraph),
    run: merge(base.run, style.run),
    name: style.name,
  };
}

function detectHeadingLevel(styleName: string, paragraph: ParagraphFormat): number | null {
  const match = styleName.match(/heading\s*([1-9])/i);
  if (match) return Number(match[1]);
  if (paragraph.outlineLevel !== undefined && paragraph.outlineLevel >= 0) {
    return paragraph.outlineLevel + 1;
  }
  return null;
}

function parseSection(node: Element, index: number): SectionRecord {
  const size = child(node, "pgSz");
  const margins = child(node, "pgMar");
  const widthMm = twipsToMm(attr(size, "w"));
  const heightMm = twipsToMm(attr(size, "h"));
  const explicit = attr(size, "orient");
  const orientation = explicit === "landscape" || explicit === "portrait"
    ? explicit
    : widthMm !== null && heightMm !== null
      ? widthMm > heightMm ? "landscape" : "portrait"
      : null;
  return {
    index,
    widthMm,
    heightMm,
    orientation,
    topMm: twipsToMm(attr(margins, "top")),
    bottomMm: twipsToMm(attr(margins, "bottom")),
    leftMm: twipsToMm(attr(margins, "left")),
    rightMm: twipsToMm(attr(margins, "right")),
  };
}

async function inspectDocx(data: ArrayBuffer): Promise<DocxInspection> {
  const bytes = new Uint8Array(data);
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error("The file signature is not a valid DOCX/ZIP archive.");
  }
  const zip = await JSZip.loadAsync(data, { checkCRC32: true });
  const entries = Object.keys(zip.files);
  if (entries.length > MAX_ARCHIVE_ENTRIES) throw new Error("The DOCX archive contains too many files.");
  const required = ["word/document.xml", "word/styles.xml"];
  for (const name of required) {
    if (!zip.file(name)) throw new Error(`The DOCX archive is missing ${name}.`);
  }
  const readXml = async (name: string): Promise<string> => {
    const file = zip.file(name);
    if (!file) return "";
    const value = await file.async("string");
    if (value.length > MAX_XML_BYTES) throw new Error(`${name} exceeds the safe processing limit.`);
    return value;
  };

  const [documentXml, stylesXml] = await Promise.all(required.map(readXml));
  const document = parseXml(documentXml, "word/document.xml");
  const styleDocument = parseXml(stylesXml, "word/styles.xml");
  const { styles, defaultParagraph, defaultRun } = parseStyles(styleDocument);
  const paragraphs: ParagraphRecord[] = [];

  for (const [position, p] of descendants(document.documentElement, "p").entries()) {
    const pPr = child(p, "pPr");
    const styleId = attr(child(pPr, "pStyle"), "val");
    const resolved = resolveStyle(styleId, styles);
    const paragraphFormat = merge(defaultParagraph, resolved.paragraph, parseParagraphProperties(pPr));
    const runFormats: RunFormat[] = [];
    for (const run of children(p, "r")) {
      const rPr = child(run, "rPr");
      const characterStyleId = attr(child(rPr, "rStyle"), "val");
      const characterStyle = resolveStyle(characterStyleId, styles);
      runFormats.push(merge(defaultRun, resolved.run, characterStyle.run, parseRunProperties(rPr)));
    }
    const text = descendants(p, "t").map((item) => item.textContent ?? "").join("").trim();
    paragraphs.push({
      index: position + 1,
      text,
      styleId,
      styleName: resolved.name,
      paragraph: paragraphFormat,
      runs: runFormats.length ? runFormats : [merge(defaultRun, resolved.run)],
      headingLevel: detectHeadingLevel(resolved.name, paragraphFormat),
    });
  }

  const sectionNodes = descendants(document.documentElement, "sectPr");
  const sections = sectionNodes.map((node, index) => parseSection(node, index + 1));
  if (!sections.length) {
    sections.push({ index: 1, widthMm: null, heightMm: null, orientation: null, topMm: null, bottomMm: null, leftMm: null, rightMm: null });
  }
  return { paragraphs, sections };
}

function mm(value: number | null): string {
  return value === null ? "Not detected" : `${value.toFixed(1)} mm`;
}

function sectionRule(
  id: string,
  name: string,
  expected: number,
  values: Array<number | null>,
  recommendation: string,
): ValidationResult {
  const detected = values.map((value, index) => `Section ${index + 1}: ${mm(value)}`).join("; ");
  if (values.some((value) => value === null)) {
    return rule(id, name, "Page setup", `${expected} mm`, detected, "MANUAL_REVIEW", recommendation, null, "One or more section values were absent from the document XML.");
  }
  const failures = values.flatMap((value, index) => closeTo(value, expected) ? [] : [`Section ${index + 1}`]);
  return rule(id, name, "Page setup", `${expected} mm`, detected, failures.length ? "FAILED" : "PASSED", recommendation, failures.length ? failures.join(", ") : "All sections");
}

function summarized<T>(items: T[], label: (item: T) => string): string {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(label(item), (counts.get(label(item)) ?? 0) + 1);
  return [...counts.entries()].map(([value, count]) => `${value} (${count})`).join("; ");
}

function paragraphPropertyRule(
  id: string,
  name: string,
  expected: string,
  paragraphs: ParagraphRecord[],
  value: (paragraph: ParagraphRecord) => string | null,
  matches: (detected: string) => boolean,
  recommendation: string,
): ValidationResult {
  if (!paragraphs.length) return rule(id, name, "Paragraphs", expected, "No body paragraphs detected", "MANUAL_REVIEW", recommendation, null, "No non-heading text paragraph was available for inspection.");
  const missing = paragraphs.filter((item) => value(item) === null);
  const checked = paragraphs.filter((item) => value(item) !== null);
  const failed = checked.filter((item) => !matches(value(item)!));
  const detected = summarized(paragraphs, (item) => value(item) ?? "Not detected");
  if (!checked.length) return rule(id, name, "Paragraphs", expected, detected, "MANUAL_REVIEW", recommendation, null, "The effective property could not be resolved from document defaults, styles, or direct formatting.");
  if (failed.length) return rule(id, name, "Paragraphs", expected, detected, "FAILED", recommendation, `Paragraphs ${failed.slice(0, 12).map((item) => item.index).join(", ")}${failed.length > 12 ? ", …" : ""}`);
  if (missing.length) return rule(id, name, "Paragraphs", expected, detected, "MANUAL_REVIEW", recommendation, `Paragraphs ${missing.slice(0, 12).map((item) => item.index).join(", ")}`, "Some paragraphs remain ambiguous after style inheritance resolution.");
  return rule(id, name, "Paragraphs", expected, detected, "PASSED", recommendation, "Body paragraphs");
}

function validateInspection(inspection: DocxInspection, template: FormattingTemplate): ValidationResult[] {
  const results: ValidationResult[] = [];
  const sections = inspection.sections;
  const expectedWidth = template.page.orientation === "portrait" ? template.page.widthMm : template.page.heightMm;
  const expectedHeight = template.page.orientation === "portrait" ? template.page.heightMm : template.page.widthMm;
  const pageFailures = sections.filter((item) => !closeTo(item.widthMm, expectedWidth) || !closeTo(item.heightMm, expectedHeight));
  results.push(rule("page.size", "Paper size", "Page setup", `${expectedWidth} × ${expectedHeight} mm`, sections.map((item) => `Section ${item.index}: ${mm(item.widthMm)} × ${mm(item.heightMm)}`).join("; "), sections.some((item) => item.widthMm === null || item.heightMm === null) ? "MANUAL_REVIEW" : pageFailures.length ? "FAILED" : "PASSED", "Set the paper dimensions in every document section.", pageFailures.length ? pageFailures.map((item) => `Section ${item.index}`).join(", ") : "All sections"));
  const orientationFailures = sections.filter((item) => item.orientation !== template.page.orientation);
  results.push(rule("page.orientation", "Page orientation", "Page setup", template.page.orientation, sections.map((item) => `Section ${item.index}: ${item.orientation ?? "Not detected"}`).join("; "), sections.some((item) => item.orientation === null) ? "MANUAL_REVIEW" : orientationFailures.length ? "FAILED" : "PASSED", `Set every section to ${template.page.orientation}.`, orientationFailures.length ? orientationFailures.map((item) => `Section ${item.index}`).join(", ") : "All sections"));
  results.push(sectionRule("margin.top", "Top margin", template.page.marginTopMm, sections.map((item) => item.topMm), "Set the top margin in every section."));
  results.push(sectionRule("margin.bottom", "Bottom margin", template.page.marginBottomMm, sections.map((item) => item.bottomMm), "Set the bottom margin in every section."));
  results.push(sectionRule("margin.left", "Left margin", template.page.marginLeftMm, sections.map((item) => item.leftMm), "Set the left margin in every section."));
  results.push(sectionRule("margin.right", "Right margin", template.page.marginRightMm, sections.map((item) => item.rightMm), "Set the right margin in every section."));

  const body = inspection.paragraphs.filter((item) => item.text && item.headingLevel === null);
  const runPropertyRule = (
    id: string,
    name: string,
    expected: string,
    get: (run: RunFormat) => string | null,
    matches: (value: string) => boolean,
    recommendation: string,
  ) => {
    const runs = body.flatMap((paragraph) => paragraph.runs.map((run) => ({ run, paragraph })));
    if (!runs.length) return rule(id, name, "Typography", expected, "No body text runs detected", "MANUAL_REVIEW", recommendation);
    const detected = summarized(runs, ({ run }) => get(run) ?? "Not detected");
    const known = runs.filter(({ run }) => get(run) !== null);
    const failed = known.filter(({ run }) => !matches(get(run)!));
    const missing = runs.filter(({ run }) => get(run) === null);
    const locations = [...new Set(failed.map(({ paragraph }) => paragraph.index))];
    if (!known.length) return rule(id, name, "Typography", expected, detected, "MANUAL_REVIEW", recommendation, null, "No effective value could be resolved.");
    if (failed.length) return rule(id, name, "Typography", expected, detected, "FAILED", recommendation, `Paragraphs ${locations.slice(0, 12).join(", ")}`);
    if (missing.length) return rule(id, name, "Typography", expected, detected, "MANUAL_REVIEW", recommendation, null, "Some text runs remain ambiguous.");
    return rule(id, name, "Typography", expected, detected, "PASSED", recommendation, "Body text");
  };
  results.push(runPropertyRule("body.font", "Body font family", template.body.fontFamily, (run) => run.fontFamily ?? null, (value) => normalizeFont(value) === normalizeFont(template.body.fontFamily), `Apply ${template.body.fontFamily} to body text through the base paragraph style.`));
  results.push(runPropertyRule("body.fontSize", "Body font size", `${template.body.fontSizePt} pt`, (run) => run.fontSizePt === undefined ? null : String(run.fontSizePt), (value) => closeTo(Number(value), template.body.fontSizePt, 0.1), `Set body text to ${template.body.fontSizePt} pt.`));
  results.push(paragraphPropertyRule("body.alignment", "Paragraph alignment", template.body.alignment, body, (item) => item.paragraph.alignment ?? null, (value) => value === template.body.alignment, `Set body paragraphs to ${template.body.alignment} alignment.`));
  results.push(paragraphPropertyRule("body.lineSpacing", "Line spacing", `${template.body.lineSpacing}×`, body, (item) => item.paragraph.lineSpacing === undefined ? null : String(item.paragraph.lineSpacing), (value) => closeTo(Number(value), template.body.lineSpacing, 0.02), `Set body line spacing to ${template.body.lineSpacing}×.`));
  results.push(paragraphPropertyRule("body.firstLineIndent", "First-line indentation", `${template.body.firstLineIndentMm} mm`, body, (item) => item.paragraph.firstLineIndentMm === undefined ? null : String(item.paragraph.firstLineIndentMm), (value) => closeTo(Number(value), template.body.firstLineIndentMm), `Set first-line indentation to ${template.body.firstLineIndentMm} mm.`));
  results.push(paragraphPropertyRule("body.spacingBefore", "Paragraph spacing before", `${template.body.spacingBeforePt} pt`, body, (item) => item.paragraph.spacingBeforePt === undefined ? null : String(item.paragraph.spacingBeforePt), (value) => closeTo(Number(value), template.body.spacingBeforePt, 0.1), `Set paragraph spacing before to ${template.body.spacingBeforePt} pt.`));
  results.push(paragraphPropertyRule("body.spacingAfter", "Paragraph spacing after", `${template.body.spacingAfterPt} pt`, body, (item) => item.paragraph.spacingAfterPt === undefined ? null : String(item.paragraph.spacingAfterPt), (value) => closeTo(Number(value), template.body.spacingAfterPt, 0.1), `Set paragraph spacing after to ${template.body.spacingAfterPt} pt.`));

  for (const expected of template.headings) {
    const headings = inspection.paragraphs.filter((item) => item.text && item.headingLevel === expected.level);
    if (!headings.length) {
      results.push(rule(`heading.${expected.level}`, `Heading ${expected.level} formatting`, "Headings", `${expected.fontFamily}, ${expected.fontSizePt} pt, ${expected.bold ? "bold" : "regular"}, ${expected.alignment}`, "No matching heading style detected", "NOT_APPLICABLE", "Apply a recognized heading style if this heading level is used."));
      continue;
    }
    const failed = headings.filter((heading) => {
      const formats = heading.runs;
      return heading.paragraph.alignment !== expected.alignment || formats.some((run) => !run.fontFamily || normalizeFont(run.fontFamily) !== normalizeFont(expected.fontFamily) || !closeTo(run.fontSizePt ?? null, expected.fontSizePt, 0.1) || run.bold !== expected.bold);
    });
    results.push(rule(`heading.${expected.level}`, `Heading ${expected.level} formatting`, "Headings", `${expected.fontFamily}, ${expected.fontSizePt} pt, ${expected.bold ? "bold" : "regular"}, ${expected.alignment}`, failed.length ? `${failed.length} of ${headings.length} headings differ` : `${headings.length} heading(s) match`, failed.length ? "FAILED" : "PASSED", `Update the Heading ${expected.level} style to match the template.`, failed.length ? `Paragraphs ${failed.map((item) => item.index).join(", ")}` : `Heading ${expected.level} paragraphs`));
  }

  const paragraphTexts = inspection.paragraphs.map((item) => normalizeText(item.text)).filter(Boolean);
  for (const required of template.requiredSections) {
    const normalized = normalizeText(required);
    const found = paragraphTexts.some((text) => text === normalized || text.startsWith(`${normalized} `));
    results.push(rule(`section.${normalized.replace(/\s+/g, "-")}`, `Required section: ${required}`, "Structure", required, found ? "Heading found" : "Heading not found", found ? "PASSED" : "FAILED", `Add a clearly labeled “${required}” section heading.`, found ? "Document headings" : null));
  }
  return results;
}

export async function validateDocx(data: ArrayBuffer, template: FormattingTemplate): Promise<ValidationResult[]> {
  return validateInspection(await inspectDocx(data), template);
}
