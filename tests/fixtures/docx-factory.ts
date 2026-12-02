import JSZip from "jszip";

export interface FixtureOptions {
  widthTwips?: number;
  heightTwips?: number;
  marginTop?: number;
  marginBottom?: number;
  marginLeft?: number;
  marginRight?: number;
  font?: string;
  fontSizeHalfPoints?: number;
  alignment?: string;
  lineSpacing?: number;
  firstLineIndent?: number;
  spacingBefore?: number;
  spacingAfter?: number;
  missingSection?: string;
  directFontOverride?: string;
  secondSectionLeftMargin?: number;
}

const requiredSections = [
  "Introduction",
  "Review of Related Literature",
  "Methodology",
  "Results and Discussion",
  "Conclusion",
  "References",
];

function esc(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
}

export async function buildDocx(options: FixtureOptions = {}): Promise<ArrayBuffer> {
  const values = {
    widthTwips: 11906,
    heightTwips: 16838,
    marginTop: 1440,
    marginBottom: 1440,
    marginLeft: 2160,
    marginRight: 1440,
    font: "Times New Roman",
    fontSizeHalfPoints: 24,
    alignment: "both",
    lineSpacing: 480,
    firstLineIndent: 720,
    spacingBefore: 0,
    spacingAfter: 0,
    ...options,
  };
  const headings = requiredSections
    .filter((section) => section !== options.missingSection)
    .map((section) => `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>${esc(section)}</w:t></w:r></w:p>`)
    .join("");
  const secondSection = options.secondSectionLeftMargin === undefined ? "" : `<w:p><w:pPr><w:sectPr><w:pgSz w:w="${values.widthTwips}" w:h="${values.heightTwips}"/><w:pgMar w:top="${values.marginTop}" w:bottom="${values.marginBottom}" w:left="${options.secondSectionLeftMargin}" w:right="${values.marginRight}"/></w:sectPr></w:pPr><w:r><w:t>End of first section.</w:t></w:r></w:p>`;
  const override = options.directFontOverride ? `<w:rPr><w:rFonts w:ascii="${esc(options.directFontOverride)}" w:hAnsi="${esc(options.directFontOverride)}"/></w:rPr>` : "";
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
      ${headings}
      <w:p><w:pPr><w:pStyle w:val="BodyText"/></w:pPr><w:r>${override}<w:t>This is a body paragraph used for deterministic formatting tests.</w:t></w:r></w:p>
      ${secondSection}
      <w:sectPr><w:pgSz w:w="${values.widthTwips}" w:h="${values.heightTwips}"/><w:pgMar w:top="${values.marginTop}" w:bottom="${values.marginBottom}" w:left="${values.marginLeft}" w:right="${values.marginRight}"/></w:sectPr>
    </w:body></w:document>`;
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${esc(values.font)}" w:hAnsi="${esc(values.font)}"/><w:sz w:val="${values.fontSizeHalfPoints}"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:before="${values.spacingBefore}" w:after="${values.spacingAfter}" w:line="${values.lineSpacing}" w:lineRule="auto"/><w:ind w:firstLine="${values.firstLineIndent}"/><w:jc w:val="${values.alignment}"/></w:pPr></w:pPrDefault></w:docDefaults>
      <w:style w:type="paragraph" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
      <w:style w:type="paragraph" w:styleId="BodyText"><w:name w:val="Body Text"/><w:basedOn w:val="Normal"/></w:style>
      <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="Heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:jc w:val="center"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="28"/><w:b/></w:rPr></w:style>
    </w:styles>`;
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file("word/document.xml", documentXml);
  zip.file("word/styles.xml", stylesXml);
  return zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
}

export function fileLike(name: string, data: ArrayBuffer): Pick<File, "name" | "size" | "arrayBuffer"> {
  return { name, size: data.byteLength, arrayBuffer: async () => data };
}
